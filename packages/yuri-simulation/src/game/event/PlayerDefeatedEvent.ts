import { EventType } from './EventType';

export interface PlayerDefeatedEventPayload<Target = unknown> {
  target: Target;
  type: EventType.PlayerDefeated;
}

let __export_PlayerDefeatedEvent: typeof r;
class r<Target = unknown> implements PlayerDefeatedEventPayload<Target> {
  target: Target;
  type: EventType.PlayerDefeated;
  constructor(target: Target) {
    ((this.target = target), (this.type = EventType.PlayerDefeated));
  }
}
__export_PlayerDefeatedEvent = r;
export { __export_PlayerDefeatedEvent as PlayerDefeatedEvent };
