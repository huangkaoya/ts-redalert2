import type { MapTilePosition } from '../TileTypes';
import type { TileFinderBounds } from './TileFinderTypes';

export interface DirectionalTileCollection<Tile extends MapTilePosition> {
  getByMapCoords(rx: number, ry: number): Tile | undefined;
}

export type DirectionalTilePredicate<Tile> = (tile: Tile) => boolean;

let __export_DirectionalTileFinder: typeof i;
class i<Tile extends MapTilePosition> {
  tiles: DirectionalTileCollection<Tile>;
  mapBounds: TileFinderBounds<Tile>;
  startTile: Tile;
  distance: number;
  maxDistance: number | undefined;
  dirX: number;
  dirY: number;
  predicate: DirectionalTilePredicate<Tile>;
  checkBounds: boolean;
  finished: boolean;

  constructor(tiles: DirectionalTileCollection<Tile>, mapBounds: TileFinderBounds<Tile>, startTile: Tile, distance: number, maxDistance: number | undefined, dirX: number, dirY: number, predicate: DirectionalTilePredicate<Tile> = () => true, checkBounds = true) {
    ((this.tiles = tiles),
      (this.mapBounds = mapBounds),
      (this.startTile = startTile),
      (this.maxDistance = maxDistance),
      (this.dirX = dirX),
      (this.dirY = dirY),
      (this.predicate = predicate),
      (this.checkBounds = checkBounds),
      (this.finished = false),
      (this.distance = distance));
  }

  getNextTile(): Tile | undefined {
    if (!this.finished) {
      if (this.maxDistance !== undefined && this.distance > this.maxDistance) {
        this.finished = true;
        return undefined;
      }
      let foundTile: Tile | undefined;
      do {
        const mapCoordinates = {
          x: this.startTile.rx,
          y: this.startTile.ry,
        };
        ((mapCoordinates.x += this.distance * Math.sign(this.dirX)), (mapCoordinates.y += this.distance * Math.sign(this.dirY)));
        const tile = this.tiles.getByMapCoords(mapCoordinates.x, mapCoordinates.y);
        if (
          (tile && (!this.checkBounds || this.mapBounds.isWithinBounds(tile)) && this.predicate(tile) && (foundTile = tile),
          this.maxDistance !== undefined && this.distance >= this.maxDistance)
        )
          return ((this.finished = true), foundTile);
      } while ((this.distance++, !foundTile));
      return foundTile;
    }
    return undefined;
  }
}
__export_DirectionalTileFinder = i;
export { __export_DirectionalTileFinder as DirectionalTileFinder };
