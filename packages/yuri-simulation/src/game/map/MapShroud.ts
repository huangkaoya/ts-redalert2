import { EventDispatcher, type EventLike } from "../../util/event";
import { GameSpeed } from "../GameSpeed";
import { TerrainType } from "../../engine/type/TerrainType";
import { clamp } from "../../util/math";
import { runtimePerformanceMonitor } from "../../util/RuntimePerformanceMonitor";
const TEMPORARY_REVEAL_SECONDS = 5;
const OBJECT_REVEAL_RADIUS = 4.25;
const SIGHT_ELEVATION_OFFSET = 4;
const TEMPORARY_REVEAL_RADIUS = 3;
const SHROUD_TYPE_BITS = 3;
const SHROUD_TYPE_MASK = (1 << SHROUD_TYPE_BITS) - 1;

export enum ShroudType {
  Unexplored,
  TemporaryReveal,
  Explored,
}

export enum ShroudFlag {
  Darken = 8,
  RevealedForDiscovery = 16,
}

export interface ShroudTile {
  rx: number;
  ry: number;
  terrainType: TerrainType;
  z: number;
}

export interface ShroudTileCollection<Tile extends ShroudTile> {
  getAll(): Iterable<Tile>;
  getByMapCoords(rx: number, ry: number): Tile | undefined;
  getMapSize(): {
    height: number;
    width: number;
  };
  getMaxTileHeight(): number;
}

export interface ShroudCoordinates {
  sx: number;
  sy: number;
}

export interface ShroudMapCoordinates {
  rx: number;
  ry: number;
}

export interface MapShroudObject<Tile extends ShroudTile> {
  /** Sight radius; absent/0 means revealFrom is a no-op. */
  sight?: number;
  tile: Tile;
  tileElevation: number;
  wallTrait?: unknown;
  isBuilding(): boolean;
}

export type MapShroudChange =
  | {
      type: "incremental";
      coords: ShroudCoordinates[];
    }
  | {
      type: "full" | "clear" | "cover";
    };

interface ShroudInvalidation {
  center: ShroudCoordinates;
  elevation: number;
  radius: number;
}

type ShroudValueFilter = ShroudType | ShroudType[] | undefined;
type ShroudFlagOperation = {
  clearFlags?: number;
  setFlags?: number;
};


class MapShroudImpl<Tile extends ShroudTile = ShroudTile> {
  invalidations: Map<number, ShroudInvalidation>;
  private readonly visualReveals = new Map<number, ShroudInvalidation>();
  temporaryReveals: Map<ShroudCoordinates, number>;
  fullInvalidation: boolean;
  private readonly _onChange: EventDispatcher<MapShroudChange, MapShroudImpl<Tile>>;
  declare tiles: Uint8Array;
  declare size: {
    height: number;
    width: number;
  };
  declare padding: number;
  declare tileElevation: Uint8Array;

  constructor(private readonly isPlayableCell?: (tile: ShroudTile) => boolean) {
    ((this.invalidations = new Map()),
      (this.temporaryReveals = new Map()),
      (this.fullInvalidation = false),
      (this._onChange = new EventDispatcher()));
  }

  get onChange(): EventLike<MapShroudChange, MapShroudImpl<Tile>> {
    return this._onChange.asEvent();
  }

  fromTiles(tiles: ShroudTileCollection<Tile>): this {
    const mapSize = tiles.getMapSize();
    const maxTileHeight = tiles.getMaxTileHeight();
    const padding = (maxTileHeight + (maxTileHeight % 2)) / 2;
    ((this.padding = padding),
      (this.size = {
        width: mapSize.width + padding,
        height: mapSize.height + padding,
      }),
      (this.tiles = new Uint8Array(this.size.width * this.size.height)),
      this.tiles.fill(ShroudType.Unexplored),
      (this.tileElevation = new Uint8Array(
        this.size.width * this.size.height,
      )));
    for (const tile of tiles.getAll()) {
      const tileIndex = this.getTileIndex(tile);
      this.tileElevation[tileIndex] = Math.max(
        this.tileElevation[tileIndex],
        tile.terrainType === TerrainType.Cliff && 0 < tile.z
          ? tile.z - 1
          : tile.z,
      );
    }
    return this;
  }

  getSize(): { height: number; width: number } {
    return this.size;
  }

  getTileIndex(tile: ShroudTile): number {
    const { sx, sy } = this.rxyzToSxy(tile.rx, tile.ry, tile.z);
    return sx + sy * this.size.width;
  }

  rxyzToSxy(rx: number, ry: number, z: number): ShroudCoordinates {
    const elevation = (z |= 0) + (z % 2);
    return {
      sx: rx - elevation / 2 + this.padding,
      sy: ry - elevation / 2 + this.padding,
    };
  }

  sxyzToRxy(sx: number, sy: number, z: number): ShroudMapCoordinates {
    return {
      rx: sx + Math.ceil(z / 2) - this.padding,
      ry: sy + Math.ceil(z / 2) - this.padding,
    };
  }

  shroudCoordsToWorld(coords: ShroudCoordinates): ShroudMapCoordinates {
    return this.sxyzToRxy(coords.sx, coords.sy, 0);
  }

  findTilesAtShroudCoords(
    coords: ShroudCoordinates,
    tiles: ShroudTileCollection<Tile>,
  ): Tile[] {
    const maxTileHeight = tiles.getMaxTileHeight();
    const found: Tile[] = [];
    // Odd-height terrain shares the same projected shroud plane as the next
    // even height (for example z=3 projects with elevation 4).  Iterate every
    // real terrain height and only round for the coordinate conversion;
    // otherwise incremental minimap redraws can never resolve odd plateaus.
    for (let tileHeight = 0; tileHeight <= maxTileHeight; tileHeight++) {
      const projectedElevation = tileHeight + (tileHeight % 2);
      const { rx, ry } = this.sxyzToRxy(coords.sx, coords.sy, projectedElevation);
      const tile = tiles.getByMapCoords(rx, ry);
      tile?.z === tileHeight && found.push(tile);
    }
    return found;
  }

  clone(): MapShroudImpl<Tile> {
    const shroud = new MapShroudImpl<Tile>(this.isPlayableCell);
    return (
      (shroud.tiles = this.tiles.slice()),
      (shroud.size = this.size),
      (shroud.padding = this.padding),
      (shroud.tileElevation = this.tileElevation),
      shroud
    );
  }

  copy(shroud: MapShroudImpl<Tile>): void {
    ((this.tiles = shroud.tiles.slice()),
      (this.size = shroud.size),
      (this.padding = shroud.padding),
      (this.tileElevation = shroud.tileElevation));
  }

  merge(shroud: MapShroudImpl<Tile>): void {
    if (
      this.size.width !== shroud.size.width ||
      this.size.height !== shroud.size.height
    )
      throw new Error("Size mismatch");
    const sourceTiles = shroud.tiles;
    for (let index = 0, length = this.tiles.length; index < length; index++)
      this.tiles[index] =
        Math.max(
          sourceTiles[index] & SHROUD_TYPE_MASK,
          this.tiles[index] & SHROUD_TYPE_MASK,
        ) |
        (((sourceTiles[index] | this.tiles[index]) >> SHROUD_TYPE_BITS) <<
          SHROUD_TYPE_BITS);
  }

  isShrouded(tile: ShroudTile, elevation = 0): boolean {
    const coords = this.rxyzToSxy(tile.rx, tile.ry, tile.z + elevation);
    return this.getShroudTypeByShroudCoords(coords) === ShroudType.Unexplored;
  }

  canDiscoverAt(tile: ShroudTile, elevation = 0): boolean {
    const { sx, sy } = this.rxyzToSxy(tile.rx, tile.ry, tile.z + elevation);
    if (sx < 0 || sy < 0 || sx >= this.size.width || sy >= this.size.height) return false;
    return !!(this.tiles[sx + sy * this.size.width] & ShroudFlag.RevealedForDiscovery);
  }

  getShroudType(tile: ShroudTile, elevation = 0): ShroudType {
    return this.getShroudTypeByShroudCoords(this.rxyzToSxy(tile.rx, tile.ry, tile.z + elevation));
  }

  isFlagged(tile: ShroudTile, flags: ShroudFlag): boolean {
    return 0 !== (this.tiles[this.getTileIndex(tile)] & flags);
  }

  getShroudTypeByTileCoords(rx: number, ry: number, z: number): ShroudType {
    return this.getShroudTypeByShroudCoords(this.rxyzToSxy(rx, ry, z));
  }

  getShroudTypeByShroudCoords({ sx, sy }: ShroudCoordinates): ShroudType {
    return sx < 0 || sy < 0 || sx >= this.size.width || sy >= this.size.height
      ? ShroudType.Unexplored
      : this.tiles[sx + sy * this.size.width] & SHROUD_TYPE_MASK;
  }

  invalidateFull(): void {
    this.fullInvalidation = true;
  }

  invalidate(
    center: ShroudCoordinates,
    elevation: number,
    radius: number,
    invalidations = this.invalidations,
  ): void {
    const index = center.sx + center.sy * this.size.width;
    let invalidation = invalidations.get(index);
    (invalidation ||
      ((invalidation = {
        center,
        elevation: 0,
        radius: 0,
      }),
        invalidations.set(index, invalidation)),
      (invalidation.elevation = Math.max(invalidation.elevation, elevation)),
      (invalidation.radius = Math.max(invalidation.radius, radius)));
  }

  revealFrom(object: MapShroudObject<Tile>): void {
    if (!(object.isBuilding() && object.wallTrait)) {
      const sight = object.sight;
      if (sight) {
        const elevation = object.tile.z + object.tileElevation;
        this.invalidate(
          this.rxyzToSxy(object.tile.rx, object.tile.ry, elevation),
          elevation,
          sight,
          this.isPlayableCell?.(object.tile) === false ? this.visualReveals : this.invalidations,
        );
      }
    }
  }

  revealAround(tile: ShroudTile, radius: number): void {
    this.invalidate(
      this.rxyzToSxy(tile.rx, tile.ry, tile.z),
      Number.POSITIVE_INFINITY,
      radius,
    );
  }

  unrevealAround(tile: ShroudTile, radius: number): void {
    const changed: ShroudCoordinates[] = [];
    const center = this.rxyzToSxy(tile.rx, tile.ry, tile.z);
    (this.setValueAround(
      center,
      radius,
      Number.POSITIVE_INFINITY,
      changed,
      ShroudType.Unexplored,
      ShroudType.Explored,
      { clearFlags: ShroudFlag.RevealedForDiscovery },
    ),
      this._onChange.dispatch(this, {
        type: "incremental",
        coords: changed,
      }));
  }

  revealTemporarily(object: MapShroudObject<Tile>): void {
    const center = this.rxyzToSxy(
      object.tile.rx,
      object.tile.ry,
      object.tile.z + object.tileElevation,
    );
    this.temporaryReveals.set(
      center,
      TEMPORARY_REVEAL_SECONDS * GameSpeed.BASE_TICKS_PER_SECOND,
    );
  }

  revealObject(object: MapShroudObject<Tile>): void {
    this.invalidate(
      this.rxyzToSxy(
        object.tile.rx,
        object.tile.ry,
        object.tile.z + object.tileElevation,
      ),
      Number.POSITIVE_INFINITY,
      OBJECT_REVEAL_RADIUS,
      this.visualReveals,
    );
  }

  toggleFlagsAround(
    tile: ShroudTile,
    radius: number,
    flags: ShroudFlag,
    enabled: boolean,
  ): void {
    const changed: ShroudCoordinates[] = [];
    const center = this.rxyzToSxy(tile.rx, tile.ry, tile.z);
    (this.setValueAround(
      center,
      radius,
      Number.POSITIVE_INFINITY,
      changed,
      undefined,
      undefined,
      enabled
        ? {
            setFlags: flags,
          }
        : {
            clearFlags: flags,
          },
    ),
      this._onChange.dispatch(this, {
        type: "incremental",
        coords: changed,
      }));
  }

  update(): void {
    const shroudStartedAt = runtimePerformanceMonitor.begin("shroud");
    runtimePerformanceMonitor.increment("shroudUpdates");
    runtimePerformanceMonitor.increment("shroudInvalidationCenters", this.invalidations.size + this.visualReveals.size);
    runtimePerformanceMonitor.increment(
      "shroudTemporaryReveals",
      this.temporaryReveals.size,
    );
    try {
      const changed: ShroudCoordinates[] = [];
      for (const invalidation of this.invalidations.values())
        this.setValueAround(
          invalidation.center,
          invalidation.radius,
          invalidation.elevation,
          changed,
          ShroudType.Explored,
          undefined,
          { setFlags: ShroudFlag.RevealedForDiscovery },
        );
      this.invalidations.clear();
      // RevealToAll's presentation update exposes the device's neighborhood.
      // That update does not deliver Techno discovery to the neighboring Houses.
      for (const reveal of this.visualReveals.values())
        this.setValueAround(
          reveal.center,
          reveal.radius,
          reveal.elevation,
          changed,
          ShroudType.Explored,
          [ShroudType.Unexplored, ShroudType.TemporaryReveal],
        );
      this.visualReveals.clear();
      (this.temporaryReveals.size &&
        this.temporaryReveals.forEach((ticks, center) => {
          ticks <= 0
            ? (this.setValueAround(
                center,
                TEMPORARY_REVEAL_RADIUS,
                Number.POSITIVE_INFINITY,
                changed,
                ShroudType.Unexplored,
                ShroudType.TemporaryReveal,
              ),
              this.temporaryReveals.delete(center))
            : (ticks ===
                TEMPORARY_REVEAL_SECONDS *
                  GameSpeed.BASE_TICKS_PER_SECOND &&
                this.setValueAround(
                  center,
                  TEMPORARY_REVEAL_RADIUS,
                  Number.POSITIVE_INFINITY,
                  changed,
                  ShroudType.TemporaryReveal,
                  ShroudType.Unexplored,
                ),
              this.temporaryReveals.set(center, ticks - 1));
        }),
        this.fullInvalidation
          ? ((this.fullInvalidation = false),
            runtimePerformanceMonitor.increment("shroudFullInvalidations"),
            this._onChange.dispatch(this, {
              type: "full",
            }))
          : changed.length &&
            this._onChange.dispatch(this, {
              type: "incremental",
              coords: changed,
            }));
      runtimePerformanceMonitor.increment("shroudChangedTiles", changed.length);
    } finally {
      runtimePerformanceMonitor.end("shroud", shroudStartedAt);
    }
  }

  setValueAround(
    center: ShroudCoordinates,
    radius: number,
    elevation: number,
    changed: ShroudCoordinates[],
    shroudType: ShroudType | undefined,
    onlyIf: ShroudValueFilter = undefined,
    { setFlags, clearFlags }: ShroudFlagOperation = {},
  ): void {
    const roundedRadius = Math.ceil(radius);
    const left = clamp(center.sx - roundedRadius, 0, this.size.width - 1);
    const right = clamp(center.sx + roundedRadius, 0, this.size.width - 1);
    const top = clamp(center.sy - roundedRadius, 0, this.size.height - 1);
    const bottom = clamp(center.sy + roundedRadius, 0, this.size.height - 1);
    const width = this.size.width;
    for (let sx = left; sx <= right; sx++)
      for (let sy = top; sy <= bottom; sy++) {
        const index = sx + sy * width;
        const oldShroudType = this.tiles[index] & SHROUD_TYPE_MASK;
        const oldFlags =
          (this.tiles[index] >> SHROUD_TYPE_BITS) << SHROUD_TYPE_BITS;
        let nextFlags = oldFlags;
        if (setFlags !== undefined) nextFlags |= setFlags;
        if (clearFlags !== undefined) nextFlags &= ~clearFlags;
        const nextShroudType = shroudType ?? oldShroudType;
        if (nextShroudType === oldShroudType && nextFlags === oldFlags) continue;
        if (onlyIf !== undefined &&
          (typeof onlyIf === "number" ? onlyIf !== oldShroudType : !onlyIf.includes(oldShroudType))) continue;
        const dx = sx - center.sx;
        const dy = sy - center.sy;
        if (dx * dx + dy * dy > radius * radius + 1 ||
          this.tileElevation[index] >= elevation + SIGHT_ELEVATION_OFFSET) continue;
        this.tiles[index] = nextShroudType | nextFlags;
        if (nextShroudType !== oldShroudType || ((oldFlags ^ nextFlags) & ~ShroudFlag.RevealedForDiscovery)) changed.push({ sx, sy });
      }
  }

  revealAll(): void {
    (this.tiles.fill(ShroudType.Explored | ShroudFlag.RevealedForDiscovery),
      this._onChange.dispatch(this, {
        type: "clear",
      }));
  }

  reset(): void {
    (this.tiles.fill(ShroudType.Unexplored),
      this._onChange.dispatch(this, {
        type: "cover",
      }));
  }
}
export const MapShroud: typeof MapShroudImpl = MapShroudImpl;
export type MapShroud<Tile extends ShroudTile = ShroudTile> = MapShroudImpl<Tile>;
