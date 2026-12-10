import { SuperWeaponReadyEvent } from './event/SuperWeaponReadyEvent';
import { GameSpeed } from './GameSpeed';
import type { SuperWeaponType } from './type/SuperWeaponType';

export type SuperWeaponRulesLike = { rechargeTime?: number };
export interface SuperWeaponRuntimeRules extends SuperWeaponRulesLike {
  isPowered?: boolean;
  type?: SuperWeaponType;
  weaponType?: string;
}
export type SuperWeaponEventRuntime = { events: { dispatch(event: unknown): unknown } };

export enum SuperWeaponStatus {
  Charging,
  Paused,
  Ready,
}

let __export_SuperWeapon: typeof r;
class r<Owner = unknown, Rules extends SuperWeaponRulesLike = SuperWeaponRulesLike> {
  name: string;
  rules: Rules;
  owner: Owner;
  oneTimeOnly: boolean;
  isGift: boolean;
  rechargeTicks: number;
  private rechargeTimeOverride = -1;
  private isReady = false;
  private isHeld = false;
  private chargeTimerRunning = true;
  chargeTicks: number;

  get status(): SuperWeaponStatus {
    if (this.isHeld) return SuperWeaponStatus.Paused;
    return this.isReady ? SuperWeaponStatus.Ready : SuperWeaponStatus.Charging;
  }

  set status(status: SuperWeaponStatus) {
    if (status === SuperWeaponStatus.Paused) {
      this.pauseTimer();
      return;
    }
    this.isHeld = false;
    this.isReady = status === SuperWeaponStatus.Ready;
    this.chargeTimerRunning = true;
  }

  get fullRechargeTicks(): number {
    return this.rechargeTimeOverride === -1 ? this.rechargeTicks : this.rechargeTimeOverride;
  }

  setRechargeTimeOverride(frames: number): void {
    this.rechargeTimeOverride = frames;
  }

  setChargePercentage(percentage: number): void {
    if (!Number.isInteger(percentage) || percentage < 0 || percentage > 100) return;
    // SuperClass::SetPercentage (0x006CC1E0) multiplies by the original
    // float32 0.01 and truncates the elapsed charge before subtracting it.
    const recharge = BigInt(Math.trunc(this.fullRechargeTicks));
    const elapsed = BigInt(percentage) * recharge * 5_368_709n / 536_870_912n;
    const remaining = Number(recharge - elapsed);
    this.chargeTicks = Math.max(0, remaining);
    this.isReady ||= remaining === 0;
    this.chargeTimerRunning = true;
  }

  constructor(name: string, rules: Rules, owner: Owner, oneTimeOnly = !1) {
    ((this.name = name),
      (this.rules = rules),
      (this.owner = owner),
      (this.oneTimeOnly = oneTimeOnly),
      (this.isGift = !1),
      (this.rechargeTicks = 60 * rules.rechargeTime! * GameSpeed.BASE_TICKS_PER_SECOND),
      (this.isReady = oneTimeOnly),
      (this.chargeTicks = oneTimeOnly ? 0 : this.rechargeTicks));
  }
  update(game: SuperWeaponEventRuntime): void {
    if (!this.chargeTimerRunning) return;
    if (this.chargeTicks > 0) this.chargeTicks--;
    if (!this.isHeld && !this.isReady && this.chargeTicks === 0) {
      this.isReady = true;
      game.events.dispatch(new SuperWeaponReadyEvent(this));
    }
  }
  pauseTimer(): void {
    if (this.isHeld) return;
    this.isHeld = true;
    this.chargeTimerRunning = false;
  }
  resumeTimer(): void {
    if (!this.isHeld && this.chargeTicks === 0) this.isReady = true;
    this.isHeld = false;
    this.chargeTimerRunning = true;
  }
  resetTimer(): void {
    this.chargeTicks = Math.max(0, this.fullRechargeTicks);
    this.isReady = false;
  }
  getTimerSeconds(): number {
    return this.chargeTicks / GameSpeed.BASE_TICKS_PER_SECOND;
  }
  getChargeProgress(): number {
    const total = this.fullRechargeTicks;
    return total > 0 ? Math.max(0, 1 - this.chargeTicks / total) : Number(this.chargeTicks <= 0);
  }
}
__export_SuperWeapon = r;
export type SuperWeapon<Owner = unknown, Rules extends SuperWeaponRulesLike = SuperWeaponRulesLike> = r<Owner, Rules>;
export { __export_SuperWeapon as SuperWeapon };
