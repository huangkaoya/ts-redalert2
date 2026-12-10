import { EventType } from './EventType';

export interface PowerChangeEventPayload<Target = unknown> {
  target: Target;
  power: number;
  drain: number;
  type: EventType.PowerChange;
}

let __export_PowerChangeEvent: typeof i;
class i<Target = unknown> implements PowerChangeEventPayload<Target> {
  target: Target;
  power: number;
  drain: number;
  type: EventType.PowerChange;

  constructor(target: Target, power: number, drain: number) {
    ((this.target = target), (this.power = power), (this.drain = drain), (this.type = EventType.PowerChange));
  }
}
__export_PowerChangeEvent = i;
export { __export_PowerChangeEvent as PowerChangeEvent };
