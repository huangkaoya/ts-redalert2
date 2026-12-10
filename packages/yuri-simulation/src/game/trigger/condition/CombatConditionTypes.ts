import { EventType } from '../../event/EventType';

import type { TriggerCountryIdPlayerRef } from '../TriggerCondition';

export type CombatPlayer = TriggerCountryIdPlayerRef;
export type CombatTarget = { isTechno(): boolean; owner: CombatPlayer };
export type CombatAttacker = { player?: CombatPlayer };
export type CombatRuntimeGame = { alliances: { areAllied(player: CombatPlayer, owner: CombatPlayer): boolean } };
export type ObjectDestroyCombatEvent = {
  type: EventType.ObjectDestroy;
  target: CombatTarget;
  attackerInfo?: CombatAttacker;
  incidental?: boolean;
};
export type ObjectAttackedCombatEvent = {
  type: EventType.ObjectAttacked;
  target: CombatTarget;
  attacker?: CombatAttacker;
  incidental?: boolean;
};
export type DamageCombatEvent = {
  type: EventType.HealthChange | EventType.InflictDamage;
  target: CombatTarget;
  currentHealth: number;
  prevHealth: number;
};
export type CombatRuntimeEvent = { type: EventType } | ObjectDestroyCombatEvent | ObjectAttackedCombatEvent | DamageCombatEvent;
