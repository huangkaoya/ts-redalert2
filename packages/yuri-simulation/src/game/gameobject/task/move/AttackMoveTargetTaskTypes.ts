import type {
  AttackGame,
  AttackObject,
  AttackStateTrait,
  AttackTarget,
  AttackWeapon,
} from '../AttackTaskTypes';
import type { Task } from '../system/Task';

/**
 * Attack-move task contracts — built on AttackTask surfaces so
 * `class AttackMoveTargetTask extends AttackTask` needs no castBridge.
 */
export type AttackMoveTechno = AttackObject;
export type AttackMoveTarget = AttackTarget;
export type AttackMoveWeapon = AttackWeapon;
export type AttackMoveSource = AttackObject;

export type AttackMoveScanResult =
  | { target: AttackMoveTechno; weapon: AttackMoveWeapon }
  | { target?: undefined; weapon?: AttackMoveWeapon };

export interface AttackMoveAttackTrait extends AttackStateTrait {
  scanForTarget(
    source: AttackMoveSource,
    weapon: AttackMoveWeapon,
    game: AttackMoveGame,
  ): AttackMoveScanResult;
  selectDefaultWeapon(source: AttackMoveSource): AttackMoveWeapon | undefined;
}

export interface AttackMoveGame extends AttackGame {
  rules: AttackGame['rules'] & {
    general: AttackGame['rules']['general'] & { normalTargetingDelay: number };
  };
}

export interface AttackMoveTaskBase extends Task<AttackMoveSource> {
  game: AttackMoveGame;
  lastScanTile?: unknown;
  options: { holdGround?: boolean; passive?: boolean };
  requestTargetUpdate(target: AttackMoveTarget): void;
  onTargetChange(source: AttackMoveSource): void;
  onTick(source: AttackMoveSource): boolean;
  forceCancel(source: AttackMoveSource): boolean;
  setWeapon(weapon: AttackMoveWeapon): void;
}
