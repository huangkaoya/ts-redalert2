import { RgbaBitmap } from '../../../data/Bitmap';

export type PaletteColor = { r: number; g: number; b: number };
export type Palette = { size: number; getColor(index: number): PaletteColor };

let __export_PalDrawable: typeof i;
class i {
  pal: Palette;

  constructor(palette: Palette) {
    this.pal = palette;
  }
  draw(): RgbaBitmap {
    var e = this.pal.size;
    let t = new RgbaBitmap(e, 1),
      i = 0;
    for (let s = 0, a = e; s < a; ++s) {
      var r = this.pal.getColor(s);
      ((t.data[i] = r.r), (t.data[i + 1] = r.g), (t.data[i + 2] = r.b), (t.data[i + 3] = s ? 255 : 0), (i += 4));
    }
    return t;
  }
}
__export_PalDrawable = i;
export { __export_PalDrawable as PalDrawable };
