import { EventType } from './EventType';

export interface RadarOnOffEventPayload<Target = unknown> {
  radarEnabled: boolean;
  target: Target;
  type: EventType.RadarOnOff;
}

let __export_RadarOnOffEvent: typeof r;
class r<Target = unknown> implements RadarOnOffEventPayload<Target> {
  target: Target;
  radarEnabled: boolean;
  type: EventType.RadarOnOff;

  constructor(target: Target, radarEnabled: boolean) {
    ((this.target = target), (this.radarEnabled = radarEnabled), (this.type = EventType.RadarOnOff));
  }
}
__export_RadarOnOffEvent = r;
export { __export_RadarOnOffEvent as RadarOnOffEvent };
