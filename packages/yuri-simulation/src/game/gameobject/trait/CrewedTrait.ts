import { ObjectType } from '../../../engine/type/ObjectType';
import { SideType } from '../../SideType';
import type { MapTilePosition } from '../../map/TileTypes';
import { Infantry } from '../Infantry';
import { ScatterTask } from '../task/ScatterTask';
import type { ScatterTaskGame } from '../unit/ScatterPositionTypes';
import { VeteranLevel } from '../unit/VeteranLevel';
import { NotifyDestroy } from './interface/NotifyDestroy';
import { NotifySell } from './interface/NotifySell';

export type CrewedTile = MapTilePosition;

export interface CrewedOwner {
  country: { side: SideType };
  canProduceVeteran(rules: unknown): boolean;
}

export interface CrewedObject {
  owner: CrewedOwner;
  rules: { constructionYard: boolean };
  tile: CrewedTile;
  onBridge: boolean;
  isDestroyed: boolean;
  moveTrait: { isMoving(): boolean };
  crashableTrait: unknown;
  isVehicle(): boolean;
  isBuilding(): boolean;
  getFoundation(): unknown;
}

export interface CrewUnitDefinition {
  speedType: unknown;
  trainable?: boolean;
}

export interface CrewedSurvivor {
  rules: CrewUnitDefinition;
  position: { subCell: unknown };
  veteranTrait?: { setVeteranLevel(level: VeteranLevel): void };
  unitOrderTrait: { addTask(task: unknown): void };
  isInfantry(): boolean;
}

export interface CrewedGame extends ScatterTaskGame {
  rules: {
    general: {
      crew: {
        alliedSurvivorDivisor: number;
        alliedCrew: string;
        sovietSurvivorDivisor: number;
        sovietCrew: string;
        thirdSurvivorDivisor: number;
        thirdCrew: string;
      };
      engineer: string;
    };
    getObject(name: string, objectType: ObjectType.Infantry): CrewUnitDefinition;
  };
  sellTrait: { computeRefundValue(object: CrewedObject): number };
  map: ScatterTaskGame['map'] & {
    tiles: { getInRectangle(tile: CrewedTile, foundation: unknown): CrewedTile[] };
    isWithinBounds(tile: CrewedTile): boolean;
    terrain: ScatterTaskGame['map']['terrain'] & {
      getPassableSpeed(
        tile: CrewedTile,
        speedType: unknown,
        infantry: boolean,
        onBridge: boolean,
        ignored: undefined,
        includeOccupiers: boolean,
      ): number;
    };
  };
  createUnitForPlayer(definition: CrewUnitDefinition, owner: CrewedOwner): CrewedSurvivor;
  generateRandomInt(min: number, max: number): number;
  spawnObject(object: CrewedSurvivor, tile: CrewedTile): void;
}

export interface CrewedDestroyAttacker {
  obj?: CrewedObject;
  weapon?: { rules: { suicide: boolean } };
}

let __export_CrewedTrait: typeof s;
class s {
  [NotifySell.onSell](object: CrewedObject, game: CrewedGame): void {
    this.spawnSurvivors(object, game);
  }
  [NotifyDestroy.onDestroy](object: CrewedObject, game: CrewedGame, attacker: CrewedDestroyAttacker | undefined, silent: boolean): void {
    silent ||
      (attacker?.obj === object && attacker.weapon?.rules.suicide) ||
      (object.isVehicle() && object.moveTrait.isMoving()) ||
      object.crashableTrait ||
      this.spawnSurvivors(object, game);
  }
  spawnSurvivors(object: CrewedObject, game: CrewedGame): void {
    var crewRules = game.rules.general.crew,
      side = object.owner.country.side;
    let divisor: number, crew: string;
    if (side === SideType.GDI) ((divisor = crewRules.alliedSurvivorDivisor), (crew = crewRules.alliedCrew));
    else if (side === SideType.Nod) ((divisor = crewRules.sovietSurvivorDivisor), (crew = crewRules.sovietCrew));
    else {
      if (side !== SideType.ThirdSide) return;
      ((divisor = crewRules.thirdSurvivorDivisor), (crew = crewRules.thirdCrew));
    }
    let survivorCount = game.sellTrait.computeRefundValue(object) / divisor;
    ((survivorCount = 0 < survivorCount && survivorCount < 1 ? 1 : Math.floor(survivorCount)),
      (survivorCount = object.isVehicle() ? Math.min(1, survivorCount) : Math.min(5, survivorCount)));
    let survivorNames: string[] = [];
    for (let index = 0; index < survivorCount; index++) survivorNames.push(crew);
    if (0 < survivorNames.length) {
      object.rules.constructionYard && (survivorNames[survivorNames.length - 1] = game.rules.general.engineer);
      var survivorName,
        tiles = game.map.tiles.getInRectangle(object.tile, object.getFoundation()).filter((tile) => game.map.isWithinBounds(tile));
      let availableTiles = [...tiles];
      for (survivorName of survivorNames) {
        var definition = game.rules.getObject(survivorName, ObjectType.Infantry);
        if (game.map.terrain.getPassableSpeed(object.tile, definition.speedType, !0, !object.isBuilding() && object.onBridge, void 0, !0)) {
          let survivor = game.createUnitForPlayer(definition, object.owner),
            tile = availableTiles.length ? availableTiles.splice(game.generateRandomInt(0, availableTiles.length - 1), 1)[0] : void 0;
          ((tile = tile || tiles[game.generateRandomInt(0, tiles.length - 1)]),
            survivor.isInfantry() && (survivor.position.subCell = Infantry.SUB_CELLS[0]),
            survivor.veteranTrait &&
              survivor.rules.trainable !== false &&
              object.owner.canProduceVeteran(survivor.rules) &&
              survivor.veteranTrait.setVeteranLevel(VeteranLevel.Veteran),
            game.spawnObject(survivor, tile),
            object.isBuilding() &&
              survivor.unitOrderTrait.addTask(
                new ScatterTask(game, void 0, {
                  ignoredBlockers: object.isDestroyed ? void 0 : [object],
                }),
              ));
        }
      }
    }
  }
}
__export_CrewedTrait = s;
export { __export_CrewedTrait as CrewedTrait };
