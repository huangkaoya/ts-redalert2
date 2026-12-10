import { EventType } from '../../event/EventType';
import { TriggerCondition, type TriggerConditionRef, type TriggerEventRef } from '../TriggerCondition';
import type { BuildingInfiltrationEvent, InfiltrationRuntimeEvent, InfiltrationTarget } from './InfiltrationConditionTypes';
import { matchesScenarioHouseId } from '../ScenarioHouse';

let __export_SpiedByCondition: typeof s;
class s extends TriggerCondition<TriggerEventRef, TriggerConditionRef, never, InfiltrationTarget> {
  houseId: number;

  constructor(event: TriggerEventRef, trigger: TriggerConditionRef) {
    (super(event, trigger), (this.houseId = Number(event.params[1])));
  }
  check(_game: unknown, events: ReadonlyArray<InfiltrationRuntimeEvent>): InfiltrationTarget[] {
    return events
      .filter((event): event is BuildingInfiltrationEvent => event.type === EventType.BuildingInfiltration)
      .filter((event) => this.targets.includes(event.target) && matchesScenarioHouseId(event.source.owner, this.houseId))
      .map((event) => event.target);
  }
}
__export_SpiedByCondition = s;
export { __export_SpiedByCondition as SpiedByCondition };
