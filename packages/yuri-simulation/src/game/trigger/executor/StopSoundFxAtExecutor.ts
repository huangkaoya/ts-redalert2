import { TriggerStopSoundFxEvent } from '../../event/TriggerStopSoundFxEvent';
import { TriggerExecutor, type TriggerActionWithParams, type TriggerRef } from '../TriggerExecutor';

type StopSoundRuntime<Tile> = {
  map: { getTileAtWaypoint(waypoint: string | number): Tile | undefined };
  events: { dispatch(event: InstanceType<typeof TriggerStopSoundFxEvent>): void };
};

let __export_StopSoundFxAtExecutor: typeof s;
class s<Tile = unknown> extends TriggerExecutor<TriggerActionWithParams, TriggerRef> {
  execute(game: StopSoundRuntime<Tile>): void {
    const waypoint = this.action.params[6];
    const tile = game.map.getTileAtWaypoint(waypoint);
    tile
      ? game.events.dispatch(new TriggerStopSoundFxEvent(tile))
      : console.warn(`No valid location found for waypoint ${waypoint}. ` + `Skipping action ${this.getDebugName()}.`);
  }
}
__export_StopSoundFxAtExecutor = s;
export { __export_StopSoundFxAtExecutor as StopSoundFxAtExecutor };
