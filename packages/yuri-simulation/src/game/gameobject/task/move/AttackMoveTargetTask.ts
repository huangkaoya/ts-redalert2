import * as AttackTaskModule from '../AttackTask';
import * as MoveTraitModule from '../../trait/MoveTrait';
import type {
  AttackMoveGame,
  AttackMoveSource,
  AttackMoveTarget,
  AttackMoveWeapon,
} from './AttackMoveTargetTaskTypes';

// AttackTask ↔ AttackMoveTargetTask cycle: lazy namespace read; typed export const needs no castBridge.
const AttackTask = AttackTaskModule.AttackTask;
const MoveState = MoveTraitModule.MoveState;

class AttackMoveTargetTaskImpl extends AttackTask {
  declare game: AttackMoveGame;
  initialTarget: AttackMoveTarget;
  initialWeapon: AttackMoveWeapon;
  requestedTarget: AttackMoveTarget;
  attackPerformed: boolean;
  passedFirstWaypoint: boolean;
  internalTargetUpdateRequested: boolean;
  scanCooldownTicks: number;
  lastScanTile?: unknown;

  constructor(game: AttackMoveGame, target: AttackMoveTarget, weapon: AttackMoveWeapon) {
    super(game, target, weapon);
    this.isAttackMove = true;
    this.attackPerformed = false;
    this.passedFirstWaypoint = false;
    this.internalTargetUpdateRequested = false;
    this.scanCooldownTicks = 0;
    if (!target.obj?.isTechno()) throw new Error('Target must be a techno object');
    this.initialTarget = target;
    this.initialWeapon = weapon;
    this.requestedTarget = target;
  }

  duplicate(): AttackMoveTargetTaskImpl {
    return new AttackMoveTargetTaskImpl(this.game, this.initialTarget, this.initialWeapon);
  }

  requestTargetUpdate(target: AttackMoveTarget, weapon?: AttackMoveWeapon): void {
    if (this.internalTargetUpdateRequested) {
      this.requestedTarget = target;
      this.internalTargetUpdateRequested = false;
    } else {
      if (this.requestedTarget === this.initialTarget) this.requestedTarget = target;
      else this.attackPerformed = true;
      this.initialTarget = target;
    }
    super.requestTargetUpdate(target, weapon);
  }

  onTargetChange(source: AttackMoveSource): void {
    super.onTargetChange(source);
    const target = source.attackTrait.currentTarget;
    if (
      target &&
      target.obj !== this.initialTarget.obj &&
      target.obj !== this.requestedTarget.obj
    ) {
      if (this.requestedTarget === this.initialTarget) this.requestedTarget = target;
      this.initialTarget = target;
    }
  }

  onTick(source: AttackMoveSource): boolean {
    if (source.moveTrait.moveState === MoveState.Moving) this.passedFirstWaypoint = true;
    this.scanCooldownTicks = Math.max(0, this.scanCooldownTicks - 1);
    const attackTrait = source.attackTrait;

    if (
      attackTrait &&
      !attackTrait.isDisabled() &&
      !this.isCancelling() &&
      (this.requestedTarget === this.initialTarget || this.attackPerformed)
    ) {
      if (!(source.moveTrait.isIdle() || (source.tile === this.lastScanTile && this.scanCooldownTicks))) {
        this.lastScanTile = source.tile;
        this.scanCooldownTicks = this.game.rules.general.normalTargetingDelay;
        const weapon = attackTrait.selectDefaultWeapon?.(source);
        if (weapon && (this.passedFirstWaypoint || !weapon.getCooldownTicks())) {
          const scan = attackTrait.scanForTarget?.(source, weapon, this.game);
          if (scan?.target) {
            const { target, weapon: scannedWeapon } = scan;
            if (!scannedWeapon!.getCooldownTicks()) {
              this.options.holdGround = true;
              this.options.passive = true;
              this.setWeapon(scannedWeapon!);
              const nextTarget = this.game.createTarget(target, target.tile);
              this.internalTargetUpdateRequested = true;
              this.requestTargetUpdate(nextTarget);
              this.attackPerformed = false;
              return false;
            }
          }
        }
      }
      if (this.attackPerformed) {
        if (!source.isSpawned) {
          if (!this.forceCancel(source)) throw new Error('Force cancel failed');
          return true;
        }
        this.attackPerformed = false;
        this.passedFirstWaypoint = false;
        this.options.holdGround = false;
        this.options.passive = false;
        this.setWeapon(this.initialWeapon);
        this.internalTargetUpdateRequested = true;
        this.requestTargetUpdate(this.initialTarget);
      }
    }

    const completed = super.onTick(source);
    return completed && this.requestedTarget !== this.initialTarget
      ? ((this.attackPerformed = true), this.isCancelling() || source.attackTrait.isDisabled())
      : completed;
  }
}

export const AttackMoveTargetTask: typeof AttackMoveTargetTaskImpl = AttackMoveTargetTaskImpl;
export type AttackMoveTargetTask = AttackMoveTargetTaskImpl;
