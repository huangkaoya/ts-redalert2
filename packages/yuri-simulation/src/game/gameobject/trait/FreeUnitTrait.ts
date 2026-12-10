import { BuildStatus } from '../BuildStatus';
import { ObjectType } from '../../../engine/type/ObjectType';
import { RadialBackFirstTileFinder } from '../../map/tileFinder/RadialBackFirstTileFinder';
import type { MapTilePosition3d } from '../../map/TileTypes';
import type { DirectionalTileCollection } from '../../map/tileFinder/DirectionalTileFinder';
import type { TileFinderBounds, TileFoundation } from '../../map/tileFinder/TileFinderTypes';
import type { CreditPlayer, NeutralPlayer } from '../../EconomyTypes';
import { NotifyBuildStatus } from './interface/NotifyBuildStatus';

export interface FreeUnitOwner extends CreditPlayer, NeutralPlayer {
  removeOwnedObject(object: FreeUnit): void;
}
export interface FreeUnitBuilding {
  buildStatus: number;
  owner: FreeUnitOwner;
  rules: { freeUnit: string };
  tile: MapTilePosition3d;
  getFoundation(): TileFoundation;
}
export interface FreeUnitDefinition {
  speedType: unknown;
}
export interface FreeUnit {
  rules: { speedType: unknown; soylent: number | undefined };
  purchaseValue: number;
  isInfantry(): boolean;
  dispose(): void;
}
export interface FreeUnitGame {
  rules: {
    hasObject(name: string, objectType: ObjectType.Vehicle | ObjectType.Infantry): boolean;
    getObject(name: string, objectType: ObjectType.Vehicle | ObjectType.Infantry): FreeUnitDefinition;
  };
  map: {
    tiles: DirectionalTileCollection<MapTilePosition3d>;
    mapBounds: TileFinderBounds<MapTilePosition3d>;
    terrain: {
      getPassableSpeed(tile: MapTilePosition3d, speedType: unknown, isInfantry: boolean, onBridge: boolean): number;
      findObstacles(position: { tile: MapTilePosition3d; onBridge: undefined }, unit: FreeUnit): unknown[];
    };
    getObjectsOnTile(tile: MapTilePosition3d): { isOverlay(): boolean }[];
  };
  createUnitForPlayer(definition: FreeUnitDefinition, owner: FreeUnitOwner): FreeUnit;
  spawnObject(object: FreeUnit, tile: MapTilePosition3d): void;
}

let __export_FreeUnitTrait: typeof s;
class s {
  [NotifyBuildStatus.onStatusChange](e: number, s: FreeUnitBuilding, a: FreeUnitGame): void {
    if (s.buildStatus === BuildStatus.Ready && e === BuildStatus.BuildUp && !s.owner.isNeutral) {
      let e: FreeUnitDefinition;
      if (a.rules.hasObject(s.rules.freeUnit, ObjectType.Vehicle))
        e = a.rules.getObject(s.rules.freeUnit, ObjectType.Vehicle);
      else {
        if (!a.rules.hasObject(s.rules.freeUnit, ObjectType.Infantry))
          return void console.warn(`Free unit "${s.rules.freeUnit}" is not a vehicle or infantry type.`);
        e = a.rules.getObject(s.rules.freeUnit, ObjectType.Infantry);
      }
      const i = a.createUnitForPlayer(e, s.owner);
      let r: MapTilePosition3d | undefined;
      const t =
        new RadialBackFirstTileFinder(a.map.tiles, a.map.mapBounds, s.tile, s.getFoundation(), 1, 1, (e) => {
          const t =
            0 < a.map.terrain.getPassableSpeed(e, i.rules.speedType, i.isInfantry(), !1) &&
            Math.abs(e.z - s.tile.z) < 2 &&
            !a.map.terrain.findObstacles(
              {
                tile: e,
                onBridge: void 0,
              },
              i,
            ).length;
          return (!r && t && (r = e), t && !a.map.getObjectsOnTile(e).find((e) => e.isOverlay()));
        }).getNextTile() ?? r;
      if (!t)
        return (
          s.owner.removeOwnedObject(i),
          i.dispose(),
          void (s.owner.credits += i.rules.soylent || i.purchaseValue)
        );
      a.spawnObject(i, t);
    }
  }
}
__export_FreeUnitTrait = s;
export { __export_FreeUnitTrait as FreeUnitTrait };
