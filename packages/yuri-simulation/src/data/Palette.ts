import { Color } from '../util/Color';
import { fnv32a } from '../util/math';
import { VirtualFile } from './vfs/VirtualFile';

export class Palette {
  static readonly REMAP_START_IDX = 16;

  colors: Color[] = [];
  private _hash = 0;

  constructor(source?: VirtualFile | ArrayLike<number>) {
    if (source instanceof VirtualFile) this.fromVirtualFile(source);
    else if (typeof source === 'object') this.fromJson(source);
  }

  fromVirtualFile(file: VirtualFile): void {
    const bytes = file.stream.readUint8Array(768);
    this.fromJson(bytes);
  }

  fromJson(bytes: ArrayLike<number>): void {
    this.colors = [];
    for (let index = 0; index < bytes.length / 3; ++index)
      this.colors.push(Color.fromRgb(4 * bytes[3 * index], 4 * bytes[3 * index + 1], 4 * bytes[3 * index + 2]));
    this._hash = this.computeHash(this.colors);
  }

  getColor(index: number): Color {
    return this.colors[index];
  }

  getColorAsHex(index: number): number {
    return this.getColor(index).asHex();
  }

  setColors(colors: Color[]): void {
    this.colors = colors;
    this._hash = this.computeHash(this.colors);
  }

  get size(): number {
    return this.colors.length;
  }

  get hash(): number {
    return this._hash;
  }

  computeHash(colors: Color[]): number {
    const bytes = new Uint8Array(3 * this.size);
    let byteOffset = 0;
    for (const color of colors) {
      bytes[byteOffset] = color.r;
      bytes[byteOffset + 1] = color.g;
      bytes[byteOffset + 2] = color.b;
      byteOffset += 3;
    }
    return fnv32a(bytes);
  }

  clone(): Palette {
    const palette = new Palette();
    palette.colors = this.colors.map((color) => color.clone());
    palette._hash = this._hash;
    return palette;
  }

  remap(color: Color): this {
    const brightness = [63, 59, 55, 52, 48, 44, 41, 37, 33, 30, 26, 22, 19, 15, 11, 8];
    for (let index = Palette.REMAP_START_IDX; index < Palette.REMAP_START_IDX + brightness.length; index++) {
      this.colors[index].r = Math.floor((color.r / 255) * brightness[index - Palette.REMAP_START_IDX] * 4);
      this.colors[index].g = Math.floor((color.g / 255) * brightness[index - Palette.REMAP_START_IDX] * 4);
      this.colors[index].b = Math.floor((color.b / 255) * brightness[index - Palette.REMAP_START_IDX] * 4);
    }
    this._hash = this.computeHash(this.colors);
    return this;
  }
}
