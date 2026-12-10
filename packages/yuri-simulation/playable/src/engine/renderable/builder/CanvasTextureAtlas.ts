import { GrowingPacker } from '../../../runtime/growingpacker';

interface PackedCanvasImage {
  w: number;
  h: number;
  image: HTMLCanvasElement;
  fit?: { x: number; y: number };
}

let __export_CanvasTextureAtlas: typeof i;
class i {
  texture: ThreeTextureLike | undefined;
  imageRects: Map<HTMLCanvasElement, ScreenRect> | undefined;

  getTexture(): ThreeTextureLike {
    if (!this.texture) throw new Error('Texture atlas not initialized');
    return this.texture;
  }
  getImageRect(e: HTMLCanvasElement): ScreenRect {
    if (!this.imageRects) throw new Error('Texture atlas not initialized');
    var t = this.imageRects.get(e);
    if (!t) throw new Error('Image not found in atlas');
    return t;
  }
  pack(e: HTMLCanvasElement[]): void {
    const t: PackedCanvasImage[] = [];
    (e.forEach((e) => {
      t.push({
        w: e.width,
        h: e.height,
        image: e,
      });
    }),
      t.sort((e, t) => 1e3 * (t.w - e.w) + t.h - e.h));
    const i = new GrowingPacker();
    i.fit(t);
    var r = i.root.w,
      s = i.root.h;
    const a = document.createElement('canvas');
    const n = a.getContext('2d', {
      alpha: !0,
    }) as CanvasRenderingContext2D;
    ((a.width = r), (a.height = s));
    const o = new Map<HTMLCanvasElement, ScreenRect>();
    t.forEach((e) => {
      if (!e.fit) throw new Error("Couldn't fit all images in a single texture");
      var t = e.image,
        i = e.fit.x,
        r = e.fit.y;
      (o.set(t, {
        x: i,
        y: r,
        width: e.w,
        height: e.h,
      }),
        n.drawImage(t, i, r));
    });
    const l = new THREE.Texture(a);
    ((l.minFilter = THREE.NearestFilter),
      (l.magFilter = THREE.NearestFilter),
      (l.needsUpdate = !0),
      (this.texture = l),
      (this.imageRects = o));
  }
}
__export_CanvasTextureAtlas = i;
export { __export_CanvasTextureAtlas as CanvasTextureAtlas };
