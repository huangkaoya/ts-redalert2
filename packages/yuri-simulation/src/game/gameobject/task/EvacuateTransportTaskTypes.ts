import type {
  MovePositionBridge,
  MovePositionMap,
  MovePositionTile,
} from '../unit/MovePositionHelper';
import type { ScatterTaskGame } from '../unit/ScatterPositionTypes';
import type { ZoneType } from '../unit/ZoneType';
import type { SpeedType } from '../../type/SpeedType';
import type { MoveTaskGame } from './move/MoveTaskTypes';

/**
 * Evacuate-transport contracts.
 * Map/tile/bridge identity comes from {@link MovePositionHelper} — EvacMap is a MovePositionMap.
 * Extends {@link MoveTaskGame} so `new MoveTask(this.game, …)` needs no never bridge.
 * Extends {@link ScatterTaskGame} so `new ScatterTask(this.game, …)` needs no castBridge.
 */
export type EvacTile = MovePositionTile;
export type EvacBridge = MovePositionBridge;

export interface EvacNode {
  tile: EvacTile;
  onBridge: EvacBridge | undefined;
}

export interface EvacTransportedUnit {
  name: string;
  isSpawned: boolean;
  owner: unknown;
  tile: EvacTile;
  onBridge: boolean;
  zone: ZoneType;
  rules: {
    speedType: SpeedType;
  };
  position: {
    tile: EvacTile;
    tileElevation: number;
  };
  unitOrderTrait: {
    unmarkNextQueuedOrder(): void;
    addTask(task: unknown): void;
  };
  isInfantry(): boolean;
}

export interface EvacTransport {
  name: string;
  isSpawned: boolean;
  tile: EvacTile;
  onBridge: boolean;
  zone: ZoneType;
  direction: number;
  tileElevation: number;
  rules: {
    gunner: boolean;
    power?: number;
    extraPower?: number;
  };
  transportTrait?: {
    units: EvacTransportedUnit[];
  };
  /** Buildings skip TurnTask before ejecting InfantryAbsorb passengers. */
  isBuilding?(): boolean;
  owner?: {
    powerTrait?: { updateFrom(object: unknown, op: string, game: unknown): void };
  };
  warpedOutTrait?: { isActive(): boolean };
}

export interface EvacMap extends MovePositionMap<EvacTile> {
  terrain: MovePositionMap<EvacTile>['terrain'] & {
    findObstacles(
      position: { tile: EvacTile; onBridge: EvacBridge | undefined },
      unit: EvacTransportedUnit,
    ): unknown[];
  };
  getTileZone(tile: EvacTile, onBridge: boolean): ZoneType;
}

export interface EvacGame extends MoveTaskGame, ScatterTaskGame {
  map: MoveTaskGame['map'] & ScatterTaskGame['map'] & EvacMap;
  events: {
    dispatch(event: unknown): void;
  };
  destroyObject(unit: EvacTransportedUnit, context: { player: unknown }): void;
  unlimboObject(unit: EvacTransportedUnit, tile: EvacTile): void;
}

export interface EvacTarget {
  spawnNode: EvacNode;
  moveNode: EvacNode | undefined;
  dir: number;
}
