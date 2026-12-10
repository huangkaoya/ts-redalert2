import { LightingFx, LightingFxPriority } from './LightingFx';
import type { LightingFxUpdate } from './LightingFx';

let __export_NukeLightingFx: typeof r;
class r extends LightingFx {
  initialAmbient: number | undefined;

  constructor() {
    (super(), (this.priority = LightingFxPriority.High));
  }
  update(e: number, t: number): LightingFxUpdate {
    let i = !1,
      r = !1;
    this.initialAmbient ?? (this.initialAmbient = this.mapLighting.ambient);
    let s: number | undefined,
      a = ((e - this.startTime) / 1e3) * t;
    var n: number;
    return (
      3.3 <= a
        ? ((a -= 3.3), (n = Math.min(1, a / 0.5)), (s = this.initialAmbient + 1.5 * (1 - n)), 1 === n && (r = !0))
        : a < 0.3 && ((n = a / 0.3), (s = this.initialAmbient + 1.5 * n)),
      void 0 !== s && this.mapLighting.ambient !== s && ((i = !0), (this.mapLighting.ambient = s)),
      {
        done: r,
        updated: i,
      }
    );
  }
}
__export_NukeLightingFx = r;
export { __export_NukeLightingFx as NukeLightingFx };
