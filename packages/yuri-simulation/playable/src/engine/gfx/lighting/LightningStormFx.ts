import type { MapLighting } from '../../../data/map/MapLighting';
import { LightingFx } from './LightingFx';
import type { LightingFxUpdate } from './LightingFx';

export interface CloudAnimation {
  isAnimFinished(): boolean;
}

let __export_LightningStormFx: typeof r;
class r extends LightingFx {
  durationGameSeconds: number;
  ionLighting: MapLighting;
  cloudAnims: CloudAnimation[];

  constructor(e: number, t: MapLighting) {
    (super(), (this.durationGameSeconds = e), (this.ionLighting = t), (this.cloudAnims = []));
  }
  waitForCloudAnim(e: CloudAnimation): void {
    this.cloudAnims.push(e);
  }
  update(e: number, t: number): LightingFxUpdate {
    let i = !1,
      r = !1;
    return (
      e === this.startTime && (this.mapLighting.copy(this.ionLighting), (i = !0)),
      ((e - this.startTime) / 1e3) * t > this.durationGameSeconds &&
        !this.cloudAnims.some((e) => !e.isAnimFinished()) &&
        (r = !0),
      {
        done: r,
        updated: i,
      }
    );
  }
}
__export_LightningStormFx = r;
export { __export_LightningStormFx as LightningStormFx };
