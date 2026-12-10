import { EventType } from './EventType';

export interface BuildingEvacuateEventPayload<Target = unknown, Player = unknown> {
  target: Target;
  player: Player;
  type: EventType.BuildingEvacuate;
}

let __export_BuildingEvacuateEvent: typeof r;
class r<Target = unknown, Player = unknown>
  implements BuildingEvacuateEventPayload<Target, Player>
{
  target: Target;
  player: Player;
  type: EventType.BuildingEvacuate;
  constructor(target: Target, player: Player) {
    ((this.target = target), (this.player = player), (this.type = EventType.BuildingEvacuate));
  }
}
__export_BuildingEvacuateEvent = r;
export { __export_BuildingEvacuateEvent as BuildingEvacuateEvent };
