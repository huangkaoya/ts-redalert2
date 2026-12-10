import { EventType } from './EventType';
let __export_TriggerSoundFxEvent: typeof r;
class r<Tile = unknown> {
  soundId: string;
  tile: Tile | undefined;
  type: EventType.TriggerSoundFx;
  constructor(soundId: string, tile?: Tile) {
    ((this.soundId = soundId), (this.tile = tile), (this.type = EventType.TriggerSoundFx));
  }
}
__export_TriggerSoundFxEvent = r;
export { __export_TriggerSoundFxEvent as TriggerSoundFxEvent };
