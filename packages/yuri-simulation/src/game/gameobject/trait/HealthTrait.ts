import { clamp } from '../../../util/math';
import { InflictDamageEvent } from '../../event/InflictDamageEvent';
import { HealthChangeEvent } from '../../event/HealthChangeEvent';
import type { TickRuntime } from '../../GameTimeTypes';
import { NotifyHealthChange as NotifyGlobalHealthChange } from '../../trait/interface/NotifyHealthChange';
import { HealthLevel } from '../unit/HealthLevel';
import { NotifyDamage } from './interface/NotifyDamage';
import { NotifyHealthChange } from './interface/NotifyHealthChange';
import { NotifyHeal } from './interface/NotifyHeal';
import { NotifyTick } from './interface/NotifyTick';

export interface HealthTraitCollection {
  filter<T>(notification: unknown): T[];
}
export interface HealthObject {
  traits: HealthTraitCollection;
}
export interface HealthGame extends TickRuntime {
  traits: HealthTraitCollection;
  events: { dispatch(event: InstanceType<typeof InflictDamageEvent> | InstanceType<typeof HealthChangeEvent>): void };
  scenarioTeamRuntime?: { beforeNativeDamage?(target: object, attacker: unknown): void };
}
type HealthDamageListener = { [notification: symbol]: (object: HealthObject, game: HealthGame, damage: number, attacker: unknown) => void };
type HealthHealListener = { [notification: symbol]: ((object: HealthObject, game: HealthGame, healedHitPoints: number, healer: unknown) => void) | undefined };
type HealthChangeListener = { [notification: symbol]: (object: HealthObject, game: HealthGame, previousHealth: number) => void };

let __export_HealthTrait: typeof u;
class u {
  maxHitPoints: number;
  gameObject: HealthObject | undefined;
  conditionYellow: number;
  conditionRed: number;
  hitPoints!: number;
  projectedHitPoints: number;
  _computedHealth!: number;

  get health(): number {
    return this._computedHealth;
  }
  set health(e: number) {
    (this.setHitPoints(0 < e ? Math.max(1, Math.floor((e * this.maxHitPoints) / 100)) : 0),
      (this.projectedHitPoints = this.hitPoints));
  }
  setMapUnitHealth(authoredHealth: number): void {
    const strength = this.maxHitPoints;
    const hitPoints = Math.trunc((authoredHealth * strength) / 256);
    // UnitClass::Read_INI, AircraftClass::Read_INI and InfantryClass::Read_INI.
    // The map value 0 places a living mobile object with 1 HP.
    this.setHitPoints(hitPoints > strength - 3 ? strength : Math.max(1, hitPoints || 0));
    this.projectedHitPoints = this.hitPoints;
  }
  get level(): HealthLevel {
    return this.health > 100 * this.conditionYellow
      ? HealthLevel.Green
      : this.health > 100 * this.conditionRed
        ? HealthLevel.Yellow
        : HealthLevel.Red;
  }
  constructor(e: number, t: HealthObject, i: number, r: number) {
    ((this.maxHitPoints = e),
      (this.gameObject = t),
      (this.conditionYellow = i),
      (this.conditionRed = r),
      this.setHitPoints(e),
      (this.projectedHitPoints = this.hitPoints));
  }
  setHitPoints(e: number): void {
    if (e !== Math.floor(e)) throw new Error(`Value ${e} is not an integer`);
    ((this.hitPoints = clamp(e, 0, this.maxHitPoints)),
      (this._computedHealth = (this.hitPoints / this.maxHitPoints) * 100));
  }
  getHitPoints(): number {
    return this.hitPoints;
  }
  getProjectedHitPoints(): number {
    return this.projectedHitPoints;
  }
  inflictDamage(t: number, i: unknown, r: HealthGame): void {
    const e = this.hitPoints, s = this.health;
    r.scenarioTeamRuntime?.beforeNativeDamage?.(this.gameObject!, i);
    (this.applyHitPoints(e - t, r),
      e !== this.hitPoints &&
        0 < t &&
        ((this.gameObject!.traits.filter<HealthDamageListener>(NotifyDamage)).forEach((e) => {
          e[NotifyDamage.onDamage](this.gameObject!, r, t, i);
        }),
        r.events.dispatch(new InflictDamageEvent(this.gameObject!, i, t, this.health, s))));
  }
  healBy(e: number, i: unknown, r: HealthGame): void {
    if (e < 0) throw new Error("Can't heal by negative value " + e);
    if (this.hitPoints < this.maxHitPoints) {
      const s = this.hitPoints;
      (this.applyHitPoints(this.hitPoints + e, r), (this.projectedHitPoints = this.hitPoints));
      const t = this.hitPoints - s;
      (this.gameObject!.traits.filter<HealthHealListener>(NotifyHeal)).forEach((e) => {
        e[NotifyHeal.onHeal]?.(this.gameObject!, r, t, i);
      });
    }
  }
  healToFull(i: unknown, r: HealthGame): void {
    if (this.hitPoints < this.maxHitPoints) {
      const e = this.hitPoints;
      (this.applyHitPoints(this.maxHitPoints, r), (this.projectedHitPoints = this.hitPoints));
      const t = this.hitPoints - e;
      (this.gameObject!.traits.filter<HealthHealListener>(NotifyHeal)).forEach((e) => {
        e[NotifyHeal.onHeal]?.(this.gameObject!, r, t, i);
      });
    }
  }
  applyHitPoints(e: number, t: HealthGame): void {
    const i = this.health;
    (this.setHitPoints(e),
      i !== this.health &&
        ((t.traits.filter<HealthChangeListener>(NotifyGlobalHealthChange)).forEach((e) => {
          e[NotifyGlobalHealthChange.onChange](this.gameObject!, t, i);
        }),
        (this.gameObject!.traits.filter<HealthChangeListener>(NotifyHealthChange)).forEach((e) => {
          e[NotifyHealthChange.onChange](this.gameObject!, t, i);
        }),
        t.events.dispatch(new HealthChangeEvent(this.gameObject!, this.health, i))));
  }
  projectDamage(e: number): void {
    if (e < 0) throw new Error('Projected damage must be positive');
    this.projectedHitPoints = Math.max(-30, this.projectedHitPoints - e);
  }
  [NotifyTick.onTick](_e: HealthObject, t: TickRuntime): void {
    t.currentTick % 4 == 0 && (this.projectedHitPoints = Math.min(this.projectedHitPoints + 1, this.hitPoints));
  }
  getHash(): number {
    return this.hitPoints;
  }
  debugGetState(): { hitPoints: number } {
    return { hitPoints: this.hitPoints };
  }
  dispose(): void {
    this.gameObject = void 0;
  }
}
__export_HealthTrait = u;
export { __export_HealthTrait as HealthTrait };
