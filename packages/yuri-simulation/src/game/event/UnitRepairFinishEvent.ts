import { EventType } from './EventType';

export interface UnitRepairFinishEventPayload<Target = unknown, From = unknown> {
  target: Target;
  from: From;
  type: EventType.UnitRepairFinish;
}

let __export_UnitRepairFinishEvent: typeof r;
class r<Target = unknown, From = unknown>
  implements UnitRepairFinishEventPayload<Target, From>
{
  target: Target;
  from: From;
  type: EventType.UnitRepairFinish;

  constructor(target: Target, from: From) {
    ((this.target = target), (this.from = from), (this.type = EventType.UnitRepairFinish));
  }
}
__export_UnitRepairFinishEvent = r;
export { __export_UnitRepairFinishEvent as UnitRepairFinishEvent };
