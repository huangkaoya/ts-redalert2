import { EventType } from './EventType';

export interface UnitRepairStartEventPayload<Target = unknown> {
  target: Target;
  type: EventType.UnitRepairStart;
}

let __export_UnitRepairStartEvent: typeof r;
class r<Target = unknown> implements UnitRepairStartEventPayload<Target> {
  target: Target;
  type: EventType.UnitRepairStart;

  constructor(target: Target) {
    ((this.target = target), (this.type = EventType.UnitRepairStart));
  }
}
__export_UnitRepairStartEvent = r;
export { __export_UnitRepairStartEvent as UnitRepairStartEvent };
