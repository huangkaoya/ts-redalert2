import { TerrainType } from '../../../engine/type/TerrainType';
import type { MapTilePosition3d } from '../../map/TileTypes';
import { RadialTileFinder } from '../../map/tileFinder/RadialTileFinder';
import type { DirectionalTileCollection } from '../../map/tileFinder/DirectionalTileFinder';
import type { TileFinderBounds } from '../../map/tileFinder/TileFinderTypes';
import { FactoryType } from '../../rules/TechnoRules';
import { MovementZone } from '../../type/MovementZone';
import { SpeedType } from '../../type/SpeedType';

export interface RallyTile extends MapTilePosition3d { terrainType: TerrainType; }
export interface RallyBridge { isHighBridge(): boolean; tileElevation?: number; }
export interface RallyUnit {
  tile: RallyTile;
  rules: { naval: boolean; movementZone: MovementZone; speedType: unknown };
  factoryTrait?: { type: number };
  getFoundation(): { width: number; height: number };
  isInfantry(): boolean;
}
export interface RallyMap {
  tiles: DirectionalTileCollection<RallyTile>;
  mapBounds: TileFinderBounds<RallyTile>;
  tileOccupation: { isTileOccupiedBy(tile: RallyTile, object: RallyUnit): boolean; getBridgeOnTile(tile: RallyTile): RallyBridge | undefined };
  terrain: {
    getPassableSpeed(tile: RallyTile, speedType: unknown, infantry: boolean, onBridge: boolean): number;
    findObstacles(position: { tile: RallyTile; onBridge: RallyBridge | undefined }, unit: RallyUnit): unknown[];
  };
  getObjectsOnTile(tile: RallyTile): Array<{ isBuilding(): boolean; isDestroyed: boolean }>;
}
export interface RallyNode { tile: RallyTile; onBridge: RallyBridge | undefined; }

let __export_RallyTrait: typeof i;
class i {
  rallyPoint: RallyTile | undefined;
  getRallyPoint(): RallyTile | undefined { return this.rallyPoint; }
  changeRallyPoint(tile: RallyTile, object: RallyUnit, game: { map: RallyMap }): void {
    var point = this.findValidRallyPoint(object, tile, game.map);
    point && (this.rallyPoint = point);
  }
  findValidRallyPoint(object: RallyUnit, tile: RallyTile, map: RallyMap): RallyTile | undefined {
    let finder = new RadialTileFinder(map.tiles, map.mapBounds, tile, { width: 1, height: 1 }, 0, 20, (candidate) =>
        (object.rules.naval || candidate.terrainType !== TerrainType.Water) && !map.tileOccupation.isTileOccupiedBy(candidate, object),
      ),
      point = finder.getNextTile();
    if (!point && object.factoryTrait?.type === FactoryType.NavalUnitType) {
      var { width, height } = object.getFoundation();
      for (let x = 0; x < width; x++)
        for (let y = 0; y < height; y++) {
          var candidate = map.tiles.getByMapCoords(object.tile.rx + x, object.tile.ry + y);
          if (!candidate) break;
          if (0 < map.terrain.getPassableSpeed(candidate, SpeedType.Float, !1, !1)) { point = candidate; break; }
        }
    }
    return point;
  }
  findRallyNodeForUnit(unit: RallyUnit, map: RallyMap): RallyNode | undefined {
    if (this.rallyPoint) {
      var tile = this.findRallyPointforUnit(unit, this.rallyPoint, map, !0);
      return { tile, onBridge: unit.rules.naval ? void 0 : map.tileOccupation.getBridgeOnTile(tile) };
    }
  }
  findRallyPointforUnit(unit: RallyUnit, tile: RallyTile, map: RallyMap, requireClearBuilding: boolean, elevation?: number): RallyTile {
    let bridge = unit.rules.naval ? void 0 : map.tileOccupation.getBridgeOnTile(tile),
      isFlyer = unit.rules.movementZone === MovementZone.Fly,
      finder = new RadialTileFinder(map.tiles, map.mapBounds, tile, { width: 1, height: 1 }, 0, 5, (candidate) => {
        var candidateBridge = !bridge || bridge.isHighBridge() ? map.tileOccupation.getBridgeOnTile(candidate) : void 0;
        return (!(isFlyer ? [] : map.terrain.findObstacles({ tile: candidate, onBridge: candidateBridge }, unit)).length &&
          (void 0 === elevation || Math.abs(elevation - (candidate.z + (candidateBridge?.tileElevation ?? 0))) < 4) &&
          (!requireClearBuilding || !map.getObjectsOnTile(candidate).find((object) => object.isBuilding() && !object.isDestroyed)) &&
          (isFlyer || 0 < map.terrain.getPassableSpeed(candidate, unit.rules.speedType, unit.isInfantry(), !!candidateBridge)));
      });
    return finder.getNextTile() ?? tile;
  }
}
__export_RallyTrait = i;
export { __export_RallyTrait as RallyTrait };
