import { EventType } from './EventType';

export interface FactoryProduceUnitEventPayload<Target = unknown> {
  target: Target;
  type: EventType.FactoryProduceUnit;
}

let __export_FactoryProduceUnitEvent: typeof r;
class r<Target = unknown> {
  target: Target;
  type: EventType.FactoryProduceUnit;

  constructor(target: Target) {
    ((this.target = target), (this.type = EventType.FactoryProduceUnit));
  }
}
__export_FactoryProduceUnitEvent = r;
export { __export_FactoryProduceUnitEvent as FactoryProduceUnitEvent };
