import type { MapTilePosition } from '../TileTypes';
import type { DirectionalTileCollection, DirectionalTilePredicate } from './DirectionalTileFinder';
import type { TileFinderBounds, TileFoundation } from './TileFinderTypes';

let __export_RadialBackFirstTileFinder: typeof i;
class i<Tile extends MapTilePosition> {
  tiles: DirectionalTileCollection<Tile>;
  mapBounds: TileFinderBounds<Tile>;
  startTile: Tile;
  foundation: TileFoundation;
  distance: number;
  maxDistance: number;
  predicate: DirectionalTilePredicate<Tile>;
  checkBounds: boolean;
  generator: Generator<Tile, undefined, void>;

  constructor(tiles: DirectionalTileCollection<Tile>, mapBounds: TileFinderBounds<Tile>, startTile: Tile, foundation: TileFoundation, distance: number, maxDistance: number, predicate: DirectionalTilePredicate<Tile>, checkBounds = true) {
    ((this.tiles = tiles),
      (this.mapBounds = mapBounds),
      (this.startTile = startTile),
      (this.foundation = foundation),
      (this.maxDistance = maxDistance),
      (this.predicate = predicate),
      (this.checkBounds = checkBounds),
      (this.distance = distance),
      (this.generator = this.generate()));
  }

  getNextTile(): Tile | undefined {
    return this.generator.next().value;
  }

  *generate(): Generator<Tile, undefined, void> {
    const getMatchingTile = (rx: number, ry: number): Tile | undefined => {
      const tile = this.tiles.getByMapCoords(rx, ry);
      if (tile && (!this.checkBounds || this.mapBounds.isWithinBounds(tile)) && this.predicate(tile)) return tile;
    };
    do {
      const minRx = this.startTile.rx - this.distance;
      const minRy = this.startTile.ry - this.distance;
      const maxRx = this.startTile.rx + this.foundation.width - 1 + this.distance;
      const maxRy = this.startTile.ry + this.foundation.height - 1 + this.distance;
      let rx: number;
      let ry: number;
      let tile: Tile | undefined;
      if (0 < this.distance) {
        for (ry = 1 + minRy; ry < maxRy; ry++) ((tile = getMatchingTile(minRx, ry)), tile && (yield tile));
        for (rx = minRx; rx < maxRx; rx++) ((tile = getMatchingTile(rx, minRy)), tile && (yield tile));
        for (ry = maxRy - 1; ry >= minRy; ry--) ((tile = getMatchingTile(maxRx, ry)), tile && (yield tile));
        for (rx = maxRx; rx >= minRx; rx--) ((tile = getMatchingTile(rx, maxRy)), tile && (yield tile));
      } else this.predicate(this.startTile) && (yield this.startTile);
    } while ((this.distance++, this.distance <= this.maxDistance));
    return undefined;
  }
}
__export_RadialBackFirstTileFinder = i;
export { __export_RadialBackFirstTileFinder as RadialBackFirstTileFinder };
