import type { VxlGeometry } from '../../renderable/builder/vxlGeometry/VxlGeometryTypes';
import type { BatchGeometry, BatchMaterial, BatchedMeshLike } from './BatchMeshTypes';

export enum BatchMode {
  Instancing = 0,
  Merging = 1,
}

let __export_BatchedMesh: typeof i;
class i extends THREE.Mesh implements BatchedMeshLike {
  declare geometry: BatchGeometry;
  declare material: BatchMaterial;
  batchMode: BatchMode;
  isBatchedMesh: true;
  declare receiveShadow: boolean;
  declare renderOrder: number;
  declare matrixWorld: ThreeMatrix4Like;
  opacity: number;
  private colorAddWord = 0;
  extraLight: ThreeVector3Like;
  paletteIndex: number;
  clippingPlanes: ThreePlaneLike[];
  clippingPlanesHash: string;

  constructor(
    geometry: BatchGeometry | ThreeBufferGeometryLike | VxlGeometry,
    material: BatchMaterial | ThreeMaterialLike | { dispose(): void },
    batchMode: BatchMode = BatchMode.Instancing,
  ) {
    const batchGeometry = geometry as BatchGeometry;
    const batchMaterial = material as BatchMaterial;
    super(batchGeometry, batchMaterial);
    ((this.geometry = batchGeometry), (this.material = batchMaterial), (this.batchMode = batchMode), (this.isBatchedMesh = true), (this.castShadow = false), (this.opacity = 1), (this.extraLight = new THREE.Vector3(0, 0, 0)), (this.paletteIndex = 0), (this.clippingPlanes = []), (this.clippingPlanesHash = ''), this.layers.disable(0));
  }
  getColorAddWord(): number { return this.colorAddWord; }
  setColorAddWord(word: number): void { this.colorAddWord = word; }
  getOpacity(): number { return this.opacity; }
  setOpacity(opacity: number): void { this.opacity = opacity; }
  getExtraLight(): ThreeVector3Like { return this.extraLight; }
  setExtraLight(extraLight: ThreeVector3Like): void { this.extraLight = extraLight; }
  getPaletteIndex(): number { return this.paletteIndex; }
  setPaletteIndex(paletteIndex: number): void { this.paletteIndex = paletteIndex; }
  getClippingPlanes(): ThreePlaneLike[] { return this.clippingPlanes; }
  setClippingPlanes(clippingPlanes: ThreePlaneLike[]): void { ((this.clippingPlanes = clippingPlanes), this.updateClippingPlanesHash(clippingPlanes)); }
  updateClippingPlanesHash(clippingPlanes: ThreePlaneLike[]): void { this.clippingPlanesHash = clippingPlanes.map((plane) => [...plane.normal.toArray(), plane.constant]).flat().join(','); }
  getClippingPlanesHash(): string { return this.clippingPlanesHash; }
}
__export_BatchedMesh = i;
export { __export_BatchedMesh as BatchedMesh };
