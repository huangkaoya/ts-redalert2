import { IndexedBitmap } from '../../data/Bitmap';
import type { Palette } from '../../data/Palette';
import { CanvasUtils } from './CanvasUtils';

export interface ShpImageLike {
  width: number;
  height: number;
  x: number;
  y: number;
  imageData: Uint8Array;
  /** Present on concrete ShpImage; optional so duck-typed frames still assign. */
  clip?(width: number, height: number): ShpImageLike;
}

export interface ShpFileLike {
  width: number;
  height: number;
  numImages: number;
  getImage(index: number): ShpImageLike;
}

let __export_ImageUtils: typeof r;
class r {
  static async convertShpToPng(e: ShpFileLike, t: Palette): Promise<Blob> {
    var i = r.convertShpToCanvas(e, t);
    return await CanvasUtils.canvasToBlob(i);
  }
  static convertShpToBitmap(e: ShpFileLike, t: Palette, i = !1): IndexedBitmap {
    let r = 0,
      s = 0,
      a = e.width,
      n = e.height;
    a !== n &&
      i &&
      ((r = a > n ? 0 : Math.floor((n - a) / 2)), (s = a > n ? Math.floor((a - n) / 2) : 0), (a = n = Math.max(a, n)));
    let o = new IndexedBitmap(e.numImages * a, n);
    for (let h = 0; h < e.numImages; h++) {
      var l = e.getImage(h),
        c = new IndexedBitmap(l.width, l.height, l.imageData);
      o.drawIndexedImage(c, h * a + l.x + r, l.y + s);
    }
    return o;
  }
  static convertShpToCanvas(e: ShpFileLike, t: Palette, i = !1): HTMLCanvasElement {
    var r = this.convertShpToBitmap(e, t, i);
    return CanvasUtils.canvasFromIndexedImageData(r.data, r.width, r.height, t);
  }
}
__export_ImageUtils = r;
export { __export_ImageUtils as ImageUtils };
