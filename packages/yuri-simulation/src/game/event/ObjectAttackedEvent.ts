import { EventType } from './EventType';

let __export_ObjectAttackedEvent: typeof i;
class i<Target = unknown, Attacker = unknown> {
  target: Target;
  attacker: Attacker;
  incidental: boolean;
  type: EventType.ObjectAttacked;

  constructor(target: Target, attacker: Attacker, incidental: boolean) {
    ((this.target = target), (this.attacker = attacker), (this.incidental = incidental), (this.type = EventType.ObjectAttacked));
  }
}
__export_ObjectAttackedEvent = i;
export { __export_ObjectAttackedEvent as ObjectAttackedEvent };
