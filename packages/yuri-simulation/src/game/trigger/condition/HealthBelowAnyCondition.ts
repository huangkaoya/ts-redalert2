import { EventType } from '../../event/EventType';
import { TriggerCondition, type TriggerConditionRef, type TriggerEventRef, type TriggerPlayerRef } from '../TriggerCondition';
import type { DestroyedTarget, HealthChangeRuntimeEvent } from './DestroyedConditionTypes';

let __export_HealthBelowAnyCondition: typeof s;
class s extends TriggerCondition<TriggerEventRef, TriggerConditionRef, TriggerPlayerRef, DestroyedTarget> {
  threshold: number;

  constructor(event: TriggerEventRef, trigger: TriggerConditionRef, threshold: number) {
    (super(event, trigger), (this.threshold = threshold));
  }
  check(_game: unknown, events: ReadonlyArray<{ type: EventType } | HealthChangeRuntimeEvent>): DestroyedTarget[] {
    return events
      .filter((event): event is HealthChangeRuntimeEvent => {
        if (event.type !== EventType.HealthChange) return !1;
        const healthEvent = event as HealthChangeRuntimeEvent;
        const target = healthEvent.target;
        // FirstDamaged uses threshold 100, so pristine targets cross from
        // exactly 100 to below 100. A strict previous-health comparison makes
        // that vanilla event impossible (SOV09's tagged President never
        // reaches its loss trigger).
        return !(!target.isTechno() || !this.targets.includes(target)) && healthEvent.currentHealth < this.threshold && healthEvent.prevHealth >= this.threshold;
      })
      .map((event) => event.target);
  }
}
__export_HealthBelowAnyCondition = s;
export { __export_HealthBelowAnyCondition as HealthBelowAnyCondition };
