import { EventType } from './EventType';

let __export_TriggerTextEvent: typeof r;
class r {
  readonly label: string;
  readonly type: EventType.TriggerText;

  constructor(label: string) {
    ((this.label = label), (this.type = EventType.TriggerText));
  }
}
__export_TriggerTextEvent = r;
export { __export_TriggerTextEvent as TriggerTextEvent };
