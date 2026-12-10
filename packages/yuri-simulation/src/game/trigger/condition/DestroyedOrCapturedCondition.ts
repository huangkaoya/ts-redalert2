import { EventType } from '../../event/EventType';
import { TriggerCondition, type TriggerConditionRef, type TriggerEventRef, type TriggerPlayerRef } from '../TriggerCondition';
import type { DestroyedTarget, TargetRuntimeEvent } from './DestroyedConditionTypes';

type LossTrigger = TriggerConditionRef & { tag?: { id: string | number } };

let __export_DestroyedOrCapturedCondition: typeof s;
class s extends TriggerCondition<TriggerEventRef, LossTrigger, TriggerPlayerRef, DestroyedTarget> {
  constructor(event: TriggerEventRef, trigger: LossTrigger, private readonly includeConsumedUnits = false) {
    super(event, trigger);
  }

  check(_game: unknown, events: ReadonlyArray<{ type: EventType } | TargetRuntimeEvent>): DestroyedTarget[] {
    const targets: DestroyedTarget[] = [];
    for (const pending of events) {
      const event = pending as TargetRuntimeEvent;
      if (event.lossTag !== undefined && event.lossTag !== this.trigger.tag?.id) continue;
      let target: DestroyedTarget | undefined;
      if (event.type === EventType.ObjectDestroy || event.type === EventType.ObjectOwnerChange ||
          event.type === EventType.BuildingSaleCompleting ||
          (this.includeConsumedUnits && event.type === EventType.UnitConsumed)) {
        target = event.target;
      } else if (this.includeConsumedUnits && event.type === EventType.BuildingInfiltration) {
        // Infantry enters the building, then raises 48 on its own Tag before UnInit.
        target = event.source;
      }
      if (target?.isTechno() && (event.lossTag !== undefined || this.targets.includes(target))) targets.push(target);
    }
    return targets;
  }
}
__export_DestroyedOrCapturedCondition = s;
export { __export_DestroyedOrCapturedCondition as DestroyedOrCapturedCondition };
