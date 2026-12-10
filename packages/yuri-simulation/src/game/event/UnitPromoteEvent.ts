import { EventType } from './EventType';

export interface UnitPromoteEventPayload<Target = unknown> {
  target: Target;
  type: EventType.UnitPromote;
}

let __export_UnitPromoteEvent: typeof r;
class r<Target = unknown> implements UnitPromoteEventPayload<Target> {
  target: Target;
  type: EventType.UnitPromote;
  constructor(target: Target) {
    ((this.target = target), (this.type = EventType.UnitPromote));
  }
}
__export_UnitPromoteEvent = r;
export { __export_UnitPromoteEvent as UnitPromoteEvent };
