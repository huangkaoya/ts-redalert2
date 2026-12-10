import { PaletteBasicMaterial } from '../material/PaletteBasicMaterial';
import type { BatchAttribute, BatchBufferArray, BatchGeometry, BatchMaterial, BatchMeshObject, BatchedMeshLike } from './BatchMeshTypes';

interface MergedGeometry extends BatchGeometry {}

interface MergedThreeRuntime {
  Vector3: new () => ThreeVector3Like & { setFromMatrixPosition(matrix: ThreeMatrix4Like): ThreeVector3Like };
  Vector4: new () => { x: number; y: number; z: number; w: number; set(x: number, y: number, z: number, w: number): { x: number; y: number; z: number; w: number } };
  BufferGeometry: new () => MergedGeometry;
  BufferAttribute: new (array: BatchBufferArray, itemSize: number, normalized?: boolean) => BatchAttribute;
  Mesh: new (geometry: BatchGeometry, material?: BatchMaterial) => BatchMeshObject;
}

const ThreeRuntime = THREE as never as MergedThreeRuntime;
const position = new ThreeRuntime.Vector3();
const colorMult = new ThreeRuntime.Vector4();

function isPaletteBasicMaterial(material: BatchMaterial): material is BatchMaterial & { useVertexColorMult: boolean } {
  return material instanceof PaletteBasicMaterial;
}

let __export_MergedSpriteMesh: typeof MergedSpriteMesh;
class MergedSpriteMesh extends ThreeRuntime.Mesh {
  declare geometry: MergedGeometry;
  declare material: BatchMaterial;
  maxInstances: number;
  verticesPerItem: number;
  indicesPerItem: number | undefined;

  static createMergedGeometry(source: BatchGeometry, maxInstances: number, material: BatchMaterial): MergedGeometry {
    const geometry = new ThreeRuntime.BufferGeometry();
    for (const name of Object.keys(source.attributes)) {
      const attribute = source.getAttribute(name);
      const ArrayType = attribute.array.constructor as { new (length: number): BatchBufferArray };
      geometry.addAttribute(name, new ThreeRuntime.BufferAttribute(new ArrayType(maxInstances * attribute.array.length), attribute.itemSize, attribute.normalized));
    }
    const vertexCount = source.getAttribute('position').count;
    if (isPaletteBasicMaterial(material)) {
      geometry.addAttribute('vertexColorMult', new ThreeRuntime.BufferAttribute(new Float32Array(vertexCount * maxInstances * 4), 4));
    }
    if (material.palette) geometry.addAttribute('vertexPaletteOffset', new ThreeRuntime.BufferAttribute(new Float32Array(vertexCount * maxInstances), 1));
    for (const attribute of Object.values(geometry.attributes)) attribute.setDynamic(true);
    if (source.index) {
      geometry.setIndex(new ThreeRuntime.BufferAttribute(new Uint32Array(maxInstances * source.index.array.length), 1));
      for (let index = 0; index < maxInstances; index++) {
        const vertexOffset = index * vertexCount;
        geometry.index!.array.set(Uint32Array.from(source.index.array, (value) => value + vertexOffset), index * source.index.array.length);
      }
    }
    return geometry;
  }

  constructor(geometry: BatchGeometry, material: BatchMaterial, maxInstances: number) {
    super(MergedSpriteMesh.createMergedGeometry(geometry, maxInstances, material));
    ((this.maxInstances = maxInstances),
      (this.material = this.decorateMaterial(material.clone())),
      (this.verticesPerItem = geometry.getAttribute('position').count),
      (this.indicesPerItem = geometry.index?.count),
      (this.frustumCulled = false));
  }

  decorateMaterial(material: BatchMaterial): BatchMaterial {
    (material.defines ??= {},
      material.palette && (material.defines.VERTEX_PALETTE_OFFSET = ''),
      isPaletteBasicMaterial(material) && (material.useVertexColorMult = true));
    return material;
  }

  updateFromMeshes(meshes: BatchedMeshLike[]): void {
    const attributes = this.geometry.attributes;
    const positionAttribute = attributes.position;
    const uvAttribute = attributes.uv;
    const colorAttribute = attributes.vertexColorMult;
    const paletteAttribute = attributes.vertexPaletteOffset;
    if (meshes.length > this.maxInstances) throw new RangeError('Exceeded maximum number of instances');
    for (let index = 0; index < meshes.length; index++) {
      const vertexOffset = index * this.verticesPerItem;
      const mesh = meshes[index];
      this.setGeometryAt(vertexOffset, mesh.geometry, position.setFromMatrixPosition(mesh.matrixWorld), positionAttribute, uvAttribute);
      const light = mesh.getExtraLight();
      if (colorAttribute) this.setColorMultAt(vertexOffset, colorMult.set(1 + light.x, 1 + light.y, 1 + light.z, mesh.getOpacity()), colorAttribute);
      if (paletteAttribute) this.setPaletteIndexAt(vertexOffset, mesh.getPaletteIndex(), paletteAttribute);
    }
    this.geometry.setDrawRange(0, meshes.length * (this.geometry.index ? this.indicesPerItem! : this.verticesPerItem));
    for (const attribute of Object.values(attributes))
      if (attribute.dynamic) attribute.updateRange.count = meshes.length < this.maxInstances ? meshes.length * this.verticesPerItem * attribute.itemSize : -1;
  }

  setGeometryAt(vertexOffset: number, source: BatchGeometry, offset: ThreeVector3Like, positionAttribute: BatchAttribute, uvAttribute: BatchAttribute): void {
    const sourceAttributes = source.attributes;
    const sourcePosition = sourceAttributes.position.array;
    const positions = positionAttribute.array as Float32Array;
    for (let index = 0; index < this.verticesPerItem; index++) {
      const targetOffset = 3 * (vertexOffset + index);
      const x = Math.fround(sourcePosition[3 * index] + Math.fround(offset.x));
      const y = Math.fround(sourcePosition[3 * index + 1] + Math.fround(offset.y));
      const z = Math.fround(sourcePosition[3 * index + 2] + Math.fround(offset.z));
      if (x !== positions[targetOffset] || y !== positions[targetOffset + 1] || z !== positions[targetOffset + 2]) {
        ((positions[targetOffset] = x), (positions[targetOffset + 1] = y), (positions[targetOffset + 2] = z), (positionAttribute.needsUpdate = true));
      }
    }
    const uvs = uvAttribute.array as Float32Array;
    const sourceUvs = sourceAttributes.uv.array;
    const uvOffset = 2 * vertexOffset;
    let uvChanged = uvOffset + sourceUvs.length > uvs.length;
    for (let index = 0; index < sourceUvs.length && !uvChanged; index++) uvChanged = sourceUvs[index] !== uvs[uvOffset + index];
    if (uvChanged) {
      (uvs.set(sourceUvs, uvOffset), (uvAttribute.needsUpdate = true));
    }
  }

  setColorMultAt(vertexOffset: number, color: { x: number; y: number; z: number; w: number }, attribute: BatchAttribute): void {
    if (attribute.getX(vertexOffset) !== color.x || attribute.getY(vertexOffset) !== color.y || attribute.getZ(vertexOffset) !== color.z || attribute.getW(vertexOffset) !== color.w) {
      attribute.needsUpdate = true;
      for (let index = 0; index < this.verticesPerItem; index++) attribute.setXYZW(vertexOffset + index, color.x, color.y, color.z, color.w);
    }
  }

  setPaletteIndexAt(vertexOffset: number, paletteIndex: number, attribute: BatchAttribute): void {
    if (attribute.getX(vertexOffset) !== paletteIndex) {
      attribute.needsUpdate = true;
      for (let index = 0; index < this.verticesPerItem; index++) attribute.setX(vertexOffset + index, paletteIndex);
    }
  }

  dispose(): void {
    (this.geometry.dispose(), this.material.dispose());
  }
}
__export_MergedSpriteMesh = MergedSpriteMesh;
export { __export_MergedSpriteMesh as MergedSpriteMesh };
