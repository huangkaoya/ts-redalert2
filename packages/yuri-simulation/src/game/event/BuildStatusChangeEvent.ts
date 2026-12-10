import { EventType } from './EventType';

export interface BuildStatusChangeEventPayload<Target = unknown, Status = unknown> {
  target: Target;
  status: Status;
  type: EventType.BuildStatusChange;
}

let __export_BuildStatusChangeEvent: typeof r;
class r<Target = unknown, Status = unknown>
  implements BuildStatusChangeEventPayload<Target, Status>
{
  target: Target;
  status: Status;
  type: EventType.BuildStatusChange;
  constructor(target: Target, status: Status) {
    ((this.target = target), (this.status = status), (this.type = EventType.BuildStatusChange));
  }
}
__export_BuildStatusChangeEvent = r;
export { __export_BuildStatusChangeEvent as BuildStatusChangeEvent };
