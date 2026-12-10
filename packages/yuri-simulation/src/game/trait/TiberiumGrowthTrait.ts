import { ObjectType } from '../../engine/type/ObjectType';
import { OreSpread } from '../map/OreSpread';
import { OreOverlayTypes } from '../map/OreOverlayTypes';
import { TiberiumTrait } from '../gameobject/trait/TiberiumTrait';
import { NotifyTick } from './interface/NotifyTick';

/** Original TS/RA2 Logic growth pulse: 300 frames at 15 ticks/sec. */
const growthIntervalTicks = 300;

const neighborOffsets: ReadonlyArray<readonly [number, number]> = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];

type GrowthTile = {
  rx: number;
  ry: number;
  dx: number;
  dy: number;
  landType: number;
};

type GrowthOverlay = {
  name: string;
  overlayId: number;
  value: number;
  isSpawned: boolean;
  isDestroyed?: boolean;
  isOverlay(): boolean;
  isTiberium(): boolean;
  tile: GrowthTile;
  rules: { isVeins?: boolean; isVeinholeMonster?: boolean };
  traits: {
    get(trait: typeof TiberiumTrait): {
      getBailCount(): number;
      spawnBails(bails: number): void;
    };
  };
};

type GrowthRuntime = {
  currentTick: number;
  createObject(type: ObjectType.Overlay, name: string): GrowthOverlay;
  spawnObject(object: GrowthOverlay, tile: GrowthTile): void;
  getWorld(): { getAllObjects(): Iterable<GrowthOverlay> };
  rules: { getOverlayName(overlayId: number): string };
  map: {
    tiles: { getByMapCoords(rx: number, ry: number): GrowthTile | undefined };
    isWithinBounds(tile: GrowthTile): boolean;
    getGroundObjectsOnTile(tile: GrowthTile): Array<{ isSmudge(): boolean; isUnit(): boolean }>;
    getObjectsOnTile(tile: GrowthTile): GrowthOverlay[];
  };
};

export type TiberiumGrowthFlags = {
  tiberiumGrowthEnabled: boolean;
  veinGrowthEnabled: boolean;
};

/** Map-level ore/vein spread. Basic supplies the initial flags; actions 85/86 rewrite them. */
export class TiberiumGrowthTrait {
  tiberiumGrowthEnabled: boolean;
  veinGrowthEnabled: boolean;
  private lastGrowthTick = 0;

  constructor(flags: TiberiumGrowthFlags) {
    this.tiberiumGrowthEnabled = flags.tiberiumGrowthEnabled;
    this.veinGrowthEnabled = flags.veinGrowthEnabled;
  }

  setTiberiumGrowth(enabled: boolean): void {
    this.tiberiumGrowthEnabled = enabled;
  }

  setVeinGrowth(enabled: boolean): void {
    this.veinGrowthEnabled = enabled;
  }

  [NotifyTick.onTick](game: GrowthRuntime): void {
    if (game.currentTick === this.lastGrowthTick || game.currentTick % growthIntervalTicks !== 0) return;
    this.lastGrowthTick = game.currentTick;
    const sources = [...game.getWorld().getAllObjects()].filter((object) =>
      object.isOverlay() && object.isSpawned && !object.isDestroyed);
    if (this.tiberiumGrowthEnabled) {
      for (const overlay of sources) {
        if (overlay.isTiberium()) this.growTiberium(overlay, game);
      }
    }
    if (this.veinGrowthEnabled) {
      for (const overlay of sources) {
        if (overlay.rules.isVeins && !overlay.rules.isVeinholeMonster) this.growVein(overlay, game);
      }
    }
  }

  private growTiberium(source: GrowthOverlay, game: GrowthRuntime): void {
    const tiberiumType = OreOverlayTypes.getOverlayTibType(source.overlayId);
    if (tiberiumType === undefined) return;
    for (const [dx, dy] of neighborOffsets) {
      const tile = game.map.tiles.getByMapCoords(source.tile.rx + dx, source.tile.ry + dy);
      if (!tile || !game.map.isWithinBounds(tile)) continue;
      const existing = game.map.getObjectsOnTile(tile).find((object) => object.isOverlay() && object.isTiberium());
      if (existing) {
        const trait = existing.traits.get(TiberiumTrait);
        if (trait.getBailCount() < TiberiumTrait.maxBails) {
          trait.spawnBails(1);
          return;
        }
        continue;
      }
      if (!TiberiumTrait.canBePlacedOn(tile, game.map)) continue;
      const overlayId = OreSpread.calculateOverlayId(tiberiumType, tile);
      if (overlayId === undefined) continue;
      const overlay = game.createObject(ObjectType.Overlay, game.rules.getOverlayName(overlayId));
      overlay.overlayId = overlayId;
      overlay.value = 0;
      game.spawnObject(overlay, tile);
      return;
    }
  }

  private growVein(source: GrowthOverlay, game: GrowthRuntime): void {
    for (const [dx, dy] of neighborOffsets) {
      const tile = game.map.tiles.getByMapCoords(source.tile.rx + dx, source.tile.ry + dy);
      if (!tile || !game.map.isWithinBounds(tile)) continue;
      if (game.map.getObjectsOnTile(tile).some((object) => object.isOverlay() && object.rules.isVeins)) continue;
      if (!TiberiumTrait.canBePlacedOn(tile, game.map)) continue;
      const overlay = game.createObject(ObjectType.Overlay, source.name);
      overlay.overlayId = source.overlayId;
      overlay.value = 0;
      game.spawnObject(overlay, tile);
      return;
    }
  }
}
