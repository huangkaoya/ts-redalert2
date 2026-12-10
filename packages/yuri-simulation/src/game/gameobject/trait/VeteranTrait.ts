import { UnitPromoteEvent } from '../../event/UnitPromoteEvent';
import { NotifyTargetDestroy } from '../../trait/interface/NotifyTargetDestroy';
import type { VeteranRules } from '../../rules/general/VeteranRules';
import { VeteranAbility } from '../unit/VeteranAbility';
import { VeteranLevel } from '../unit/VeteranLevel';
import { ArmedTrait, type ArmedGameRules, type ArmedObject, type ArmedTraitControl } from './ArmedTrait';
import { CloakableTrait, type CloakableObject } from './CloakableTrait';
import { SelfHealingTrait } from './SelfHealingTrait';
import { SensorsTrait } from './SensorsTrait';

export type ConfiguredVeteranRules = {
  [Key in 'veteranRatio' | 'veteranCombat' | 'veteranSpeed' | 'veteranSight' | 'veteranArmor' | 'veteranROF' | 'veteranCap']: NonNullable<InstanceType<typeof VeteranRules>[Key]>;
};
export interface VeteranRuleset {
  cost: number;
  dontScore: boolean;
  insignificant: boolean;
  organic: boolean;
  /** False prevents organic/crate XP while still allowing a scripted rank. */
  trainable?: boolean;
  veteranAbilities: Set<VeteranAbility>;
  eliteAbilities: Set<VeteranAbility>;
}
/** Runtime techno — satisfies {@link ArmedObject} for ArmedTrait construction. */
export interface VeteranObject extends CloakableObject, ArmedObject {
  rules: VeteranRuleset & ArmedObject['rules'];
  traits: { find(trait: unknown): unknown };
  veteranLevel: VeteranLevel;
  limboData?: { inGarrison?: boolean };
  armedTrait?: ArmedTraitControl;
  cloakableTrait?: InstanceType<typeof CloakableTrait>;
  sensorsTrait?: InstanceType<typeof SensorsTrait>;
  suppressionTrait?: { disable(): void };
  explodes: boolean;
  radarInvisible: boolean;
  c4: boolean;
  defaultToGuardArea: boolean;
  crusher: boolean;
  unitOrderTrait: { isIdle(): boolean };
  isDestroyed: boolean;
  isCrashing: boolean;
  isInfantry(): boolean;
  resetGuardModeToIdle(): void;
}
export interface VeteranTarget {
  rules: Pick<VeteranRuleset, 'cost' | 'dontScore' | 'insignificant' | 'organic'>;
  veteranLevel: VeteranLevel;
  isTechno(): boolean;
}
export interface VeteranWeapon {
  warhead: { rules: { temporal: boolean; parasite: boolean } };
}
export interface VeteranAbilityGame {
  addObjectTrait(object: VeteranObject, trait: object): void;
  rules: ArmedGameRules & { general: ArmedGameRules['general'] & { cloakDelay: number } };
}

export interface VeteranTransferSource {
  veteranLevel: VeteranLevel;
  xp: number;
}

export interface VeteranGame extends VeteranAbilityGame {
  events: { dispatch(event: InstanceType<typeof UnitPromoteEvent>): void };
  areFriendly(first: VeteranObject, second: VeteranTarget): boolean;
}

let __export_VeteranTrait: typeof h;
class h {
  gameObject: VeteranObject | undefined;
  veteranRules: ConfiguredVeteranRules;
  veteranLevel: VeteranLevel;
  xp: number;
  promotionThresh: number;

  constructor(e: VeteranObject, t: ConfiguredVeteranRules) {
    ((this.gameObject = e),
      (this.veteranRules = t),
      (this.veteranLevel = VeteranLevel.None),
      (this.xp = 0),
      (this.promotionThresh = e.rules.cost * t.veteranRatio + 1));
  }
  [NotifyTargetDestroy.onDestroy](e: VeteranObject, t: VeteranTarget, i: VeteranWeapon | undefined, r: VeteranGame): void {
    if (!this.canGainVeterancy()) return;
    (e.isDestroyed && !e.isCrashing) ||
      (t.isTechno() &&
        (t.rules.dontScore ||
          t.rules.insignificant ||
          (((i && (i.warhead.rules.temporal || (i.warhead.rules.parasite && t.rules.organic))) ||
            !r.areFriendly(e, t)) &&
            (this.veteranLevel >= this.veteranRules.veteranCap ||
              (this.gainXP(t.rules.cost * (t.veteranLevel + 1)) && this.handlePromotion(e, r))))));
  }
  setRelativeXP(e: number): void {
    this.gainXP(Math.floor(e * this.promotionThresh));
  }
  /** Apply explicit map/scenario veterancy without enabling organic or crate XP. */
  setScenarioRelativeXP(e: number): void {
    this.gainXPUnchecked(Math.floor(e * this.promotionThresh));
  }
  gainXP(e: number): boolean {
    if (!this.canGainVeterancy()) return false;
    // A limboed occupant retains its earned experience. Unit promotion effects
    // run when it returns to the map, while the building reads the raw rank.
    if (this.gameObject?.limboData?.inGarrison) {
      this.xp += e;
      return false;
    }
    return this.gainXPUnchecked(e);
  }
  private gainXPUnchecked(e: number): boolean {
    this.xp += e;
    const nextLevel = this.getExperienceRank();
    const gained = nextLevel - this.veteranLevel;
    if (!gained) return false;
    this.xp -= gained * this.promotionThresh;
    this.setVeteranLevel(nextLevel);
    return true;
  }
  /** Sample the rank including XP banked by an occupant before promotion effects. */
  getExperienceRank(): VeteranLevel {
    if (this.xp < this.promotionThresh) return this.veteranLevel;
    return Math.min(
      this.veteranLevel + Math.floor(this.xp / this.promotionThresh),
      this.veteranRules.veteranCap,
    );
  }
  /** Apply promotions earned while garrisoned (call after unlimbo). */
  flushGarrisonPromotion(game: VeteranGame): void {
    if (!this.canGainVeterancy()) return;
    const nextLevel = this.getExperienceRank();
    const gained = nextLevel - this.veteranLevel;
    if (!gained) return;
    this.xp -= gained * this.promotionThresh;
    this.setVeteranLevel(nextLevel);
    this.handlePromotion(this.gameObject!, game);
  }
  promote(e: number, t: VeteranGame): void {
    if (!this.canGainVeterancy()) return;
    const i = Math.min(this.veteranLevel + e, this.veteranRules.veteranCap);
    i - this.veteranLevel && (this.setVeteranLevel(i), this.handlePromotion(this.gameObject!, t));
  }
  canGainVeterancy(): boolean {
    return (
      this.gameObject !== undefined &&
      this.gameObject.rules.trainable !== false &&
      this.veteranLevel < VeteranLevel.Elite &&
      !this.isMaxLevel()
    );
  }
  isMaxLevel(): boolean {
    return this.veteranLevel === this.veteranRules.veteranCap;
  }
  isElite(): boolean {
    return this.veteranLevel === VeteranLevel.Elite;
  }
  setVeteranLevel(e: VeteranLevel): void {
    ((this.veteranLevel = e),
      this.veteranLevel === VeteranLevel.Elite && this.gameObject!.armedTrait?.toggleEliteWeapons(!0));
  }
  transferFrom(source: VeteranTransferSource, game: VeteranAbilityGame): void {
    this.xp = source.xp;
    this.setVeteranLevel(source.veteranLevel);
    if (source.veteranLevel > VeteranLevel.None && this.gameObject) {
      this.applyVeteranAbilities(this.gameObject, game);
    }
  }
  applyVeteranAbilities(e: VeteranObject, t: VeteranAbilityGame): void {
    (this.hasVeteranAbility(VeteranAbility.SELF_HEAL) &&
      (e.traits.find(SelfHealingTrait) || t.addObjectTrait(e, new SelfHealingTrait())),
      this.hasVeteranAbility(VeteranAbility.CLOAK) &&
        (e.cloakableTrait ||
          ((e.cloakableTrait = new CloakableTrait(e, t.rules.general.cloakDelay)),
          t.addObjectTrait(e, e.cloakableTrait))),
      this.hasVeteranAbility(VeteranAbility.EXPLODES) &&
        (e.explodes ||
          ((e.explodes = !0),
          e.armedTrait || ((e.armedTrait = new ArmedTrait(e, t.rules)), t.addObjectTrait(e, e.armedTrait)))),
      this.hasVeteranAbility(VeteranAbility.RADAR_INVISIBLE) && (e.radarInvisible || (e.radarInvisible = !0)),
      this.hasVeteranAbility(VeteranAbility.SENSORS) &&
        (e.sensorsTrait || ((e.sensorsTrait = new SensorsTrait()), t.addObjectTrait(e, e.sensorsTrait))),
      e.isInfantry() && this.hasVeteranAbility(VeteranAbility.FEARLESS) && e.suppressionTrait?.disable(),
      this.hasVeteranAbility(VeteranAbility.C4) && (e.c4 || (e.c4 = !0)),
      this.hasVeteranAbility(VeteranAbility.GUARD_AREA) &&
        (e.defaultToGuardArea || ((e.defaultToGuardArea = !0), e.unitOrderTrait.isIdle() && e.resetGuardModeToIdle())),
      this.hasVeteranAbility(VeteranAbility.CRUSHER) && (e.crusher || (e.crusher = !0)));
  }
  handlePromotion(e: VeteranObject, t: VeteranGame): void {
    this.applyVeteranAbilities(e, t);
    t.events.dispatch(new UnitPromoteEvent(e));
  }
  getVeteranSightMultiplier(): number {
    return this.getVeteranAbilityMultiplier(VeteranAbility.SIGHT);
  }
  getVeteranSpeedMultiplier(): number {
    return this.getVeteranAbilityMultiplier(VeteranAbility.FASTER);
  }
  getVeteranArmorMultiplier(): number {
    return this.getVeteranAbilityMultiplier(VeteranAbility.STRONGER);
  }
  getVeteranDamageMultiplier(): number {
    return this.getVeteranAbilityMultiplier(VeteranAbility.FIREPOWER);
  }
  getVeteranRofMultiplier(): number {
    return this.getVeteranAbilityMultiplier(VeteranAbility.ROF);
  }
  hasVeteranAbility(e: VeteranAbility): boolean {
    return (
      (this.veteranLevel === VeteranLevel.Veteran && this.gameObject!.rules.veteranAbilities.has(e)) ||
      (this.veteranLevel >= VeteranLevel.Elite && this.gameObject!.rules.eliteAbilities.has(e))
    );
  }
  getVeteranAbilityMultiplier(e: VeteranAbility): number {
    let t = 1;
    return (
      ((this.veteranLevel === VeteranLevel.Veteran && this.gameObject!.rules.veteranAbilities.has(e)) ||
        (this.veteranLevel >= VeteranLevel.Elite && this.gameObject!.rules.eliteAbilities.has(e))) &&
        (t = this.getVeteranRulesMultiplier(e)),
      t
    );
  }
  getVeteranRulesMultiplier(e: VeteranAbility): number {
    switch (e) {
      case VeteranAbility.FASTER:
        return this.veteranRules.veteranSpeed;
      case VeteranAbility.STRONGER:
        return this.veteranRules.veteranArmor;
      case VeteranAbility.FIREPOWER:
        return this.veteranRules.veteranCombat;
      case VeteranAbility.ROF:
        return this.veteranRules.veteranROF;
      case VeteranAbility.SIGHT:
        return this.veteranRules.veteranSight;
      default:
        throw new Error('Unhandled VeteranAbility ' + e);
    }
  }
  dispose(): void {
    this.gameObject = void 0;
  }
}
__export_VeteranTrait = h;
export { __export_VeteranTrait as VeteranTrait };
