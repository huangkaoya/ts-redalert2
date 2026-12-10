import { EventType } from './EventType';

let __export_ObjectLandEvent: typeof r;
class r<GameObject = unknown> {
  gameObject: GameObject;
  type: EventType.ObjectLand;

  constructor(gameObject: GameObject) {
    ((this.gameObject = gameObject), (this.type = EventType.ObjectLand));
  }
}
__export_ObjectLandEvent = r;
export { __export_ObjectLandEvent as ObjectLandEvent };
