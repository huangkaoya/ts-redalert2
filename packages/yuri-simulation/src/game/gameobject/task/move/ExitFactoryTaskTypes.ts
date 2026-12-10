import type { Task } from '../system/Task';
import type { MoveTaskGame, MoveTaskOptions, MoveTaskTarget } from './MoveTaskTypes';
import type { ScatterTile } from '../../unit/ScatterPositionTypes';

/** Unique with ScatterTask excludedTiles — same {@link ScatterTile} identity. */
export type ExitTile = ScatterTile;

export interface ExitFactory extends MoveTaskTarget {
  factoryTrait?: { type: number };
  rules?: { weaponsFactory?: boolean };
  tile: ExitTile;
}

export interface ExitFactoryUnit {
  isInfantry(): boolean;
  isDestroyed?: boolean;
  isSpawned: boolean;
  isUnit(): boolean;
  onBridge?: boolean;
  moveTrait: { moveState: number };
  rules: { speedType: unknown; harvester?: boolean };
  slaveMinerTrait?: { beginHuntAfterFactory(): void };
  tile: ExitTile;
  unitOrderTrait: {
    orders?: readonly unknown[];
    addTask(task: unknown): void;
    addTaskNext(task: unknown): void;
    getCurrentTask(): ExitFactoryCurrentTask | undefined;
  };
}

export interface ExitFactoryCurrentTask {
  cancel(): void;
  constructor: Function;
  duplicate(): unknown;
}

export interface ExitRallyPoint {
  onBridge: unknown;
  tile: ExitTile;
}

export interface ExitFactoryGame extends MoveTaskGame {
  scenarioTeamRuntime?: { queueVehicleFactoryPost(unit: object): 'queued' | 'noDestination' | undefined };
  map: MoveTaskGame['map'] & {
    terrain: {
      getPassableSpeed(tile: ExitTile, speedType: unknown, infantry: boolean, onBridge: boolean): number;
    };
    tileOccupation: MoveTaskGame['map']['tileOccupation'] & {
      calculateTilesForGameObject(tile: ExitTile, factory: ExitFactory): ExitTile[];
      getGroundObjectsOnTile(tile: ExitTile): ExitFactoryUnit[];
      isTileOccupiedBy(tile: ExitTile, factory: ExitFactory): boolean;
    };
  };
  rules: { general: { closeEnough: number } };
}

export interface ExitFactoryMoveOptions extends MoveTaskOptions<ExitFactory> {
  forceWaitOnPathBlocked?: boolean;
}

export interface ExitFactoryTaskBase extends Task<ExitFactoryUnit> {
  cancellable: boolean;
  game: ExitFactoryGame;
  options: ExitFactoryMoveOptions | undefined;
  preventOpportunityFire: boolean;
  canStopAtTile(unit: ExitFactoryUnit, tile: ExitTile, onBridge: boolean | undefined): boolean;
  onStart(unit: ExitFactoryUnit): void;
  onTick(unit: ExitFactoryUnit): boolean;
  updateTarget(tile: ExitTile, onBridge: boolean): void;
}
