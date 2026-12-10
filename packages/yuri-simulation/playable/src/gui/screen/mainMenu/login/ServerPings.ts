import type { CancellationToken } from '@puzzl/core/lib/async/cancellation';
import { ServerRegions, type ServerRegion } from '../../../../network/ServerRegions';
import { WolConnection } from '../../../../network/WolConnection';
import { OperationCanceledError } from '@puzzl/core/lib/async/cancellation';

type WolLogger = Parameters<typeof WolConnection.factory>[0];

let __export_ServerPings: typeof o;
class o {
  static CONNECT_TIMEOUT: number;

  regions: ServerRegions;
  wolLogger: WolLogger;
  pings: Map<ServerRegion, number | undefined>;

  constructor(e: ServerRegions, t: WolLogger) {
    ((this.regions = e), (this.wolLogger = t), (this.pings = new Map()));
  }
  async update(r?: () => void, s?: CancellationToken): Promise<void> {
    await Promise.all(
      this.regions
        .getAll()
        .filter((e) => e.available)
        .map(async (t) => {
          let i = WolConnection.factory(this.wolLogger);
          try {
            await i.connect(t.wolUrl, {
              transports: t.wolTransports,
              timeoutSeconds: o.CONNECT_TIMEOUT,
              cancelToken: s,
            });
          } catch (e) {
            return (
              e instanceof OperationCanceledError || (console.error(e), i.close(), this.pings.set(t, void 0)),
              void r?.()
            );
          }
          let e: number | undefined;
          try {
            e = await i.ping(5);
          } catch (e) {
            console.error(e);
          } finally {
            i.close();
          }
          s?.isCancelled() || (this.pings.set(t, e), r?.());
        }),
    );
  }
}
__export_ServerPings = o;
(o.CONNECT_TIMEOUT = 5);
export { __export_ServerPings as ServerPings };
