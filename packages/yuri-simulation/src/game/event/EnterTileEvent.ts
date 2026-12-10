import { EventType } from './EventType';

let __export_EnterTileEvent: typeof r;
class r<Target = unknown, Source = unknown> {
  target: Target;
  source: Source;
  type: EventType.EnterTile;

  constructor(target: Target, source: Source) {
    ((this.target = target), (this.source = source), (this.type = EventType.EnterTile));
  }
}
__export_EnterTileEvent = r;
export { __export_EnterTileEvent as EnterTileEvent };
