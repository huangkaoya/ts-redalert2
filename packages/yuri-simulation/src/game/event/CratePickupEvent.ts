import { EventType } from './EventType';

export interface CratePickupEventPayload<
  Target = unknown,
  Player = unknown,
  Source = unknown,
  Tile = unknown,
> {
  target: Target;
  player: Player;
  source: Source;
  tile: Tile;
  type: EventType.CratePickup;
}

let __export_CratePickupEvent: typeof i;
class i<Target = unknown, Player = unknown, Source = unknown, Tile = unknown>
  implements CratePickupEventPayload<Target, Player, Source, Tile>
{
  target: Target;
  player: Player;
  source: Source;
  tile: Tile;
  type: EventType.CratePickup;
  constructor(target: Target, player: Player, source: Source, tile: Tile) {
    ((this.target = target), (this.player = player), (this.source = source), (this.tile = tile), (this.type = EventType.CratePickup));
  }
}
__export_CratePickupEvent = i;
export { __export_CratePickupEvent as CratePickupEvent };
