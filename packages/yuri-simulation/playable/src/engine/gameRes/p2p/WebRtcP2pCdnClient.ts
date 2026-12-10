import { Crc32 } from '../../../data/Crc32';
import type { PeerResourceProvider, PeerResourceRequest } from './PeerResourceProvider';

const CHUNK_SIZE = 16 * 1024;
const DATA_CHANNEL_BUFFERED_AMOUNT_HIGH = 512 * 1024;
const DATA_CHANNEL_BUFFERED_AMOUNT_LOW = 256 * 1024;
const DATA_CHANNEL_DRAIN_TIMEOUT_MS = 5000;
const DEFAULT_REQUEST_TIMEOUT_MS = 8000;
const MAX_PEER_CONNECTIONS = 16;
const WEB_SOCKET_OPEN = 1;

type WebRtcP2pCdnClientOptions = {
  assetVersion: string;
  iceServers?: RTCIceServer[];
  requestTimeoutMs?: number;
  trackerUrl: string;
};

type TrackerPeer = {
  id: string;
  polite?: boolean;
  resources?: ResourceDescriptor[];
};

type TrackerMessage =
  | { type: 'hello'; peerId?: string }
  | { type: 'peers'; peers: TrackerPeer[] }
  | { type: 'peer'; peerId: string; polite?: boolean; resources?: ResourceDescriptor[] }
  | { type: 'resources'; peerId: string; resources?: ResourceDescriptor[] }
  | { type: 'signal'; from: string; candidate?: RTCIceCandidateInit; description?: RTCSessionDescriptionInit };

type DataChannelMessage =
  | { type: 'resource-request'; requestId: string; fileName: string; checksum: number }
  | { type: 'resource-meta'; requestId: string; fileName: string; checksum: number; size: number; chunks: number }
  | { type: 'resource-chunk'; requestId: string; index: number; data: string };

type PeerConnectionState = {
  channel?: RTCDataChannel;
  connection: RTCPeerConnection;
  id: string;
  pendingRemoteCandidates: RTCIceCandidateInit[];
};

type PendingPeerRequest = {
  checksum: number;
  chunks: Array<Uint8Array | undefined>;
  fileName: string;
  receivedBytes: number;
  receivedChunks: number;
  resolve: (value: Uint8Array | undefined) => void;
  reject: (error: unknown) => void;
  size?: number;
  timeout: number;
  totalChunks?: number;
};

type StoredResource = {
  bytes: Uint8Array;
  checksum: number;
};

type ResourceDescriptor = {
  checksum: number;
  fileName: string;
};

export type P2pCdnStats = {
  assetVersion: string;
  backpressureTimeouts: number;
  backpressureWaits: number;
  chunksReceived: number;
  chunksSent: number;
  dataChannelSendFailures: number;
  peersConnected: number;
  peersKnown: number;
  resourceBytesReceived: number;
  resourceBytesSent: number;
  resourceChecksumFailures: number;
  resourceHits: number;
  resourceMissesNoChannel: number;
  resourceMissesNoPeer: number;
  resourceRequests: number;
  resourceTimeouts: number;
  resourcesAdvertised: number;
  peerConnectionFailures: number;
  peerConnectionLimitSkips: number;
  started: boolean;
  trackerConnected: boolean;
  trackerErrors: number;
  trackerUrl: string;
};

type P2pStatsWindow = Window & {
  __ra2webP2pCdnStats?: P2pCdnStats;
};

export class WebRtcP2pCdnClient implements PeerResourceProvider {
  private readonly peerId = createPeerId();
  private readonly peerInitiators = new Map<string, boolean>();
  private readonly peerResources = new Map<string, Set<string>>();
  private readonly peers = new Map<string, PeerConnectionState>();
  private readonly pendingRequests = new Map<string, PendingPeerRequest>();
  private readonly resources = new Map<string, StoredResource>();
  private readonly stats: P2pCdnStats;
  private readonly requestTimeoutMs: number;
  private tracker?: WebSocket;
  private started = false;
  private disposed = false;

  constructor(private readonly options: WebRtcP2pCdnClientOptions) {
    this.requestTimeoutMs = options.requestTimeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS;
    this.stats = {
      assetVersion: options.assetVersion,
      backpressureTimeouts: 0,
      backpressureWaits: 0,
      chunksReceived: 0,
      chunksSent: 0,
      dataChannelSendFailures: 0,
      peersConnected: 0,
      peersKnown: 0,
      resourceBytesReceived: 0,
      resourceBytesSent: 0,
      resourceChecksumFailures: 0,
      resourceHits: 0,
      resourceMissesNoChannel: 0,
      resourceMissesNoPeer: 0,
      resourceRequests: 0,
      resourceTimeouts: 0,
      resourcesAdvertised: 0,
      peerConnectionFailures: 0,
      peerConnectionLimitSkips: 0,
      started: false,
      trackerConnected: false,
      trackerErrors: 0,
      trackerUrl: options.trackerUrl,
    };
    this.publishStats('created');
  }

  async start(): Promise<void> {
    if (this.disposed || this.started || !this.canUseWebRtc()) return;
    this.started = true;
    this.stats.started = true;
    this.publishStats('started');

    try {
      const tracker = new WebSocket(this.options.trackerUrl);
      this.tracker = tracker;
      tracker.addEventListener('open', () => {
        if (this.disposed) return;
        this.stats.trackerConnected = true;
        this.publishStats('tracker-open');
        this.sendTrackerMessage({
          type: 'hello',
          peerId: this.peerId,
          assetVersion: this.options.assetVersion,
          resources: this.getResourceAdvertisement(),
        });
      });
      tracker.addEventListener('message', (event) => {
        if (this.disposed) return;
        void this.handleTrackerMessage(event.data).catch((error) => {
          this.reportPeerConnectionFailure('tracker-message', error);
        });
      });
      tracker.addEventListener('close', () => {
        this.tracker = undefined;
        this.stats.trackerConnected = false;
        this.publishStats('tracker-close');
      });
      tracker.addEventListener('error', (event) => {
        this.stats.trackerErrors++;
        this.publishStats('tracker-error');
        console.warn('[p2p-cdn] tracker connection error', event);
      });
    } catch (error) {
      this.stats.trackerErrors++;
      this.publishStats('tracker-startup-failed');
      console.warn('[p2p-cdn] tracker startup failed', error);
    }
  }

  async fetchResource(request: PeerResourceRequest): Promise<Uint8Array | undefined> {
    if (this.disposed || request.cancelToken?.isCancelled()) return undefined;
    if (!this.started) void this.start();
    this.stats.resourceRequests++;
    this.publishStats('resource-request', { fileName: request.fileName });
    const ownerIds = this.getResourceOwners(request.fileName, request.checksum);
    if (!ownerIds.length) {
      this.stats.resourceMissesNoPeer++;
      this.publishStats('resource-miss-no-peer', { fileName: request.fileName });
      return undefined;
    }

    await Promise.all(
      ownerIds.map((peerId) => this.tryEnsurePeer(peerId, this.shouldInitiatePeer(peerId))),
    );
    const channels = await this.waitForOpenChannels(ownerIds, Math.max(1000, Math.floor(this.requestTimeoutMs / 2)));
    if (!channels.length) {
      this.stats.resourceMissesNoChannel++;
      this.publishStats('resource-miss-no-channel', { fileName: request.fileName });
      return undefined;
    }
    if (this.disposed || request.cancelToken?.isCancelled()) return undefined;

    const requestId = createPeerId();
    request.onDownloadStateChange?.(true);
    return await new Promise<Uint8Array | undefined>((resolve, reject) => {
      const timeout = window.setTimeout(() => {
        this.pendingRequests.delete(requestId);
        this.stats.resourceTimeouts++;
        this.publishStats('resource-timeout', { fileName: request.fileName });
        resolve(undefined);
      }, this.requestTimeoutMs);
      const pending: PendingPeerRequest = {
        checksum: request.checksum,
        chunks: [],
        fileName: request.fileName,
        receivedBytes: 0,
        receivedChunks: 0,
        resolve,
        reject,
        timeout,
      };
      this.pendingRequests.set(requestId, pending);
      request.cancelToken?.register(() => {
        window.clearTimeout(timeout);
        this.pendingRequests.delete(requestId);
        resolve(undefined);
      });

      const message: DataChannelMessage = {
        type: 'resource-request',
        requestId,
        fileName: request.fileName,
        checksum: request.checksum,
      };
      for (const channel of channels) {
        channel.send(JSON.stringify(message));
      }
    }).finally(() => request.onDownloadStateChange?.(false)).then((bytes) => {
      if (bytes) {
        this.stats.resourceHits++;
        this.stats.resourceBytesReceived += bytes.length;
        this.publishStats('resource-hit', { bytes: bytes.length, fileName: request.fileName });
        request.onProgress?.(bytes.length, bytes.length);
      }
      return bytes;
    });
  }

  recordResource(fileName: string, bytes: Uint8Array, checksum: number): void {
    if (this.disposed || Crc32.calculateCrc(bytes) !== checksum) return;
    this.resources.set(fileName, { bytes, checksum });
    this.stats.resourcesAdvertised = this.resources.size;
    this.publishStats('resource-advertised', { fileName });
    this.sendTrackerMessage({
      type: 'resources',
      peerId: this.peerId,
      assetVersion: this.options.assetVersion,
      resources: this.getResourceAdvertisement(),
    });
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const pending of this.pendingRequests.values()) {
      window.clearTimeout(pending.timeout);
      pending.resolve(undefined);
    }
    this.pendingRequests.clear();

    for (const peer of this.peers.values()) {
      peer.channel?.close();
      peer.connection.close();
    }
    this.peers.clear();
    this.resources.clear();
    this.peerResources.clear();
    this.tracker?.close();
    this.tracker = undefined;
    this.started = false;
    this.stats.started = false;
    this.stats.trackerConnected = false;
    this.stats.resourcesAdvertised = 0;
    this.publishStats('disposed');
  }

  getStats(): P2pCdnStats {
    return {
      ...this.stats,
      peersConnected: this.getOpenChannels().length,
      peersKnown: this.peerResources.size,
      resourcesAdvertised: this.resources.size,
    };
  }

  private canUseWebRtc(): boolean {
    return (
      !!this.options.trackerUrl &&
      typeof WebSocket !== 'undefined' &&
      typeof RTCPeerConnection !== 'undefined' &&
      window.isSecureContext
    );
  }

  private getResourceAdvertisement(): Array<{ fileName: string; checksum: number }> {
    return [...this.resources.entries()].map(([fileName, resource]) => ({
      fileName,
      checksum: resource.checksum,
    }));
  }

  private getOpenChannels(peerIds?: string[]): RTCDataChannel[] {
    const allowed = peerIds ? new Set(peerIds) : undefined;
    return [...this.peers.values()]
      .filter((peer) => !allowed || allowed.has(peer.id))
      .map((peer) => peer.channel)
      .filter((channel): channel is RTCDataChannel => channel?.readyState === 'open');
  }

  private async waitForOpenChannels(peerIds: string[], timeoutMs: number): Promise<RTCDataChannel[]> {
    const existing = this.getOpenChannels(peerIds);
    if (existing.length) return existing;

    const deadline = Date.now() + timeoutMs;
    while (!this.disposed && Date.now() < deadline) {
      await wait(50);
      const channels = this.getOpenChannels(peerIds);
      if (channels.length) return channels;
    }
    return [];
  }

  private getResourceOwners(fileName: string, checksum: number): string[] {
    const resourceKey = getResourceKey(fileName, checksum);
    return [...this.peerResources.entries()]
      .filter(([, resources]) => resources.has(resourceKey))
      .map(([peerId]) => peerId)
      .filter((peerId) => peerId !== this.peerId);
  }

  private async handleTrackerMessage(data: unknown): Promise<void> {
    const message = this.parseTrackerMessage(data);
    if (!message) return;

    if (message.type === 'peers') {
      for (const peer of message.peers) {
        if (peer.id !== this.peerId) {
          this.setPeerInitiator(peer.id, !peer.polite);
          this.setPeerResources(peer.id, peer.resources);
        }
      }
      this.publishStats('peers', { peers: message.peers.length });
      return;
    }

    if (message.type === 'peer') {
      if (message.peerId !== this.peerId) {
        const shouldInitiate = !message.polite;
        this.setPeerInitiator(message.peerId, shouldInitiate);
        this.setPeerResources(message.peerId, message.resources);
        if (shouldInitiate) void this.tryEnsurePeer(message.peerId, true);
        this.publishStats('peer', { peerId: message.peerId });
      }
      return;
    }

    if (message.type === 'resources') {
      if (message.peerId !== this.peerId) {
        this.setPeerResources(message.peerId, message.resources);
        this.publishStats('peer-resources', { peerId: message.peerId, resources: message.resources?.length ?? 0 });
      }
      return;
    }

    if (message.type === 'signal' && message.from !== this.peerId) {
      await this.handleSignal(message.from, message);
    }
  }

  private parseTrackerMessage(data: unknown): TrackerMessage | undefined {
    let parsed: unknown;
    try {
      parsed = JSON.parse(String(data));
    } catch {
      return undefined;
    }

    const message = asRecord(parsed);
    if (!message) return undefined;

    switch (message.type) {
      case 'hello':
        return {
          type: 'hello',
          peerId: readOptionalString(message.peerId),
        };
      case 'peers': {
        if (!Array.isArray(message.peers)) {
          this.reportInvalidTrackerMessage('peers', 'peers');
          return undefined;
        }
        return {
          type: 'peers',
          peers: message.peers.map(readTrackerPeer).filter((peer): peer is TrackerPeer => !!peer),
        };
      }
      case 'peer': {
        const peerId = readRequiredString(message.peerId);
        if (!peerId) {
          this.reportInvalidTrackerMessage('peer', 'peerId');
          return undefined;
        }
        return {
          type: 'peer',
          peerId,
          polite: message.polite === true,
          resources: readResourceDescriptors(message.resources),
        };
      }
      case 'resources': {
        const peerId = readRequiredString(message.peerId);
        if (!peerId) {
          this.reportInvalidTrackerMessage('resources', 'peerId');
          return undefined;
        }
        return {
          type: 'resources',
          peerId,
          resources: readResourceDescriptors(message.resources),
        };
      }
      case 'signal': {
        const from = readRequiredString(message.from);
        if (!from) {
          this.reportInvalidTrackerMessage('signal', 'from');
          return undefined;
        }
        return {
          type: 'signal',
          from,
          candidate: readOptionalRecord(message.candidate) as unknown as RTCIceCandidateInit | undefined,
          description: readOptionalRecord(message.description) as unknown as RTCSessionDescriptionInit | undefined,
        };
      }
      default:
        return undefined;
    }
  }

  private reportInvalidTrackerMessage(messageType: string, field: string): void {
    this.stats.trackerErrors++;
    this.publishStats('tracker-invalid-message', { field, messageType });
    console.warn(`[p2p-cdn] Ignoring malformed tracker ${messageType} message (${field})`);
  }

  private async tryEnsurePeer(peerId: string, initiator: boolean): Promise<PeerConnectionState | undefined> {
    if (this.disposed) return undefined;
    const existing = this.peers.get(peerId);
    if (existing) return existing;

    if (this.peers.size >= MAX_PEER_CONNECTIONS) {
      this.stats.peerConnectionLimitSkips++;
      this.publishStats('peer-connection-limit-skip', {
        peerId,
        peers: this.peers.size,
      });
      return undefined;
    }

    try {
      return await this.ensurePeer(peerId, initiator);
    } catch (error) {
      this.reportPeerConnectionFailure(peerId, error);
      return undefined;
    }
  }

  private reportPeerConnectionFailure(peerId: string, error: unknown): void {
    this.peers.get(peerId)?.connection.close();
    this.peers.delete(peerId);
    this.stats.peerConnectionFailures++;
    this.publishStats('peer-connection-failed', {
      message: getErrorMessage(error),
      peerId,
    });
    console.warn(`[p2p-cdn] Peer connection failed for "${peerId}"`, error);
  }

  private async ensurePeer(peerId: string, initiator: boolean): Promise<PeerConnectionState> {
    const existing = this.peers.get(peerId);
    if (existing) return existing;

    const connection = new RTCPeerConnection({
      iceServers: this.options.iceServers,
    });
    const state: PeerConnectionState = { connection, id: peerId, pendingRemoteCandidates: [] };
    this.peers.set(peerId, state);

    connection.addEventListener('icecandidate', (event) => {
      if (event.candidate) {
        this.sendSignal(peerId, {
          candidate: event.candidate.toJSON(),
        });
      }
    });
    connection.addEventListener('connectionstatechange', () => {
      if (['closed', 'failed', 'disconnected'].includes(connection.connectionState)) {
        this.peers.delete(peerId);
        this.publishStats('peer-disconnected', { peerId });
      }
    });
    connection.addEventListener('datachannel', (event) => {
      this.bindDataChannel(state, event.channel);
    });

    if (initiator) {
      this.bindDataChannel(state, connection.createDataChannel('ra2web-p2p-cdn'));
      const offer = await connection.createOffer();
      await connection.setLocalDescription(offer);
      this.sendSignal(peerId, {
        description: connection.localDescription?.toJSON(),
      });
    }

    return state;
  }

  private setPeerResources(peerId: string, resources?: ResourceDescriptor[]): void {
    const resourceKeys = new Set<string>();
    for (const resource of resources ?? []) {
      if (resource.fileName && Number.isFinite(resource.checksum)) {
        resourceKeys.add(getResourceKey(resource.fileName, resource.checksum));
      }
    }
    this.peerResources.set(peerId, resourceKeys);
    this.publishStats('peer-resource-indexed', { peerId, resources: resourceKeys.size });
  }

  private setPeerInitiator(peerId: string, initiator: boolean): void {
    this.peerInitiators.set(peerId, initiator);
  }

  private shouldInitiatePeer(peerId: string): boolean {
    return this.peerInitiators.get(peerId) ?? true;
  }

  private bindDataChannel(state: PeerConnectionState, channel: RTCDataChannel): void {
    state.channel = channel;
    channel.binaryType = 'arraybuffer';
    channel.addEventListener('message', (event) => {
      this.handleDataChannelMessage(channel, event.data);
    });
  }

  private async handleSignal(peerId: string, message: Extract<TrackerMessage, { type: 'signal' }>): Promise<void> {
    const state = await this.tryEnsurePeer(peerId, false);
    if (!state) return;
    const { connection } = state;

    if (message.description) {
      await connection.setRemoteDescription(message.description);
      await this.flushPendingRemoteCandidates(state);
      if (message.description.type === 'offer') {
        const answer = await connection.createAnswer();
        await connection.setLocalDescription(answer);
        this.sendSignal(peerId, {
          description: connection.localDescription?.toJSON(),
        });
      }
    }

    if (message.candidate) {
      await this.addRemoteCandidate(state, message.candidate);
    }
  }

  private async addRemoteCandidate(state: PeerConnectionState, candidate: RTCIceCandidateInit): Promise<void> {
    if (!state.connection.remoteDescription) {
      state.pendingRemoteCandidates.push(candidate);
      this.publishStats('peer-candidate-queued', {
        peerId: state.id,
        queued: state.pendingRemoteCandidates.length,
      });
      return;
    }

    await state.connection.addIceCandidate(candidate);
  }

  private async flushPendingRemoteCandidates(state: PeerConnectionState): Promise<void> {
    if (!state.pendingRemoteCandidates.length) return;

    const candidates = state.pendingRemoteCandidates.splice(0);
    for (const candidate of candidates) {
      await state.connection.addIceCandidate(candidate);
    }
  }

  private handleDataChannelMessage(channel: RTCDataChannel, data: unknown): void {
    if (typeof data !== 'string') return;

    let message: DataChannelMessage;
    try {
      message = JSON.parse(data) as DataChannelMessage;
    } catch {
      return;
    }

    if (message.type === 'resource-request') {
      void this.sendStoredResource(channel, message).catch((error) => {
        console.warn(`[p2p-cdn] Failed sending peer resource "${message.fileName}"`, error);
      });
    } else if (message.type === 'resource-meta') {
      this.handleResourceMeta(message);
    } else if (message.type === 'resource-chunk') {
      this.handleResourceChunk(message);
    }
  }

  private async sendStoredResource(
    channel: RTCDataChannel,
    message: Extract<DataChannelMessage, { type: 'resource-request' }>,
  ): Promise<void> {
    const resource = this.resources.get(message.fileName);
    if (!resource || resource.checksum !== message.checksum || channel.readyState !== 'open') return;

    const chunks = Math.ceil(resource.bytes.length / CHUNK_SIZE);
    if (
      !this.sendDataChannelMessage(channel, {
        type: 'resource-meta',
        requestId: message.requestId,
        fileName: message.fileName,
        checksum: resource.checksum,
        size: resource.bytes.length,
        chunks,
      })
    ) {
      return;
    }

    for (let index = 0; index < chunks; index++) {
      if (!(await this.waitForBufferedCapacity(channel))) return;
      const start = index * CHUNK_SIZE;
      if (
        !this.sendDataChannelMessage(channel, {
          type: 'resource-chunk',
          requestId: message.requestId,
          index,
          data: bytesToBase64(resource.bytes.subarray(start, start + CHUNK_SIZE)),
        })
      ) {
        return;
      }
    }
  }

  private sendDataChannelMessage(channel: RTCDataChannel, message: DataChannelMessage): boolean {
    if (channel.readyState !== 'open') return false;
    try {
      channel.send(JSON.stringify(message));
      if (message.type === 'resource-chunk') {
        this.stats.chunksSent++;
        this.stats.resourceBytesSent += base64ToBytes(message.data).length;
      }
      return true;
    } catch (error) {
      this.stats.dataChannelSendFailures++;
      this.publishStats('data-channel-send-failed');
      console.warn('[p2p-cdn] DataChannel send failed', error);
      return false;
    }
  }

  private async waitForBufferedCapacity(channel: RTCDataChannel): Promise<boolean> {
    if (channel.readyState !== 'open') return false;
    channel.bufferedAmountLowThreshold = DATA_CHANNEL_BUFFERED_AMOUNT_LOW;
    if (channel.bufferedAmount <= DATA_CHANNEL_BUFFERED_AMOUNT_HIGH) return true;

    this.stats.backpressureWaits++;
    this.publishStats('backpressure-wait');
    return await new Promise<boolean>((resolve) => {
      let settled = false;
      const finish = (value: boolean) => {
        if (settled) return;
        settled = true;
        channel.removeEventListener('bufferedamountlow', onBufferedAmountLow);
        channel.removeEventListener('close', onClose);
        channel.removeEventListener('error', onClose);
        window.clearTimeout(timeout);
        resolve(value);
      };
      const onBufferedAmountLow = () => finish(channel.readyState === 'open');
      const onClose = () => finish(false);
      const timeout = window.setTimeout(() => {
        this.stats.backpressureTimeouts++;
        this.publishStats('backpressure-timeout');
        finish(false);
      }, DATA_CHANNEL_DRAIN_TIMEOUT_MS);
      channel.addEventListener('bufferedamountlow', onBufferedAmountLow);
      channel.addEventListener('close', onClose);
      channel.addEventListener('error', onClose);
    });
  }

  private handleResourceMeta(message: Extract<DataChannelMessage, { type: 'resource-meta' }>): void {
    const pending = this.pendingRequests.get(message.requestId);
    if (!pending || pending.fileName !== message.fileName || pending.checksum !== message.checksum) return;
    pending.size = message.size;
    pending.totalChunks = message.chunks;
    pending.chunks = new Array(message.chunks);
  }

  private handleResourceChunk(message: Extract<DataChannelMessage, { type: 'resource-chunk' }>): void {
    const pending = this.pendingRequests.get(message.requestId);
    if (!pending || pending.totalChunks === undefined || message.index < 0 || message.index >= pending.totalChunks) return;
    if (pending.chunks[message.index]) return;

    const chunk = base64ToBytes(message.data);
    pending.chunks[message.index] = chunk;
    pending.receivedBytes += chunk.length;
    pending.receivedChunks++;
    this.stats.chunksReceived++;

    if (pending.size !== undefined && pending.receivedBytes > pending.size) {
      this.stats.resourceChecksumFailures++;
      this.publishStats('resource-invalid-size', { fileName: pending.fileName });
      this.finishPendingRequest(message.requestId, undefined);
      return;
    }

    if (pending.receivedChunks === pending.totalChunks) {
      const bytes = concatChunks(pending.chunks as Uint8Array[], pending.size ?? pending.receivedBytes);
      if (Crc32.calculateCrc(bytes) === pending.checksum) {
        this.finishPendingRequest(message.requestId, bytes);
      } else {
        this.stats.resourceChecksumFailures++;
        this.publishStats('resource-checksum-failed', { fileName: pending.fileName });
        this.finishPendingRequest(message.requestId, undefined);
      }
    }
  }

  private finishPendingRequest(requestId: string, bytes: Uint8Array | undefined): void {
    const pending = this.pendingRequests.get(requestId);
    if (!pending) return;
    window.clearTimeout(pending.timeout);
    this.pendingRequests.delete(requestId);
    pending.resolve(bytes);
  }

  private sendSignal(peerId: string, data: { candidate?: RTCIceCandidateInit; description?: RTCSessionDescriptionInit }): void {
    this.sendTrackerMessage({
      type: 'signal',
      from: this.peerId,
      to: peerId,
      ...data,
    });
  }

  private sendTrackerMessage(message: Record<string, unknown>): void {
    const tracker = this.tracker;
    if (!tracker || tracker.readyState !== WEB_SOCKET_OPEN) return;

    try {
      tracker.send(JSON.stringify(message));
    } catch (error) {
      this.stats.trackerErrors++;
      this.publishStats('tracker-send-failed', {
        message: getErrorMessage(error),
      });
      console.warn('[p2p-cdn] Tracker send failed', error);
    }
  }

  private publishStats(event: string, detail?: Record<string, unknown>): void {
    const stats = this.getStats();
    (window as P2pStatsWindow).__ra2webP2pCdnStats = stats;
    window.dispatchEvent?.(
      new CustomEvent('ra2web:p2p-cdn', {
        detail: {
          ...detail,
          event,
          stats,
        },
      }),
    );
  }
}

function concatChunks(chunks: Uint8Array[], size: number): Uint8Array {
  const result = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    result.set(chunk.subarray(0, Math.min(chunk.length, size - offset)), offset);
    offset += chunk.length;
  }
  return result;
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : undefined;
}

function readOptionalRecord(value: unknown): Record<string, unknown> | undefined {
  return asRecord(value);
}

function readOptionalString(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

function readRequiredString(value: unknown): string | undefined {
  const text = readOptionalString(value)?.trim();
  return text ? text : undefined;
}

function readResourceDescriptors(value: unknown): ResourceDescriptor[] {
  if (!Array.isArray(value)) return [];

  const resources: ResourceDescriptor[] = [];
  for (const entry of value) {
    const resource = asRecord(entry);
    const fileName = readRequiredString(resource?.fileName);
    const checksum = resource?.checksum;
    if (fileName && typeof checksum === 'number' && Number.isFinite(checksum)) {
      resources.push({ checksum, fileName });
    }
  }
  return resources;
}

function readTrackerPeer(value: unknown): TrackerPeer | undefined {
  const peer = asRecord(value);
  const id = readRequiredString(peer?.id);
  if (!id) return undefined;

  return {
    id,
    polite: peer?.polite === true,
    resources: readResourceDescriptors(peer?.resources),
  };
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function base64ToBytes(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

function createPeerId(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

function getResourceKey(fileName: string, checksum: number): string {
  return `${fileName}\0${checksum}`;
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function wait(ms: number): Promise<void> {
  await new Promise((resolve) => window.setTimeout(resolve, ms));
}
