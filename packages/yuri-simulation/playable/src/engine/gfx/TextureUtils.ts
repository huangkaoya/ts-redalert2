import { RgbaBitmap } from '../../data/Bitmap';
import type { Palette } from '../../data/Palette';
import { fnv32a } from '../../util/math';
import { CanvasUtils } from './CanvasUtils';
import { PalDrawable } from './drawable/PalDrawable';

let __export_TextureUtils: typeof c;
class c {
  static cache: Map<number, ThreeTextureLike>;

  static textureFromPalette(e: Palette): ThreeTextureLike {
      var t = e.hash,
        i = c.cache.get(t);
      if (i) return i;
      const bitmap = new PalDrawable(e).draw();
      const texture = this.textureFromPalBitmap(bitmap);
      return (c.cache.set(t, texture), texture);
    }
  static textureFromPalettes(e: Palette[]): ThreeTextureLike {
      if (!e.length) throw new Error('At least one palette is required');
      const hash = fnv32a(e.map((e) => e.hash));
      const cachedTexture = c.cache.get(hash);
      if (cachedTexture) return cachedTexture;
      const paletteBitmaps = e.map((e) => new PalDrawable(e).draw());
      const stackedBitmap = new RgbaBitmap(paletteBitmaps[0].width, paletteBitmaps.length);
      let row = 0;
      for (const bitmap of paletteBitmaps) stackedBitmap.drawRgbaImage(bitmap, 0, row++);
      const texture = this.textureFromPalBitmap(stackedBitmap);
      return (c.cache.set(hash, texture), texture);
    }
  static textureFromPalBitmap(e: RgbaBitmap): ThreeTextureLike {
      var t = CanvasUtils.canvasFromRgbaImageData(e.data, e.width, e.height);
      let i = new THREE.Texture(t);
      return (
        (i.minFilter = THREE.NearestFilter),
        (i.magFilter = THREE.NearestFilter),
        (i.needsUpdate = !0),
        (i.flipY = !1),
        i
      );
    }
}
c.cache = new Map();
__export_TextureUtils = c;
export { __export_TextureUtils as TextureUtils };
