import { Action } from './Action';
import * as AlliancesModule from '../Alliances';
import type { Alliance, AllianceCollection, AlliancePlayer } from '../Alliances';
import { AllianceChangeEvent, AllianceEventType } from '../event/AllianceChangeEvent';
import { NotifyAllianceChange } from '../trait/interface/NotifyAllianceChange';
import { ActionType } from './ActionType';

export type ToggleAlliancePlayer = AlliancePlayer;
export type ToggleAllianceState<Player extends ToggleAlliancePlayer> = Alliance<Player>;
export type ToggleAllianceCollection<Player extends ToggleAlliancePlayer> = AllianceCollection<Player>;

export interface ToggleAllianceChangeListener<Player extends ToggleAlliancePlayer, Game> {
  [notification: symbol]: (alliance: ToggleAllianceState<Player>, formed: boolean, game: Game) => void;
}

export interface ToggleAllianceGame<Player extends ToggleAlliancePlayer> {
  rules: { mpDialogSettings: { alliesAllowed: boolean; allyChangeAllowed: boolean } };
  alliances: ToggleAllianceCollection<Player>;
  events: { dispatch(event: InstanceType<typeof AllianceChangeEvent>): void };
  traits: { filter<T>(notification: typeof NotifyAllianceChange): T[] };
  getPlayer(id: number): Player;
  getPlayerNumber(player: Player): number;
  getCombatants(): Player[];
  onAllianceChange(alliance: ToggleAllianceState<Player>, from: Player, formed: boolean): void;
}

let __export_ToggleAllianceAction: typeof s;
class s<Player extends ToggleAlliancePlayer = ToggleAlliancePlayer> extends Action {
  game: ToggleAllianceGame<Player>;
  toPlayer!: Player;
  toggle!: boolean;
  declare player: Player;

  constructor(e: ToggleAllianceGame<Player>) {
    (super(ActionType.ToggleAlliance), (this.game = e));
  }
  static decodePayload(e: Uint8Array): { playerId: number; toggle: boolean } {
    return {
      playerId: e[0],
      toggle: Boolean(e[1]),
    };
  }
  static encodePayload(e: { playerId: number; toggle: boolean }): Uint8Array {
    return new Uint8Array([e.playerId, Number(e.toggle)]);
  }
  unserialize(e: Uint8Array): void {
    const t = s.decodePayload(e);
    ((this.toPlayer = this.game.getPlayer(t.playerId)), (this.toggle = t.toggle));
  }
  serialize(): Uint8Array {
    return s.encodePayload({
      playerId: this.game.getPlayerNumber(this.toPlayer),
      toggle: this.toggle,
    });
  }
  print(): string {
    return `Toggle alliance ${this.toggle ? 'on' : 'off'} with ` + this.toPlayer.name;
  }
  process(): void {
    const e = this.game.rules.mpDialogSettings;
    if (!e.alliesAllowed || !e.allyChangeAllowed) return;

    const i = this.player;
    const r = this.toPlayer;
    const s = this.game.alliances;
    if (i.defeated || !s.canRequestAlliance(r)) return;

    const t = s.findByPlayers(i, r);
    if (!t) {
      if (this.toggle && s.canFormAlliance(i, r)) {
        const e = s.request(i, r);
        e && this.game.events.dispatch(new AllianceChangeEvent(e, AllianceEventType.Requested, i));
      }
      return;
    }

    if (t.status === (AlliancesModule.AllianceStatus as { Formed: number }).Formed) {
      this.toggle || (s.breakAlliance(i, r), this.game.onAllianceChange(t, i, !1));
      return;
    }

    if (t.status !== (AlliancesModule.AllianceStatus as { Requested: number }).Requested) return;
    if (t.players.first === r) {
      if (this.toggle && s.canFormAlliance(i, r)) {
        s.acceptRequest(r, i);
        this.game.onAllianceChange(t, i, !0);
        const e = this.game.getCombatants().filter((e) => e !== i && !s.areAllied(i, e));
        if (1 === e.length) {
          const t = s.findByPlayers(e[0], i);
          t && s.cancelRequest(t.players.first, t.players.second);
        }
        const a = this.game.getCombatants().filter((e) => e !== r && !s.areAllied(r, e));
        if (1 === a.length) {
          const t = s.findByPlayers(a[0], r);
          t && s.cancelRequest(t.players.first, t.players.second);
        }
      }
      return;
    }

    if (!this.toggle) {
      s.cancelRequest(i, r);
      this.game.events.dispatch(new AllianceChangeEvent(t, AllianceEventType.Broken, i));
      this.game.traits.filter<ToggleAllianceChangeListener<Player, ToggleAllianceGame<Player>>>(NotifyAllianceChange).forEach((e) => {
        e[NotifyAllianceChange.onChange](t, !1, this.game);
      });
    }
  }
}
__export_ToggleAllianceAction = s;
export { __export_ToggleAllianceAction as ToggleAllianceAction };
