import { EventType } from './EventType';

export class MindControlReleaseEvent {
  readonly type = EventType.MindControlRelease;
  readonly position: ThreeVector3Like;

  constructor(position: ThreeVector3Like, readonly soundOverride?: string) {
    this.position = position.clone();
  }
}
