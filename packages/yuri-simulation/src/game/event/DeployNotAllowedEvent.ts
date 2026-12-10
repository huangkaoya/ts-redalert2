import { EventType } from './EventType';

export interface DeployNotAllowedEventPayload<Target = unknown> {
  target: Target;
  type: EventType.DeployNotAllowed;
}

let __export_DeployNotAllowedEvent: typeof r;
class r<Target = unknown> implements DeployNotAllowedEventPayload<Target> {
  target: Target;
  type: EventType.DeployNotAllowed;
  constructor(target: Target) {
    ((this.target = target), (this.type = EventType.DeployNotAllowed));
  }
}
__export_DeployNotAllowedEvent = r;
export { __export_DeployNotAllowedEvent as DeployNotAllowedEvent };
