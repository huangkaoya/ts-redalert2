import { EventType } from './EventType';

export interface LeaveTransportEventPayload<Target = unknown> {
  target: Target;
  type: EventType.LeaveTransport;
}

let __export_LeaveTransportEvent: typeof r;
class r<Target = unknown> implements LeaveTransportEventPayload<Target> {
  target: Target;
  type: EventType.LeaveTransport;

  constructor(target: Target) {
    ((this.target = target), (this.type = EventType.LeaveTransport));
  }
}
__export_LeaveTransportEvent = r;
export { __export_LeaveTransportEvent as LeaveTransportEvent };
