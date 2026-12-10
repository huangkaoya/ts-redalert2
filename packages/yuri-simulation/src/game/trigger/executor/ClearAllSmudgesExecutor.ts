import { TriggerExecutor, type TriggerActionWithParams, type TriggerRef } from '../TriggerExecutor';

type ClearAllSmudgesObject = {
  isSmudge(): boolean;
};

type ClearAllSmudgesRuntime = {
  getWorld(): { getAllObjects(): Iterable<ClearAllSmudgesObject> };
  unspawnObject(object: ClearAllSmudgesObject): void;
};

/** Action 118: remove every smudge currently in the world. */
export class ClearAllSmudgesExecutor extends TriggerExecutor<TriggerActionWithParams, TriggerRef> {
  execute(game: ClearAllSmudgesRuntime): void {
    const smudges = [...game.getWorld().getAllObjects()].filter((object) => object.isSmudge());
    for (const smudge of smudges) game.unspawnObject(smudge);
  }
}
