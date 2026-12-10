import type { TiberiumType } from '../../../../engine/type/TiberiumType';
import type { MapTilePosition3d } from '../../../map/TileTypes';
import type { MovementZone } from '../../../type/MovementZone';
import type { HarvesterPlayer, HarvesterTile, HarvesterTrait } from '../../trait/HarvesterTrait';
import type { RangeTileOccupation } from '../../unit/RangeHelper';
import type { MoveTaskGame } from '../move/MoveTaskTypes';
import type { TaskTarget } from '../system/Task';

/**
 * Canonical GatherOre contracts.
 * Tile identity is {@link MapTilePosition3d} ∩ {@link HarvesterTile} — do not invent
 * parallel ore-tile ducks in order/trait files.
 * Extends {@link MoveTaskGame} so `new MoveTask(this.game, …)` needs no never bridge.
 */
export type OreTile = HarvesterTile & MapTilePosition3d;

export interface OreIslandMap {
  get(tile: OreTile, onBridge: boolean | undefined): unknown;
}

export interface OreTiberiumTrait {
  rules: {
    value: number;
  };
  collectBail(): TiberiumType | undefined;
  getBailCount(): number;
}

export interface OreOverlay {
  value: number;
  traits: {
    get(key: unknown): OreTiberiumTrait;
  };
  isOverlay(): boolean;
  isTiberium(): boolean;
}

export interface OreRefinery extends TaskTarget {
  tile: OreTile;
  rules: {
    refinery: boolean;
  };
  isBuilding(): boolean;
  getFoundation(): { width: number; height: number };
}

export interface OrePlayer extends HarvesterPlayer {
  buildings: Iterable<OreRefinery>;
}

export interface GatherOreMiner extends TaskTarget {
  name: string;
  tile: OreTile;
  owner: OrePlayer;
  onBridge: boolean;
  rules: {
    dock?: readonly string[];
    movementZone: MovementZone;
    speedType: unknown;
  };
  harvesterTrait: HarvesterTrait<OreTile, OrePlayer>;
  moveTrait: {
    lastMoveResult: number | undefined;
  };
  unitOrderTrait: {
    getTasks(): unknown[];
    addTask(task: unknown): void;
    addTasks(...tasks: unknown[]): void;
  };
  isVehicle(): boolean;
  isInfantry(): boolean;
}

export interface GatherOreTerrain {
  getPassableSpeed(tile: OreTile, speedType: unknown, infantry: boolean, onBridge: boolean): number;
  getIslandIdMap(speedType: unknown, infantry: boolean): OreIslandMap | undefined;
  findObstacles(position: { tile: OreTile; onBridge: undefined }, miner: GatherOreMiner): unknown[];
}

export interface GatherOreMap {
  tileOccupation: RangeTileOccupation;
  tiles: {
    getByMapCoords(rx: number, ry: number): OreTile | undefined;
  };
  mapBounds: {
    isWithinBounds(tile: OreTile): boolean;
  };
  terrain: GatherOreTerrain;
  getObjectsOnTile(tile: OreTile): Array<OreOverlay | OreRefinery>;
}

export interface GatherOreGame extends MoveTaskGame {
  map: MoveTaskGame['map'] & GatherOreMap;
  rules: {
    ai: {
      tiberiumNearScan: number;
      tiberiumFarScan: number;
    };
    general: {
      closeEnough: number;
    };
  };
  unspawnObject(object: OreOverlay): void;
}
