import * as GameObjectModule from '../../gameobject/GameObject';
import { TriggerExecutor, type TriggerActionRef, type TriggerRef } from '../TriggerExecutor';

type EvictableBuilding = { isBuilding(): boolean; isDestroyed: boolean; garrisonTrait?: { evacuate(game: unknown): void } };
type GameObjectConstructor = new (...args: unknown[]) => EvictableBuilding;
const GameObject = GameObjectModule.GameObject as GameObjectConstructor;

let __export_EvictOccupiersExecutor: typeof s;
class s extends TriggerExecutor<TriggerActionRef, TriggerRef> {
  execute(game: unknown, targets: Iterable<unknown>): void {
    for (const target of targets)
      target instanceof GameObject && target.isBuilding() && target.garrisonTrait && !target.isDestroyed && target.garrisonTrait.evacuate(game);
  }
}
__export_EvictOccupiersExecutor = s;
export { __export_EvictOccupiersExecutor as EvictOccupiersExecutor };
