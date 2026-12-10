import { EventType } from './EventType';

export interface InsufficientFundsEventPayload<Target = unknown> {
  target: Target;
  type: EventType.InsufficientFunds;
}

let __export_InsufficientFundsEvent: typeof r;
class r<Target = unknown> implements InsufficientFundsEventPayload<Target> {
  target: Target;
  type: EventType.InsufficientFunds;

  constructor(target: Target) {
    ((this.target = target), (this.type = EventType.InsufficientFunds));
  }
}
__export_InsufficientFundsEvent = r;
export { __export_InsufficientFundsEvent as InsufficientFundsEvent };
