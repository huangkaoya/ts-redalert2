import { RadialTileFinder } from '../map/tileFinder/RadialTileFinder';
import { SuperWeaponEffect } from './SuperWeaponEffect';
import type { MapTilePosition } from '../map/TileTypes';
import type { DirectionalTileCollection } from '../map/tileFinder/DirectionalTileFinder';
import type { TileFinderBounds } from '../map/tileFinder/TileFinderTypes';

export interface IronCurtainAttacker<Owner> { player: Owner; }
export interface IronCurtainObject<Owner, Game, Tile extends MapTilePosition> {
  tile: Tile;
  isDestroyed: boolean;
  rules: { missileSpawn: boolean; organic: boolean };
  invulnerableTrait: { setActiveFor(duration: number, currentTick: number): void };
  parasiteableTrait?: { isInfested(): boolean; destroyParasite(attacker: IronCurtainAttacker<Owner>, game: Game): void };
  isTechno(): boolean;
  isUnit(): boolean;
  isVehicle(): boolean;
  isAircraft(): boolean;
}
export interface IronCurtainGame<Owner, Tile extends MapTilePosition> {
  rules: { combatDamage: { ironCurtainDuration: number } };
  map: {
    tiles: DirectionalTileCollection<Tile>;
    mapBounds: TileFinderBounds<Tile>;
    getGroundObjectsOnTile(tile: Tile): IronCurtainObject<Owner, IronCurtainGame<Owner, Tile>, Tile>[];
  };
  currentTick: number;
  destroyObject(object: IronCurtainObject<Owner, IronCurtainGame<Owner, Tile>, Tile>, attacker: IronCurtainAttacker<Owner>): void;
}

let __export_IronCurtainEffect: typeof r;
class r<Owner = unknown, Tile extends MapTilePosition = MapTilePosition> extends SuperWeaponEffect<
  unknown,
  Owner,
  Tile,
  IronCurtainGame<Owner, Tile>
> {
  onStart(e: IronCurtainGame<Owner, Tile>): void {
    var t,
      i,
      r = e.rules.combatDamage.ironCurtainDuration,
      s: IronCurtainAttacker<Owner> = {
        player: this.owner,
      };
    let a = new RadialTileFinder(
      e.map.tiles,
      e.map.mapBounds,
      this.tile,
      {
        width: 1,
        height: 1,
      },
      0,
      1,
      () => !0,
    );
    for (; (t = a.getNextTile()); )
      for (i of e.map.getGroundObjectsOnTile(t))
        !i.isTechno() ||
          i.isDestroyed ||
          (i.isUnit() && i.tile !== t) ||
          i.rules.missileSpawn ||
          (i.rules.organic
            ? e.destroyObject(i, s)
            : (i.invulnerableTrait.setActiveFor(r, e.currentTick),
              (i.isVehicle() || i.isAircraft()) &&
                i.parasiteableTrait?.isInfested() &&
                i.parasiteableTrait.destroyParasite(s, e)));
  }
  onTick(_e: IronCurtainGame<Owner, Tile>): boolean {
    return !0;
  }
}
__export_IronCurtainEffect = r;
export { __export_IronCurtainEffect as IronCurtainEffect };
