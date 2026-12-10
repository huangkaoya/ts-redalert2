import { EventType } from './EventType';

class i<Target = unknown, Tile = unknown> {
  target: Target;
  isChronoshift: boolean;
  prevTile: Tile;
  type: EventType.ObjectTeleport;

  constructor(target: Target, isChronoshift: boolean, prevTile: Tile) {
    ((this.target = target), (this.isChronoshift = isChronoshift), (this.prevTile = prevTile), (this.type = EventType.ObjectTeleport));
  }
}
export { i as ObjectTeleportEvent };
