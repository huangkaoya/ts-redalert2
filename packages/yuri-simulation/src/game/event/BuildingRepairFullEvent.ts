import { EventType } from './EventType';

export interface BuildingRepairFullEventPayload<Target = unknown, Source = unknown> {
  target: Target;
  source: Source;
  type: EventType.BuildingRepairFull;
}

let __export_BuildingRepairFullEvent: typeof r;
class r<Target = unknown, Source = unknown> implements BuildingRepairFullEventPayload<Target, Source> {
  target: Target;
  source: Source;
  type: EventType.BuildingRepairFull;
  constructor(target: Target, source: Source) {
    ((this.target = target), (this.source = source), (this.type = EventType.BuildingRepairFull));
  }
}
__export_BuildingRepairFullEvent = r;
export { __export_BuildingRepairFullEvent as BuildingRepairFullEvent };
