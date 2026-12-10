import { TriggerSoundFxEvent } from '../../event/TriggerSoundFxEvent';
import { TriggerExecutor, type TriggerActionWithParams, type TriggerRef } from '../TriggerExecutor';

type PlaySoundFxRandomTile = object;

type PlaySoundFxRandomRuntime<Tile extends PlaySoundFxRandomTile = PlaySoundFxRandomTile> = {
  generateRandomInt(min: number, max: number): number;
  map: {
    mapFile: { waypoints: Array<{ number: number }> };
    getTileAtWaypoint(waypoint: number): Tile | undefined;
  };
  events: { dispatch(event: InstanceType<typeof TriggerSoundFxEvent>): void };
};

/** Action 98: play the same sound event as 19 at a PRNG-chosen waypoint. */
export class PlaySoundFxRandomExecutor extends TriggerExecutor<TriggerActionWithParams, TriggerRef> {
  execute<Tile extends PlaySoundFxRandomTile>(game: PlaySoundFxRandomRuntime<Tile>): void {
    const soundId = String(this.action.params[1]);
    const waypoints = game.map.mapFile.waypoints;
    if (!waypoints.length) throw new Error('PlaySoundFxRandom has no waypoints');
    const waypoint = waypoints[game.generateRandomInt(0, waypoints.length - 1)];
    if (!waypoint) throw new Error('PlaySoundFxRandom has no waypoints');
    const tile = game.map.getTileAtWaypoint(waypoint.number);
    if (!tile) throw new Error(`PlaySoundFxRandom waypoint ${waypoint.number} has no tile`);
    game.events.dispatch(new TriggerSoundFxEvent(soundId, tile));
  }
}
