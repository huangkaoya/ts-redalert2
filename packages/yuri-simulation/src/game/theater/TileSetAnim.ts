class TileSetAnimImpl {
  readonly name: string;
  readonly subTile: number;
  readonly offsetX: number;
  readonly offsetY: number;

  constructor(name: string, subTile: number, offsetX: number, offsetY: number) {
    ((this.name = name), (this.subTile = subTile), (this.offsetX = offsetX), (this.offsetY = offsetY));
  }
}

export const TileSetAnim: typeof TileSetAnimImpl = TileSetAnimImpl;
export type TileSetAnim = TileSetAnimImpl;
