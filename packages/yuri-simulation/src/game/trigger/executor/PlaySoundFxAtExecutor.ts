import { TriggerSoundFxEvent } from '../../event/TriggerSoundFxEvent';
import { TriggerExecutor, type TriggerActionWithParams, type TriggerRef } from '../TriggerExecutor';

type PlaySoundRuntime<Tile> = {
  map: { getTileAtWaypoint(waypoint: string | number): Tile | undefined };
  events: { dispatch(event: InstanceType<typeof TriggerSoundFxEvent>): void };
};

let __export_PlaySoundFxAtExecutor: typeof r;
class r<Tile = unknown> extends TriggerExecutor<TriggerActionWithParams, TriggerRef> {
  execute(game: PlaySoundRuntime<Tile>): void {
    const soundId = this.action.params[1];
    const waypoint = this.action.params[6];
    const tile = game.map.getTileAtWaypoint(waypoint);
    tile
      ? game.events.dispatch(new TriggerSoundFxEvent(soundId as string, tile))
      : console.warn(`No valid location found for waypoint ${waypoint}. ` + `Skipping action ${this.getDebugName()}.`);
  }
}
__export_PlaySoundFxAtExecutor = r;
export { __export_PlaySoundFxAtExecutor as PlaySoundFxAtExecutor };
