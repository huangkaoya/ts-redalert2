import type {
  AttackOrderGame,
  AttackOrderObject,
  AttackOrderSource,
  AttackOrderTarget,
  AttackOrderTile,
  AttackOrderWeapon,
} from './AttackOrderTypes';
import type { LocomotorType } from '../type/LocomotorType';
import type { MovementZone } from '../type/MovementZone';

/**
 * Attack-move order contracts — extend AttackOrderTypes (single global order facet).
 * Distinct from task-level {@link ../gameobject/task/move/AttackMoveTargetTaskTypes}.
 */
export type AttackMoveTile = AttackOrderTile;

export interface AttackMoveTarget extends AttackOrderTarget {
  obj: (AttackOrderObject & { isTechno(): boolean }) | undefined;
}

export interface AttackMoveTask {
  children?: AttackMoveTask[];
  constructor: Function;
  forceCancel(source: AttackMoveSource): boolean;
  isCancelling(): boolean;
  updateTarget?(tile: AttackMoveTile, bridge: boolean): void;
}

export type AttackMoveSource = AttackOrderSource & {
  moveTrait: NonNullable<AttackOrderSource['moveTrait']>;
  rules: AttackOrderSource['rules'] & {
    locomotor: LocomotorType;
    movementZone: MovementZone;
    preventAttackMove: boolean;
    speedType: unknown;
  };
  unitOrderTrait: {
    clearOrders(): void;
  };
  isInfantry(): boolean;
};

/**
 * Order-facing attack-move game.
 * Already extends {@link AttackOrderGame} → {@link MoveTaskGame}, so
 * `new AttackMoveTask(this.game, tile, …)` needs no never bridge.
 * `normalTargetingDelay` satisfies task-level {@link ../gameobject/task/move/AttackMoveTargetTaskTypes.AttackMoveGame}.
 */
export type AttackMoveGame = AttackOrderGame & {
  rules: AttackOrderGame['rules'] & {
    general: NonNullable<AttackOrderGame['rules']['general']> & {
      closeEnough: number;
      normalTargetingDelay: number;
    };
  };
};

export interface AttackMoveMap {
  terrain: {
    getPassableSpeed(tile: AttackMoveTile, speedType: unknown, infantry: boolean, onBridge: boolean): number;
  };
}
