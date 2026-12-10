import { Coords } from '../../Coords';
import { Vector3 } from '../../math/Vector3';
import { InfDeathType } from '../infantry/InfDeathType';
import { StanceType } from '../infantry/StanceType';
import { Task } from './system/Task';
import type { MapTilePosition3d } from '../../map/TileTypes';

export interface ParadropVector {
  x: number;
  y: number;
  z: number;
}
export interface ParadropTile extends MapTilePosition3d {
  onBridgeLandType?: unknown;
}
export interface ParadropObject {
  isSpawned: boolean;
  tile: ParadropTile;
  tileElevation: number;
  position: { tileElevation: number; moveByLeptons3(vector: ParadropVector): void };
  stance: StanceType;
  infDeathType: InfDeathType;
  rules: { speedType: unknown };
  onBridge: boolean;
  moveTrait: { handleElevationChange(previousElevation: number, game: ParadropGame): void };
  isInfantry(): boolean;
}
export interface ParadropGame {
  rules: { general: { parachuteMaxFallRate: number } };
  map: {
    tileOccupation: { getBridgeOnTile(tile: ParadropTile): { tileElevation: number } };
    terrain: { getPassableSpeed(tile: ParadropTile, speedType: unknown, infantry: boolean, bridge: boolean): number };
  };
  destroyObject(object: ParadropObject, attacker: undefined, force: boolean): void;
}

let __export_ParadropTask: typeof r;
class r extends Task<ParadropObject> {
  game: ParadropGame;

  constructor(e: ParadropGame) {
    (super(), (this.game = e));
  }
  onTick(e: ParadropObject): boolean {
    const t = Math.abs(this.game.rules.general.parachuteMaxFallRate),
      i = e.tile.onBridgeLandType ? this.game.map.tileOccupation.getBridgeOnTile(e.tile).tileElevation : 0,
      r = Coords.tileHeightToWorld(i),
      s = e.tileElevation,
      a = Coords.tileHeightToWorld(s);
    return r < Math.max(r, a - t)
      ? (e.position.moveByLeptons3(new Vector3(0, -t, 0)), e.moveTrait.handleElevationChange(s, this.game), !1)
      : ((e.position.tileElevation = i),
        (e.stance = StanceType.None),
        this.game.map.terrain.getPassableSpeed(e.tile, e.rules.speedType, e.isInfantry(), e.onBridge) ||
          ((e.infDeathType = InfDeathType.None), this.game.destroyObject(e, void 0, !0)),
        !0);
  }
}
__export_ParadropTask = r;
export { __export_ParadropTask as ParadropTask };
