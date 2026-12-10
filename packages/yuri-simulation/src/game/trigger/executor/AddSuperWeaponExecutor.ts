import { TriggerExecutor, type TriggerActionWithParams, type TriggerRef } from '../TriggerExecutor';
import type { SuperWeapon } from '../../SuperWeapon';
import type { TriggerCountryPlayerRef } from '../TriggerCondition';
import { resolveScenarioHouse } from '../ScenarioHouse';

type SuperWeaponRule = { index: number; name: string };
type SuperWeaponPlayer = TriggerCountryPlayerRef & { superWeaponsTrait?: { has(name: string): boolean; add(superWeapon: SuperWeapon<SuperWeaponPlayer>): void } };
type TriggerWithHouse = TriggerRef & { houseName?: string };
type AddSuperWeaponRuntime = {
  rules: { superWeaponRules: Map<unknown, SuperWeaponRule> };
  getAllPlayers(): SuperWeaponPlayer[];
  createSuperWeapon(name: string, player: SuperWeaponPlayer, oneTimeOnly: boolean): SuperWeapon<SuperWeaponPlayer>;
};

let __export_AddSuperWeaponExecutor: typeof r;
class r extends TriggerExecutor<TriggerActionWithParams, TriggerWithHouse> {
  oneTimeOnly: boolean;
  superWeaponIdx: number;
  constructor(action: TriggerActionWithParams, trigger: TriggerWithHouse, oneTimeOnly: boolean) { (super(action, trigger), (this.oneTimeOnly = oneTimeOnly), (this.superWeaponIdx = Number(action.params[1]))); }
  execute(game: AddSuperWeaponRuntime): void {
    const rule = [...game.rules.superWeaponRules.values()].find((candidate) => candidate.index === this.superWeaponIdx);
    if (rule) {
      const player = resolveScenarioHouse(game.getAllPlayers(), this.trigger.houseName);
      if (player && player.superWeaponsTrait && !player.superWeaponsTrait.has(rule.name)) {
        const superWeapon = game.createSuperWeapon(rule.name, player, this.oneTimeOnly);
        ((superWeapon.isGift = !0), player.superWeaponsTrait.add(superWeapon));
      }
    } else console.warn(`No superweapon found with index "${this.superWeaponIdx}". ` + `Skipping action ${this.getDebugName()}.`);
  }
}
__export_AddSuperWeaponExecutor = r;
export { __export_AddSuperWeaponExecutor as AddSuperWeaponExecutor };
