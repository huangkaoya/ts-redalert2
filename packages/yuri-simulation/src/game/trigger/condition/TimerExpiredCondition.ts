import { EventType } from '../../event/EventType';
import { TriggerCondition } from '../TriggerCondition';

let __export_TimerExpiredCondition: typeof s;
class s extends TriggerCondition {
  check(_game: unknown, events: ReadonlyArray<{ type: EventType }>): boolean {
    return events.some((event) => event.type === EventType.TimerExpire);
  }
}
__export_TimerExpiredCondition = s;
export { __export_TimerExpiredCondition as TimerExpiredCondition };
