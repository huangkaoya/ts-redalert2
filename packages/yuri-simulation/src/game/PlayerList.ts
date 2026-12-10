import { SideType } from './SideType';
import type { NeutralPlayer } from './EconomyTypes';

export interface PlayerListEntry extends NeutralPlayer {
  name: string;
  country?: { side: SideType };
  /** Present on combatant {@link Player} instances; required for {@link Alliances}. */
  defeated: boolean;
  isObserver: boolean;
  isAi: boolean;
  isCombatant(): boolean;
}

let __export_PlayerList: typeof r;
class r<Player extends PlayerListEntry = PlayerListEntry> {
  players: Player[];

  constructor() {
    this.players = [];
  }
  addPlayer(player: Player): void {
    this.players.push(player);
  }
  getPlayerAt(index: number): Player | undefined {
    if (index >= this.players.length) throw new RangeError(`Player #${index} out of bounds`);
    return this.players[index];
  }
  getPlayerByName(name: string): Player {
    var player = this.players.find((entry) => entry.name === name);
    if (!player) throw new Error(`Player with name "${name}" not found`);
    return player;
  }
  getPlayerNumber(player: Player): number {
    var playerNumber = this.players.indexOf(player);
    if (-1 === playerNumber) throw new Error(`Player ${player.name} not found`);
    return playerNumber;
  }
  getCombatants(): Player[] {
    return this.players.filter((player) => player.isCombatant());
  }
  getNonNeutral(): Player[] {
    return this.players.filter((player) => !player.isNeutral);
  }
  getCivilian(): Player | undefined {
    return this.players.find((player) => player.country?.side === SideType.Civilian);
  }
  getAll(): Player[] {
    return this.players;
  }
};
__export_PlayerList = r;
export { __export_PlayerList as PlayerList };
