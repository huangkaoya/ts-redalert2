import { ObjectType } from '../../../engine/type/ObjectType';
import * as CheerTaskModule from '../../gameobject/task/CheerTask';
import { TriggerExecutor, type TriggerActionWithParams, type TriggerRef } from '../TriggerExecutor';
import type { TriggerCountryIdPlayerRef } from '../TriggerCondition';
import { matchesScenarioHouseId } from '../ScenarioHouse';

type CheerTaskConstructor = new () => unknown;
const CheerTask = CheerTaskModule.CheerTask as CheerTaskConstructor;
type CheerRuntime = {
  getAllPlayers(): Array<{
    country?: TriggerCountryIdPlayerRef['country'];
    scenarioHouseId?: number;
    defeated: boolean;
    getOwnedObjectsByType(type: ObjectType): Array<{ unitOrderTrait: { isIdle(): boolean; addTask(task: unknown): void } }>;
  }>;
};

let __export_CheerExecutor: typeof a;
class a extends TriggerExecutor<TriggerActionWithParams, TriggerRef> {
  houseId: number;
  constructor(action: TriggerActionWithParams, trigger: TriggerRef) { (super(action, trigger), (this.houseId = Number(action.params[1]))); }
  execute(game: CheerRuntime): void {
    let players = game.getAllPlayers().filter((player) => player.country && !player.defeated);
    if ((-1 !== this.houseId && (players = players.filter((player) => matchesScenarioHouseId(player, this.houseId))), players.length))
      for (const infantry of players[0].getOwnedObjectsByType(ObjectType.Infantry))
        infantry.unitOrderTrait.isIdle() && infantry.unitOrderTrait.addTask(new CheerTask());
  }
}
__export_CheerExecutor = a;
export { __export_CheerExecutor as CheerExecutor };
