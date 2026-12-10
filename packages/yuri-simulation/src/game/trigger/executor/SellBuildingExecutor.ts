import * as GameObjectModule from '../../gameobject/GameObject';
import { TriggerExecutor, type TriggerActionRef, type TriggerRef } from '../TriggerExecutor';

type SellableBuilding = { isBuilding(): boolean; isDestroyed: boolean; isSpawned: boolean };
type GameObjectConstructor = new (...args: unknown[]) => SellableBuilding;
const GameObject = GameObjectModule.GameObject as GameObjectConstructor;
type SellBuildingRuntime = { sellTrait: { sell(building: SellableBuilding, scripted: true): void } };

let __export_SellBuildingExecutor: typeof s;
class s extends TriggerExecutor<TriggerActionRef, TriggerRef> {
  execute(game: SellBuildingRuntime, targets: Iterable<unknown>): void {
    for (const target of targets) {
      if (target instanceof GameObject && target.isBuilding() && target.isSpawned && !target.isDestroyed) {
        game.sellTrait.sell(target, true);
      }
    }
  }
}
__export_SellBuildingExecutor = s;
export { __export_SellBuildingExecutor as SellBuildingExecutor };
