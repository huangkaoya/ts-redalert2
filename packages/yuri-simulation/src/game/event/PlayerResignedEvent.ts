import { EventType } from './EventType';

export interface PlayerResignedEventPayload<Target = unknown> {
  /** Optional: ObserveGameAction omits it (falsy at consumers). */
  assetsRedistributed: boolean | undefined;
  target: Target;
  type: EventType.PlayerResigned;
}

class r<Target = unknown> implements PlayerResignedEventPayload<Target> {
  target: Target;
  assetsRedistributed: boolean | undefined;
  type: EventType.PlayerResigned;
  constructor(target: Target, assetsRedistributed?: boolean) {
    ((this.target = target), (this.assetsRedistributed = assetsRedistributed), (this.type = EventType.PlayerResigned));
  }
}
export const PlayerResignedEvent: typeof r = r;
