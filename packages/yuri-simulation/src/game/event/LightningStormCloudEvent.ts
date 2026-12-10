import { EventType } from './EventType';

let __export_LightningStormCloudEvent: typeof r;
class r<Position = unknown> {
  position: Position;
  type: EventType.LightningStormCloud;

  constructor(position: Position) {
    ((this.position = position), (this.type = EventType.LightningStormCloud));
  }
}
__export_LightningStormCloudEvent = r;
export { __export_LightningStormCloudEvent as LightningStormCloudEvent };
