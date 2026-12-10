import { EventType } from './EventType';

export interface BuildingInfiltrationEventPayload<Target = unknown, Source = unknown> {
  target: Target;
  source: Source;
  type: EventType.BuildingInfiltration;
}

let __export_BuildingInfiltrationEvent: typeof r;
class r<Target = unknown, Source = unknown> implements BuildingInfiltrationEventPayload<Target, Source> {
  target: Target;
  source: Source;
  type: EventType.BuildingInfiltration;
  constructor(target: Target, source: Source) {
    ((this.target = target), (this.source = source), (this.type = EventType.BuildingInfiltration));
  }
}
__export_BuildingInfiltrationEvent = r;
export { __export_BuildingInfiltrationEvent as BuildingInfiltrationEvent };
