import { EventType } from './EventType';
let __export_TriggerStopSoundFxEvent: typeof r;
class r<Tile = unknown> {
  tile: Tile;
  type: EventType.TriggerStopSoundFx;
  constructor(tile: Tile) {
    ((this.tile = tile), (this.type = EventType.TriggerStopSoundFx));
  }
}
__export_TriggerStopSoundFxEvent = r;
export { __export_TriggerStopSoundFxEvent as TriggerStopSoundFxEvent };
