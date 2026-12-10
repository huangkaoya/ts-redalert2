import * as Vector2Module from '../../math/Vector2';
import type { Vector2 as Vector2Like } from '../../math/Vector2';
import type { MapTilePosition } from '../TileTypes';
import type { DirectionalTileCollection, DirectionalTilePredicate } from './DirectionalTileFinder';
import type { TileFinderBounds } from './TileFinderTypes';

const Vector2 = Vector2Module.Vector2 as new (x?: number, y?: number) => Vector2Like;

let __export_CardinalTileFinder: typeof i;
class i<Tile extends MapTilePosition> {
  tiles: DirectionalTileCollection<Tile>;
  mapBounds: TileFinderBounds<Tile>;
  startTile: Tile;
  distance: number;
  maxDistance: number | undefined;
  predicate: DirectionalTilePredicate<Tile>;
  dirVec: Vector2Like;
  finished: boolean;
  diagonal: boolean;

  constructor(tiles: DirectionalTileCollection<Tile>, mapBounds: TileFinderBounds<Tile>, startTile: Tile, distance: number, maxDistance: number | undefined, predicate: DirectionalTilePredicate<Tile> = () => true) {
    ((this.tiles = tiles),
      (this.mapBounds = mapBounds),
      (this.startTile = startTile),
      (this.maxDistance = maxDistance),
      (this.predicate = predicate),
      (this.dirVec = new Vector2(10, 0)),
      (this.finished = false),
      (this.diagonal = true),
      (this.distance = distance));
  }

  getNextTile(): Tile | undefined {
    if (!this.finished) {
      let foundTile: Tile | undefined;
      do {
        const mapCoordinates = {
          x: this.startTile.rx,
          y: this.startTile.ry,
        };
        ((mapCoordinates.x += this.distance * Math.sign(this.dirVec.x)),
          (mapCoordinates.y += this.distance * Math.sign(this.dirVec.y)),
          this.dirVec.rotateAround(new Vector2(), (Math.PI / 4) * (this.diagonal ? 1 : 2)).round());
        const tile = this.tiles.getByMapCoords(mapCoordinates.x, mapCoordinates.y);
        if ((tile && this.mapBounds.isWithinBounds(tile) && this.predicate(tile) && (foundTile = tile), !this.dirVec.angle())) {
          if (this.maxDistance && this.distance >= this.maxDistance) return ((this.finished = true), foundTile);
          this.distance++;
        }
      } while (!foundTile);
      return foundTile;
    }
    return undefined;
  }
}
__export_CardinalTileFinder = i;
export { __export_CardinalTileFinder as CardinalTileFinder };
