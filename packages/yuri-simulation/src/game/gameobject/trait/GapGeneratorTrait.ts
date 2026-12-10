import { GameSpeed } from '../../GameSpeed';
import { ShroudFlag } from '../../map/MapShroud';
import type { MapTilePosition3d } from '../../map/TileTypes';
import { Box2 } from '../../math/Box2';
import { Vector2 } from '../../math/Vector2';
import { TechnoRules } from '../../rules/TechnoRules';
import { RangeHelper, type RangeTileInput, type RangeTileOccupation } from '../unit/RangeHelper';
import { NotifyOwnerChange } from './interface/NotifyOwnerChange';
import { NotifySpawn } from './interface/NotifySpawn';
import { NotifyTick } from './interface/NotifyTick';
import { NotifyUnspawn } from './interface/NotifyUnspawn';
import { NotifyWarpChange } from './interface/NotifyWarpChange';

export interface GapGeneratorPlayer {
  buildings: Set<GapGeneratorBuilding>;
}
export interface GapGeneratorObject {
  tile: MapTilePosition3d;
  owner: GapGeneratorPlayer;
  rules: { revealToAll: boolean };
}
export interface GapGeneratorBuilding extends GapGeneratorObject {
  gapGeneratorTrait?: { radiusTiles: number };
  poweredTrait?: { isPoweredOn(): boolean };
  rules: GapGeneratorObject['rules'] & { spySat: boolean };
}
export interface GapGeneratorShroud {
  toggleFlagsAround(tile: MapTilePosition3d, radius: number, flag: number, enabled: boolean): void;
  unrevealAround(tile: MapTilePosition3d, radius: number): void;
  revealAround(tile: MapTilePosition3d, radius: number): void;
  revealFrom(object: GapGeneratorObject): void;
  revealObject(object: GapGeneratorObject): void;
}
export interface GapGeneratorGame {
  alliances: {
    getAllies(player: GapGeneratorPlayer): GapGeneratorPlayer[];
    areAllied(first: GapGeneratorPlayer, second: GapGeneratorPlayer): boolean;
  };
  map: {
    tileOccupation: RangeTileOccupation;
    technosByTile: { queryRange(range: Box2): Iterable<GapGeneratorObject> };
  };
  mapShroudTrait: { getPlayerShroud(player: GapGeneratorPlayer): GapGeneratorShroud | undefined };
  getCombatants(): Iterable<GapGeneratorPlayer>;
}

let __export_GapGeneratorTrait: typeof o;
class o {
  radiusTiles: number;
  refreshTicks: number;

  constructor(e: number) {
    ((this.radiusTiles = e), (this.refreshTicks = 0));
  }
  [NotifyTick.onTick](e: GapGeneratorBuilding, t: GapGeneratorGame): void {
    (0 < this.refreshTicks && this.refreshTicks--, this.refreshTicks <= 0 && this.update(e, t));
  }
  [NotifySpawn.onSpawn](e: GapGeneratorBuilding, t: GapGeneratorGame): void {
    this.markGapTilesForFriendlies(e, e.owner, t, !0);
  }
  [NotifyUnspawn.onUnspawn](e: GapGeneratorBuilding, t: GapGeneratorGame): void {
    (this.markGapTilesForFriendlies(e, e.owner, t, !1), this.update(e, t));
  }
  [NotifyOwnerChange.onChange](e: GapGeneratorBuilding, t: GapGeneratorPlayer, i: GapGeneratorGame): void {
    (this.markGapTilesForFriendlies(e, t, i, !1), this.markGapTilesForFriendlies(e, e.owner, i, !0), this.update(e, i));
  }
  [NotifyWarpChange.onChange](e: GapGeneratorBuilding, t: GapGeneratorGame, i: boolean): void {
    (this.markGapTilesForFriendlies(e, e.owner, t, !i), i && this.update(e, t));
  }
  markGapTilesForFriendlies(i: GapGeneratorBuilding, e: GapGeneratorPlayer, r: GapGeneratorGame, t: boolean): void {
    let s = [e, ...r.alliances.getAllies(e)], a: GapGeneratorBuilding[] | undefined;
    for (const n of s) {
      const e = r.mapShroudTrait.getPlayerShroud(n);
      if (e && (e.toggleFlagsAround(i.tile, this.radiusTiles, ShroudFlag.Darken, t), !t)) {
        if (!a) {
          const t = new RangeHelper(r.map.tileOccupation);
          a = s
            .map((e) => [...e.buildings])
            .flat()
            .filter(
              (e) =>
                e.gapGeneratorTrait &&
                e !== i &&
                t.tileDistance(e as RangeTileInput, i as RangeTileInput) <= e.gapGeneratorTrait.radiusTiles + this.radiusTiles,
            );
        }
        for (const o of a) e.toggleFlagsAround(o.tile, o.gapGeneratorTrait!.radiusTiles, ShroudFlag.Darken, !0);
      }
    }
  }
  update(t: GapGeneratorBuilding, i: GapGeneratorGame): void {
    this.refreshTicks = 5 * GameSpeed.BASE_TICKS_PER_SECOND;
    let r: Iterable<GapGeneratorObject> | undefined;
    const l = t.owner.buildings.has(t) && t.poweredTrait?.isPoweredOn();
    for (const s of i.getCombatants())
      if (s !== t.owner && !i.alliances.areAllied(t.owner, s)) {
        const e = i.mapShroudTrait.getPlayerShroud(s);
        if (e)
          if (l) {
            (e.unrevealAround(t.tile, this.radiusTiles),
              r ||
                ((r = i.map.technosByTile.queryRange(
                  new Box2(
                    new Vector2(t.tile.rx, t.tile.ry).addScalar(-(this.radiusTiles + TechnoRules.MAX_SIGHT)),
                    new Vector2(t.tile.rx, t.tile.ry).addScalar(this.radiusTiles + TechnoRules.MAX_SIGHT),
                  ),
                ))));
            for (const o of r)
              o.owner === s || i.alliances.areAllied(o.owner, s)
                ? e.revealFrom(o)
                : o.rules.revealToAll && e.revealObject(o);
          } else [...s.buildings].some((e) => e.rules.spySat) && e.revealAround(t.tile, this.radiusTiles);
      }
  }
}
__export_GapGeneratorTrait = o;
export { __export_GapGeneratorTrait as GapGeneratorTrait };
