import { NotifyTick } from './interface/NotifyTick';
import { RadialTileFinder } from '../../map/tileFinder/RadialTileFinder';
import { LandType } from '../../type/LandType';
import { ObjectType } from '../../../engine/type/ObjectType';
import { OreSpread } from '../../map/OreSpread';
import { TiberiumType } from '../../../engine/type/TiberiumType';
import { TiberiumTrait, type TiberiumMap, type TiberiumTile } from './TiberiumTrait';
import type { MapDisplayPosition, MapTilePosition3d } from '../../map/TileTypes';
import type { DirectionalTileCollection } from '../../map/tileFinder/DirectionalTileFinder';
import type { TileFinderBounds } from '../../map/tileFinder/TileFinderTypes';

export enum SpawnStatus {
  Idle,
  Spawning,
}

export type TiberiumTreeTile = MapTilePosition3d & MapDisplayPosition & TiberiumTile;
export interface TiberiumTreeRules {
  animationProbability: number;
}
export interface TiberiumTreeObject {
  tile: TiberiumTreeTile;
}
export interface TiberiumTreeOverlay {
  overlayId: number;
  value: number;
  isOverlay(): boolean;
  isTiberium(): boolean;
  traits: { get(trait: typeof TiberiumTrait): { getBailCount(): number; spawnBails(bails: number): void } };
}
export interface TiberiumTreeGame {
  map: TiberiumMap & {
    tiles: DirectionalTileCollection<TiberiumTreeTile>;
    mapBounds: TileFinderBounds<TiberiumTreeTile>;
    getObjectsOnTile(tile: TiberiumTreeTile): TiberiumTreeOverlay[];
  };
  rules: { getOverlayName(overlayId: number): string };
  createObject(type: ObjectType.Overlay, name: string): TiberiumTreeOverlay;
  spawnObject(object: TiberiumTreeOverlay, tile: TiberiumTreeTile): void;
}

let __export_TiberiumTreeTrait: typeof s;
class s {
  rules: TiberiumTreeRules;
  ticksSinceLastSpawn: number;
  cooldownTicks: number;
  status: SpawnStatus;
  constructor(e: TiberiumTreeRules) {
    ((this.rules = e),
      (this.ticksSinceLastSpawn = 0),
      (this.cooldownTicks = Math.floor(1 / this.rules.animationProbability)),
      (this.status = SpawnStatus.Idle));
  }
  [NotifyTick.onTick](e: TiberiumTreeObject, t: TiberiumTreeGame): void {
    ((this.status = SpawnStatus.Idle),
      this.ticksSinceLastSpawn++ > this.cooldownTicks &&
        ((this.ticksSinceLastSpawn = 0), (this.status = SpawnStatus.Spawning), this.spawnTiberium(e.tile, t)));
  }
  spawnTiberium(i: TiberiumTreeTile, r: TiberiumTreeGame): void {
    for (let o = 1; o <= 2; o++) {
      let e = new RadialTileFinder(
        r.map.tiles,
        r.map.mapBounds,
        i,
        {
          width: 1,
          height: 1,
        },
        o,
        o,
        (e) => TiberiumTrait.canBePlacedOn(e, r.map),
      );
      const s = e.getNextTile();
      if (s) {
        const a = OreSpread.calculateOverlayId(TiberiumType.Ore, s);
        if (void 0 === a) throw new Error('Expected an overlayId');
        const e = r.createObject(ObjectType.Overlay, r.rules.getOverlayName(a));
        return ((e.overlayId = a), (e.value = 3), void r.spawnObject(e, s));
      }
      e = new RadialTileFinder(
        r.map.tiles,
        r.map.mapBounds,
        i,
        {
          width: 1,
          height: 1,
        },
        o,
        o,
        (e) => e.landType === LandType.Tiberium,
      );
      let t: TiberiumTreeOverlay | undefined;
      for (; !t; ) {
        const n = e.getNextTile();
        if (!n) break;
        t = r.map
          .getObjectsOnTile(n)
          .find(
            (e) =>
              e.isOverlay() &&
              e.isTiberium() &&
              e.traits.get(TiberiumTrait).getBailCount() + 1 <= TiberiumTrait.maxBails,
          );
      }
      if (t) return void t.traits.get(TiberiumTrait).spawnBails(1);
    }
  }
}
__export_TiberiumTreeTrait = s;
export { __export_TiberiumTreeTrait as TiberiumTreeTrait };
