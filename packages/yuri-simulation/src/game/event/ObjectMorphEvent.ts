import { EventType } from './EventType';

export interface ObjectMorphEventPayload<From = unknown, To = unknown> {
  from: From;
  to: To;
  type: EventType.ObjectMorph;
}

let __export_ObjectMorphEvent: typeof r;
class r<From = unknown, To = unknown>
  implements ObjectMorphEventPayload<From, To>
{
  from: From;
  to: To;
  type: EventType.ObjectMorph;

  constructor(from: From, to: To) {
    ((this.from = from), (this.to = to), (this.type = EventType.ObjectMorph));
  }
}
__export_ObjectMorphEvent = r;
export { __export_ObjectMorphEvent as ObjectMorphEvent };
