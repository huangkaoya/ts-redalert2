import { EventType } from './EventType';

export interface BuildingFailedPlaceEventPayload<Player = unknown, Tile = unknown> {
  name: string;
  player: Player;
  tile: Tile;
  type: EventType.BuildingFailedPlace;
}

let __export_BuildingFailedPlaceEvent: typeof i;
class i<Player = unknown, Tile = unknown>
  implements BuildingFailedPlaceEventPayload<Player, Tile>
{
  name: string;
  player: Player;
  tile: Tile;
  type: EventType.BuildingFailedPlace;
  constructor(name: string, player: Player, tile: Tile) {
    ((this.name = name), (this.player = player), (this.tile = tile), (this.type = EventType.BuildingFailedPlace));
  }
}
__export_BuildingFailedPlaceEvent = i;
export { __export_BuildingFailedPlaceEvent as BuildingFailedPlaceEvent };
