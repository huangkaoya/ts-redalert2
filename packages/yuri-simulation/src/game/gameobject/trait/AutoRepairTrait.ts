import { GameSpeed } from '../../GameSpeed';
import { nativeRepairCost } from '../../ai/NativeSkirmishEconomy';
import { multiplyChopped, readNativeScalar } from '../../ai/NativeHouseDifficulty';
import type { IniFile } from '../../../data/IniFile';
import type { CreditPlayer } from '../../EconomyTypes';
import type { ConfiguredRepairRuleValues } from '../../rules/general/RepairRules';
import type { HealthGame, HealthObject, HealthTrait } from './HealthTrait';
import { NotifyTick } from './interface/NotifyTick';
import { NotifyOwnerChange } from './interface/NotifyOwnerChange';

export interface AutoRepairOwner extends CreditPlayer {
  nativeHouseDifficulty?: unknown;
  spendCreditsOnRepairs(credits: number): void;
}
export type AutoRepairHealthTrait = Pick<InstanceType<typeof HealthTrait>, 'health' | 'maxHitPoints' | 'getHitPoints' | 'healBy'>;
export interface AutoRepairObject extends HealthObject {
  healthTrait: AutoRepairHealthTrait;
  purchaseValue: number;
  rules?: { cost: number };
  owner: AutoRepairOwner;
  isInfantry(): boolean;
  isBuilding(): boolean;
}
export interface AutoRepairGame extends HealthGame {
  rules: {
    ini?: Pick<IniFile, 'getSection'>;
    general: {
      repair: Pick<ConfiguredRepairRuleValues, 'iRepairRate' | 'repairRate' | 'uRepairRate' | 'iRepairStep' | 'repairStep' | 'repairPercent'>;
    };
  };
}

class s {
  freeRepair: boolean;
  disabled: boolean;
  cooldownTicks: number;
  healLeftover: number;
  constructor(e = !1) {
    ((this.freeRepair = e), (this.disabled = !0), (this.cooldownTicks = 0), (this.healLeftover = 0));
  }
  isDisabled(): boolean {
    return this.disabled;
  }
  setDisabled(e: boolean): void {
    this.disabled = e;
  }
  [NotifyTick.onTick](t: AutoRepairObject, i: AutoRepairGame): void {
    if (this.disabled) return;
    if (t.isBuilding() && t.owner.nativeHouseDifficulty) {
      this.tickNativeBuilding(t, i);
      return;
    }
    if (!this.isDisabled())
      if ((100 === t.healthTrait.health && this.setDisabled(!0), this.cooldownTicks <= 0)) {
        const repair = i.rules.general.repair;
        const rate = t.isInfantry() ? repair.iRepairRate : t.isBuilding() ? repair.repairRate : repair.uRepairRate;
        this.cooldownTicks += GameSpeed.BASE_TICKS_PER_SECOND * rate * 60;
        const repairStep = t.isInfantry() ? repair.iRepairStep : repair.repairStep;
        const repairPercent = this.freeRepair ? 0 : repair.repairPercent;
        let healAmount: number;
        if (repairPercent) {
          const creditsPerHitPoint = (repairPercent * t.purchaseValue) / t.healthTrait.maxHitPoints;
          const repairCost = Math.min(t.owner.credits, Math.max(1, Math.floor(creditsPerHitPoint * repairStep)));
          repairCost
            ? ((healAmount = creditsPerHitPoint ? repairCost / creditsPerHitPoint : repairStep),
              t.owner.spendCreditsOnRepairs(repairCost))
            : ((healAmount = 0), this.setDisabled(!0));
        } else healAmount = repairStep;
        healAmount &&
          ((healAmount += this.healLeftover),
          (healAmount = Math.min(t.healthTrait.maxHitPoints - t.healthTrait.getHitPoints(), healAmount)),
          healAmount &&
            ((this.healLeftover = healAmount - Math.floor(healAmount)),
            (healAmount = Math.floor(healAmount)),
            healAmount && t.healthTrait.healBy(healAmount, t, i)));
      } else this.cooldownTicks--;
  }

  private tickNativeBuilding(object: AutoRepairObject, game: AutoRepairGame): void {
    const general = game.rules.ini?.getSection('General');
    const step = general?.getNumber('RepairStep', 5) ?? 5;
    const period = Math.trunc(multiplyChopped(readNativeScalar(general, 'RepairRate', 0.016), GameSpeed.BASE_TICKS_PER_SECOND * 60));
    if (object.healthTrait.health >= 100 || step <= 0) {
      this.setDisabled(true);
      return;
    }
    if (period <= 0 || game.currentTick % period) return;
    const percent = readNativeScalar(general, 'RepairPercent', 0.25);
    const cost = nativeRepairCost(object.healthTrait.maxHitPoints, step, object.rules?.cost ?? object.purchaseValue, percent);
    if (object.owner.credits < cost) {
      this.setDisabled(true);
      return;
    }
    object.owner.spendCreditsOnRepairs(cost);
    object.healthTrait.healBy(step, object, game);
    if (object.healthTrait.health >= 100) this.setDisabled(true);
  }
  [NotifyOwnerChange.onChange](): void {
    this.setDisabled(!0);
  }
}
export const AutoRepairTrait: typeof s = s;
