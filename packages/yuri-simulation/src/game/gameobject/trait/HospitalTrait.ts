import { ObjectType } from '../../../engine/type/ObjectType';
import { UnitRepairFinishEvent } from '../../event/UnitRepairFinishEvent';
import { GameSpeed } from '../../GameSpeed';
import type { MapTilePosition3d } from '../../map/TileTypes';
import { RadialTileFinder } from '../../map/tileFinder/RadialTileFinder';
import type { DirectionalTileCollection } from '../../map/tileFinder/DirectionalTileFinder';
import type { TileFinderBounds, TileFoundation } from '../../map/tileFinder/TileFinderTypes';
import { ScatterTask } from '../task/ScatterTask';
import type { ScatterTaskGame } from '../unit/ScatterPositionTypes';
import { NotifyDestroy } from './interface/NotifyDestroy';
import { NotifyTick } from './interface/NotifyTick';

export interface HospitalUnit {
  type: ObjectType;
  id: number;
  owner: unknown;
  isDestroyed: boolean;
  isCrashing: boolean;
  deathType: unknown;
  rules: { speedType: unknown };
  healthTrait: { healToFull(from: HospitalBuilding, game: HospitalGame): void };
  ammoTrait?: { ammo: number };
  unitOrderTrait: { addTask(task: unknown): void };
  isInfantry(): boolean;
}

export interface HospitalBuilding {
  tile: MapTilePosition3d;
  art: { foundation: TileFoundation };
  deathType: unknown;
  ammoTrait?: { ammo: number };
}

export interface HospitalGame extends ScatterTaskGame {
  map: ScatterTaskGame['map'] & {
    tiles: DirectionalTileCollection<MapTilePosition3d>;
    mapBounds: TileFinderBounds<MapTilePosition3d>;
    terrain: ScatterTaskGame['map']['terrain'] & {
      getPassableSpeed(tile: MapTilePosition3d, speedType: unknown, infantry: boolean, onBridge: boolean): number;
      findObstacles(position: { tile: MapTilePosition3d; onBridge: undefined }, unit: HospitalUnit): unknown[];
    };
    isWithinBounds(tile: MapTilePosition3d): boolean;
  };
  unlimboObject(unit: HospitalUnit, tile: MapTilePosition3d): void;
  destroyObject(unit: HospitalUnit, attackerInfo: { player: unknown }, force?: boolean): void;
  events: { dispatch(event: unknown): void };
}

let __export_HospitalTrait: typeof c;
class c {
  healQueue: HospitalUnit[];
  unit: HospitalUnit | undefined;
  healTicks: number | undefined;

  constructor() {
    this.healQueue = [];
  }
  addToHealQueue(unit: HospitalUnit): number {
    return (this.healQueue.push(unit), this.healQueue.length - 1);
  }
  unitIsFirstInHealQueue(unit: HospitalUnit): boolean {
    return this.healQueue[0] === unit;
  }
  removeFromHealQueue(unit: HospitalUnit): void {
    var index = this.healQueue.indexOf(unit);
    -1 !== index && this.healQueue.splice(index, 1);
  }
  startHealing(unit: HospitalUnit): void {
    if (this.unit) throw new Error(`Already busy healing unit ${ObjectType[this.unit.type]}#${this.unit.id}}`);
    ((this.unit = unit), (this.healTicks = 5 * GameSpeed.BASE_TICKS_PER_SECOND));
  }
  [NotifyTick.onTick](building: HospitalBuilding, game: HospitalGame): void {
    var repairedUnit: HospitalUnit | undefined;
    ((this.healQueue = this.healQueue.filter((unit) => !unit.isDestroyed && !unit.isCrashing)),
      this.unit &&
        void 0 !== this.healTicks &&
        (0 < this.healTicks && this.healTicks--,
        this.healTicks <= 0 &&
          ((this.healTicks = void 0),
          this.removeFromHealQueue(this.unit),
          this.unit.healthTrait.healToFull(building, game),
          building.ammoTrait && building.ammoTrait.ammo--,
          this.evacuate(this.unit, building, game),
          (repairedUnit = this.unit),
          (this.unit = void 0),
          game.events.dispatch(new UnitRepairFinishEvent(repairedUnit, building)))));
  }
  [NotifyDestroy.onDestroy](building: HospitalBuilding, game: HospitalGame, attackerInfo: { player: unknown }): void {
    this.unit && ((this.unit.deathType = building.deathType), game.destroyObject(this.unit, attackerInfo, !0), (this.unit = void 0));
  }
  evacuate(unit: HospitalUnit, building: HospitalBuilding, game: HospitalGame): void {
    let tile: MapTilePosition3d | undefined;
    var coords = {
        x: building.tile.rx,
        y: building.tile.ry + building.art.foundation.height,
      },
      initialTile = game.map.tiles.getByMapCoords(coords.x, coords.y);
    (initialTile && game.map.isWithinBounds(initialTile) && this.canEvacuateTo(initialTile, unit, building, game) && (tile = initialTile),
      (tile =
        tile ||
        new RadialTileFinder(game.map.tiles, game.map.mapBounds, building.tile, building.art.foundation, 1, 1, (candidate) =>
          this.canEvacuateTo(candidate, unit, building, game),
        ).getNextTile()),
      tile
        ? (game.unlimboObject(unit, tile), unit.unitOrderTrait.addTask(new ScatterTask(game)))
        : game.destroyObject(unit, {
            player: unit.owner,
          }));
  }
  canEvacuateTo(tile: MapTilePosition3d, unit: HospitalUnit, building: HospitalBuilding, game: HospitalGame): boolean {
    return (
      0 < game.map.terrain.getPassableSpeed(tile, unit.rules.speedType, unit.isInfantry(), !1) &&
      Math.abs(tile.z - building.tile.z) < 2 &&
      !game.map.terrain.findObstacles(
        {
          tile,
          onBridge: void 0,
        },
        unit,
      ).length
    );
  }
}
__export_HospitalTrait = c;
export { __export_HospitalTrait as HospitalTrait };
