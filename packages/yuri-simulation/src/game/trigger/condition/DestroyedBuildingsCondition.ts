import { EventType } from '../../event/EventType';
import { TriggerCondition, type TriggerConditionRef, type TriggerEventRef } from '../TriggerCondition';
import { isScenarioTrackedObject, type ObjectDestroyRuntimeEvent, type TriggerRuntimeEvent } from './DestroyedConditionTypes';
import { matchesScenarioHouseName } from '../ScenarioHouse';

let __export_DestroyedBuildingsCondition: typeof s;
class s extends TriggerCondition {
  count: number;
  threshold: number;

  constructor(event: TriggerEventRef, trigger: TriggerConditionRef) {
    (super(event, trigger), (this.count = 0), (this.threshold = Number(event.params[1])));
  }
  check(_game: unknown, events: ReadonlyArray<TriggerRuntimeEvent>): boolean {
    if (!this.player) return !1;
    if (this.count >= this.threshold) return !0;
    for (const event of events)
      if (event.type === EventType.ObjectDestroy) {
        const target = (event as ObjectDestroyRuntimeEvent).target;
        target.isBuilding() && isScenarioTrackedObject(target) &&
          matchesScenarioHouseName(target.owner, this.trigger.houseName) && this.count++;
      }
    return this.count >= this.threshold;
  }
  canSkipWithoutRelevantEvents(): boolean {
    return this.count < this.threshold;
  }
}
__export_DestroyedBuildingsCondition = s;
export { __export_DestroyedBuildingsCondition as DestroyedBuildingsCondition };
