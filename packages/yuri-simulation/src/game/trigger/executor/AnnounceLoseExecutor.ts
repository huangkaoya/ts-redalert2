import { TriggerEvaEvent } from '../../event/TriggerEvaEvent';
import { resolveScenarioHouse, type ScenarioHouseRef } from '../ScenarioHouse';
import { TriggerExecutor, type TriggerActionWithParams, type TriggerRefWithHouseName } from '../TriggerExecutor';

type AnnounceLosePlayer = ScenarioHouseRef & {
  scenarioControlPeers?: AnnounceLosePlayer[];
};

type AnnounceLoseRuntime = {
  localPlayer?: AnnounceLosePlayer;
  getAllPlayers(): AnnounceLosePlayer[];
  events: { dispatch(event: InstanceType<typeof TriggerEvaEvent>): void };
};

/** Action 68: play EVA_YouHaveLost for the trigger House. Does not end the scenario. */
export class AnnounceLoseExecutor extends TriggerExecutor<TriggerActionWithParams, TriggerRefWithHouseName> {
  execute(game: AnnounceLoseRuntime): void {
    const owner = resolveScenarioHouse(game.getAllPlayers(), this.trigger.houseName);
    if (!owner) throw new Error(`AnnounceLose house "${this.trigger.houseName}" was not found`);
    const localPlayer = game.localPlayer;
    if (!localPlayer) return;
    if (localPlayer !== owner && !owner.scenarioControlPeers?.includes(localPlayer)) return;
    game.events.dispatch(new TriggerEvaEvent('EVA_YouHaveLost'));
  }
}
