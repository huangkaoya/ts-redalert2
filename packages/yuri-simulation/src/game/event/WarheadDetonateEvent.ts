import { EventType } from './EventType';

class i<Target = unknown, Position = unknown, ExplodeAnim = unknown> {
  target: Target;
  position: Position;
  explodeAnim: ExplodeAnim;
  isLightningStrike: boolean;
  type: EventType.WarheadDetonate;

  constructor(target: Target, position: Position, explodeAnim: ExplodeAnim, isLightningStrike: boolean) {
    ((this.target = target),
      (this.position = position),
      (this.explodeAnim = explodeAnim),
      (this.isLightningStrike = isLightningStrike),
      (this.type = EventType.WarheadDetonate));
  }
}
export { i as WarheadDetonateEvent };
