import { GameMath } from '../../math/GameMath';
import type { GameMathLike } from '../../math/GameMath';
import type { MapTilePosition } from '../TileTypes';

export interface MapCoordinateTile extends MapTilePosition {}

export interface MapCoordinateTiles<Tile> {
  getByMapCoords(rx: number, ry: number): Tile | undefined;
}

export interface TileMapBounds<Tile> {
  isWithinBounds(tile: Tile): boolean;
}

export interface RandomIntGenerator {
  generateRandomInt(min: number, max: number): number;
}

let __export_RandomTileFinder: typeof i;
class i<Tile extends MapCoordinateTile> {
  tiles: MapCoordinateTiles<Tile>;
  mapBounds: TileMapBounds<Tile>;
  startTile: Tile;
  maxDistance: number;
  rng: RandomIntGenerator;
  predicate: (tile: Tile) => boolean;
  includeStartTile: boolean;
  checkBounds: boolean;
  pool: number[];
  generator: Generator<Tile, undefined, unknown>;

  constructor(tiles: MapCoordinateTiles<Tile>, mapBounds: TileMapBounds<Tile>, startTile: Tile, maxDistance: number, rng: RandomIntGenerator, predicate: (tile: Tile) => boolean, includeStartTile = !1, checkBounds = !0) {
    ((this.tiles = tiles),
      (this.mapBounds = mapBounds),
      (this.startTile = startTile),
      (this.maxDistance = maxDistance),
      (this.rng = rng),
      (this.predicate = predicate),
      (this.includeStartTile = includeStartTile),
      (this.checkBounds = checkBounds),
      (this.pool = []),
      (this.pool = new Array(GameMath.pow(2 * this.maxDistance + 1, 2)).fill(0).map((_value, index) => index)),
      (this.generator = this.generate()));
  }
  getNextTile(): Tile | undefined {
    return this.generator.next().value;
  }
  *generate(): Generator<Tile, undefined, unknown> {
    for (
      var getTile = (rx: number, ry: number): Tile | undefined => {
          var tile = this.tiles.getByMapCoords(rx, ry);
          if (this.includeStartTile || tile !== this.startTile)
            return tile && (!this.checkBounds || this.mapBounds.isWithinBounds(tile)) && this.predicate(tile) ? tile : undefined;
          return undefined;
        },
        width = 2 * this.maxDistance + 1;
      this.pool.length;
    ) {
      var poolIndex = 1 < this.pool.length ? this.rng.generateRandomInt(0, this.pool.length) : 0,
        offset = this.pool.splice(poolIndex, 1)[0],
        offsetX = offset % width,
        offsetY = Math.floor(offset / width),
        result = getTile(this.startTile.rx - this.maxDistance + offsetX, this.startTile.ry - this.maxDistance + offsetY);
      result && (yield result);
    }
  }
};
__export_RandomTileFinder = i;
export { __export_RandomTileFinder as RandomTileFinder };
