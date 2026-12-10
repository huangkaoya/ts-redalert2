import { EventType } from './EventType';

export interface BridgeRepairEventPayload<Source = unknown, Tile = unknown> {
  source: Source;
  tile: Tile;
  type: EventType.BridgeRepair;
}

let __export_BridgeRepairEvent: typeof r;
class r<Source = unknown, Tile = unknown> implements BridgeRepairEventPayload<Source, Tile> {
  source: Source;
  tile: Tile;
  type: EventType.BridgeRepair;

  constructor(source: Source, tile: Tile) {
    ((this.source = source), (this.tile = tile), (this.type = EventType.BridgeRepair));
  }
}
__export_BridgeRepairEvent = r;
export { __export_BridgeRepairEvent as BridgeRepairEvent };
