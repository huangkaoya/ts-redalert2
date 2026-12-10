import * as __dep0 from '../../../gfx/BufferGeometryUtils';
import type { Section } from '../../../../data/vxl/Section';
import type { Voxel } from '../../../../data/vxl/Voxel';
import type { VoxelField } from '../../../../data/vxl/VoxelField';

let __export_VxlGeometryNaiveBuilder;
const BufferGeometryUtils = __dep0.BufferGeometryUtils as {
  mergeVertices(geometry: ThreeBufferGeometryLike): ThreeBufferGeometryLike;
};

class i {
  build(e: Section): ThreeBufferGeometryLike {
    const { voxels: t, voxelField: i } = e.getAllVoxels();
    const r = new THREE.BoxBufferGeometry(1, 1, 1);
    const s = r.getAttribute('position').array.length / 3;
    const a = r.getAttribute('normal').array;
    let n = new THREE.BufferGeometry();
    n.setIndex(this.createIndexAttr(t, r, s));
    n.addAttribute('position', this.createPositionAttr(e, t, r));
    n.addAttribute('normal', this.createNormalAttr(e, t, s));
    n.addAttribute('color', this.createColorAttr(t, s, a, i));
    n = BufferGeometryUtils.mergeVertices(n);
    n.computeBoundingBox();
    return n;
  }
  createPositionAttr(e: Section, i: Voxel[], t: ThreeBoxBufferGeometryLike): ThreeBufferAttributeLike {
    const r = t.getAttribute('position').array;
    const s = r.length;
    const a = new Float32Array(r.length * i.length);
    const n = e.minBounds;
    const o = e.scale;
    for (let h = 0, u = i.length; h < u; h++) {
      const l = h * s;
      const c = i[h];
      for (let vertexOffset = 0, vertexLength = r.length; vertexOffset < vertexLength; vertexOffset += 3) {
        a[l + vertexOffset] = n.x + c.x * o.x + r[vertexOffset];
        a[l + vertexOffset + 1] = n.y + c.y * o.y + r[vertexOffset + 1];
        a[l + vertexOffset + 2] = n.z + c.z * o.z + r[vertexOffset + 2];
      }
    }
    return new THREE.BufferAttribute(a, 3);
  }
  createNormalAttr(e: Section, i: Voxel[], r: number): ThreeBufferAttributeLike {
    const s = new Float32Array(r * i.length * 3);
    const a = e.getNormals();
    for (let l = 0, t = i.length; l < t; l++) {
      const n = l * r * 3;
      const o = a[Math.min(i[l].normalIndex, a.length - 1)];
      for (let normalOffset = 0, normalLength = 3 * r; normalOffset < normalLength; normalOffset += 3) {
        s[n + normalOffset] = o.x;
        s[n + normalOffset + 1] = o.y;
        s[n + normalOffset + 2] = o.z;
      }
    }
    return new THREE.BufferAttribute(s, 3);
  }
  createColorAttr(i: Voxel[], r: number, s: ArrayLike<number>, a: VoxelField): ThreeBufferAttributeLike {
    const n = new Float32Array(r * i.length * 3);
    for (let h = 0, e = i.length; h < e; h++) {
      const o = h * r * 3;
      const l = i[h];
      for (let colorOffset = 0, colorLength = 3 * r; colorOffset < colorLength; colorOffset += 3) {
        const c = a.get(l.x + s[colorOffset], l.y + s[colorOffset + 1], l.z + s[colorOffset + 2]);
        n[o + colorOffset] = c ? 0 : l.colorIndex / 255;
        n[o + colorOffset + 1] = 0;
        n[o + colorOffset + 2] = 0;
      }
    }
    return new THREE.BufferAttribute(n, 3);
  }
  createIndexAttr(i: Voxel[], e: ThreeBoxBufferGeometryLike, r: number): ThreeBufferAttributeLike {
    const s = e.getIndex().array;
    const a = new Uint32Array(i.length * s.length);
    for (let n = 0, o = i.length; n < o; n++) {
      for (let indexOffset = 0, indexLength = s.length; indexOffset < indexLength; indexOffset++) {
        a[n * indexLength + indexOffset] = n * r + s[indexOffset];
      }
    }
    return new THREE.BufferAttribute(a, 1);
  }
}
__export_VxlGeometryNaiveBuilder = i;
export { __export_VxlGeometryNaiveBuilder as VxlGeometryNaiveBuilder };
