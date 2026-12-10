import { PlayerDroppedEvent } from '../event/PlayerDroppedEvent';
import { Action } from './Action';
import { ActionType } from './ActionType';
import type { PlayerExitActionGame, PlayerExitActionPlayer } from './PlayerExitActionTypes';

let __export_DropPlayerAction: typeof a;
class a extends Action {
  game: PlayerExitActionGame;
  localPlayerName: string | undefined;
  declare player: PlayerExitActionPlayer;

  constructor(game: PlayerExitActionGame, localPlayerName: string | undefined) {
    (super(ActionType.DropPlayer), (this.game = game), (this.localPlayerName = localPlayerName));
  }
  process(): void {
    if (this.localPlayerName !== this.player.name) {
      let player = this.player;
      var assetsRedistributed: boolean;
      player.defeated ||
        ((assetsRedistributed = this.game.redistributeAllPlayerAssets(player)),
        this.game.removeAllPlayerAssets(player),
        (player.dropped = !0),
        this.game.events.dispatch(new PlayerDroppedEvent(player, assetsRedistributed)));
    }
  }
}
__export_DropPlayerAction = a;
export { __export_DropPlayerAction as DropPlayerAction };
