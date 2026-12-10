import { isNotNullOrUndefined } from '../../../util/typeGuard';
import * as WeaponModule from '../../Weapon';
import type { Weapon, WeaponGame, WeaponGameObject, WeaponGameRules, WeaponTarget } from '../../Weapon';
import { FlhCoords } from '../../art/FlhCoords';
import { WeaponType } from '../../WeaponType';
import { VeteranLevel } from '../unit/VeteranLevel';
import { NotifyDestroy } from './interface/NotifyDestroy';
import { NotifyTick } from './interface/NotifyTick';

type ArmedFlh = InstanceType<typeof FlhCoords>;

/** Weapon instance returned by factory. */
export type ArmedWeapon = Weapon;
export interface ArmedObjectRules {
  weaponCount: number;
  isGattling?: boolean;
  elitePrimary: string | undefined;
  primary: string | undefined;
  eliteSecondary: string | undefined;
  secondary: string | undefined;
  deathWeapon: string | undefined;
  guardRange: number;
  deployFire: boolean;
  deployFireWeapon: WeaponType;
  getEliteWeaponAtIndex(index: number): string | undefined;
  getWeaponAtIndex(index: number): string | undefined;
}
export interface ArmedArt {
  elitePrimaryFireFlh: ArmedFlh | undefined;
  primaryFireFlh: ArmedFlh | undefined;
  eliteSecondaryFireFlh: ArmedFlh | undefined;
  secondaryFireFlh: ArmedFlh | undefined;
  getSpecialWeaponFlh(index: number): ArmedFlh | undefined;
}
/** Runtime techno — satisfies {@link WeaponGameObject} for getWeapon().factory. */
export interface ArmedObject extends WeaponGameObject {
  veteranLevel: VeteranLevel;
  rules: ArmedObjectRules & WeaponGameObject['rules'];
  art: ArmedArt & WeaponGameObject['art'];
  explodes: boolean;
  crashableTrait?: unknown;
  isCrashing: boolean;
}
export interface ArmedAttackInfo {
  weapon?: { rules: { suicide: boolean }; warhead: { rules: { temporal: boolean } } };
  obj?: { isVehicle(): boolean; transportTrait?: { units: ArmedObject[] } };
}
export interface ArmedGame extends WeaponGame {
  createTarget(object: ArmedObject, tile: unknown): WeaponTarget;
}
export interface ArmedGameRules extends WeaponGameRules {
  combatDamage: WeaponGameRules['combatDamage'] & { deathWeapon: string | undefined };
}
export interface ArmedTraitControl {
  selectSpecialWeapon(index: number, elite: boolean): void;
  toggleEliteWeapons(elite: boolean): void;
}

// Weapon ↔ ArmedTrait cycle via ObjectFactory/traits: lazy namespace read; typed export const needs no castBridge.
const getWeapon = () => WeaponModule.Weapon;

class l {
  gameObject: ArmedObject | undefined;
  rules: ArmedGameRules;
  specialWeaponIndex: number;
  guardWeaponRangeOverride: number | undefined;
  primaryWeapon: ArmedWeapon | undefined;
  secondaryWeapon: ArmedWeapon | undefined;
  deathWeapon: ArmedWeapon | undefined;

  constructor(e: ArmedObject, t: ArmedGameRules) {
    ((this.gameObject = e), (this.rules = t), (this.specialWeaponIndex = 0));
    const i = e.veteranLevel === VeteranLevel.Elite;
    if (e.rules.isGattling && e.rules.weaponCount >= 2) this.selectGattlingStage(0, i);
    else if (e.rules.weaponCount) {
      this.selectSpecialWeapon(0, i);
      this.guardWeaponRangeOverride = this.primaryWeapon?.range;
    } else this.selectStandardWeapons(i);
  }
  selectStandardWeapons(e = !1): void {
    const t = this.gameObject!, i = (e && t.rules.elitePrimary) || t.rules.primary;
    i
      ? ((this.primaryWeapon = getWeapon().factory(
          i,
          WeaponType.Primary,
          t,
          this.rules,
          e ? t.art.elitePrimaryFireFlh : t.art.primaryFireFlh,
        )))
      : (this.primaryWeapon = void 0);
    const s = (e && t.rules.eliteSecondary) || t.rules.secondary;
    (s
      ? ((this.secondaryWeapon = getWeapon().factory(
          s,
          WeaponType.Secondary,
          t,
          this.rules,
          e ? t.art.eliteSecondaryFireFlh : t.art.secondaryFireFlh,
        )))
      : (this.secondaryWeapon = void 0),
      (t.explodes || t.crashableTrait) &&
        ((this.deathWeapon = getWeapon().factory(
          t.rules.deathWeapon ||
            (!!t.crashableTrait && this.secondaryWeapon?.rules.name) ||
            this.primaryWeapon?.rules.name ||
            this.rules.combatDamage.deathWeapon,
          WeaponType.DeathWeapon,
          t,
          this.rules,
        ))));
  }
  selectSpecialWeapon(e: number, t = !1): void {
    const i = this.gameObject!, r = i.rules.weaponCount;
    if (r < 1) throw new Error(`Object "${i.name}" doesn't support special weapons`);
    if (r - 1 < e) throw new RangeError(`Weapon index ${e} out of bounds (max ${r}) for object ` + i.name);
    const s = (t && i.rules.getEliteWeaponAtIndex(e)) || i.rules.getWeaponAtIndex(e);
    if (!s) throw new Error(`Missing weapon at index ${e} for object "${i.name}"`);
    const a = i.art.getSpecialWeaponFlh(e);
    ((this.primaryWeapon = getWeapon().factory(s, WeaponType.Primary, i, this.rules, a)),
      (this.secondaryWeapon = void 0),
      (this.specialWeaponIndex = e),
      (this.deathWeapon = this.primaryWeapon.rules.suicide
        ? getWeapon().factory(i.rules.deathWeapon || this.primaryWeapon.name, WeaponType.DeathWeapon, i, this.rules)
        : void 0));
  }
  selectGattlingStage(stage: number, elite: boolean): void {
    const object = this.gameObject!;
    const primaryCooldown = this.primaryWeapon?.getCooldownTicks() ?? 0;
    const secondaryCooldown = this.secondaryWeapon?.getCooldownTicks() ?? 0;
    const slot = stage * 2;
    this.selectSpecialWeapon(slot, elite);
    this.primaryWeapon!.cooldownTicks = primaryCooldown;
    const airSlot = slot + 1;
    const airWeaponName = (elite && object.rules.getEliteWeaponAtIndex(airSlot)) || object.rules.getWeaponAtIndex(airSlot);
    if (airWeaponName) {
      this.secondaryWeapon = getWeapon().factory(
        airWeaponName,
        WeaponType.Secondary,
        object,
        this.rules,
        object.art.getSpecialWeaponFlh(airSlot),
      );
      this.secondaryWeapon.cooldownTicks = secondaryCooldown;
    }
    this.guardWeaponRangeOverride = Math.max(this.primaryWeapon!.range, this.secondaryWeapon?.range ?? 0);
  }
  toggleEliteWeapons(e: boolean): void {
    const rules = this.gameObject!.rules;
    if (rules.isGattling && rules.weaponCount >= 2) {
      this.selectGattlingStage(Math.floor(this.specialWeaponIndex / 2), e);
      return;
    }
    rules.weaponCount
      ? this.selectSpecialWeapon(this.specialWeaponIndex, e)
      : this.selectStandardWeapons(e);
  }
  getSpecialWeaponIndex(): number {
    return this.specialWeaponIndex;
  }
  /** Build a named weapon on this techno (YR occupy / elite swap paths). */
  createWeaponByName(name: string, type: WeaponType = WeaponType.Primary): ArmedWeapon {
    return getWeapon().factory(name, type, this.gameObject!, this.rules);
  }
  computeGuardScanRange(t: ArmedWeapon): number {
    const e = Math.max(
      this.guardWeaponRangeOverride ??
        [this.primaryWeapon, this.secondaryWeapon]
          .filter((e): e is ArmedWeapon => e === t || !!e?.rules.neverUse)
          .reduce((e, t) => Math.max(e, t.range), 0),
      this.gameObject!.rules.guardRange,
    );
    return Math.min(15, 2 * e - 1);
  }
  getDeployFireWeapon(): ArmedWeapon | undefined {
    if (this.gameObject!.rules.deployFire)
      return this.gameObject!.rules.deployFireWeapon === WeaponType.Primary
        ? this.primaryWeapon
        : this.secondaryWeapon;
  }
  isEquippedWithWeapon(e: ArmedWeapon): boolean {
    return [this.primaryWeapon, this.secondaryWeapon].includes(e);
  }
  getWeapons(): ArmedWeapon[] {
    return [this.primaryWeapon, this.secondaryWeapon].filter(isNotNullOrUndefined);
  }
  [NotifyTick.onTick](): void {
    (this.primaryWeapon && this.primaryWeapon.tick(), this.secondaryWeapon && this.secondaryWeapon.tick());
  }
  [NotifyDestroy.onDestroy](t: ArmedObject, e: ArmedGame, i: ArmedAttackInfo | undefined): void {
    !this.deathWeapon ||
      i?.weapon?.warhead.rules.temporal ||
      (t.crashableTrait && !t.isCrashing) ||
      (i?.obj?.isVehicle() && i.weapon?.rules.suicide && i.obj.transportTrait?.units.find((e) => e === t)) ||
      this.deathWeapon.fire(e.createTarget(t, t.tile), e);
  }
  dispose(): void {
    ((this.gameObject = void 0),
      (this.primaryWeapon = void 0),
      (this.secondaryWeapon = void 0),
      (this.deathWeapon = void 0));
  }
}
export const ArmedTrait: typeof l = l;
export type ArmedTrait = l;
