import { IndexedBitmap } from '../../data/Bitmap';
import { Coords } from '../../game/Coords';
import * as ThreeModule from 'three';

interface FoundationSize {
  width: number;
  height: number;
}

interface BoxBufferGeometry extends ThreeBufferGeometryLike {
  translate(x: number, y: number, z: number): BoxBufferGeometry;
}

interface DataTexture extends ThreeTextureLike {
  needsUpdate: boolean;
  minFilter: unknown;
  magFilter: unknown;
}

interface DebugThreeGlobal {
  MeshBasicMaterial: new (parameters: { wireframe: boolean }) => unknown;
  BoxBufferGeometry: new (width: number, height: number, depth: number) => BoxBufferGeometry;
  DataTexture: new (data: Uint8Array, width: number, height: number, format: unknown) => DataTexture;
  AlphaFormat: unknown;
  NearestFilter: unknown;
}

const ThreeRuntime = THREE as never as DebugThreeGlobal;

let __export_DebugUtils: typeof DebugUtils;
class DebugUtils {
  static createWireframe(e: FoundationSize, t: number): ThreeObject3DLike {
    return new ThreeModule.Mesh(
      this.createBoxGeometry(e, t),
      new ThreeRuntime.MeshBasicMaterial({
        wireframe: !0,
      }),
    ) as unknown as ThreeObject3DLike;
  }
  static createBoxGeometry(e: FoundationSize, t: number, i = !1): BoxBufferGeometry {
    var r = Coords.getWorldTileSize(),
      s = e.width * r,
      a = e.height * r,
      r = Coords.tileHeightToWorld(t);
    let n = new ThreeRuntime.BoxBufferGeometry(s, r, a);
    return (i ? n.translate(0, r / 2, 0) : n.translate(s / 2, r / 2, a / 2), n);
  }
  static createIndexedCheckerTex(e: number, t: number): DataTexture {
    let i = new IndexedBitmap(64, 64, new Uint8Array(4096).fill(e));
    for (let s = 0; s < 32; s++)
      for (let e = 0; e < 32; e++) ((i.data[s + 64 * e] = t), (i.data[s + 32 + 64 * (e + 32)] = t));
    let r = new ThreeRuntime.DataTexture(i.data, 64, 64, ThreeRuntime.AlphaFormat);
    return ((r.needsUpdate = !0), (r.minFilter = ThreeRuntime.NearestFilter), (r.magFilter = ThreeRuntime.NearestFilter), r);
  }
}
__export_DebugUtils = DebugUtils;
export { __export_DebugUtils as DebugUtils };
