import { EventType } from './EventType';

export interface ShipSubmergeChangeEventPayload<Target = unknown> {
  target: Target;
  type: EventType.ShipSubmergeChange;
}

let __export_ShipSubmergeChangeEvent: typeof r;
class r<Target = unknown> implements ShipSubmergeChangeEventPayload<Target> {
  target: Target;
  type: EventType.ShipSubmergeChange;

  constructor(target: Target) {
    ((this.target = target), (this.type = EventType.ShipSubmergeChange));
  }
}
__export_ShipSubmergeChangeEvent = r;
export { __export_ShipSubmergeChangeEvent as ShipSubmergeChangeEvent };
