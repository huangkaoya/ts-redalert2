import { TriggerAnimEvent } from '../../event/TriggerAnimEvent';
import { TriggerExecutor, type TriggerActionWithParams, type TriggerRef } from '../TriggerExecutor';

type AnimationRuntime<Tile> = {
  rules: { getAnimationName(index: number): string | undefined };
  map: { getTileAtWaypoint(waypoint: string | number): Tile | undefined };
  events: { dispatch(event: { name: string; tile: Tile }): void };
};

let __export_PlayAnimAtExecutor: typeof r;
class r extends TriggerExecutor<TriggerActionWithParams, TriggerRef> {
  execute<Tile>(game: AnimationRuntime<Tile>): void {
    const action = this.action;
    const animationIndex = Number(action.params[1]);
    const animationName = game.rules.getAnimationName(animationIndex);
    if (void 0 !== animationName) {
      const waypoint = action.params[6];
      const tile = game.map.getTileAtWaypoint(waypoint);
      tile
        ? game.events.dispatch(new TriggerAnimEvent(animationName, tile))
        : console.warn(`No valid location found for waypoint ${waypoint}. ` + `Skipping action ${this.getDebugName()}.`);
    } else console.warn(`No animation found for index "${animationIndex}". Skipping action ` + this.getDebugName());
  }
}
__export_PlayAnimAtExecutor = r;
export { __export_PlayAnimAtExecutor as PlayAnimAtExecutor };
