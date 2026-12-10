import { TriggerActionType } from '../../../data/map/trigger/TriggerActionType';
import { resolveScenarioHouse, type ScenarioHouseRef } from '../ScenarioHouse';
import { TriggerExecutor, type TriggerActionWithParams, type TriggerRefWithHouseName } from '../TriggerExecutor';

type SuperWeaponRule = { index: number; name: string };

type ChargedSuperWeapon = {
  setChargePercentage(percentage: number): void;
};

type SuperWeaponPlayer = ScenarioHouseRef & {
  superWeaponsTrait?: {
    get(name: string): ChargedSuperWeapon | undefined;
    setRechargeTime(name: string, frames: number): void;
  };
};

type SetSuperWeaponChargeRuntime = {
  rules: { superWeaponRules: Map<unknown, SuperWeaponRule> };
  getAllPlayers(): SuperWeaponPlayer[];
};

/** Modify the existing House superweapon at the index in P2. */
export class SetSuperWeaponChargeExecutor extends TriggerExecutor<TriggerActionWithParams & { type: number }, TriggerRefWithHouseName> {
  execute(game: SetSuperWeaponChargeRuntime): void {
    const superWeaponIdx = Number(this.action.params[1]);
    const value = Number(this.action.params[6]);
    const rule = [...game.rules.superWeaponRules.values()].find((candidate) => candidate.index === superWeaponIdx);
    if (!rule) {
      console.warn(`No superweapon found with index "${superWeaponIdx}". Skipping action ${this.getDebugName()}.`);
      return;
    }
    const player = resolveScenarioHouse(game.getAllPlayers(), this.trigger.houseName);
    if (!player) throw new Error(`SetSuperWeaponCharge house "${this.trigger.houseName}" was not found`);
    if (this.action.type === TriggerActionType.SuperWeaponSetRechargeTime) {
      if (Number.isInteger(value)) player.superWeaponsTrait?.setRechargeTime(rule.name, value);
      return;
    }
    if (this.action.type === TriggerActionType.SuperWeaponResetRechargeTime) {
      player.superWeaponsTrait?.setRechargeTime(rule.name, -1);
      return;
    }
    const superWeapon = player.superWeaponsTrait?.get(rule.name);
    if (!superWeapon) {
      console.warn(`No superweapon found with index "${superWeaponIdx}". Skipping action ${this.getDebugName()}.`);
      return;
    }
    superWeapon.setChargePercentage(value);
  }
}
