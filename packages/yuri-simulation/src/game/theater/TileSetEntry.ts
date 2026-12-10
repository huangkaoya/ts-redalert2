import { Coords } from '../Coords';
import type { MapTilePosition } from '../map/TileTypes';

export interface TileSetEntryImage {
  x: number;
  y: number;
  height: number;
  /** Optional because current TMP parsing does not initialize this runtime field. */
  hasDamagedData?: boolean;
}
export interface TileSetEntryFile {
  images: Array<TileSetEntryImage | undefined>;
}
export interface TileSetRelativePosition extends MapTilePosition {
  subTile: number;
  z: number;
}

class TileSetEntryImpl<Owner = unknown, File extends TileSetEntryFile = TileSetEntryFile, Animation = unknown> {
  owner: Owner;
  index: number;
  files: File[];
  animation?: Animation;
  constructor(e: Owner, t: number) {
    ((this.owner = e), (this.index = t), (this.files = []));
  }
  addFile(e: File): void {
    this.files.push(e);
  }
  setAnimation(e: Animation): void {
    this.animation = e;
  }
  getAnimation(): Animation | undefined {
    return this.animation;
  }
  getTmpFile(e: number, t: (minimum: number, maximum: number) => number, i = !1): File | undefined {
    const files = this.files.filter((file) => file.images[e] !== undefined);
    if (!files.length) return;
    const file = files[t(0, files.length - 1)]!;
    const damagedFile = this.files[Math.min(i ? 1 : 0, this.files.length - 1)];
    return file.images[e]!.hasDamagedData && damagedFile?.images[e] ? damagedFile : file;
  }
  getRelativeTilePositions(): TileSetRelativePosition[] {
    return this.files[0].images.flatMap((image, subTile) => image ? [{
      subTile,
      rx: (image.x + 2 * image.y) / 2 / Coords.ISO_TILE_SIZE,
      ry: (2 * image.y - image.x) / 2 / Coords.ISO_TILE_SIZE,
      z: image.height,
    }] : []);
  }
}

export const TileSetEntry: typeof TileSetEntryImpl = TileSetEntryImpl;
export type TileSetEntry<
  Owner = unknown,
  File extends TileSetEntryFile = TileSetEntryFile,
  Animation = unknown,
> = TileSetEntryImpl<Owner, File, Animation>;
