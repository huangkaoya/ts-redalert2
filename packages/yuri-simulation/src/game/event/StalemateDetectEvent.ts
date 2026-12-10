import { EventType } from './EventType';

export interface StalemateDetectEventPayload {
  type: EventType.StalemateDetect;
}

let __export_StalemateDetectEvent: typeof r;
class r implements StalemateDetectEventPayload {
  readonly type = EventType.StalemateDetect;
}
__export_StalemateDetectEvent = r;
export { __export_StalemateDetectEvent as StalemateDetectEvent };
