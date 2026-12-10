import { EventType } from '../../event/EventType';
import { TriggerCondition, type TriggerConditionRef, type TriggerEventRef } from '../TriggerCondition';
import type { CombatRuntimeEvent, CombatTarget, ObjectDestroyCombatEvent } from './CombatConditionTypes';

type DestructionTrigger = TriggerConditionRef & { tag?: { id: string | number } };
type TaggedDestructionEvent = ObjectDestroyCombatEvent & { lossTag?: string | number | null };

let __export_DestroyedByAnyCondition: typeof r;
class r extends TriggerCondition<TriggerEventRef, DestructionTrigger, never, CombatTarget> {
  check(_game: unknown, events: ReadonlyArray<CombatRuntimeEvent>): CombatTarget[] {
    return events
      .filter((event): event is TaggedDestructionEvent => event.type === EventType.ObjectDestroy)
      .filter((event) => {
        // RecordKill raises event 7 when the kill has a source. Its Tag
        // callback precedes the alliance/score check, so splash and kills
        // by the same house count too. Source-free removal raises 48.
        if (!event.target.isTechno() || !event.attackerInfo?.player) return false;
        return event.lossTag === undefined
          ? this.targets.includes(event.target)
          : event.lossTag === this.trigger.tag?.id;
      })
      .map((event) => event.target);
  }
}
__export_DestroyedByAnyCondition = r;
export { __export_DestroyedByAnyCondition as DestroyedByAnyCondition };
