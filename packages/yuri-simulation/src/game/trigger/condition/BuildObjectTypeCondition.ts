import { ObjectType } from '../../../engine/type/ObjectType';
import { EventType } from '../../event/EventType';
import { TriggerCondition, type TriggerConditionRef, type TriggerEventRef } from '../TriggerCondition';
import { matchesScenarioHouseName, type ScenarioHouseRef } from '../ScenarioHouse';

type SpawnedObject = { owner: ScenarioHouseRef; type: ObjectType; rules: { index: number } };
type ObjectSpawnEvent = { type: EventType.ObjectSpawn; gameObject: SpawnedObject };
type TriggerRuntimeEvent = { type: EventType } | ObjectSpawnEvent;

let __export_BuildObjectTypeCondition: typeof s;
class s extends TriggerCondition {
  objectType: ObjectType;
  objectIndex: number;

  constructor(event: TriggerEventRef, trigger: TriggerConditionRef, objectType: ObjectType) {
    (super(event, trigger), (this.objectType = objectType), (this.objectIndex = Number(event.params[1])));
  }
  check(_game: unknown, events: ReadonlyArray<TriggerRuntimeEvent>): boolean {
    return events.some((event) => {
      if (event.type !== EventType.ObjectSpawn) return false;
      const object = (event as ObjectSpawnEvent).gameObject;
      return object.type === this.objectType && object.rules.index === this.objectIndex &&
        matchesScenarioHouseName(object.owner, this.trigger.houseName);
    });
  }
}
__export_BuildObjectTypeCondition = s;
export { __export_BuildObjectTypeCondition as BuildObjectTypeCondition };
