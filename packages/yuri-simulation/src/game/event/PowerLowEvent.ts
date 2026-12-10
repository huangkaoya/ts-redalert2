import { EventType } from './EventType';

export interface PowerLowEventPayload<Target = unknown> {
  target: Target;
  type: EventType.PowerLow;
}

let __export_PowerLowEvent: typeof r;
class r<Target = unknown> implements PowerLowEventPayload<Target> {
  target: Target;
  type: EventType.PowerLow;
  constructor(target: Target) {
    ((this.target = target), (this.type = EventType.PowerLow));
  }
}
__export_PowerLowEvent = r;
export { __export_PowerLowEvent as PowerLowEvent };
