import { EventType } from './EventType';

export interface EnterTransportEventPayload<Target = unknown> {
  target: Target;
  type: EventType.EnterTransport;
}

let __export_EnterTransportEvent: typeof r;
class r<Target = unknown> implements EnterTransportEventPayload<Target> {
  target: Target;
  type: EventType.EnterTransport;

  constructor(target: Target) {
    ((this.target = target), (this.type = EventType.EnterTransport));
  }
}
__export_EnterTransportEvent = r;
export { __export_EnterTransportEvent as EnterTransportEvent };
