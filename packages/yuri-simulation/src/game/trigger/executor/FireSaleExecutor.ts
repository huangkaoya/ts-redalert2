import { TriggerExecutor, type TriggerActionWithParams, type TriggerRefWithHouseName } from '../TriggerExecutor';
import { matchesScenarioHouseId, resolveScenarioHouse, type ScenarioHouseRef } from '../ScenarioHouse';
import { isYuriEngine } from '../../yuri/isYuriEngine';

type FireSaleRuntime = {
  getAllPlayers(): ScenarioHouseRef[];
  scenarioTeamRuntime?: { requestNativeHouseFireSale(player: ScenarioHouseRef): void };
};

let __export_FireSaleExecutor: typeof r;
class r extends TriggerExecutor<TriggerActionWithParams, TriggerRefWithHouseName> {
  execute(game: FireSaleRuntime): void {
    const selector = Number(this.action.params[1]);
    if (selector === -1) return;
    const players = game.getAllPlayers();
    const yuri = isYuriEngine();
    // Original game.exe matches Country directly; gamemd adds retained
    // trigger-House and multiplayer-slot selectors.
    const player = yuri && selector === 8997 ? resolveScenarioHouse(players, this.trigger.houseName) :
      players.find(candidate => yuri ? matchesScenarioHouseId(candidate, selector) : candidate.country?.id === selector);
    if (player) game.scenarioTeamRuntime?.requestNativeHouseFireSale(player);
  }
}
__export_FireSaleExecutor = r;
export { __export_FireSaleExecutor as FireSaleExecutor };
