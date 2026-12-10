import { EventType } from './EventType';
let __export_CheerEvent: typeof r;
class r<Player = unknown> {
  player: Player;
  type: EventType.Cheer;
  constructor(player: Player) {
    ((this.player = player), (this.type = EventType.Cheer));
  }
}
__export_CheerEvent = r;
export { __export_CheerEvent as CheerEvent };
