import { EventType } from './EventType';
let __export_PowerRestoreEvent: typeof r;
class r<Target = unknown> {
  target: Target;
  type: EventType.PowerRestore;
  constructor(target: Target) {
    ((this.target = target), (this.type = EventType.PowerRestore));
  }
}
__export_PowerRestoreEvent = r;
export { __export_PowerRestoreEvent as PowerRestoreEvent };
