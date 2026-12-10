import { EventType } from './EventType';

export interface ObjectUnspawnEventPayload<GameObject = unknown> {
  gameObject: GameObject;
  type: EventType.ObjectUnspawn;
}

let __export_ObjectUnspawnEvent: typeof r;
class r<GameObject = unknown> {
  gameObject: GameObject;
  type: EventType.ObjectUnspawn;

  constructor(gameObject: GameObject) {
    ((this.gameObject = gameObject), (this.type = EventType.ObjectUnspawn));
  }
}
__export_ObjectUnspawnEvent = r;
export { __export_ObjectUnspawnEvent as ObjectUnspawnEvent };
