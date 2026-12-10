export interface TileFinderBounds<Tile> {
  isWithinBounds(tile: Tile): boolean;
}

export interface TileFoundation {
  width: number;
  height: number;
}
