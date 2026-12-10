import { ObjectType } from '../../../engine/type/ObjectType';
import type { SuperWeapon, SuperWeaponRuntimeRules } from '../../SuperWeapon';
import type { SuperWeaponsTrait } from '../../player/trait/SuperWeaponsTrait';
import type { LowPowerTrait } from '../../player/trait/PowerTrait';
import { NotifyOwnerChange } from './interface/NotifyOwnerChange';
import { NotifySpawn } from './interface/NotifySpawn';
import { NotifyUnspawn } from './interface/NotifyUnspawn';

export interface MountedSuperWeaponRules extends SuperWeaponRuntimeRules {
  isPowered: boolean;
}
export interface SuperWeaponBuilding {
  superWeaponTrait?: { name: string };
}
export interface SuperWeaponOwner {
  superWeaponsTrait?: SuperWeaponsTrait<SuperWeaponOwner, MountedSuperWeaponRules>;
  powerTrait?: LowPowerTrait;
  getOwnedObjectsByType(type: ObjectType.Building): SuperWeaponBuilding[];
}
export interface SuperWeaponObject {
  owner: SuperWeaponOwner;
}
export interface SuperWeaponTraitGame {
  rules: { hasSuperWeapon(name: string): boolean };
  createSuperWeapon(name: string, owner: SuperWeaponOwner): SuperWeapon<SuperWeaponOwner, MountedSuperWeaponRules>;
}

const warnedUnknownSuperWeaponTraits = new Set<string>();

let __export_SuperWeaponTrait: typeof n;
class n {
  name: string;
  constructor(e: string) {
    this.name = e;
  }
  getSuperWeapon(e: SuperWeaponObject): SuperWeapon<SuperWeaponOwner, MountedSuperWeaponRules> | undefined {
    return e.owner.superWeaponsTrait?.get(this.name);
  }
  [NotifySpawn.onSpawn](e: SuperWeaponObject, t: SuperWeaponTraitGame): void {
    this.addSuperWeaponToPlayerIfNeeded(e.owner, t);
  }
  [NotifyUnspawn.onUnspawn](e: SuperWeaponObject, _t: SuperWeaponTraitGame): void {
    this.removeSuperWeaponFromPlayerIfNeeded(e.owner);
  }
  [NotifyOwnerChange.onChange](e: SuperWeaponObject, t: SuperWeaponOwner, i: SuperWeaponTraitGame): void {
    (this.removeSuperWeaponFromPlayerIfNeeded(t), this.addSuperWeaponToPlayerIfNeeded(e.owner, i));
  }
  addSuperWeaponToPlayerIfNeeded(t: SuperWeaponOwner, i: SuperWeaponTraitGame): void {
    if (!i.rules.hasSuperWeapon(this.name)) {
      warnedUnknownSuperWeaponTraits.has(this.name) ||
        (warnedUnknownSuperWeaponTraits.add(this.name),
        console.warn(`超级武器挂载遇到未知超级武器 "${this.name}"，已跳过挂载。`));
      return;
    }
    if (t.superWeaponsTrait && !t.superWeaponsTrait.has(this.name)) {
      const e = i.createSuperWeapon(this.name, t);
      (t.superWeaponsTrait.add(e), e.rules.isPowered && t.powerTrait?.isLowPower() && e.pauseTimer());
    }
  }
  removeSuperWeaponFromPlayerIfNeeded(e: SuperWeaponOwner): void {
    const t = e.superWeaponsTrait;
    let i: SuperWeapon<SuperWeaponOwner, MountedSuperWeaponRules> | undefined;
    t &&
      (e.getOwnedObjectsByType(ObjectType.Building).some((e) => e.superWeaponTrait?.name === this.name) ||
        ((i = t.get(this.name)) && !i.isGift && t.remove(this.name)));
  }
}
__export_SuperWeaponTrait = n;
export { __export_SuperWeaponTrait as SuperWeaponTrait };
