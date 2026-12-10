import { EventType } from './EventType';
import type { SparkBurst } from '../particle/sparkSystem';

/** One overload hit on an InfiniteMindControl controller (CaptureManagerClass 0x471ADC). */
export class MindControlOverloadEvent<GameObject = unknown> {
  readonly type = EventType.MindControlOverload;
  readonly position: ThreeVector3Like;

  constructor(
    readonly gameObject: GameObject,
    position: ThreeVector3Like,
    /** MasterMindOverloadDeathSound: the first hit since the controller was last within its safe count. */
    readonly deathSound: boolean,
    readonly sparks: readonly SparkBurst[],
  ) {
    this.position = position.clone();
  }
}
