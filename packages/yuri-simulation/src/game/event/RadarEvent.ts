import { EventType } from './EventType';

export interface RadarEventPayload<Target = unknown, RadarEventType = unknown, Tile = unknown> {
  target: Target;
  radarEventType: RadarEventType;
  tile: Tile;
  type: EventType.RadarEvent;
}

let __export_RadarEvent: typeof i;
class i<Target = unknown, RadarEventType = unknown, Tile = unknown> implements RadarEventPayload<Target, RadarEventType, Tile> {
  target: Target;
  radarEventType: RadarEventType;
  tile: Tile;
  type: EventType.RadarEvent;

  constructor(target: Target, radarEventType: RadarEventType, tile: Tile) {
    ((this.target = target), (this.radarEventType = radarEventType), (this.tile = tile), (this.type = EventType.RadarEvent));
  }
}
__export_RadarEvent = i;
export { __export_RadarEvent as RadarEvent };
