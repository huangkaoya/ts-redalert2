import { EventType } from './EventType';

export interface PingLocationEventPayload<Tile = unknown, Player = unknown> {
  tile: Tile;
  player: Player;
  type: EventType.PingLocation;
}

let __export_PingLocationEvent: typeof r;
class r<Tile = unknown, Player = unknown> implements PingLocationEventPayload<Tile, Player> {
  tile: Tile;
  player: Player;
  type: EventType.PingLocation;

  constructor(tile: Tile, player: Player) {
    ((this.tile = tile), (this.player = player), (this.type = EventType.PingLocation));
  }
}
__export_PingLocationEvent = r;
export { __export_PingLocationEvent as PingLocationEvent };
