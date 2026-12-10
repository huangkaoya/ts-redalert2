import * as SuperWeaponsTraitModule from '../../trait/SuperWeaponsTrait';
import { SuperWeaponType } from '../../type/SuperWeaponType';
import { TriggerExecutor, type TriggerActionWithParams, type TriggerRefWithHouseName } from '../TriggerExecutor';
import type { SuperWeaponActivationRuntime } from './SuperWeaponActivationExecutorTypes';
import { resolveScenarioHouse } from '../ScenarioHouse';

const SuperWeaponsTrait = SuperWeaponsTraitModule.SuperWeaponsTrait as object;

let __export_IronCurtainExecutor: typeof r;
class r extends TriggerExecutor<TriggerActionWithParams, TriggerRefWithHouseName> {
  execute<Tile>(game: SuperWeaponActivationRuntime<Tile>): void {
    const waypoint = this.action.params[6];
    const tile = game.map.getTileAtWaypoint(waypoint);
    if (tile) {
      const player = resolveScenarioHouse(game.getAllPlayers(), this.trigger.houseName);
      if (player && !player.defeated) {
        const rule = [...game.rules.superWeaponRules.values()].find((candidate) => candidate.type === SuperWeaponType.IronCurtain);
        rule && game.traits.get(SuperWeaponsTrait).activateEffect(rule, player, game, tile, void 0, !0);
      }
    } else console.warn(`No valid location found for waypoint ${waypoint}. ` + `Skipping action ${this.getDebugName()}.`);
  }
}
__export_IronCurtainExecutor = r;
export { __export_IronCurtainExecutor as IronCurtainExecutor };
