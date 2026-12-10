import type { MapTilePosition } from '../map/TileTypes';

export type PlayerUnitVisibility = 'self' | 'allied' | 'hostile' | 'enemy';

export interface PlayerGameApi<PlayerData, Rule, ObjectData = unknown, UnitSnapshot = unknown> {
  getPlayerData(playerName: string): PlayerData;
  isPlayerDefeated(playerName: string): boolean;
  areAlliedPlayers(playerName: string, otherPlayerName: string): boolean;
  canPlaceBuilding(playerName: string, buildingName: string, tile: MapTilePosition): boolean;
  getVisibleUnits(playerName: string, visibility: PlayerUnitVisibility, filter?: (rule: Rule) => boolean): number[];
  getVisibleUnitsData(playerName: string, visibility: PlayerUnitVisibility, filter?: (rule: Rule) => boolean): ObjectData[];
  getVisibleUnitData(playerName: string, visibility: PlayerUnitVisibility, filter?: (rule: Rule) => boolean): UnitSnapshot[];
}

const gameApiByPlayerApi = new WeakMap<object, PlayerGameApi<unknown, unknown>>();

let __export_ReadonlyPlayerApi: typeof i;
class i<PlayerData = unknown, Rule = unknown, Production = unknown, ObjectData = unknown, UnitSnapshot = unknown> {
  name: string;
  production: Production;

  constructor(e: string, t: PlayerGameApi<PlayerData, Rule, ObjectData, UnitSnapshot>, r: Production) {
    ((this.name = e), (this.production = r), gameApiByPlayerApi.set(this, t));
  }
  protected get gameApi(): PlayerGameApi<PlayerData, Rule, ObjectData, UnitSnapshot> {
    return gameApiByPlayerApi.get(this) as PlayerGameApi<PlayerData, Rule, ObjectData, UnitSnapshot>;
  }
  getPlayerData(): PlayerData {
    return this.gameApi.getPlayerData(this.name);
  }
  isDefeated(): boolean {
    return this.gameApi.isPlayerDefeated(this.name);
  }
  isAlliedWith(e: string): boolean {
    return this.gameApi.areAlliedPlayers(this.name, e);
  }
  canPlaceBuilding(e: string, t: MapTilePosition): boolean {
    return this.gameApi.canPlaceBuilding(this.name, e, t);
  }
  getVisibleUnits(e: PlayerUnitVisibility, t: (rule: Rule) => boolean = () => !0): number[] {
    return this.gameApi.getVisibleUnits(this.name, e, t);
  }
  getVisibleUnitsData(e: PlayerUnitVisibility, t: (rule: Rule) => boolean = () => !0): ObjectData[] {
    return this.gameApi.getVisibleUnitsData(this.name, e, t);
  }
  getVisibleUnitData(e: PlayerUnitVisibility, t: (rule: Rule) => boolean = () => !0): UnitSnapshot[] {
    return this.gameApi.getVisibleUnitData(this.name, e, t);
  }
}
__export_ReadonlyPlayerApi = i;
export { __export_ReadonlyPlayerApi as ReadonlyPlayerApi };
