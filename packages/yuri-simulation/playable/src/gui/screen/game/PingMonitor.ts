import { IrcConnection } from '../../../network/IrcConnection';
import { EventDispatcher } from '../../../util/event';
import type { EventLike } from '../../../util/event';

interface PingGameTurnManager {
  getErrorState(): boolean;
}

interface PingConnection {
  isOpen(): boolean;
  ping(timeoutSeconds: number): Promise<number>;
}

interface PingSampleCollector {
  pushSample(sample: number): void;
}

let __export_PingMonitor: typeof r;
class r {
  gameTurnMgr: PingGameTurnManager;
  gservCon: PingConnection;
  avgPing: PingSampleCollector;
  pingIntervalMillis: number;
  pingTimeoutSeconds: number;
  isDisposed: boolean;
  pingTimeoutId: ReturnType<typeof setTimeout> | undefined;
  _onNewSample: EventDispatcher<number, r>;

  get onNewSample(): EventLike<number, r> {
    return this._onNewSample.asEvent();
  }

  constructor(
    gameTurnMgr: PingGameTurnManager,
    gservCon: PingConnection,
    avgPing: PingSampleCollector,
    pingIntervalMillis = 1e3,
    pingTimeoutSeconds = 5,
  ) {
    ((this.gameTurnMgr = gameTurnMgr),
      (this.gservCon = gservCon),
      (this.avgPing = avgPing),
      (this.pingIntervalMillis = pingIntervalMillis),
      (this.pingTimeoutSeconds = pingTimeoutSeconds),
      (this.isDisposed = !1),
      (this._onNewSample = new EventDispatcher()));
  }

  monitor(): void {
    ((this.isDisposed = !1),
      this.pingTimeoutId ?? (this.pingTimeoutId = setTimeout(() => this.updatePing(), this.pingIntervalMillis)));
  }

  setPingInterval(pingIntervalMillis: number): void {
    pingIntervalMillis !== this.pingIntervalMillis &&
      ((this.pingIntervalMillis = pingIntervalMillis), this.pingTimeoutId && (clearTimeout(this.pingTimeoutId), this.updatePing()));
  }

  async updatePing(): Promise<void> {
    if (((this.pingTimeoutId = void 0), !this.gameTurnMgr.getErrorState() && this.gservCon.isOpen())) {
      let ping: number;
      try {
        if (((ping = await this.gservCon.ping(this.pingTimeoutSeconds)), this.isDisposed || this.pingTimeoutId)) return;
      } catch (error) {
        (error instanceof IrcConnection.NoReplyError || console.error(error), (ping = 1e3 * this.pingTimeoutSeconds));
      }
      (this.avgPing.pushSample(ping),
        this._onNewSample.dispatch(this, ping),
        (this.pingTimeoutId = setTimeout(() => this.updatePing(), this.pingIntervalMillis)));
    }
  }

  dispose(): void {
    (this.pingTimeoutId && clearTimeout(this.pingTimeoutId),
      (this.isDisposed = !0),
      (this._onNewSample = new EventDispatcher()));
  }
}
__export_PingMonitor = r;
export { __export_PingMonitor as PingMonitor };
