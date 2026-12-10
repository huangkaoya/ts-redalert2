import { EventType } from './EventType';

export interface BuildingGarrisonEventPayload<Target = unknown> {
  target: Target;
  type: EventType.BuildingGarrison;
}

let __export_BuildingGarrisonEvent: typeof r;
class r<Target = unknown> implements BuildingGarrisonEventPayload<Target> { target: Target; type: EventType.BuildingGarrison; constructor(target: Target) { ((this.target = target), (this.type = EventType.BuildingGarrison)); } }
__export_BuildingGarrisonEvent = r;
export { __export_BuildingGarrisonEvent as BuildingGarrisonEvent };
