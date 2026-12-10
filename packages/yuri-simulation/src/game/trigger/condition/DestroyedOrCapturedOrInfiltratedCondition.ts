import { EventType } from '../../event/EventType';
import { TriggerCondition, type TriggerConditionRef, type TriggerEventRef, type TriggerPlayerRef } from '../TriggerCondition';
import type { DestroyedTarget, TargetRuntimeEvent } from './DestroyedConditionTypes';

let __export_DestroyedByAnythingCondition: typeof s;
let __export_DestroyedOrCapturedOrInfiltratedCondition: typeof s;
class s extends TriggerCondition<TriggerEventRef, TriggerConditionRef, TriggerPlayerRef, DestroyedTarget> {
  eventsFilter: EventType[];

  constructor(...args: ConstructorParameters<typeof TriggerCondition>) {
    (super(...args), (this.eventsFilter = [EventType.ObjectDestroy]));
  }
  check(_game: unknown, events: ReadonlyArray<{ type: EventType } | TargetRuntimeEvent>): DestroyedTarget[] {
    return events
      .filter((event): event is TargetRuntimeEvent => {
        if (!this.eventsFilter.includes(event.type)) return !1;
        const target = (event as TargetRuntimeEvent).target;
        return !(!target.isTechno() || !this.targets.includes(target));
      })
      .map((event) => event.target);
  }
}
__export_DestroyedByAnythingCondition = s;
__export_DestroyedOrCapturedOrInfiltratedCondition = s;
export {
  __export_DestroyedByAnythingCondition as DestroyedByAnythingCondition,
  __export_DestroyedOrCapturedOrInfiltratedCondition as DestroyedOrCapturedOrInfiltratedCondition,
};
