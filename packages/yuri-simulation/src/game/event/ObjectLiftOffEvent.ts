import { EventType } from './EventType';

let __export_ObjectLiftOffEvent: typeof r;
class r<GameObject = unknown> {
  gameObject: GameObject;
  type: EventType.ObjectLiftOff;

  constructor(gameObject: GameObject) {
    ((this.gameObject = gameObject), (this.type = EventType.ObjectLiftOff));
  }
}
__export_ObjectLiftOffEvent = r;
export { __export_ObjectLiftOffEvent as ObjectLiftOffEvent };
