import { PlayerResignedEvent } from '../event/PlayerResignedEvent';
import { Action } from './Action';
import { ActionType } from './ActionType';
import type { PlayerExitActionGame, PlayerExitActionPlayer } from './PlayerExitActionTypes';

let __export_ResignGameAction: typeof a;
class a extends Action {
  game: PlayerExitActionGame;
  localPlayerName: string | undefined;
  declare player: PlayerExitActionPlayer;

  constructor(game: PlayerExitActionGame, localPlayerName: string | undefined) {
    (super(ActionType.ResignGame), (this.game = game), (this.localPlayerName = localPlayerName));
  }
  process(): void {
    if (this.localPlayerName !== this.player.name) {
      let player = this.player;
      var assetsRedistributed = this.game.redistributeAllPlayerAssets(player);
      (this.game.removeAllPlayerAssets(player),
        player.isCombatant() && ((player.resigned = !0), this.game.events.dispatch(new PlayerResignedEvent(player, assetsRedistributed))));
    }
  }
}
__export_ResignGameAction = a;
export { __export_ResignGameAction as ResignGameAction };
