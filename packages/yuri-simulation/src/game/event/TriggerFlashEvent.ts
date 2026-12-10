import { EventType } from './EventType';

export type TriggerFlashObject = {
  id?: number;
  name?: string;
};

/** Visual-only flash for action 131. Not recorded in lockstep. */
export class TriggerFlashEvent {
  readonly objects: readonly TriggerFlashObject[];
  readonly duration: number;
  readonly type = EventType.TriggerFlash;

  constructor(objects: readonly TriggerFlashObject[], duration = 0) {
    this.objects = objects;
    this.duration = duration;
  }
}
