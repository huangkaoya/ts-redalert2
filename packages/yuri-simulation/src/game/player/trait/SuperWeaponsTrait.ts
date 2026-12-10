import { type SuperWeapon, type SuperWeaponRulesLike } from '../../SuperWeapon';

let __export_SuperWeaponsTrait: typeof i;
/** Trait bag member — assignable via Traits.add(Trait | object). */
class i<Owner = unknown, Rules extends SuperWeaponRulesLike = SuperWeaponRulesLike> {
  superWeapons: Map<string, SuperWeapon<Owner, Rules>>;
  private readonly rechargeOverrides = new Map<string, number>();

  constructor() {
    this.superWeapons = new Map();
  }
  getAll(): SuperWeapon<Owner, Rules>[] {
    return [...this.superWeapons.values()];
  }
  add(superWeapon: SuperWeapon<Owner, Rules>): void {
    const override = this.rechargeOverrides.get(superWeapon.name);
    if (override !== undefined) {
      superWeapon.setRechargeTimeOverride(override);
      if (!superWeapon.oneTimeOnly) superWeapon.resetTimer();
    }
    this.superWeapons.set(superWeapon.name, superWeapon);
  }
  setRechargeTime(name: string, frames: number): void {
    if (frames === -1) this.rechargeOverrides.delete(name);
    else this.rechargeOverrides.set(name, frames);
    this.get(name)?.setRechargeTimeOverride(frames);
  }
  has(name: string): boolean {
    return this.superWeapons.has(name);
  }
  get(name: string): SuperWeapon<Owner, Rules> | undefined {
    return this.superWeapons.get(name);
  }
  remove(name: string): void {
    this.superWeapons.delete(name);
  }
}
__export_SuperWeaponsTrait = i;
export type SuperWeaponsTrait<Owner = unknown, Rules extends SuperWeaponRulesLike = SuperWeaponRulesLike> = i<Owner, Rules>;
export { __export_SuperWeaponsTrait as SuperWeaponsTrait };
