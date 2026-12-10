import { TriggerExecutor, type TriggerActionWithParams, type TriggerRef } from '../TriggerExecutor';
import type { HouseChangePlayer, HouseChangeRuntime } from './HouseChangeExecutorTypes';
import { matchesScenarioHouseId, resolveScenarioHouse } from '../ScenarioHouse';

type HouseChangeTrigger = TriggerRef & { houseName?: string };

let __export_ChangeHouseAllExecutor: typeof a;
class a extends TriggerExecutor<TriggerActionWithParams, HouseChangeTrigger> {
  declare static locationHouseIdBegin: number;

  execute(game: HouseChangeRuntime): void {
    const player = resolveScenarioHouse(game.getAllPlayers(), this.trigger.houseName);
    if (player) {
      const houseId = Number(this.action.params[1]);
      let newOwner: HouseChangePlayer | undefined;
      if (houseId >= a.locationHouseIdBegin && houseId < a.locationHouseIdBegin + game.map.startingLocations.length) {
        const location = houseId - a.locationHouseIdBegin;
        newOwner = game.getAllPlayers().find((candidate) => candidate.startLocation === location);
      } else newOwner = game.getAllPlayers().find((candidate) => matchesScenarioHouseId(candidate, houseId));
      if ((newOwner?.defeated && (newOwner = game.isAssetRedistributionEnabled() ? game.alliances.getAllies(player)[0] : void 0), newOwner))
        for (const gameObject of player.getOwnedObjects(!0)) game.changeObjectOwner(gameObject, newOwner, true);
    }
  }
}
__export_ChangeHouseAllExecutor = a;
a.locationHouseIdBegin = 4475;
export { __export_ChangeHouseAllExecutor as ChangeHouseAllExecutor };
