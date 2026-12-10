import {
  registerWebTransportCertificateHashes,
  type IrcTransportCandidate,
  type IrcTransportCertificateHash,
} from './IrcConnection';
import * as EventModule from '../util/event';
import type { EventLike } from '../util/event';

export type ServerRegionJson = {
  id: string;
  label: string;
  available?: boolean;
  gameVersion?: string;
  wolUrl: string;
  webTransportWolUrl?: string;
  webTransportCertSha256?: string;
  apiRegUrl: string;
  clientIncidentUrl?: string;
  wladderUrl?: string;
  wgameresUrl?: string;
  mapTransferUrl?: string;
  leaderboardUrl?: string;
};

export type ServerRegionsFile = {
  regions: ServerRegionJson[];
};

const EventDispatcher: typeof EventModule.EventDispatcher = EventModule.EventDispatcher;

export type ServerRegion = {
  id: string;
  label: string;
  available: boolean;
  gameVersion?: string;
  wolUrl: string;
  apiRegUrl: string;
  wladderUrl?: string;
  wgameresUrl?: string;
  mapTransferUrl?: string;
  leaderboardUrl?: string;
  clientIncidentUrl?: string;
  wolTransports?: IrcTransportCandidate[];
};

export class ServerRegions {
  regions = new Map<string, ServerRegion>();
  selectedRegion?: ServerRegion;
  private _onSelectedRegionChange = new EventDispatcher<ServerRegion | undefined>();

  get onSelectedRegionChange(): EventLike<ServerRegion | undefined> {
    return this._onSelectedRegionChange.asEvent();
  }

  load(file: ServerRegionsFile) {
    this.regions.clear();
    if (!file || !Array.isArray(file.regions)) throw new Error('Server list is missing regions');

    for (const region of file.regions) {
      const id = region.id?.trim();
      if (!id) throw new Error('Server region is missing id');
      const wolUrl = region.wolUrl?.trim() ?? '';
      const webTransportCertSha256 = region.webTransportCertSha256?.trim() || undefined;
      const webTransportWolUrl = region.webTransportWolUrl?.trim() || this.deriveWebTransportUrl(wolUrl, '/wol-webtransport');
      const serverCertificateHashes = this.createCertificateHashes(webTransportCertSha256);
      if (webTransportWolUrl && serverCertificateHashes) registerWebTransportCertificateHashes(webTransportWolUrl, serverCertificateHashes);

      this.regions.set(id, {
        id,
        label: region.label?.trim() ?? id,
        available: region.available !== false,
        gameVersion: this.normalizeVersion(region.gameVersion?.trim() || undefined),
        wolUrl,
        apiRegUrl: region.apiRegUrl?.trim() ?? '',
        wladderUrl: region.wladderUrl?.trim() || undefined,
        wgameresUrl: region.wgameresUrl?.trim() || undefined,
        mapTransferUrl: region.mapTransferUrl?.trim() || undefined,
        leaderboardUrl: region.leaderboardUrl?.trim() || undefined,
        clientIncidentUrl: region.clientIncidentUrl?.trim() || undefined,
        wolTransports: this.createWolTransports(wolUrl, webTransportWolUrl, serverCertificateHashes),
      });
    }
  }

  createCertificateHashes(value?: string): IrcTransportCertificateHash[] | undefined {
    return value
      ? [
          {
            algorithm: 'sha-256',
            value,
          },
        ]
      : undefined;
  }

  createWolTransports(
    wolUrl: string,
    webTransportWolUrl?: string,
    serverCertificateHashes?: IrcTransportCertificateHash[],
  ): IrcTransportCandidate[] {
    const transports: IrcTransportCandidate[] = [];
    if (webTransportWolUrl) {
      transports.push({
        kind: 'webtransport',
        url: webTransportWolUrl,
        available: true,
        reliable: true,
        datagrams: false,
        streams: true,
        serverCertificateHashes,
      });
    }
    transports.push({
      kind: 'websocket',
      url: wolUrl,
      available: true,
      reliable: true,
      datagrams: false,
      streams: true,
    });
    return transports;
  }

  deriveWebTransportUrl(url: string, path: string): string | undefined {
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== 'wss:' && parsed.protocol !== 'https:') return undefined;
      parsed.protocol = 'https:';
      parsed.pathname = path;
      parsed.search = '';
      parsed.hash = '';
      return parsed.toString();
    } catch {
      return undefined;
    }
  }

  normalizeVersion(version?: string) {
    if (version !== undefined && version.match(/^\d+\.\d+$/)) version += '.0';
    return version;
  }

  get(id: string) {
    const region = this.regions.get(id);
    if (!region) throw new Error('Unknown region id ' + id);
    return region;
  }

  has(id: string) {
    return this.regions.has(id);
  }

  isAvailable(id: string) {
    return this.regions.has(id) && this.get(id).available;
  }

  getAll() {
    return [...this.regions.values()];
  }

  getFirstAvailable() {
    return this.getAll().filter((region) => region.available)[0];
  }

  getSize() {
    return this.regions.size;
  }

  setSelectedRegion(id: string) {
    this.selectedRegion = this.get(id);
    this._onSelectedRegionChange.dispatch(this, this.selectedRegion);
  }

  getSelectedRegion() {
    if (!this.selectedRegion) throw new Error('No server region selected');
    return this.selectedRegion;
  }
}
