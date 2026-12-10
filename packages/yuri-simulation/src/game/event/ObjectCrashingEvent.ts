import { EventType } from './EventType';

let __export_ObjectCrashingEvent: typeof r;
class r<GameObject = unknown> {
  gameObject: GameObject;
  type: EventType.ObjectCrashing;

  constructor(gameObject: GameObject) {
    ((this.gameObject = gameObject), (this.type = EventType.ObjectCrashing));
  }
}
__export_ObjectCrashingEvent = r;
export type ObjectCrashingEventPayload<GameObject = unknown> = r<GameObject>;
export { __export_ObjectCrashingEvent as ObjectCrashingEvent };
