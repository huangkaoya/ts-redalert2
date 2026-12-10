import * as GameObjectModule from '../../gameobject/GameObject';
import { TriggerExecutor, type TriggerActionWithParams, type TriggerRef } from '../TriggerExecutor';
import type { HouseChangePlayer, HouseChangeRuntime } from './HouseChangeExecutorTypes';
import { matchesScenarioHouseId } from '../ScenarioHouse';

type SpawnedGameObject = object & { isSpawned: boolean };
type GameObjectConstructor = new (...args: never[]) => SpawnedGameObject;
const GameObject = GameObjectModule.GameObject as GameObjectConstructor;

let __export_ChangeHouseExecutor: typeof a;
class a extends TriggerExecutor<TriggerActionWithParams, TriggerRef> {
  declare static locationHouseIdBegin: number;
  houseId: number;

  constructor(action: TriggerActionWithParams, trigger: TriggerRef) {
    (super(action, trigger), (this.houseId = Number(action.params[1])));
  }
  execute(game: HouseChangeRuntime, targets: Iterable<object>): void {
    let newOwner: HouseChangePlayer | undefined;
    if (this.houseId >= a.locationHouseIdBegin && this.houseId < a.locationHouseIdBegin + game.map.startingLocations.length) {
      const location = this.houseId - a.locationHouseIdBegin;
      newOwner = game.getAllPlayers().find((candidate) => candidate.startLocation === location);
    } else
      newOwner = game.getAllPlayers().find((candidate) => matchesScenarioHouseId(candidate, this.houseId));
    if ((newOwner?.defeated && (newOwner = game.isAssetRedistributionEnabled() ? game.alliances.getAllies(newOwner)[0] : void 0), newOwner))
      for (const target of targets)
        target instanceof GameObject && target.isSpawned && game.changeObjectOwner(target, newOwner, true);
  }
}
__export_ChangeHouseExecutor = a;
a.locationHouseIdBegin = 4475;
export { __export_ChangeHouseExecutor as ChangeHouseExecutor };
