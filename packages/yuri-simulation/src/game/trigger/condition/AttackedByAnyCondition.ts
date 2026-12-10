import { EventType } from '../../event/EventType';
import { TriggerCondition, type TriggerConditionRef, type TriggerEventRef } from '../TriggerCondition';
import type { CombatRuntimeEvent, CombatRuntimeGame, CombatTarget, ObjectAttackedCombatEvent } from './CombatConditionTypes';

let __export_AttackedByAnyCondition: typeof r;
class r extends TriggerCondition<TriggerEventRef, TriggerConditionRef, never, CombatTarget> {
  check(game: CombatRuntimeGame, events: ReadonlyArray<CombatRuntimeEvent>): CombatTarget[] {
    return events
      .filter((event): event is ObjectAttackedCombatEvent => event.type === EventType.ObjectAttacked)
      .filter((event) => {
        const target = event.target;
        if (!target.isTechno() || !this.targets.includes(target)) return !1;
        const attacker = event.attacker?.player;
        return (!attacker || (!game.alliances.areAllied(attacker, target.owner) && attacker !== target.owner)) && !event.incidental;
      })
      .map((event) => event.target);
  }
}
__export_AttackedByAnyCondition = r;
export { __export_AttackedByAnyCondition as AttackedByAnyCondition };
