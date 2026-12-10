import { EventType } from './EventType';

export interface BuildingRepairStartEventPayload<Target = unknown> {
  target: Target;
  type: EventType.BuildingRepairStart;
}

let __export_BuildingRepairStartEvent: typeof r;
class r<Target = unknown> implements BuildingRepairStartEventPayload<Target> { target: Target; type: EventType.BuildingRepairStart; constructor(target: Target) { ((this.target = target), (this.type = EventType.BuildingRepairStart)); } }
__export_BuildingRepairStartEvent = r;
export { __export_BuildingRepairStartEvent as BuildingRepairStartEvent };
