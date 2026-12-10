import { EventType } from './EventType';
let __export_TriggerAnimEvent: typeof r;
class r<Tile = unknown> {
  name: string;
  tile: Tile;
  type: EventType.TriggerAnim;
  persistentKey: string | undefined;
  remove: boolean;
  constructor(name: string, tile: Tile, persistentKey?: string, remove = false) {
    ((this.name = name),
      (this.tile = tile),
      (this.persistentKey = persistentKey),
      (this.remove = remove),
      (this.type = EventType.TriggerAnim));
  }
}
__export_TriggerAnimEvent = r;
export { __export_TriggerAnimEvent as TriggerAnimEvent };
