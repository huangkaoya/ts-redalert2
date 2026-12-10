import { ObjectType } from '../../../engine/type/ObjectType';
import { DeathType } from '../common/DeathType';
import type { MapTilePosition3d } from '../../map/TileTypes';
import { NotifyCrash } from './interface/NotifyCrash';
import { NotifyDestroy } from './interface/NotifyDestroy';

export interface DebrisMapPosition {
  x: number;
  y: number;
}
export interface DebrisSourceObject {
  isVehicle(): boolean;
  isBuilding(): boolean;
  isOverlay(): boolean;
  isCrashing: boolean;
  isSpawned: boolean;
  deathType: DeathType;
  rules: { minDebris: number; maxDebris: number; debrisTypes: string[]; debrisAnims: string[] };
  position: { getMapPosition(): DebrisMapPosition; tileElevation: number };
}
export interface SpawnedDebris {
  position: {
    moveToLeptons(position: DebrisMapPosition): void;
    tileElevation: number;
    tile: MapTilePosition3d;
  };
}
export interface DebrisAttackerInfo {
  weapon?: { warhead: { rules: { temporal: boolean } } };
}
export interface SpawnDebrisGame {
  map: { isWithinHardBounds(position: DebrisMapPosition): boolean };
  rules: {
    general: { bridgeVoxelMax: number };
    audioVisual: { metallicDebris: string[] };
    hasObject(name: string, type: ObjectType.VoxelAnim): boolean;
  };
  art: { hasObject(name: string, type: ObjectType.Animation): boolean };
  generateRandomInt(min: number, max: number): number;
  createObject(type: ObjectType.Debris, name: string): SpawnedDebris;
  spawnObject(object: SpawnedDebris, tile: MapTilePosition3d): void;
}

let __export_SpawnDebrisTrait: typeof n;
class n {
  [NotifyCrash.onCrash](e: DebrisSourceObject, t: SpawnDebrisGame): void {
    this.handleDestroy(e, t);
  }
  [NotifyDestroy.onDestroy](e: DebrisSourceObject, t: SpawnDebrisGame, i: DebrisAttackerInfo | undefined): void {
    i?.weapon?.warhead.rules.temporal ||
      e.isCrashing ||
      (e.deathType !== DeathType.Sink && e.isSpawned && this.handleDestroy(e, t));
  }
  handleDestroy(e: DebrisSourceObject, t: SpawnDebrisGame): void {
    let i: number;
    let r: number;
    (e.isVehicle() || e.isBuilding() || e.isOverlay()) &&
      ((i = e.isOverlay() ? 0 : e.rules.minDebris),
      (r = e.isOverlay() ? t.rules.general.bridgeVoxelMax : e.rules.maxDebris),
      0 < (r = t.generateRandomInt(i, r)) && this.spawnDebris(e, t, r));
  }
  spawnDebris(t: DebrisSourceObject, i: SpawnDebrisGame, r: number): void {
    const s = t.position.getMapPosition();
    if (i.map.isWithinHardBounds(s)) {
      let e = t.isOverlay() ? [] : t.isVehicle() ? t.rules.debrisTypes : t.rules.debrisAnims;
      (e.length || (e = i.rules.audioVisual.metallicDebris),
        (e = e.filter(
          (e) => i.rules.hasObject(e, ObjectType.VoxelAnim) || i.art.hasObject(e, ObjectType.Animation),
        )),
        new Array(r)
          .fill(0)
          .map(() => e[i.generateRandomInt(0, e.length - 1)])
          .map((e) => i.createObject(ObjectType.Debris, e))
          .forEach((e) => {
            (e.position.moveToLeptons(s),
              (e.position.tileElevation = t.position.tileElevation),
              i.spawnObject(e, e.position.tile));
          }));
    }
  }
}
__export_SpawnDebrisTrait = n;
export { __export_SpawnDebrisTrait as SpawnDebrisTrait };
