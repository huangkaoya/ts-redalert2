import * as ShipSubmergeChangeEventModule from '../../event/ShipSubmergeChangeEvent';
import { GameSpeed } from '../../GameSpeed';
import { AttackState } from './AttackTrait';
import type { CloakableGame } from './CloakableTrait';
import { NotifyDamage } from './interface/NotifyDamage';
import { NotifyTick } from './interface/NotifyTick';

export interface SubmergibleObject {
  parasiteableTrait?: { isInfested(): boolean };
  attackTrait?: { attackState: number };
  cloakableTrait?: { uncloak(game: CloakableGame): void };
  moveTrait: { isMoving(): boolean };
  primaryWeapon?: { getCooldownTicks(): number };
  secondaryWeapon?: { getCooldownTicks(): number };
}
export interface SubmergibleGame extends CloakableGame {
  rules: { general: { cloakDelay: number } };
  events: CloakableGame['events'] & {
    dispatch(event: ShipSubmergeChangeEventModule.ShipSubmergeChangeEventPayload<SubmergibleObject>): void;
  };
}

const ShipSubmergeChangeEvent = ShipSubmergeChangeEventModule.ShipSubmergeChangeEvent;

let __export_SubmergibleTrait: typeof o;
class o {
  isActive: boolean;
  cooldownTicks: number | undefined;
  private surfacingTicks = 0;
  private surfacedForWeapon = false;

  constructor(private readonly cloakingSpeed = 7, private readonly cloakingStages = 9) {
    this.isActive = !1;
  }
  isSubmerged(): boolean {
    return this.isActive;
  }
  setCooldown(e: number): void {
    this.cooldownTicks = e;
  }
  prepareToFire(object: SubmergibleObject, game: SubmergibleGame): boolean {
    if (this.surfacingTicks > 0) return false;
    if (!this.isActive) return true;

    // gamemd UnitClass::FireError returns CLOAKED until the surfacing transition ends.
    this.surfacedForWeapon = true;
    this.surfacingTicks = Math.max(1, this.cloakingSpeed) * Math.max(0, this.cloakingStages - 1);
    this.emerge(object, game);
    object.cloakableTrait?.uncloak(game);
    this.cooldownTicks = this.cloakDelay(game);
    return this.surfacingTicks === 0;
  }

  private cloakDelay(game: SubmergibleGame): number {
    return Math.floor(60 * game.rules.general.cloakDelay * GameSpeed.BASE_TICKS_PER_SECOND);
  }

  [NotifyTick.onTick](e: SubmergibleObject, t: SubmergibleGame): void {
    if (this.isActive || e.parasiteableTrait?.isInfested()) return;
    if (this.surfacingTicks > 0) {
      this.surfacingTicks--;
      return;
    }

    const attackState = e.attackTrait?.attackState ?? AttackState.Idle;
    this.cooldownTicks ??= this.cloakDelay(t);
    if (!this.surfacedForWeapon && attackState !== AttackState.Idle && !e.moveTrait.isMoving()) {
      this.cooldownTicks = Math.max(this.cooldownTicks, 5 * GameSpeed.BASE_TICKS_PER_SECOND);
    }
    if (this.cooldownTicks > 0) this.cooldownTicks--;
    if (this.cooldownTicks > 0) return;

    // Native CanAutoCloak waits for rearm and a target still in firing range.
    const weaponReady = !(e.primaryWeapon?.getCooldownTicks() || e.secondaryWeapon?.getCooldownTicks());
    if (this.surfacedForWeapon && (!weaponReady || attackState >= AttackState.PrepareToFire)) return;
    this.surfacedForWeapon = false;
    this.isActive = true;
    t.events.dispatch(new ShipSubmergeChangeEvent(e));
  }
  [NotifyDamage.onDamage](e: SubmergibleObject, t: SubmergibleGame): void {
    this.emerge(e, t);
  }
  emerge(e: SubmergibleObject, t: SubmergibleGame): void {
    this.isActive &&
      ((this.isActive = !1), (this.cooldownTicks = void 0), t.events.dispatch(new ShipSubmergeChangeEvent(e)));
  }
}
__export_SubmergibleTrait = o;
export { __export_SubmergibleTrait as SubmergibleTrait };
