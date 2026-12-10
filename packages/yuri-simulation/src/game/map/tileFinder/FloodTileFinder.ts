import type { TileFinderBounds } from './TileFinderTypes';

export interface FloodTileCollection<Tile> {
  getAllNeighbourTiles(tile: Tile): Iterable<Tile>;
}

export type FloodMapBounds<Tile> = TileFinderBounds<Tile>;

export type FloodTileConnection<Tile> = (nextTile: Tile, previousTile: Tile) => boolean;
export type FloodTilePredicate<Tile> = (tile: Tile) => boolean;

let __export_FloodTileFinder: typeof i;
class i<Tile> {
  tiles: FloodTileCollection<Tile>;
  mapBounds: FloodMapBounds<Tile>;
  startTile: Tile;
  areConnected: FloodTileConnection<Tile>;
  predicate: FloodTilePredicate<Tile>;
  checkBounds: boolean;
  generator: Generator<Tile, undefined, void>;

  constructor(tiles: FloodTileCollection<Tile>, mapBounds: FloodMapBounds<Tile>, startTile: Tile, areConnected: FloodTileConnection<Tile>, predicate: FloodTilePredicate<Tile>, checkBounds = true) {
    ((this.tiles = tiles),
      (this.mapBounds = mapBounds),
      (this.startTile = startTile),
      (this.areConnected = areConnected),
      (this.predicate = predicate),
      (this.checkBounds = checkBounds),
      (this.generator = this.generate()));
  }

  getNextTile(): Tile | undefined {
    return this.generator.next().value;
  }

  *generate(): Generator<Tile, undefined, void> {
    const pendingTiles = [this.startTile];
    const visitedTiles = new Set<Tile>();
    while (pendingTiles.length) {
      const tile = pendingTiles.pop() as Tile;
      if (!visitedTiles.has(tile)) {
        (visitedTiles.add(tile), (this.checkBounds && !this.mapBounds.isWithinBounds(tile)) || !this.predicate(tile) || (yield tile));
        for (const neighbourTile of this.tiles.getAllNeighbourTiles(tile)) this.areConnected(neighbourTile, tile) && pendingTiles.push(neighbourTile);
      }
    }
    return undefined;
  }
}
__export_FloodTileFinder = i;
export { __export_FloodTileFinder as FloodTileFinder };
