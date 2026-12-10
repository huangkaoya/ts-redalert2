import type { CancellationToken } from '@puzzl/core/lib/async/cancellation';
import * as EventModule from '../util/event';
import type { EventLike } from '../util/event';
import * as ResourceLoaderModule from '../engine/ResourceLoader';
import type { WolConfig } from './WolConfig';
import type { ServerRegionsFile } from './ServerRegions';
import type { WolConnectOptions } from './WolConnectOptions';
import { IrcConnection, type IrcConnectOptions } from './IrcConnection';
import { WolError } from './WolError';
import { localeCodeMap } from './WolLocale';
import type { WolGameReport } from './WolGameReport';
import type { ChatMessage } from './chat/ChatMessage';

const EventDispatcher: typeof EventModule.EventDispatcher = EventModule.EventDispatcher;
const ResourceLoader: {
  new (baseUrl: string, options?: ResourceLoaderModule.ResourceLoaderOptions): {
    loadJson(url: string, cancelToken?: CancellationToken): Promise<unknown>;
  };
} = ResourceLoaderModule.ResourceLoader;

type WolConnectionLike = {
  onChatMessage: EventLike<ChatMessage>;
  onGameReport: EventLike<WolGameReport>;
  onClose: EventLike<CloseEvent>;
  getCurrentUser(): string | undefined;
  getCurrentGameChannel?(): string | undefined;
  getCurrentChannels?(): string[];
  getServerName(): string | undefined;
  connect(url: string, options?: IrcConnectOptions): Promise<void>;
  cvers(version: string, sku: number): Promise<void>;
  setLocale(locale: number): Promise<void>;
  login(user: string, pass: string, onQueueUpdate?: (payload: unknown) => void): Promise<string[]>;
  isOpen(): boolean;
  ping(timeout?: number): Promise<number>;
  rejoinLastChannels(): Promise<void>;
  leaveAllChannels(): void;
  privmsg(recipients: string[], message: string): void;
  close(): void;
};

export class WolService {
  static MIN_RECONNECT_MILLIS = 5000;
  static MAX_RECONNECT_MILLIS = 60000;
  static KEEPALIVE_INTERVAL_MILLIS = 30000;
  static KEEPALIVE_TIMEOUT_MILLIS = 10000;

  private ignoreLastWolClose = false;
  private _onWolConnectionLost = new EventDispatcher<CloseEvent>();
  private _onLoginStateChange = new EventDispatcher<{ user?: string }>();
  private autoReconnect = false;
  private pendingReconnect = false;
  private reconnectTimeout?: ReturnType<typeof setTimeout>;
  private keepaliveInterval?: ReturnType<typeof setInterval>;
  private keepaliveInProgress = false;
  private connectionGeneration = 0;
  private connectOpts?: WolConnectOptions;
  private lastGameReport?: WolGameReport;

  get onWolConnectionLost(): EventLike<CloseEvent> {
    return this._onWolConnectionLost.asEvent();
  }

  get onLoginStateChange(): EventLike<{ user?: string }> {
    return this._onLoginStateChange.asEvent();
  }

  private onWolClose = (event: CloseEvent): void => {
    this.connectionGeneration++;
    this.stopKeepalive();
    if (this.connectOpts && !this.ignoreLastWolClose) {
      if (this.autoReconnect && !this.pendingReconnect) {
        this.reconnectTimeout = setTimeout(() => this.tryReconnect(WolService.MIN_RECONNECT_MILLIS), 0);
      }
      this._onWolConnectionLost.dispatch(this, event);
    }
    this._onLoginStateChange.dispatch(this, {
      user: void 0,
    });
    this.ignoreLastWolClose = false;
  };

  private onGameReport = (gameReport: WolGameReport): void => {
    this.lastGameReport = gameReport;
  };

  constructor(
    private wolConfig: WolConfig,
    private wolCon: WolConnectionLike,
    private clientVersion: string,
    private clientLocale?: string,
  ) {}

  init(): void {
    this.wolCon.onGameReport.subscribe(this.onGameReport);
    this.wolCon.onClose.subscribe(this.onWolClose);
  }

  getConfig(): WolConfig {
    return this.wolConfig;
  }

  getConnection(): WolConnectionLike {
    return this.wolCon;
  }

  isConnected(): boolean {
    return this.wolCon.isOpen();
  }

  getCredentials(): { user: string; pass: string } | undefined {
    return this.connectOpts
      ? {
          user: this.connectOpts.user,
          pass: this.connectOpts.pass,
        }
      : undefined;
  }

  getLastGameReport(): WolGameReport | undefined {
    return this.lastGameReport;
  }

  async connectAndLogin(options: WolConnectOptions, onQueueUpdate?: (payload: unknown) => void): Promise<Array<{ text: string }>> {
    const { url, user, pass } = options;
    this.cancelReconnect();
    this.stopKeepalive();
    this.connectionGeneration++;
    if (this.wolCon.isOpen() && JSON.stringify(this.connectOpts) !== JSON.stringify(options)) this.closeWolConnection();
    this.connectOpts = options;
    this.ignoreLastWolClose = true;

    try {
      await this.wolCon.connect(url, { transports: options.transports });
      await this.wolCon.cvers(this.clientVersion, this.wolConfig.getClientSku());
      const locale = this.clientLocale ? localeCodeMap.get(this.clientLocale) : undefined;
      if (locale !== undefined) await this.wolCon.setLocale(locale);

      const messages = await this.wolCon.login(user, pass, onQueueUpdate);
      this._onLoginStateChange.dispatch(this, {
        user: this.wolCon.getCurrentUser() || user,
      });
      this.ignoreLastWolClose = false;
      this.startKeepalive();
      return messages.map((text) => ({ text }));
    } catch (e) {
      if (!(e instanceof WolError || e instanceof IrcConnection.ConnectError || e instanceof IrcConnection.SocketError)) {
        this.ignoreLastWolClose = false;
      }
      throw e;
    }
  }

  async loadServerList(url: string, cancelToken?: CancellationToken): Promise<ServerRegionsFile> {
    const loader = new ResourceLoader('', { retry: true });
    const data = await loader.loadJson(url, cancelToken);
    if (!data || typeof data !== 'object' || !Array.isArray((data as ServerRegionsFile).regions)) {
      throw new Error('Server list is missing regions');
    }
    return data as ServerRegionsFile;
  }

  async validateGameVersion(server: { gameVersion?: string }): Promise<void> {
    if (server.gameVersion && !this.matchVersions(this.clientVersion, server.gameVersion)) {
      throw new WolError(
        `Game version mismatch: client version is ${this.clientVersion}, but expected ` + server.gameVersion,
        WolError.Code.OutdatedClient,
      );
    }
  }

  matchVersions(clientVersion: string, serverVersion: string): boolean {
    const [clientMajor, clientMinor, clientPatch] = clientVersion.split('.');
    const [serverMajor, serverMinor, serverPatch] = serverVersion.split('.');
    return clientMajor === serverMajor && clientMinor === serverMinor && Number(clientPatch.split('-')[0]) >= Number(serverPatch);
  }

  async tryReconnect(delayMillis: number): Promise<void> {
    if (this.connectOpts && !this.pendingReconnect) {
      try {
        this.pendingReconnect = true;
        await this.connectAndLogin(this.connectOpts);
        await this.wolCon.rejoinLastChannels();
      } catch (e) {
        if (e instanceof WolError) console.error('Failed to reconnect to WoL service', e);
        else {
          const nextDelayMillis = Math.min(WolService.MAX_RECONNECT_MILLIS, 2 * delayMillis);
          this.reconnectTimeout = setTimeout(() => this.tryReconnect(nextDelayMillis), delayMillis);
        }
      } finally {
        this.pendingReconnect = false;
      }
    }
  }

  setAutoReconnect(autoReconnect: boolean): void {
    if (autoReconnect !== this.autoReconnect) {
      this.autoReconnect = autoReconnect;
      if (!autoReconnect) this.cancelReconnect();
    }
  }

  private startKeepalive(): void {
    this.stopKeepalive();
    this.keepaliveInterval = setInterval(() => {
      void this.checkConnectionLiveness();
    }, WolService.KEEPALIVE_INTERVAL_MILLIS);
  }

  private stopKeepalive(): void {
    if (this.keepaliveInterval !== undefined) {
      clearInterval(this.keepaliveInterval);
      this.keepaliveInterval = undefined;
    }
  }

  private async checkConnectionLiveness(): Promise<void> {
    if (this.pendingReconnect || this.keepaliveInProgress || !this.wolCon.isOpen()) return;

    const generation = this.connectionGeneration;
    this.keepaliveInProgress = true;
    try {
      await this.wolCon.ping(WolService.KEEPALIVE_TIMEOUT_MILLIS);
    } catch (error) {
      if (generation === this.connectionGeneration && this.wolCon.isOpen()) {
        console.error('WOL liveness check failed; closing the connection', error);
        this.stopKeepalive();
        this.wolCon.close();
      }
    } finally {
      this.keepaliveInProgress = false;
    }
  }

  closeWolConnection(): void {
    this.cancelReconnect();
    this.stopKeepalive();
    if (this.wolCon.isOpen()) {
      this.connectOpts = undefined;
      this.ignoreLastWolClose = true;
      this.wolCon.leaveAllChannels();
      this.wolCon.close();
    }
    this._onLoginStateChange.dispatch(this, {
      user: void 0,
    });
  }

  dispose(): void {
    this.cancelReconnect();
    this.stopKeepalive();
    this.wolCon.onGameReport.unsubscribe(this.onGameReport);
    this.wolCon.onClose.unsubscribe(this.onWolClose);
  }

  cancelReconnect(): void {
    if (this.pendingReconnect) this.wolCon.close();
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = undefined;
    }
  }
}
