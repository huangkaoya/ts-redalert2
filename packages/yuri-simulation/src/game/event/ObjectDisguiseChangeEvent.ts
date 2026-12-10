import { EventType } from './EventType';

let __export_ObjectDisguiseChangeEvent: typeof r;
class r<Target = unknown> {
  target: Target;
  type: EventType.ObjectDisguiseChange;

  constructor(target: Target) {
    ((this.target = target), (this.type = EventType.ObjectDisguiseChange));
  }
}
__export_ObjectDisguiseChangeEvent = r;
export type ObjectDisguiseChangeEventPayload<Target = unknown> = r<Target>;
export { __export_ObjectDisguiseChangeEvent as ObjectDisguiseChangeEvent };
