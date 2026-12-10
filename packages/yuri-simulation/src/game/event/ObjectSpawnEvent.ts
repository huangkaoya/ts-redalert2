import { EventType } from './EventType';

export interface ObjectSpawnEventPayload<GameObject = unknown> {
  gameObject: GameObject;
  type: EventType.ObjectSpawn;
}

let __export_ObjectSpawnEvent: typeof r;
class r<GameObject = unknown> {
  gameObject: GameObject;
  type: EventType.ObjectSpawn;

  constructor(gameObject: GameObject) {
    ((this.gameObject = gameObject), (this.type = EventType.ObjectSpawn));
  }
}
__export_ObjectSpawnEvent = r;
export { __export_ObjectSpawnEvent as ObjectSpawnEvent };
