import { EventType } from './EventType';

let __export_ObjectCloakChangeEvent: typeof r;
class r<Target = unknown> {
  target: Target;
  type: EventType.ObjectCloakChange;

  constructor(target: Target) {
    ((this.target = target), (this.type = EventType.ObjectCloakChange));
  }
}
__export_ObjectCloakChangeEvent = r;
export type ObjectCloakChangeEventPayload<Target = unknown> = r<Target>;
export { __export_ObjectCloakChangeEvent as ObjectCloakChangeEvent };
