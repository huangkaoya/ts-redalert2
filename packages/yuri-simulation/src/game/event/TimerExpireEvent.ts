import { EventType } from './EventType';
let __export_TimerExpireEvent: typeof r;
class r<Target = unknown> {
  target: Target;
  type: EventType.TimerExpire;
  constructor(target: Target) {
    ((this.target = target), (this.type = EventType.TimerExpire));
  }
}
__export_TimerExpireEvent = r;
export type TimerExpireEvent<Target = unknown> = r<Target>;
export { __export_TimerExpireEvent as TimerExpireEvent };
