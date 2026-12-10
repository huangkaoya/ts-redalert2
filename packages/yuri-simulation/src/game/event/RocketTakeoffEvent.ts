import { EventType } from './EventType';

export class RocketTakeoffEvent {
  readonly type = EventType.RocketTakeoff;
  readonly position: ThreeVector3Like;

  constructor(position: ThreeVector3Like) {
    this.position = position.clone();
  }
}
