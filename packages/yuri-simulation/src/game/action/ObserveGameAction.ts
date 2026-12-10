import { PlayerDefeatedEvent } from '../event/PlayerDefeatedEvent';
import { PlayerResignedEvent } from '../event/PlayerResignedEvent';
import { RadarOnOffEvent } from '../event/RadarOnOffEvent';
import { Action } from './Action';
import { ActionType } from './ActionType';

export interface ObserveGamePlayer {
  defeated: boolean;
  isObserver: boolean;
  resigned: boolean;
  radarTrait: { isDisabled(): boolean; setDisabled(disabled: boolean): void };
  isCombatant(): boolean;
}
export interface ObserveGameRuntime {
  removeAllPlayerAssets(player: ObserveGamePlayer): void;
  events: { dispatch(event: unknown): void };
  mapShroudTrait: { getPlayerShroud(player: ObserveGamePlayer): { revealAll(): void } | undefined };
}

let __export_ObserveGameAction: typeof o;
class o extends Action {
  game: ObserveGameRuntime;
  player!: ObserveGamePlayer;

  constructor(e: ObserveGameRuntime) {
    (super(ActionType.ObserveGame), (this.game = e));
  }
  process(): void {
    const e = this.player;
    let t: boolean;
    (this.game.removeAllPlayerAssets(e),
      !e.isCombatant() ||
        e.defeated ||
        e.isObserver ||
        ((e.resigned = !0),
        (e.defeated = !0),
        (e.isObserver = !0),
        this.game.events.dispatch(new PlayerResignedEvent(e)),
        this.game.events.dispatch(new PlayerDefeatedEvent(e)),
        this.game.mapShroudTrait.getPlayerShroud(e)?.revealAll(),
        (t = e.radarTrait.isDisabled()),
        e.radarTrait.setDisabled(!1),
        t && this.game.events.dispatch(new RadarOnOffEvent(e, !0))));
  }
}
__export_ObserveGameAction = o;
export { __export_ObserveGameAction as ObserveGameAction };
