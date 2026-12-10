import { EventType } from './EventType';

export interface PlayerDroppedEventPayload<Target = unknown> {
  assetsRedistributed: boolean;
  target: Target;
  type: EventType.PlayerDropped;
}

let __export_PlayerDroppedEvent: typeof r;
class r<Target = unknown> implements PlayerDroppedEventPayload<Target> {
  target: Target;
  assetsRedistributed: boolean;
  type: EventType.PlayerDropped;
  constructor(target: Target, assetsRedistributed: boolean) {
    ((this.target = target), (this.assetsRedistributed = assetsRedistributed), (this.type = EventType.PlayerDropped));
  }
}
__export_PlayerDroppedEvent = r;
export { __export_PlayerDroppedEvent as PlayerDroppedEvent };
