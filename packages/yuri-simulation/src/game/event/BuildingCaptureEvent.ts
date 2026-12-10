import { EventType } from './EventType';

export interface BuildingCaptureEventPayload<Target = unknown, Owner = unknown> {
  target: Target;
  mindControlFrom?: Owner;
  type: EventType.BuildingCapture;
}

export class BuildingCaptureEvent<Target = unknown, Owner = unknown> implements BuildingCaptureEventPayload<Target, Owner> {
  readonly type = EventType.BuildingCapture;

  constructor(readonly target: Target, readonly mindControlFrom?: Owner) {}
}
