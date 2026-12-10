import { OperationCanceledError, type CancellationToken } from '@puzzl/core/lib/async/cancellation';
import type { GlobalLogger } from 'js-logger';
import * as EventModule from '../util/event';
import type { EventLike } from '../util/event';
import * as LoggerModule from '../util/Logger';
import * as stringUtil from '../util/string';
import * as timeUtil from '../util/time';
import {
  appendProtocolCorrelation,
  createProtocolCorrelationId,
  getProtocolSessionIds,
  stripProtocolCorrelation,
  type ProtocolConnectionDiagnostics,
  type ProtocolNoReplyDetails,
  type ProtocolService,
  type ProtocolTraceDirection,
  type ProtocolTraceEntry,
  type ProtocolUnexpectedReply,
} from './ProtocolDiagnostics';

const EventDispatcher: typeof EventModule.EventDispatcher = EventModule.EventDispatcher;
const AppLogger: {
  DEBUG: GlobalLogger['DEBUG'];
} = LoggerModule.AppLogger;
const binaryStringToUint8Array: (value: string) => Uint8Array = stringUtil.binaryStringToUint8Array;
const uint8ArrayToBinaryString: (value: Uint8Array) => string = stringUtil.uint8ArrayToBinaryString;
const sleep: (millis: number) => Promise<void> = timeUtil.sleep;

export interface IrcConnectionOptions {
  service: ProtocolService;
  mode: 'text' | 'binary';
  binaryRplPrefix?: number;
  binaryReqPrefix?: number;
  logFilter?: (message: string) => string;
  onTransportOpen?: (transport: { kind: TransportKind; url: string }) => void;
}

export interface IrcConnectOptions {
  timeoutSeconds?: number;
  cancelToken?: CancellationToken;
  transports?: IrcTransportCandidate[];
  gservTransports?: IrcTransportCandidate[];
}

export interface IrcCommandReply {
  raw: string;
  time: number;
  code?: number;
  params?: string[];
}

export interface IrcBinaryReply {
  code: number;
  data: Uint8Array;
  time: number;
}

type ReplyMatcher = number | [number, (reply: IrcCommandReply) => boolean];

export interface SendCommandOptions {
  replyCodes?: ReplyMatcher[];
  replyStartCode?: number;
  replyBodyCodes?: number[];
  replyEndCode?: number;
  replyHeartbeatCodes?: number[];
  replyRawText?: boolean;
  replyMatch?: RegExp;
  heartbeatTimeout?: number;
  timeout?: number;
}

export interface SendBinaryCommandOptions {
  replyCodes: number[];
  timeout?: number;
}

type RawMessage = string | Uint8Array;
type RawCommandMatcher<T> = (
  message: RawMessage,
  time: number,
  resolve: (value: T) => void,
  resetTimeout: (timeoutSeconds?: number) => void,
) => boolean;

type LoggerLike = {
  info(...args: unknown[]): void;
  debug(...args: unknown[]): void;
  error(...args: unknown[]): void;
  enabledFor(level: GlobalLogger['DEBUG']): boolean;
};

export type TransportKind = 'websocket' | 'webtransport';
type TransportMode = 'webtransport-first' | 'websocket-only' | 'webtransport-only';

export interface IrcTransportCertificateHash {
  algorithm: 'sha-256';
  value: string;
}

export interface IrcTransportCandidate {
  kind: TransportKind;
  url: string;
  available?: boolean;
  reliable?: boolean;
  datagrams?: boolean;
  streams?: boolean;
  serverCertificateHashes?: IrcTransportCertificateHash[];
}

export type IrcConnectTarget =
  | string
  | {
      url?: string;
      wolUrl?: string;
      gservUrl?: string;
      transports?: IrcTransportCandidate[];
      gservTransports?: IrcTransportCandidate[];
    };

type SocketEventName = 'open' | 'message' | 'error' | 'close';
type SocketListener = (event: Event | MessageEvent | CloseEvent) => void;
type MessageEventLike = MessageEvent & { data: unknown };

function isMessageEventLike(event: Event | MessageEvent | CloseEvent): event is MessageEventLike {
  return event instanceof MessageEvent || 'data' in event;
}

type IrcSocketLike = {
  url: string;
  readyState: number;
  binaryType?: BinaryType;
  transportKind?: TransportKind;
  addEventListener(type: SocketEventName, listener: SocketListener): void;
  removeEventListener(type: SocketEventName, listener: SocketListener): void;
  send(data: string | ArrayBuffer | Uint8Array): void;
  close(closeCode?: number, reason?: string): void;
};

type WebTransportLike = {
  ready: Promise<void>;
  closed: Promise<unknown>;
  createBidirectionalStream(): Promise<{
    readable: ReadableStream<Uint8Array>;
    writable: WritableStream<Uint8Array>;
  }>;
  close(options?: { closeCode?: number; reason?: string }): void;
};

type WebTransportCertificateHash = {
  algorithm: 'sha-256';
  value: BufferSource;
};

type WebTransportOptions = {
  serverCertificateHashes?: WebTransportCertificateHash[];
};

type WebTransportConstructor = new (url: string, options?: WebTransportOptions) => WebTransportLike;

const SOCKET_CONNECTING = 0;
const SOCKET_OPEN = 1;
const SOCKET_CLOSING = 2;
const SOCKET_CLOSED = 3;
const TRANSPORT_WEBSOCKET: TransportKind = 'websocket';
const TRANSPORT_WEBTRANSPORT: TransportKind = 'webtransport';
const WEBTRANSPORT_CONNECT_TIMEOUT_SECONDS = 4;
const FRAME_TEXT = 1;
const FRAME_BINARY = 2;
const FRAME_PING = 3;
const FRAME_PONG = 4;
const FRAME_HEADER_SIZE = 5;
const MAX_DEBUG_LOG_MESSAGE_LENGTH = 2048;
const MAX_PROTOCOL_TRACE_ENTRIES = 32;
const MAX_PROTOCOL_TRACE_TEXT_LENGTH = 512;

function formatDebugLogMessage(message: RawMessage, logFilter?: (message: string) => string): string | RawMessage {
  if (typeof message !== 'string') return message;

  const filtered = logFilter?.(message) ?? message;
  if (filtered.length <= MAX_DEBUG_LOG_MESSAGE_LENGTH) return filtered;

  return `${filtered.slice(0, MAX_DEBUG_LOG_MESSAGE_LENGTH)}... [truncated ${filtered.length - MAX_DEBUG_LOG_MESSAGE_LENGTH} chars]`;
}

function commandNameFromText(message: string): string | undefined {
  const line = message.split(/\r?\n/, 1)[0]?.trim();
  if (!line) return undefined;
  const parts = line.split(/\s+/);
  if (parts[0]?.startsWith(':')) return parts[1]?.toLowerCase();
  return parts[0]?.toLowerCase();
}

function numericReplyFromText(message: string, logFilter?: (message: string) => string): ProtocolUnexpectedReply | undefined {
  const line = message.split(/\r?\n/, 1)[0]?.trim();
  if (!line) return undefined;
  const parts = line.split(/\s+/);
  if (!parts[0]?.startsWith(':')) return undefined;
  const code = Number(parts[1]);
  if (!Number.isInteger(code)) return undefined;
  const filtered = logFilter?.(line) ?? line;
  return {
    code,
    text:
      filtered.length <= MAX_PROTOCOL_TRACE_TEXT_LENGTH
        ? filtered
        : filtered.slice(0, MAX_PROTOCOL_TRACE_TEXT_LENGTH) + '... [truncated]',
  };
}

function matcherCodes(matchers: ReplyMatcher[] | undefined): number[] {
  return matchers?.map((matcher) => (typeof matcher === 'number' ? matcher : matcher[0])) ?? [];
}

class WebTransportSocket implements IrcSocketLike {
  readyState = SOCKET_CONNECTING;
  binaryType: BinaryType = 'arraybuffer';
  transportKind: TransportKind = TRANSPORT_WEBTRANSPORT;

  private transport?: WebTransportLike;
  private reader?: ReadableStreamDefaultReader<Uint8Array>;
  private writer?: WritableStreamDefaultWriter<Uint8Array>;
  private readBuffer = new Uint8Array(0);
  private listeners = new Map<SocketEventName, Set<SocketListener>>();
  private textEncoder = new TextEncoder();
  private textDecoder = new TextDecoder();

  readonly url: string;

  constructor(private readonly candidate: IrcTransportCandidate) {
    this.url = candidate.url;
  }

  addEventListener(type: SocketEventName, listener: SocketListener): void {
    let listeners = this.listeners.get(type);
    if (!listeners) {
      listeners = new Set<SocketListener>();
      this.listeners.set(type, listeners);
    }
    listeners.add(listener);
  }

  removeEventListener(type: SocketEventName, listener: SocketListener): void {
    this.listeners.get(type)?.delete(listener);
  }

  async connect(): Promise<void> {
    const WebTransportCtor = (globalThis as typeof globalThis & { WebTransport?: WebTransportConstructor }).WebTransport;
    if (typeof WebTransportCtor !== 'function') throw new Error('WebTransport is not supported');

    const hashes = toWebTransportCertificateHashes(this.candidate.serverCertificateHashes);
    this.transport = hashes.length ? new WebTransportCtor(this.url, { serverCertificateHashes: hashes }) : new WebTransportCtor(this.url);
    this.transport.closed.then(
      (info) => this.finishClose(true, undefined, info),
      (error) => this.finishClose(false, error),
    );

    try {
      await this.transport.ready;
      if (this.readyState !== SOCKET_CONNECTING) return;
      const stream = await this.transport.createBidirectionalStream();
      if (this.readyState !== SOCKET_CONNECTING) {
        void this.ignoreCloseRejection(stream.readable.cancel());
        void this.ignoreCloseRejection(stream.writable.close());
        return;
      }
      this.reader = stream.readable.getReader();
      this.writer = stream.writable.getWriter();
      this.readyState = SOCKET_OPEN;
      this.dispatch('open', new Event('open'));
      void this.readLoop();
    } catch (error) {
      this.dispatch('error', error instanceof Event ? error : new ErrorEvent('error', { error, message: String(error) }));
      this.close();
      throw error;
    }
  }

  send(data: string | ArrayBuffer | Uint8Array): void {
    if (this.readyState !== SOCKET_OPEN || !this.writer) throw new Error('WebTransport stream is not open');
    const isText = typeof data === 'string';
    const payload = isText ? this.textEncoder.encode(data) : data instanceof Uint8Array ? data : new Uint8Array(data);
    this.writeFrame(isText ? FRAME_TEXT : FRAME_BINARY, payload);
  }

  close(closeCode?: number, reason?: string): void {
    if (this.readyState === SOCKET_CLOSED || this.readyState === SOCKET_CLOSING) return;
    this.readyState = SOCKET_CLOSING;
    const info = { closeCode: closeCode ?? 0, reason: reason || 'client close' };
    if (!this.transport) {
      this.finishClose(true, undefined, info);
      return;
    }
    try {
      // The session closes its streams. A stream FIN/cancel first can reach the
      // peer before the session close capsule and erase the 4001 close reason.
      this.transport.close(info);
    } catch (error) {
      this.finishClose(false, error);
    }
  }

  private ignoreCloseRejection(result: Promise<unknown> | undefined): void {
    result?.catch(() => {
      // User-triggered close can race with transport shutdown and reject here.
    });
  }

  private async readLoop(): Promise<void> {
    try {
      for (;;) {
        const { value, done } = await this.reader!.read();
        if (done) break;
        if (value) this.readFrames(value);
      }
      this.close();
    } catch (error) {
      if (this.readyState === SOCKET_CLOSING || this.readyState === SOCKET_CLOSED) return;
      this.dispatch('error', error instanceof Event ? error : new ErrorEvent('error', { error, message: String(error) }));
      this.close();
    }
  }

  private readFrames(chunk: Uint8Array): void {
    const merged = new Uint8Array(this.readBuffer.length + chunk.length);
    merged.set(this.readBuffer, 0);
    merged.set(chunk, this.readBuffer.length);
    this.readBuffer = merged;

    while (this.readBuffer.length >= FRAME_HEADER_SIZE) {
      const view = new DataView(this.readBuffer.buffer, this.readBuffer.byteOffset, this.readBuffer.byteLength);
      const frameType = this.readBuffer[0];
      const payloadLength = view.getUint32(1, false);
      if (this.readBuffer.length < FRAME_HEADER_SIZE + payloadLength) break;

      const payload = this.readBuffer.slice(FRAME_HEADER_SIZE, FRAME_HEADER_SIZE + payloadLength);
      this.readBuffer = this.readBuffer.slice(FRAME_HEADER_SIZE + payloadLength);

      if (frameType === FRAME_TEXT) {
        this.dispatch('message', new MessageEvent('message', { data: this.textDecoder.decode(payload) }));
      } else if (frameType === FRAME_BINARY) {
        const data = payload.buffer.slice(payload.byteOffset, payload.byteOffset + payload.byteLength);
        this.dispatch('message', new MessageEvent('message', { data }));
      } else if (frameType === FRAME_PING) {
        this.writeFrame(FRAME_PONG, payload);
      }
    }
  }

  private writeFrame(frameType: number, payload: Uint8Array): void {
    const frame = new Uint8Array(FRAME_HEADER_SIZE + payload.length);
    const view = new DataView(frame.buffer);
    frame[0] = frameType;
    view.setUint32(1, payload.length, false);
    frame.set(payload, FRAME_HEADER_SIZE);
    this.writer?.write(frame).catch((error) => {
      if (this.readyState === SOCKET_CLOSING || this.readyState === SOCKET_CLOSED) return;
      this.dispatch('error', error instanceof Event ? error : new ErrorEvent('error', { error, message: String(error) }));
      this.close();
    });
  }

  private finishClose(wasClean: boolean, error?: unknown, closeInfo?: unknown): void {
    if (this.readyState === SOCKET_CLOSED) return;
    const info = closeInfo && typeof closeInfo === 'object' ? closeInfo as { closeCode?: number; reason?: string } : undefined;
    this.readyState = SOCKET_CLOSED;
    this.dispatch(
      'close',
      new CloseEvent('close', {
        code: info?.closeCode ?? 0,
        reason: info?.reason ?? (error instanceof Error ? error.message : ''),
        wasClean,
      }),
    );
  }

  private dispatch(type: SocketEventName, event: Event | MessageEvent | CloseEvent): void {
    for (const listener of this.listeners.get(type) ?? []) {
      try {
        listener(event);
      } catch (error) {
        setTimeout(() => {
          throw error;
        }, 0);
      }
    }
  }
}

function getConnectUrl(target: IrcConnectTarget): string {
  return typeof target === 'string' ? target : target.gservUrl || target.wolUrl || target.url || '';
}

type WebTransportHashRegistry = Record<string, IrcTransportCertificateHash[]>;

function getGlobalWebTransportHashRegistry(): WebTransportHashRegistry {
  const globals = globalThis as typeof globalThis & {
    __ra2webWebTransportServerCertificateHashes?: WebTransportHashRegistry;
  };
  globals.__ra2webWebTransportServerCertificateHashes ??= {};
  return globals.__ra2webWebTransportServerCertificateHashes;
}

function getUrlOrigin(url: string): string {
  try {
    return new URL(url).origin;
  } catch {
    return '';
  }
}

export function registerWebTransportCertificateHashes(url: string, hashes: IrcTransportCertificateHash[]): void {
  const origin = getUrlOrigin(url);
  if (!origin || !hashes.length) return;
  getGlobalWebTransportHashRegistry()[origin] = hashes.map((hash) => ({
    algorithm: hash.algorithm,
    value: hash.value,
  }));
}

function getRegisteredWebTransportCertificateHashes(url: string): IrcTransportCertificateHash[] | undefined {
  const origin = getUrlOrigin(url);
  if (!origin) return undefined;
  return getGlobalWebTransportHashRegistry()[origin];
}

function normalizeCertificateHashes(hashes: IrcTransportCertificateHash[] | undefined): IrcTransportCertificateHash[] | undefined {
  const normalized = hashes
    ?.filter((hash) => hash.algorithm === 'sha-256' && !!hash.value)
    .map((hash) => ({
      algorithm: hash.algorithm,
      value: hash.value,
    }));
  return normalized?.length ? normalized : undefined;
}

function decodeBase64ToArrayBuffer(value: string): ArrayBuffer {
  const cleanValue = value.replace(/\s+/g, '');
  const binary = atob(cleanValue);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return buffer;
}

function toWebTransportCertificateHashes(hashes: IrcTransportCertificateHash[] | undefined): WebTransportCertificateHash[] {
  return (
    hashes?.map((hash) => ({
      algorithm: hash.algorithm,
      value: decodeBase64ToArrayBuffer(hash.value),
    })) ?? []
  );
}

function normalizeTransportCandidate(candidate: Partial<IrcTransportCandidate> | undefined): IrcTransportCandidate | undefined {
  if (!candidate?.url) return undefined;
  const kind = candidate.kind;
  if (kind !== TRANSPORT_WEBSOCKET && kind !== TRANSPORT_WEBTRANSPORT) return undefined;
  const serverCertificateHashes =
    kind === TRANSPORT_WEBTRANSPORT
      ? normalizeCertificateHashes(candidate.serverCertificateHashes) ?? getRegisteredWebTransportCertificateHashes(candidate.url)
      : undefined;
  return {
    kind,
    url: candidate.url,
    available: candidate.available !== false,
    reliable: candidate.reliable !== false,
    datagrams: !!candidate.datagrams,
    streams: candidate.streams !== false,
    serverCertificateHashes,
  };
}

function getTransportMode(): TransportMode {
  const globals = globalThis as typeof globalThis & {
    __ra2webTransportMode?: TransportMode;
    __ra2webGservTransportMode?: TransportMode;
  };
  return globals.__ra2webTransportMode || globals.__ra2webGservTransportMode || 'webtransport-first';
}

function isWebTransportSupported(): boolean {
  return typeof (globalThis as typeof globalThis & { WebTransport?: WebTransportConstructor }).WebTransport === 'function';
}

function toWebTransportUrl(url: string): string {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'wss:' && parsed.protocol !== 'https:') return '';
    parsed.protocol = 'https:';
    if (parsed.pathname === '/gserv') parsed.pathname = '/gserv-webtransport';
    else if (parsed.pathname === '/wol') parsed.pathname = '/wol-webtransport';
    else return '';
    parsed.search = '';
    parsed.hash = '';
    return parsed.toString();
  } catch {
    return '';
  }
}

export function resolveTransportCandidates(target: IrcConnectTarget, options?: IrcConnectOptions): IrcTransportCandidate[] {
  const url = getConnectUrl(target);
  const rawCandidates = [
    ...(typeof target === 'string' ? [] : target.gservTransports ?? []),
    ...(typeof target === 'string' ? [] : target.transports ?? []),
    ...(options?.gservTransports ?? []),
    ...(options?.transports ?? []),
  ];
  const mode = getTransportMode();
  let candidates = rawCandidates
    .map((candidate) => normalizeTransportCandidate(candidate))
    .filter((candidate): candidate is IrcTransportCandidate => !!candidate?.url && candidate.available !== false && candidate.reliable !== false && candidate.streams !== false);

  if ((mode === 'webtransport-first' || mode === 'webtransport-only') && !candidates.some((candidate) => candidate.kind === TRANSPORT_WEBTRANSPORT && candidate.available !== false)) {
    const wtUrl = toWebTransportUrl(url);
    if (wtUrl) {
      candidates.unshift({
        kind: TRANSPORT_WEBTRANSPORT,
        url: wtUrl,
        available: true,
        reliable: true,
        datagrams: false,
        streams: true,
        serverCertificateHashes: getRegisteredWebTransportCertificateHashes(wtUrl),
      });
    }
  }

  if (!candidates.some((candidate) => candidate.kind === TRANSPORT_WEBSOCKET) && url) {
    candidates.push({
      kind: TRANSPORT_WEBSOCKET,
      url,
      available: true,
      reliable: true,
      datagrams: false,
      streams: true,
    });
  }

  candidates = candidates.filter((candidate) => {
    if (mode === 'websocket-only') return candidate.kind === TRANSPORT_WEBSOCKET;
    if (mode === 'webtransport-only') return candidate.kind === TRANSPORT_WEBTRANSPORT;
    return true;
  });
  candidates = candidates.filter((candidate) => candidate.kind !== TRANSPORT_WEBTRANSPORT || isWebTransportSupported());
  candidates.sort((a, b) => (a.kind === TRANSPORT_WEBTRANSPORT ? 0 : 1) - (b.kind === TRANSPORT_WEBTRANSPORT ? 0 : 1));
  return candidates.filter((candidate, index, all) => all.findIndex((item) => item.kind === candidate.kind && item.url === candidate.url) === index);
}

export class IrcConnection {
  timeout = 5;

  private socket?: IrcSocketLike;
  private connectGeneration = 0;
  private _onMessage = new EventDispatcher<RawMessage>();
  private _onError = new EventDispatcher<Event>();
  private _onClose = new EventDispatcher<CloseEvent>();
  private messageBuffer = '';
  private readonly protocolSessionIds = getProtocolSessionIds();
  private connectionAttemptId = '';
  private protocolTrace: ProtocolTraceEntry[] = [];
  private activeTransportKind?: TransportKind;
  private activeTransportUrl?: string;
  private lastClose?: Pick<ProtocolConnectionDiagnostics, 'closeCode' | 'closeReason' | 'closeWasClean'>;

  get onMessage(): EventLike<RawMessage> {
    return this._onMessage.asEvent();
  }

  get onError(): EventLike<Event> {
    return this._onError.asEvent();
  }

  get onClose(): EventLike<CloseEvent> {
    return this._onClose.asEvent();
  }

  constructor(
    private options: IrcConnectionOptions,
    private logger: LoggerLike,
  ) {}

  readyState(): number {
    return this.socket ? this.socket.readyState : -1;
  }

  getProtocolDiagnostics(): ProtocolConnectionDiagnostics {
    return {
      service: this.options.service,
      pageSessionId: this.protocolSessionIds.pageSessionId,
      clientSessionId: this.protocolSessionIds.clientSessionId,
      connectionAttemptId: this.connectionAttemptId,
      readyState: this.readyState(),
      ...(this.activeTransportKind ? { transportKind: this.activeTransportKind } : {}),
      ...(this.activeTransportUrl ? { transportUrl: this.activeTransportUrl } : {}),
      ...this.lastClose,
      trace: this.protocolTrace.map((entry) => ({ ...entry })),
    };
  }

  async connect(target: IrcConnectTarget, options?: IrcConnectOptions): Promise<void> {
    const candidates = resolveTransportCandidates(target, options);
    const baseUrl = getConnectUrl(target);
    if (!candidates.length) throw new IrcConnection.ConnectError(`No supported transport candidate for "${baseUrl}"`);
    if (options?.cancelToken?.isCancelled()) throw new OperationCanceledError(options.cancelToken);

    const generation = ++this.connectGeneration;
    this.connectionAttemptId = createProtocolCorrelationId();
    this.protocolTrace = [];
    this.lastClose = undefined;

    let lastError: unknown;
    for (const sourceCandidate of candidates) {
      const candidate = {
        ...sourceCandidate,
        url: appendProtocolCorrelation(sourceCandidate.url, this.protocolSessionIds, this.connectionAttemptId),
      };
      try {
        await this.connectCandidate(candidate, options, generation);
        if (generation !== this.connectGeneration) throw new IrcConnection.ConnectError('Connection was superseded before opening');
        return;
      } catch (error) {
        if (generation !== this.connectGeneration) throw new IrcConnection.ConnectError('Connection was superseded before opening');
        if (options?.cancelToken?.isCancelled()) throw new OperationCanceledError(options.cancelToken);
        lastError = error;
      }
    }

    throw lastError ?? new IrcConnection.ConnectError(`Connection to "${baseUrl}" failed`);
  }

  private connectCandidate(candidate: IrcTransportCandidate, options: IrcConnectOptions | undefined, generation: number): Promise<void> {
    this.activeTransportKind = candidate.kind;
    this.activeTransportUrl = stripProtocolCorrelation(candidate.url);
    const publicCandidateUrl = this.activeTransportUrl;
    const timeoutSeconds =
      candidate.kind === TRANSPORT_WEBTRANSPORT
        ? (options?.timeoutSeconds ?? WEBTRANSPORT_CONNECT_TIMEOUT_SECONDS)
        : options?.timeoutSeconds;

    return new Promise<void>((resolve, reject) => {
      let socket: IrcSocketLike;
      try {
        if (candidate.kind === TRANSPORT_WEBTRANSPORT) socket = new WebTransportSocket(candidate);
        else {
          const webSocket = new WebSocket(candidate.url) as WebSocket & { transportKind?: TransportKind };
          webSocket.transportKind = TRANSPORT_WEBSOCKET;
          if (webSocket.binaryType !== 'arraybuffer') webSocket.binaryType = 'arraybuffer';
          socket = webSocket;
        }
      } catch (error) {
        reject(error);
        return;
      }

      const previousSocket = this.socket;
      this.socket = socket;
      this.messageBuffer = '';
      previousSocket?.close();

      let completed = false;
      let timeoutHandle: ReturnType<typeof setTimeout> | undefined;
      const isCurrentSocket = () => this.socket === socket;
      const cleanupInitialListeners = (): void => {
        socket.removeEventListener('open', handleOpen);
        socket.removeEventListener('error', handleInitialError);
        socket.removeEventListener('close', handleInitialClose);
        if (timeoutHandle !== undefined) clearTimeout(timeoutHandle);
        timeoutHandle = undefined;
      };
      const fail = (error: Error): void => {
        if (completed) return;
        completed = true;
        cleanupInitialListeners();
        socket.removeEventListener('message', handleActiveMessage);
        socket.close();
        reject(error);
      };
      const connectError = (message: string): Error =>
        options?.cancelToken?.isCancelled()
          ? new OperationCanceledError(options.cancelToken)
          : new IrcConnection.ConnectError(message);
      const handleInitialError = (): void => {
        fail(connectError(`Connection to "${publicCandidateUrl}" failed via ${candidate.kind}`));
      };
      const handleInitialClose = (event: Event | MessageEvent | CloseEvent): void => {
        if (isCurrentSocket()) this.recordCloseDiagnostics(event as CloseEvent);
        fail(connectError(`Connection to "${publicCandidateUrl}" closed before open via ${candidate.kind}`));
      };
      const handleActiveError = (event: Event | MessageEvent | CloseEvent): void => {
        if (isCurrentSocket()) this.handleError(event as Event);
      };
      const handleActiveClose = (event: Event | MessageEvent | CloseEvent): void => {
        if (isCurrentSocket()) this.handleClose(event as CloseEvent);
      };
      const handleActiveMessage = (event: Event | MessageEvent | CloseEvent): void => {
        if (!isCurrentSocket()) return;
        const data = (event as MessageEvent).data;
        if (data instanceof ArrayBuffer) this.handleMessage(new Uint8Array(data));
        else this.handleMessage(data);
      };
      const handleOpen = (): void => {
        if (completed) return;
        if (!isCurrentSocket() || generation !== this.connectGeneration) {
          fail(new IrcConnection.ConnectError('Connection was superseded before opening'));
          return;
        }
        if (options?.cancelToken?.isCancelled()) {
          fail(new OperationCanceledError(options.cancelToken));
          return;
        }
        cleanupInitialListeners();
        socket.addEventListener('error', handleActiveError);
        socket.addEventListener('close', handleActiveClose);
        try {
          this.handleOpen();
          completed = true;
          resolve();
        } catch (error) {
          fail(error instanceof Error ? error : new Error(String(error)));
        }
      };

      socket.addEventListener('open', handleOpen);
      socket.addEventListener('error', handleInitialError);
      socket.addEventListener('close', handleInitialClose);
      socket.addEventListener('message', handleActiveMessage);
      if (timeoutSeconds) {
        timeoutHandle = setTimeout(() => {
          fail(connectError(`Connection to "${publicCandidateUrl}" timed out via ${candidate.kind}`));
        }, 1000 * timeoutSeconds);
      }
      const cancelToken = options?.cancelToken;
      cancelToken?.register(() => {
        if (!completed) fail(new OperationCanceledError(cancelToken));
      });
      if (!completed && socket instanceof WebTransportSocket) {
        socket.connect().catch(handleInitialError);
      }
    });
  }

  handleOpen(): void {
    var e = this.socket?.transportKind ?? TRANSPORT_WEBSOCKET,
      t = this.socket?.url ? stripProtocolCorrelation(this.socket.url) : '';
    (this.logger.info('Connection open to ' + t + ' via ' + e),
      this.options.onTransportOpen?.({
        kind: e,
        url: t,
      }));
  }

  handleError(event: Event): void {
    this.logger.error('Connection error', event);
    this._onError.dispatch(this, event);
  }

  handleClose(event: CloseEvent): void {
    this.recordCloseDiagnostics(event);
    this.logger.info(`Connection closed (${this.socket?.url ? stripProtocolCorrelation(this.socket.url) : ''})`, event);
    this._onClose.dispatch(this, event);
  }

  private recordCloseDiagnostics(event: CloseEvent): void {
    this.lastClose = {
      closeCode: event.code,
      closeReason: event.reason,
      closeWasClean: event.wasClean,
    };
  }

  handleMessage(message: RawMessage): void {
    this.recordProtocolTrace('receive', message);
    if (typeof message !== 'string') {
      if (message[0] === this.options.binaryRplPrefix) {
        this._onMessage.dispatch(this, message.slice(1));
        return;
      }
      message = uint8ArrayToBinaryString(message);
    }

    if (this.logger.enabledFor(AppLogger.DEBUG)) {
      this.logger.debug('Got message:', formatDebugLogMessage(message, this.options.logFilter));
    }

    message = this.messageBuffer + message;
    this.messageBuffer = '';
    const lines = message.split(/\r?\n/);
    const tail = lines.pop() ?? '';
    if (tail.length) this.messageBuffer = tail;
    lines.filter((line) => !!line).forEach((line) => this._onMessage.dispatch(this, line));
  }

  private recordProtocolTrace(direction: ProtocolTraceDirection, message: RawMessage): void {
    const timestamp = Date.now();
    let entry: ProtocolTraceEntry;
    if (typeof message === 'string') {
      const filtered = this.options.logFilter?.(message) ?? message;
      const text =
        filtered.length <= MAX_PROTOCOL_TRACE_TEXT_LENGTH
          ? filtered
          : filtered.slice(0, MAX_PROTOCOL_TRACE_TEXT_LENGTH) + '... [truncated]';
      const numeric = numericReplyFromText(message, this.options.logFilter);
      entry = {
        timestamp,
        direction,
        kind: 'text',
        byteLength: new TextEncoder().encode(message).byteLength,
        ...(commandNameFromText(message) ? { command: commandNameFromText(message) } : {}),
        ...(numeric ? { numericCode: numeric.code } : {}),
        text,
      };
    } else {
      entry = {
        timestamp,
        direction,
        kind: 'binary',
        byteLength: message.byteLength,
        ...(message.length > 1 ? { numericCode: message[1] } : {}),
      };
    }
    this.protocolTrace.push(entry);
    if (this.protocolTrace.length > MAX_PROTOCOL_TRACE_ENTRIES) {
      this.protocolTrace.splice(0, this.protocolTrace.length - MAX_PROTOCOL_TRACE_ENTRIES);
    }
  }

  async sendCommand(command: string, options: SendCommandOptions): Promise<IrcCommandReply[]> {
    if (options.replyStartCode && !options.replyEndCode) {
      throw new Error('Invalid argument. Expected a reply end code, but got only a start code.');
    }

    const bodyReplies: IrcCommandReply[] = [];
    const expectedReplyCodes = [
      ...matcherCodes(options.replyCodes),
      ...(options.replyStartCode === undefined ? [] : [options.replyStartCode]),
      ...(options.replyBodyCodes ?? []),
      ...(options.replyEndCode === undefined ? [] : [options.replyEndCode]),
    ].filter((code, index, all) => all.indexOf(code) === index);
    return await this.sendRawCommand<IrcCommandReply[]>(
      command,
      (message, time, resolve, resetTimeout) => {
        const matchesReply = (matcher: ReplyMatcher, reply: IrcCommandReply): boolean => {
          if (typeof matcher === 'number') return reply.code === matcher;
          const [code, predicate] = matcher;
          return reply.code === code && predicate(reply);
        };

        if (typeof message !== 'string') {
          if (message[0] === this.options.binaryRplPrefix) return false;
          message = uint8ArrayToBinaryString(message);
        }

        if (options.replyRawText) {
          resolve(
            message.split(/\r?\n/).map((line) => ({
              raw: line,
              time,
            })),
          );
          return true;
        }

        return message
          .split(/\r?\n/)
          .filter((line) => !!line)
          .some((line) => {
            if (options.replyMatch) {
              if (options.replyMatch.exec(line)) {
                resolve([
                  {
                    raw: line,
                    time,
                  },
                ]);
                return true;
              }
              if (!options.replyCodes) return false;
            }

            if (!options.replyEndCode && !options.replyCodes) {
              resolve([
                {
                  raw: line,
                  time,
                },
              ]);
              return true;
            }

            const [, rawCode, ...params] = line.split(' ');
            const code = parseInt(rawCode, 10);
            const reply: IrcCommandReply = {
              raw: line,
              code,
              params,
              time,
            };

            if (options.replyEndCode) {
              if (options.replyCodes && options.replyCodes.some((matcher) => matchesReply(matcher, reply))) {
                resolve([reply]);
                return true;
              }

              if (options.replyHeartbeatCodes?.includes(code)) resetTimeout(options.heartbeatTimeout);
              if (code === options.replyStartCode || options.replyBodyCodes?.includes(code) || code === options.replyEndCode) {
                bodyReplies.push(reply);
              }
              if (code === options.replyEndCode) {
                resolve(bodyReplies);
                return true;
              }
              return false;
            }

            if (options.replyCodes === undefined) throw new Error('List of replyCodes must be specified when not using start/end codes');
            if (options.replyCodes.some((matcher) => matchesReply(matcher, reply))) {
              resolve([reply]);
              return true;
            }
            return false;
          });
      },
      options.timeout,
      {
        command: commandNameFromText(command) ?? '<text>',
        expectedReplyCodes,
      },
    );
  }

  async sendBinCommand(command: Uint8Array, options: SendBinaryCommandOptions): Promise<IrcBinaryReply> {
    const binaryRplPrefix = this.options.binaryRplPrefix;
    if (!binaryRplPrefix) throw new Error('Must configure binary message reply prefix to send binary commands');

    const binaryReqPrefix = this.options.binaryReqPrefix;
    if (!binaryReqPrefix) throw new Error('Must configure binary message request prefix to send binary commands');
    if (command[0] !== binaryReqPrefix) throw new Error('Binary command must start with the magic prefix 0x' + binaryReqPrefix.toString(16));

    return await this.sendRawCommand<IrcBinaryReply>(
      command,
      (message, time, resolve) => {
        if (typeof message === 'string' || message[0] !== binaryRplPrefix) return false;
        const code = message[1];
        if (options.replyCodes.includes(code)) {
          resolve({
            code,
            data: message.slice(2),
            time,
          });
          return true;
        }
        return false;
      },
      options.timeout,
      {
        command: 'binary-0x' + (command[1] ?? 0).toString(16),
        expectedReplyCodes: [...options.replyCodes],
      },
    );
  }

  sendRawCommand<T>(
    command: RawMessage,
    matcher: RawCommandMatcher<T>,
    timeoutSeconds?: number,
    commandDiagnostics?: { command: string; expectedReplyCodes: number[] },
  ): Promise<T> {
    const socket = this.socket;
    return new Promise<T>((resolve, reject) => {
      let timeoutHandle: ReturnType<typeof setTimeout> | undefined;
      let completed = false;
      let lastUnexpectedReply: ProtocolUnexpectedReply | undefined;
      const startedAt = Date.now();
      const cleanup = (): void => {
        socket?.removeEventListener('message', handleMessage);
        socket?.removeEventListener('close', handleClose);
        if (timeoutHandle !== undefined) clearTimeout(timeoutHandle);
        timeoutHandle = undefined;
      };
      const fail = (error: Error): void => {
        if (completed) return;
        completed = true;
        cleanup();
        reject(error);
      };
      const complete = (value: T): void => {
        if (completed) return;
        completed = true;
        cleanup();
        resolve(value);
      };
      const handleTimeout = (): void => {
        if (completed) return;
        if (socket !== this.socket) {
          fail(new IrcConnection.SocketError('Command connection was superseded'));
          return;
        }
        const label = typeof command === 'string' ? (this.options.logFilter?.(command) ?? command) : '0x' + (command[1] ?? 0).toString(16);
        const diagnostics = this.getProtocolDiagnostics();
        const details: ProtocolNoReplyDetails = {
          ...diagnostics,
          command: commandDiagnostics?.command ?? commandNameFromText(label) ?? '<unknown>',
          expectedReplyCodes: commandDiagnostics?.expectedReplyCodes ?? [],
          durationMs: Date.now() - startedAt,
          ...(lastUnexpectedReply ? { lastUnexpectedReply } : {}),
        };
        fail(new IrcConnection.NoReplyError('Timeout reached for command ' + label, details));
      };
      const resetTimeout = (nextTimeoutSeconds?: number): void => {
        if (completed) return;
        if (timeoutHandle !== undefined) clearTimeout(timeoutHandle);
        timeoutHandle = undefined;
        if (nextTimeoutSeconds !== undefined && Number.isFinite(nextTimeoutSeconds)) {
          timeoutHandle = setTimeout(handleTimeout, 1000 * (nextTimeoutSeconds ?? timeoutSeconds ?? this.timeout));
        }
      };
      const handleClose = async (): Promise<void> => {
        if (!completed) {
          await sleep(10);
          if (!completed) fail(new IrcConnection.SocketError('Connection was closed prematurely'));
        }
      };
      const handleMessage: SocketListener = (event): void => {
        if (completed) return;
        if (socket !== this.socket) {
          fail(new IrcConnection.SocketError('Command connection was superseded'));
          return;
        }
        if (!isMessageEventLike(event)) return;
        const now = Date.now();
        const message = event.data instanceof ArrayBuffer ? new Uint8Array(event.data) : event.data;
        if (typeof message === 'string') {
          const reply = numericReplyFromText(message, this.options.logFilter);
          if (reply && !commandDiagnostics?.expectedReplyCodes.includes(reply.code)) lastUnexpectedReply = reply;
        }
        if (matcher(message, now, complete, resetTimeout)) {
          socket?.removeEventListener('message', handleMessage);
          socket?.removeEventListener('close', handleClose);
        }
      };

      if (socket && socket.readyState === SOCKET_OPEN) {
        timeoutHandle = setTimeout(handleTimeout, 1000 * (timeoutSeconds ?? this.timeout));
        socket.addEventListener('message', handleMessage);
        socket.addEventListener('close', handleClose);
        try {
          this.sendMessage(command);
        } catch (e) {
          fail(e instanceof Error ? e : new Error(String(e)));
        }
      } else {
        fail(
          new IrcConnection.SocketError(
            'Send command failed. Socket is not open.' + (socket ? ` (readyState = ${socket.readyState})` : ''),
          ),
        );
      }
    }).then((value) => {
      if (socket !== this.socket) throw new IrcConnection.SocketError('Command connection was superseded');
      return value;
    });
  }

  sendMessage(message: RawMessage): void {
    if (!this.socket || this.socket.readyState !== SOCKET_OPEN) {
      throw new IrcConnection.SocketError('Socket is not open' + (this.socket ? ` (readyState = ${this.socket.readyState})` : ''));
    }

    if (this.logger.enabledFor(AppLogger.DEBUG)) {
      this.logger.debug('Sent message:', formatDebugLogMessage(message, this.options.logFilter));
    }

    this.recordProtocolTrace('send', message);

    if (typeof message === 'string') message += '\r\n';
    const payload = this.options.mode === 'binary' && typeof message === 'string' ? binaryStringToUint8Array(message) : message;
    this.socket.send(payload);
  }

  async ping(timeout?: number): Promise<number> {
    const startedAt = Date.now();
    const reply = await this.sendCommand('ping :' + startedAt, {
      replyMatch: new RegExp('^:[^ ]+ PONG [^ :]+ :' + startedAt, 'i'),
      timeout,
    });
    return reply[0].time - startedAt;
  }

  close(options?: { closeCode?: number; reason?: string }): void {
    this.connectGeneration++;
    const socket = this.socket;
    if (!socket) return;
    if (options?.closeCode) socket.close(options.closeCode, options.reason);
    else socket.close();
  }

  isOpen(): boolean {
    return !!this.socket && this.socket.readyState === SOCKET_OPEN;
  }
}

export namespace IrcConnection {
  export class NoReplyError extends Error {
    constructor(message: string, readonly details: ProtocolNoReplyDetails) {
      super(message);
      this.name = 'NoReplyError';
    }
  }
  export class SocketError extends Error {}
  export class ConnectError extends Error {}
  export class NotAuthenticatedError extends Error {}

  export function isConnectionUnavailableError(
    error: unknown,
  ): error is ConnectError | SocketError | NoReplyError | NotAuthenticatedError {
    return (
      error instanceof ConnectError ||
      error instanceof SocketError ||
      error instanceof NoReplyError ||
      error instanceof NotAuthenticatedError
    );
  }
}
