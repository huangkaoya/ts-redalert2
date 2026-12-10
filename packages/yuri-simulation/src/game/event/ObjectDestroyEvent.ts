import { EventType } from './EventType';

export interface ObjectDestroyEventPayload<Target = unknown, AttackerInfo = unknown> {
  target: Target;
  attackerInfo: AttackerInfo;
  incidental: boolean;
  type: EventType.ObjectDestroy;
}

class i<Target = unknown, AttackerInfo = unknown> {
  target: Target;
  attackerInfo: AttackerInfo;
  incidental: boolean;
  type: EventType.ObjectDestroy;

  constructor(target: Target, attackerInfo: AttackerInfo, incidental: boolean) {
    ((this.target = target), (this.attackerInfo = attackerInfo), (this.incidental = incidental), (this.type = EventType.ObjectDestroy));
  }
}
export { i as ObjectDestroyEvent };
