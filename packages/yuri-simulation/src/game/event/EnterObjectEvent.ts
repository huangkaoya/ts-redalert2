import { EventType } from './EventType';

export interface EnterObjectEventPayload<Target = unknown, Source = unknown> {
  target: Target;
  source: Source;
  type: EventType.EnterObject;
}

let __export_EnterObjectEvent: typeof r;
class r<Target = unknown, Source = unknown> implements EnterObjectEventPayload<Target, Source> {
  target: Target;
  source: Source;
  type: EventType.EnterObject;

  constructor(target: Target, source: Source) {
    ((this.target = target), (this.source = source), (this.type = EventType.EnterObject));
  }
}
__export_EnterObjectEvent = r;
export { __export_EnterObjectEvent as EnterObjectEvent };
