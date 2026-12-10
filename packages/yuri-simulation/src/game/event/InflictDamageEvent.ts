import { EventType } from './EventType';

class i<Target = unknown, Attacker = unknown> {
  target: Target;
  attacker: Attacker;
  damageHitPoints: number;
  currentHealth: number;
  prevHealth: number;
  type: EventType.InflictDamage;

  constructor(target: Target, attacker: Attacker, damageHitPoints: number, currentHealth: number, prevHealth: number) {
    ((this.target = target),
      (this.attacker = attacker),
      (this.damageHitPoints = damageHitPoints),
      (this.currentHealth = currentHealth),
      (this.prevHealth = prevHealth),
      (this.type = EventType.InflictDamage));
  }
}
export { i as InflictDamageEvent };
