import Stats from 'stats.js';
import type { RendererStats } from '../../../engine/gfx/RendererTypes';
import { CompositeDisposable } from '../../../util/disposable/CompositeDisposable';

interface NetStatsLockstep<Action> {
  onActionsSent: { subscribe(listener: (action: Action) => void): void };
  onActionsReceived: { subscribe(listener: (action: Action) => void): void };
}

interface NetStatsRenderer {
  getStats(): RendererStats | undefined;
}

interface NetStatsPingMonitor {
  onNewSample: {
    subscribe(listener: (sample: number) => void): void;
    unsubscribe(listener: (sample: number) => void): void;
  };
}

let __export_NetStats: typeof i;
class i<Action = unknown> {
  lockstep: NetStatsLockstep<Action>;
  player: { isObserver: boolean };
  renderer: NetStatsRenderer;
  pingMonitor: NetStatsPingMonitor;
  disposables: CompositeDisposable;

  constructor(e: NetStatsLockstep<Action>, t: { isObserver: boolean }, i: NetStatsRenderer, r: NetStatsPingMonitor) {
    ((this.lockstep = e),
      (this.player = t),
      (this.renderer = i),
      (this.pingMonitor = r),
      (this.disposables = new CompositeDisposable()));
  }
  init(): void {
    let e = this.renderer.getStats(),
      t = new Stats.Panel('ms RTT', '#ff8', '#221'),
      i = 250,
      r = (e: number) => {
        requestAnimationFrame(() => t.update(e, i));
      };
    if (
      (this.pingMonitor.onNewSample.subscribe(r),
      this.disposables.add(() => {
        this.pingMonitor.onNewSample.unsubscribe(r);
        let e = this.renderer.getStats();
        e && t.dom && e.dom.removeChild(t.dom);
      }),
      e!.addPanel(t),
      !this.player.isObserver)
    ) {
      let i = new Stats.Panel('ms LAT', '#f8f', '#212'),
        r = new Map<Action, number>();
      (this.lockstep.onActionsSent.subscribe((e) => {
        r.set(e, performance.now());
      }),
        this.lockstep.onActionsReceived.subscribe((t) => {
          if (r.has(t)) {
            let e = performance.now() - r.get(t)!;
            (r.delete(t), requestAnimationFrame(() => i.update(e, 1e3)));
          }
        }),
        e!.addPanel(i),
        this.disposables.add(() => {
          let e = this.renderer.getStats();
          e && i.dom && e.dom.removeChild(i.dom);
        }));
      }
  }
  dispose(): void {
    this.disposables.dispose();
  }
}
__export_NetStats = i;
export { __export_NetStats as NetStats };
