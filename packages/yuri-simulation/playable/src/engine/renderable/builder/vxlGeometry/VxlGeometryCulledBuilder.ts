import * as __dep0 from '../../../gfx/BufferGeometryUtils';
import type { Section } from '../../../../data/vxl/Section';

let __export_VxlGeometryCulledBuilder;
const BufferGeometryUtils = __dep0.BufferGeometryUtils as {
  mergeVertices(geometry: ThreeBufferGeometryLike): ThreeBufferGeometryLike;
};

class i {
  build(e: Section): ThreeBufferGeometryLike {
    const { voxels: a, voxelField: n } = e.getAllVoxels();
    const t = new THREE.BoxBufferGeometry(1, 1, 1);
    const o = t.getAttribute('position').array;
    const l = o.length / 3;
    const c = t.getAttribute('normal').array;
    const h = t.getIndex().array;
    const u: number[] = [];
    const d: number[] = [];
    const g: number[] = [];
    const p: number[] = [];
    const m = e.minBounds;
    const f = e.scale;
    const y = e.getNormals();
    let T = 0;
    for (let C = 0, r = a.length; C < r; C++) {
      const v = a[C];
      const b = y[Math.min(v.normalIndex, y.length - 1)];
      const vertexIndices: Array<number | undefined> = new Array(l);
      for (let vertexOffset = 0, vertexLength = 3 * l; vertexOffset < vertexLength; vertexOffset += 3) {
        if (!n.get(v.x + c[vertexOffset], v.y + c[vertexOffset + 1], v.z + c[vertexOffset + 2])) {
          vertexIndices[vertexOffset / 3] = T;
          u.push(
            m.x + v.x * f.x + o[vertexOffset],
            m.y + v.y * f.y + o[vertexOffset + 1],
            m.z + v.z * f.z + o[vertexOffset + 2],
          );
          d.push(b.x, b.y, b.z);
          g.push(v.colorIndex / 255, 0, 0);
          T++;
        }
      }
      for (let indexOffset = 0, indexLength = h.length; indexOffset < indexLength; indexOffset += 3) {
        const S = vertexIndices[h[indexOffset]];
        const w = vertexIndices[h[indexOffset + 1]];
        const E = vertexIndices[h[indexOffset + 2]];
        if (S !== undefined && w !== undefined && E !== undefined) p.push(S, w, E);
      }
    }
    let geometry = new THREE.BufferGeometry();
    geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(p), 1));
    geometry.addAttribute('position', new THREE.BufferAttribute(new Float32Array(u), 3));
    geometry.addAttribute('normal', new THREE.BufferAttribute(new Float32Array(d), 3));
    geometry.addAttribute('color', new THREE.BufferAttribute(new Float32Array(g), 3));
    geometry = BufferGeometryUtils.mergeVertices(geometry);
    geometry.computeBoundingBox();
    return geometry;
  }
}
__export_VxlGeometryCulledBuilder = i;
export { __export_VxlGeometryCulledBuilder as VxlGeometryCulledBuilder };
