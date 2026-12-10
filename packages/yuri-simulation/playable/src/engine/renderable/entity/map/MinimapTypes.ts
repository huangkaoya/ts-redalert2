import type { RectLike } from '../../../../util/geometry';
import type { EventLike } from '../../../../util/event';

export interface MapBoundsModel {
  onLocalResize: EventLike<void>;
  getClampedFullSize(): RectLike;
  getFullSize(): Pick<RectLike, 'width' | 'height'>;
  getLocalSize(): RectLike;
  getRawLocalSize(): RectLike;
}

export interface MinimapTile {
  rx: number;
  ry: number;
}

export interface MinimapTileCollection<Tile extends MinimapTile> {
  getAll(): Iterable<Tile>;
  getAllNeighbourTiles(tile: Tile): Tile[];
}

export interface MinimapMap<Tile extends MinimapTile> {
  mapBounds: MapBoundsModel;
  tiles: MinimapTileCollection<Tile>;
}

export interface MinimapColorModel<Tile extends MinimapTile> {
  getTileColor(tile: Tile): string | undefined;
}

export interface MinimapSize {
  width: number;
  height: number;
}
