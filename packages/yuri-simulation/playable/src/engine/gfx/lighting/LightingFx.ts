import { MapLighting } from '../../../data/map/MapLighting';

export type LightingFxUpdate = { done: boolean; updated?: boolean };

export interface LightingFxLike<Lighting> {
  priority: number;
  isRunning: boolean;
  startTime: number;
  mapLighting: Lighting;
  update(time: number, gameSpeed: number): LightingFxUpdate;
}

export enum LightingFxPriority {
  Normal,
  High,
  Dominator = 0.5,
}

let __export_LightingFx: typeof s;
class s {
  priority: LightingFxPriority;
  mapLighting: MapLighting;
  isRunning: boolean;
  startTime!: number;

  constructor() {
    ((this.priority = LightingFxPriority.Normal), (this.mapLighting = new MapLighting()), (this.isRunning = !1));
  }
  update(game: unknown, delta: unknown): LightingFxUpdate {
    return {
      done: !0,
    };
  }
}
__export_LightingFx = s;
export { __export_LightingFx as LightingFx };
