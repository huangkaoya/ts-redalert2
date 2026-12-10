import type { MapTilePosition3d } from '../../map/TileTypes';
import type { WarheadDetonator } from '../../WarheadTypes';
import { CollisionType } from '../unit/CollisionType';
import { NotifyDestroy } from './interface/NotifyDestroy';

export interface MissileSpawnTarget {}
export interface MissileSpawnGame {
  createTarget(bridge: undefined, tile: MapTilePosition3d): MissileSpawnTarget;
}
export interface MissileSpawnObject {
  tile: MapTilePosition3d;
  tileElevation: number;
  position: { worldPosition: unknown };
  zone: unknown;
  owner: unknown;
}
export interface MissileSpawnAttackerInfo {
  player: unknown;
  obj: unknown;
  weapon: undefined;
}
export type MissileSpawnWarhead = WarheadDetonator<
  MissileSpawnGame,
  MapTilePosition3d,
  MissileSpawnTarget,
  unknown,
  unknown,
  number,
  MissileSpawnAttackerInfo
>;

let __export_MissileSpawnTrait: typeof s;
class s {
  warhead: MissileSpawnWarhead | undefined;
  damage: number | undefined;
  launcher: unknown;
  setWarhead(e: MissileSpawnWarhead): this {
    return ((this.warhead = e), this);
  }
  setDamage(e: number): this {
    return ((this.damage = e), this);
  }
  setLauncher(e: unknown): this {
    return ((this.launcher = e), this);
  }
  [NotifyDestroy.onDestroy](e: MissileSpawnObject, t: MissileSpawnGame): void {
    this.warhead &&
      this.damage &&
      this.launcher &&
      this.warhead.detonate(
        t,
        this.damage,
        e.tile,
        e.tileElevation,
        e.position.worldPosition,
        e.zone,
        CollisionType.None,
        t.createTarget(void 0, e.tile),
        {
          player: e.owner,
          obj: this.launcher,
          weapon: void 0,
        },
      );
  }
  dispose(): void {
    this.launcher = void 0;
  }
}
__export_MissileSpawnTrait = s;
export { __export_MissileSpawnTrait as MissileSpawnTrait };
