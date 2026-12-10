import { EventType } from './EventType';

/** A presentation event for a short, local impact flash. */
export class CombatImpactLightEvent {
  readonly type = EventType.CombatImpactLight;

  constructor(readonly position: ThreeVector3Like, readonly size: number) {}

  static emit(
    events: { dispatch(event: CombatImpactLightEvent): void },
    warhead: { bright: boolean; combatLightSize: number },
    position: ThreeVector3Like,
    damage: number,
  ): void {
    if (!warhead.bright) return;
    const size = warhead.combatLightSize > 0
      ? Math.trunc(Math.min(warhead.combatLightSize, 1) * 63)
      : Math.min(63, Math.max(21, (damage << 6) >> 8));
    if (size > 0) events.dispatch(new CombatImpactLightEvent(position.clone(), size));
  }
}
