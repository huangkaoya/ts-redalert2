import { rectClampPoint, rectContainsPoint, rectEquals, type RectLike } from '../../util/geometry';
import { EventDispatcher, type EventLike } from '../../util/event';
import { Coords } from '../Coords';

interface MapBoundsMapFile {
  fullSize: Pick<RectLike, 'width' | 'height'>;
  localSize: RectLike;
}

interface MapBoundsTheater {
  getCutoffTileHeight(): number;
}

interface MapTilePosition {
  dx: number;
  dy: number;
  z: number;
}

interface WorldPosition {
  x: number;
  y: number;
  z?: number;
}

export class MapBounds {
  mapCutoffHeight = 0;
  mapBuildableSize: RectLike = { x: 0, y: 0, width: 0, height: 0 };
  localSize: RectLike = { x: 0, y: 0, width: 0, height: 0 };
  fullSize: Pick<RectLike, 'width' | 'height'> = { width: 0, height: 0 };
  clampedFullSize: RectLike = { x: 0, y: 0, width: 0, height: 0 };
  rawLocalSize: RectLike = { x: 0, y: 0, width: 0, height: 0 };
  private readonly onLocalResizeDispatcher = new EventDispatcher<void>();

  get onLocalResize(): EventLike<void> {
    return this.onLocalResizeDispatcher.asEvent();
  }

  fromMapFile(mapFile: MapBoundsMapFile, theater: MapBoundsTheater): this {
    this.fullSize = { width: 2 * mapFile.fullSize.width, height: 2 * mapFile.fullSize.height };
    this.clampedFullSize = {
      x: 1,
      y: 2,
      width: 2 * (mapFile.fullSize.width - 1) - 1 / Coords.ISO_TILE_SIZE,
      height: 2 * (mapFile.fullSize.height - 1) + 1 - 1 / Coords.ISO_TILE_SIZE,
    };
    this.mapCutoffHeight = Math.max(9, theater.getCutoffTileHeight());
    const x = Math.max(2, mapFile.localSize.x);
    return this.updateRawLocalSize({
      x,
      y: mapFile.localSize.y,
      width: Math.min(mapFile.fullSize.width - 2 - x, mapFile.localSize.width),
      height: mapFile.localSize.height,
    });
  }

  updateRawLocalSize(rawLocalSize: RectLike): this {
    if (rectEquals(rawLocalSize, this.rawLocalSize)) return this;
    // The scenario resize action replaces MapClass's LocalSize rectangle.
    // Its network of cells and objects still uses the original full map.
    this.localSize = this.computeLocalSize(rawLocalSize, this.fullSize.height / 2, this.mapCutoffHeight);
    this.rawLocalSize = { ...rawLocalSize };
    this.mapBuildableSize = {
      x: this.localSize.x,
      y: this.localSize.y + 4,
      width: this.localSize.width - 2,
      height: this.localSize.height - 8,
    };
    this.onLocalResizeDispatcher.dispatch(this);
    return this;
  }

  computeLocalSize(size: RectLike, halfFullHeight: number, cutoffHeight: number): RectLike {
    return {
      x: 2 * size.x,
      y: 2 * size.y - 4,
      height: Math.min(2 * (size.height + 5) - 1, 2 * halfFullHeight - 2 * (size.y - 3) - cutoffHeight),
      width: 2 * size.width,
    };
  }

  getLocalSize(): RectLike { return this.localSize; }
  getRawLocalSize(): RectLike { return this.rawLocalSize; }
  getFullSize(): Pick<RectLike, 'width' | 'height'> { return this.fullSize; }
  getClampedFullSize(): RectLike { return this.clampedFullSize; }

  isWithinBounds(tile: MapTilePosition): boolean {
    return rectContainsPoint(this.mapBuildableSize, { x: tile.dx, y: tile.dy - tile.z });
  }

  clampWithinBounds(tile: MapTilePosition): Pick<MapTilePosition, 'dx' | 'dy'> {
    const point = rectClampPoint(this.mapBuildableSize, { x: tile.dx, y: tile.dy - tile.z });
    let y = point.y + (point.x % 2) - (point.y % 2);
    if (y > this.mapBuildableSize.y + this.mapBuildableSize.height) y -= 2;
    return { dx: point.x, dy: y };
  }

  isWithinHardBounds(position: WorldPosition): boolean {
    const x = position.x / Coords.LEPTONS_PER_TILE;
    const z = (position.z ?? position.y) / Coords.LEPTONS_PER_TILE;
    const dx = x - z + this.fullSize.width / 2;
    const dy = x + z - this.fullSize.width / 2;
    return rectContainsPoint(this.clampedFullSize, { x: dx, y: dy });
  }
}
