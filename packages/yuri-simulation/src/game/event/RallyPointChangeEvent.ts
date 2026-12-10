import { EventType } from './EventType';

export interface RallyPointChangeEventPayload<Target = unknown> {
  target: Target;
  type: EventType.RallyPointChange;
}

let __export_RallyPointChangeEvent: typeof r;
class r<Target = unknown> implements RallyPointChangeEventPayload<Target> {
  target: Target;
  type: EventType.RallyPointChange;

  constructor(target: Target) {
    ((this.target = target), (this.type = EventType.RallyPointChange));
  }
}
__export_RallyPointChangeEvent = r;
export { __export_RallyPointChangeEvent as RallyPointChangeEvent };
