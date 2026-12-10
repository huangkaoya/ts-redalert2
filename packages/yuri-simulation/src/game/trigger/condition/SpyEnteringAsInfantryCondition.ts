import { EventType } from '../../event/EventType';
import { TriggerCondition, type TriggerConditionRef, type TriggerEventRef } from '../TriggerCondition';
import type { BuildingInfiltrationEvent, InfiltrationRuntimeEvent, InfiltrationTarget } from './InfiltrationConditionTypes';

let __export_SpyEnteringAsInfantryCondition: typeof s;
class s extends TriggerCondition<TriggerEventRef, TriggerConditionRef, never, InfiltrationTarget> {
  infantryIdx: number;

  constructor(event: TriggerEventRef, trigger: TriggerConditionRef) {
    (super(event, trigger), (this.infantryIdx = Number(event.params[1])));
  }
  check(_game: unknown, events: ReadonlyArray<InfiltrationRuntimeEvent>): InfiltrationTarget[] {
    return events
      .filter((event): event is BuildingInfiltrationEvent => event.type === EventType.BuildingInfiltration)
      .filter((event) => this.targets.includes(event.target) && event.source.disguiseTrait?.getDisguise()?.rules.index === this.infantryIdx)
      .map((event) => event.target);
  }
}
__export_SpyEnteringAsInfantryCondition = s;
export { __export_SpyEnteringAsInfantryCondition as SpyEnteringAsInfantryCondition };
