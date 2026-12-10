import { EventType } from '../../event/EventType';
import { TriggerCondition, type TriggerConditionRef, type TriggerEventRef, type TriggerPlayerRef } from '../TriggerCondition';

type CratePickupEvent<Target> = { type: EventType.CratePickup; source: Target };
type TriggerRuntimeEvent<Target> = { type: EventType } | CratePickupEvent<Target>;

let __export_PickupCrateCondition: typeof s;
class s<Target = unknown> extends TriggerCondition<TriggerEventRef, TriggerConditionRef, TriggerPlayerRef, Target> {
  check(_game: unknown, events: ReadonlyArray<TriggerRuntimeEvent<Target>>): Target[] {
    return events
      .filter((event): event is CratePickupEvent<Target> => event.type === EventType.CratePickup && 'source' in event && this.targets.includes(event.source))
      .map((event) => event.source);
  }
}
__export_PickupCrateCondition = s;
export { __export_PickupCrateCondition as PickupCrateCondition };
