import type { RangeTileOccupation } from '../gameobject/unit/RangeHelper';

export type DisguiseDetectable = object;

export interface SharedDetectTile {
  rx: number;
  ry: number;
}

export interface SharedDetectFoundation {
  height: number;
  width: number;
}

export interface SharedDetectDisguiseStore {
  add(gameObject: DisguiseDetectable): void;
  delete(gameObject: DisguiseDetectable): void;
  has(gameObject: DisguiseDetectable): boolean;
}

export interface SharedDetectPlayer {
  sharedDetectDisguiseTrait?: SharedDetectDisguiseStore;
}

export interface SharedDetectGameObject<Player extends SharedDetectPlayer> {
  disguiseTrait?: unknown;
  owner: Player;
  poweredTrait?: { isPoweredOn(): boolean };
  rules: { detectDisguiseRange: number };
  tile: SharedDetectTile;
  getFoundation(): SharedDetectFoundation;
  isBuilding(): boolean;
  isInfantry(): boolean;
  isTechno(): boolean;
  isVehicle(): boolean;
}

export interface SharedDetectGame<Player extends SharedDetectPlayer> {
  alliances: { getAllies(player: Player): Iterable<Player> };
  areFriendly(first: SharedDetectGameObject<Player>, second: SharedDetectGameObject<Player>): boolean;
  getCombatants(): Iterable<Player>;
  map: {
    technosByTile: { queryRange(bounds: unknown): Iterable<SharedDetectGameObject<Player>> };
    tileOccupation: RangeTileOccupation;
  };
}
