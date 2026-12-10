import * as GameObjectModule from '../../gameobject/GameObject';
import { TriggerExecutor, type TriggerActionRef, type TriggerRef } from '../TriggerExecutor';

type GameObjectLike = { isSpawned: boolean };
type GameObjectConstructor = new (...args: unknown[]) => GameObjectLike;
const GameObject = GameObjectModule.GameObject as GameObjectConstructor;
type DestroyObjectRuntime = { destroyObject(target: GameObjectLike): void };

let __export_DestroyObjectExecutor: typeof s;
class s extends TriggerExecutor<TriggerActionRef, TriggerRef> {
  execute(game: DestroyObjectRuntime, targets: Iterable<unknown>): void {
    for (const target of targets) target instanceof GameObject && target.isSpawned && game.destroyObject(target);
  }
}
__export_DestroyObjectExecutor = s;
export { __export_DestroyObjectExecutor as DestroyObjectExecutor };
