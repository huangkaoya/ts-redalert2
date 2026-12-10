import { EventType } from './EventType';

export interface BuildingPlaceEventPayload<Target = unknown> {
  target: Target;
  type: EventType.BuildingPlace;
}

let __export_BuildingPlaceEvent: typeof r;
class r<Target = unknown> implements BuildingPlaceEventPayload<Target> { target: Target; type: EventType.BuildingPlace; constructor(target: Target) { ((this.target = target), (this.type = EventType.BuildingPlace)); } }
__export_BuildingPlaceEvent = r;
export { __export_BuildingPlaceEvent as BuildingPlaceEvent };
