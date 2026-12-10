import * as SuperWeaponsTraitModule from '../../trait/SuperWeaponsTrait';
import { TriggerActionType } from '../../../data/map/trigger/TriggerActionType';
import { detonateLightningAt, type LightningStormGame, type LightningStormTile } from '../../superweapon/LightningStormEffect';
import { SuperWeaponType } from '../../type/SuperWeaponType';
import { TriggerExecutor, type TriggerActionWithParams, type TriggerRefWithHouseName } from '../TriggerExecutor';
import type { SuperWeaponActivationRuntime, SuperWeaponPlayer } from './SuperWeaponActivationExecutorTypes';
import { resolveScenarioHouse } from '../ScenarioHouse';

const SuperWeaponsTrait = SuperWeaponsTraitModule.SuperWeaponsTrait as object;

let __export_LightningStrikeExecutor: typeof r;
type LightningStrikeAction = TriggerActionWithParams & { type: TriggerActionType };
class r extends TriggerExecutor<LightningStrikeAction, TriggerRefWithHouseName> {
  execute<
    Tile extends LightningStormTile,
    Runtime extends SuperWeaponActivationRuntime<Tile> & LightningStormGame<Tile, SuperWeaponPlayer>,
  >(game: Runtime): void {
    const waypoint = this.action.params[6];
    const tile = game.map.getTileAtWaypoint(waypoint);
    if (tile) {
      const player = resolveScenarioHouse(game.getAllPlayers(), this.trigger.houseName);
      if (player && !player.defeated) {
        if (this.action.type === TriggerActionType.LightningStrikeLegacy) {
          detonateLightningAt(tile, player, game);
        } else {
          const rule = [...game.rules.superWeaponRules.values()].find((candidate) => candidate.type === SuperWeaponType.LightningStorm);
          rule && game.traits.get(SuperWeaponsTrait).activateEffect(rule, player, game, tile, void 0, !0);
        }
      }
    } else console.warn(`No valid location found for waypoint ${waypoint}. ` + `Skipping action ${this.getDebugName()}.`);
  }
}
__export_LightningStrikeExecutor = r;
export { __export_LightningStrikeExecutor as LightningStrikeExecutor };
