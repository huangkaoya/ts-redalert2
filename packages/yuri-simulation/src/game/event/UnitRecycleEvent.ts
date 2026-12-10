import { EventType } from './EventType';

export interface UnitRecycleEventPayload<Target = unknown> {
  target: Target;
  grinding: boolean;
  type: EventType.UnitRecycle;
}

let __export_UnitRecycleEvent: typeof r;
class r<Target = unknown> implements UnitRecycleEventPayload<Target> {
  target: Target;
  type: EventType.UnitRecycle;

  constructor(target: Target, readonly grinding = false) {
    ((this.target = target), (this.type = EventType.UnitRecycle));
  }
}
__export_UnitRecycleEvent = r;
export { __export_UnitRecycleEvent as UnitRecycleEvent };
