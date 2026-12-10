import { EventType } from '../../event/EventType';
import { TriggerCondition, type TriggerConditionRef, type TriggerEventRef } from '../TriggerCondition';
import type { CombatRuntimeEvent, CombatTarget, ObjectAttackedCombatEvent } from './CombatConditionTypes';
import { matchesScenarioHouseId } from '../ScenarioHouse';

let __export_AttackedByHouseCondition: typeof s;
class s extends TriggerCondition<TriggerEventRef, TriggerConditionRef, never, CombatTarget> {
  houseId: number;

  constructor(event: TriggerEventRef, trigger: TriggerConditionRef) {
    (super(event, trigger), (this.houseId = Number(event.params[1])));
  }
  check(_game: unknown, events: ReadonlyArray<CombatRuntimeEvent>): CombatTarget[] {
    return events
      .filter((event): event is ObjectAttackedCombatEvent => event.type === EventType.ObjectAttacked)
      .filter((event) => {
        const target = event.target;
        if (!target.isTechno() || !this.targets.includes(target)) return !1;
        const attacker = event.attacker?.player;
        if (!matchesScenarioHouseId(attacker, this.houseId)) return !1;
        // RA2 campaign maps use AttackedByHouse as a successful non-damaging
        // interaction event (notably mind control), paired with
        // FirstDamagedAny as the failure path. Do not let a damaging shot
        // satisfy both branches in the same scenario tick.
        return !events.some((candidate) =>
          (candidate.type === EventType.HealthChange || candidate.type === EventType.InflictDamage) &&
          'target' in candidate && candidate.target === target &&
          'currentHealth' in candidate && 'prevHealth' in candidate &&
          candidate.currentHealth < candidate.prevHealth);
      })
      .map((event) => event.target);
  }
}
__export_AttackedByHouseCondition = s;
export { __export_AttackedByHouseCondition as AttackedByHouseCondition };
