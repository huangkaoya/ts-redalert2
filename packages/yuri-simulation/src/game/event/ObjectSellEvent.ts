import { EventType } from './EventType';

export interface ObjectSellEventPayload<Target = unknown> {
  target: Target;
  type: EventType.ObjectSell;
}

let __export_ObjectSellEvent: typeof r;
class r<Target = unknown> implements ObjectSellEventPayload<Target> {
  target: Target;
  type: EventType.ObjectSell;

  constructor(target: Target) {
    ((this.target = target), (this.type = EventType.ObjectSell));
  }
}
__export_ObjectSellEvent = r;
export { __export_ObjectSellEvent as ObjectSellEvent };
