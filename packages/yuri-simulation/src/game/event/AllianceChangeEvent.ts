import { EventType } from './EventType';

let __export_AllianceEventType: typeof i;
let __export_AllianceChangeEvent: typeof s;
enum i {
  Requested,
  Formed,
  Broken,
}
export interface AllianceChangeEventPayload<Alliance = unknown, From = unknown> {
  alliance: Alliance;
  changeType: i;
  from: From;
  type: EventType.AllianceChange;
}
class s<Alliance = unknown, From = unknown>
  implements AllianceChangeEventPayload<Alliance, From>
{
  alliance: Alliance;
  changeType: i;
  from: From;
  type: EventType.AllianceChange;

  constructor(alliance: Alliance, changeType: i, from: From) {
    ((this.alliance = alliance), (this.changeType = changeType), (this.from = from), (this.type = EventType.AllianceChange));
  }
}
__export_AllianceEventType = i;
__export_AllianceChangeEvent = s;
export { __export_AllianceEventType as AllianceEventType, __export_AllianceChangeEvent as AllianceChangeEvent };
