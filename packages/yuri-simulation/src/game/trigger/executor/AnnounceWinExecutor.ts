import { TriggerEvaEvent } from '../../event/TriggerEvaEvent';
import { resolveScenarioHouse, type ScenarioHouseRef } from '../ScenarioHouse';
import { TriggerExecutor, type TriggerActionWithParams, type TriggerRefWithHouseName } from '../TriggerExecutor';

type AnnounceWinPlayer = ScenarioHouseRef & {
  scenarioControlPeers?: AnnounceWinPlayer[];
};

type AnnounceWinRuntime = {
  localPlayer?: AnnounceWinPlayer;
  getAllPlayers(): AnnounceWinPlayer[];
  events: { dispatch(event: InstanceType<typeof TriggerEvaEvent>): void };
};

/** Action 67: play the victory EVA for the trigger House. Does not end the scenario. */
export class AnnounceWinExecutor extends TriggerExecutor<TriggerActionWithParams, TriggerRefWithHouseName> {
  execute(game: AnnounceWinRuntime): void {
    const owner = resolveScenarioHouse(game.getAllPlayers(), this.trigger.houseName);
    if (!owner) throw new Error(`AnnounceWin house "${this.trigger.houseName}" was not found`);
    const localPlayer = game.localPlayer;
    if (!localPlayer) return;
    if (localPlayer !== owner && !owner.scenarioControlPeers?.includes(localPlayer)) return;
    game.events.dispatch(new TriggerEvaEvent('EVA_YouAreVictorious'));
  }
}
