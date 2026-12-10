import { EventType } from './EventType';

export interface LightningStormManifestEventPayload<Target = unknown> {
  target: Target;
  type: EventType.LightningStormManifest;
}

let __export_LightningStormManifestEvent: typeof r;
class r<Target = unknown> {
  target: Target;
  type: EventType.LightningStormManifest;

  constructor(target: Target) {
    ((this.target = target), (this.type = EventType.LightningStormManifest));
  }
}
__export_LightningStormManifestEvent = r;
export { __export_LightningStormManifestEvent as LightningStormManifestEvent };
