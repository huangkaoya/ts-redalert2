import { fnv32a } from '../util/math';

export interface AlliancePlayer {
  name: string;
  defeated: boolean;
  isObserver: boolean;
  isAi: boolean;
  /** Neutral/civilian scenario Houses can be allied for targeting without granting sight. */
  isNeutral?: boolean;
  /** Campaign Houses only share full intelligence when both use the local control surface. */
  scenarioPlayerControl?: boolean;
  scenarioHouseName?: string;
  /** Snapshot of Country.MultiplayPassive used by campaign alliance visibility. */
  scenarioMultiplayPassive?: boolean;
  isCombatant(): boolean;
}
export interface AlliancePlayerList<Player extends AlliancePlayer> {
  getCombatants(): Player[];
  getPlayerNumber(player: Player): number;
}
export interface AlliancePlayers<Player extends AlliancePlayer> {
  first: Player;
  second: Player;
  has(player: Player): boolean;
  equals(players: AlliancePlayers<Player>): boolean;
}

class a<Player extends AlliancePlayer> implements AlliancePlayers<Player> {
  first: Player;
  second: Player;

  constructor(e: Player, t: Player) {
    ((this.first = e), (this.second = t));
  }
  has(e: Player): boolean {
    return this.first === e || this.second === e;
  }
  equals(e: AlliancePlayers<Player>): boolean {
    return (this.first === e.first && this.second === e.second) || (this.first === e.second && this.second === e.first);
  }
}

export enum AllianceStatus {
  Requested = 0,
  Formed = 1,
}

export interface Alliance<Player extends AlliancePlayer> {
  players: AlliancePlayers<Player>;
  status: AllianceStatus;
  /** Map-defined reciprocal alliances share sight without granting local control/intelligence. */
  sharesVision: boolean;
  /**
   * Scenario House `Allies=` masks are directional.  Ordinary multiplayer
   * alliances omit this field and remain symmetric.
   */
  scenarioDirections?: {
    firstToSecond: boolean;
    secondToFirst: boolean;
  };
}
export interface AllianceCollection<Player extends AlliancePlayer> {
  findByPlayers(first: Player, second: Player): Alliance<Player> | undefined;
  filterByPlayer(player: Player): Alliance<Player>[];
  request(first: Player, second: Player): Alliance<Player> | undefined;
  cancelRequest(first: Player, second: Player): void;
  acceptRequest(first: Player, second: Player): void;
  setAlliance(
    first: Player,
    second: Player,
    status: AllianceStatus,
    scenarioDefined?: boolean,
    sharesVision?: boolean,
  ): Alliance<Player>;
  breakAlliance(first: Player, second: Player): void;
  areAllied(first: Player, second: Player): boolean;
  getAllies(player: Player): Player[];
  haveSharedIntel(first: Player, second: Player): boolean;
  haveSharedVision(first: Player, second: Player): boolean;
  canRequestAlliance(player: Player): boolean;
  canFormAlliance(first: Player, second: Player): boolean;
  getHostilePlayers(): AlliancePlayers<Player>[];
  getHash(): number;
  debugGetState(): { first: Player; second: Player; status: AllianceStatus }[];
}

let __export_Alliances: typeof s;
class s<Player extends AlliancePlayer = AlliancePlayer> implements AllianceCollection<Player> {
  playerList: AlliancePlayerList<Player>;
  alliances: Alliance<Player>[];

  constructor(e: AlliancePlayerList<Player>) {
    ((this.playerList = e), (this.alliances = []));
  }
  findByPlayers(e: Player, t: Player): Alliance<Player> | undefined {
    const i = new a(e, t);
    return this.alliances.find((e) => e.players.equals(i));
  }
  filterByPlayer(t: Player): Alliance<Player>[] {
    return this.alliances.filter((e) => e.players.first === t || e.players.second === t);
  }
  request(e: Player, t: Player): Alliance<Player> | undefined {
    if (!this.canRequestAlliance(t)) throw new Error(`Player ${t.name} is not a human combatant.`);
    if (this.canFormAlliance(e, t)) {
      if (this.findByPlayers(e, t))
        throw new Error(
          "Can't request alliance because an alliance is already pending or formed between " +
            `${e.name} and ${t.name}.`,
        );
      return this.setAlliance(e, t, AllianceStatus.Requested);
    }
  }
  cancelRequest(e: Player, t: Player): void {
    const i = this.findByPlayers(e, t);
    if (!i || i.status !== AllianceStatus.Requested)
      throw new Error(`There is no pending alliance request for player ${t.name} from player ` + e.name);
    if (i.players.first !== e) throw new Error(`Can't cancel request initiated by the other player (${t.name})`);
    this.alliances.splice(this.alliances.indexOf(i), 1);
  }
  acceptRequest(t: Player, i: Player): void {
    if (this.canFormAlliance(t, i)) {
      const e = this.findByPlayers(t, i);
      if (!e || e.status !== AllianceStatus.Requested)
        throw new Error(`There is no pending alliance request for player ${i.name} from player ` + t.name);
      if (e.players.first !== t) throw new Error("Can't accept own alliance request for player " + i.name);
      e.status = AllianceStatus.Formed;
    }
  }
  setAlliance(
    e: Player,
    t: Player,
    i: AllianceStatus,
    scenarioDefined = false,
    sharesVision = !scenarioDefined,
  ): Alliance<Player> {
    if (!scenarioDefined && !this.canFormAlliance(e, t))
      throw new Error(`Can't form alliance between players \"${e.name}\" and \"${t.name}\"`);
    let r = this.findByPlayers(e, t);
    if (r) {
      if (!scenarioDefined || !r.scenarioDirections)
        throw new Error(`An alliance already exists between players ${e.name} and ` + t.name);
      if (r.players.first === e) r.scenarioDirections.firstToSecond = true;
      else r.scenarioDirections.secondToFirst = true;
      r.status = i;
      r.sharesVision ||= sharesVision;
      return r;
    }
    r = {
      players: new a(e, t),
      status: i,
      sharesVision,
      ...(scenarioDefined
        ? { scenarioDirections: { firstToSecond: true, secondToFirst: false } }
        : {}),
    };
    this.alliances.push(r);
    return r;
  }
  breakAlliance(e: Player, t: Player): void {
    const i = this.findByPlayers(e, t);
    if (!i || i.status !== AllianceStatus.Formed || !this.areAllied(e, t))
      throw new Error(`There is no alliance between player ${e.name} and player ` + t.name);
    if (i.scenarioDirections) {
      if (i.players.first === e) i.scenarioDirections.firstToSecond = false;
      else i.scenarioDirections.secondToFirst = false;
      if (i.scenarioDirections.firstToSecond || i.scenarioDirections.secondToFirst) return;
    }
    this.alliances.splice(this.alliances.indexOf(i), 1);
  }
  areAllied(e: Player, t: Player): boolean {
    const i = this.findByPlayers(e, t);
    if (!i || i.status !== AllianceStatus.Formed) return false;
    if (!i.scenarioDirections) return true;
    return i.players.first === e
      ? i.scenarioDirections.firstToSecond
      : i.scenarioDirections.secondToFirst;
  }
  getAllies(t: Player): Player[] {
    return this.filterByPlayer(t)
      .filter((e) => e.status === AllianceStatus.Formed)
      .map((e) => (e.players.first === t ? e.players.second : e.players.first))
      .filter((e) => this.areAllied(t, e));
  }
  haveSharedIntel(e: Player, t: Player): boolean {
    if (e.isObserver || t.isObserver || e === t) return true;
    if (!this.areAllied(e, t) || !this.areAllied(t, e)) return false;
    if (e.isNeutral === true || t.isNeutral === true) return false;
    // Full intelligence includes local-control information and is deliberately
    // narrower than sight. Reciprocal active scenario allies can contribute
    // live vision through haveSharedVision without becoming one command surface.
    if (e.scenarioHouseName !== undefined || t.scenarioHouseName !== undefined)
      return e.scenarioPlayerControl === true && t.scenarioPlayerControl === true;
    return true;
  }
  haveSharedVision(e: Player, t: Player): boolean {
    if (e.isObserver || t.isObserver || e === t) return true;
    const alliance = this.findByPlayers(e, t);
    if (
      !alliance ||
      alliance.status !== AllianceStatus.Formed ||
      !this.areAllied(e, t) ||
      !this.areAllied(t, e)
    ) return false;
    if (e.isNeutral === true || t.isNeutral === true) return false;
    if (e.scenarioMultiplayPassive === true || t.scenarioMultiplayPassive === true) return false;
    if (e.scenarioHouseName !== undefined || t.scenarioHouseName !== undefined) {
      if (e.scenarioPlayerControl === true && t.scenarioPlayerControl === true) return true;
      return alliance.sharesVision;
    }
    return true;
  }
  canRequestAlliance(e: Player): boolean {
    return e.isCombatant() && !e.isAi;
  }
  canFormAlliance(t: Player, i: Player): boolean {
    const e = this.getHostilePlayers();
    if (e.filter((e) => e.has(t) && !e.has(i)).length === 0) return false;
    if (e.filter((e) => e.has(i) && !e.has(t)).length === 0) return false;
    const r = new a(t, i);
    return !!e.filter((e) => !e.equals(r)).length;
  }
  getHostilePlayers(): AlliancePlayers<Player>[] {
    const i = this.playerList.getCombatants();
    const r: AlliancePlayers<Player>[] = [];
    for (let s = 0; s < i.length; s++)
      for (let e = s + 1; e < i.length; e++)
        (this.areAllied(i[s], i[e]) && this.areAllied(i[e], i[s])) || r.push(new a(i[s], i[e]));
    return r;
  }
  getHash(): number {
    return fnv32a(
      this.alliances
        .map((e) => {
          const values = [
            this.playerList.getPlayerNumber(e.players.first),
            this.playerList.getPlayerNumber(e.players.second),
            e.status,
          ];
          if (e.scenarioDirections)
            values.push(
              e.scenarioDirections.firstToSecond ? 1 : 0,
              e.scenarioDirections.secondToFirst ? 1 : 0,
            );
          return values;
        })
        .flat(),
    );
  }
  debugGetState(): { first: Player; second: Player; status: AllianceStatus }[] {
    return this.alliances.map((e) => ({
      first: e.players.first,
      second: e.players.second,
      status: e.status,
    }));
  }
}
__export_Alliances = s;
export { __export_Alliances as Alliances };
