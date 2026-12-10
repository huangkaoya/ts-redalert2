import { EventType } from '../../event/EventType';
import { TriggerCondition } from '../TriggerCondition';

let __export_PickupCrateAnyCondition: typeof s;
class s extends TriggerCondition {
  check(_game: unknown, events: ReadonlyArray<{ type: EventType }>): boolean {
    return events.some((event) => event.type === EventType.CratePickup);
  }
}
__export_PickupCrateAnyCondition = s;
export { __export_PickupCrateAnyCondition as PickupCrateAnyCondition };
