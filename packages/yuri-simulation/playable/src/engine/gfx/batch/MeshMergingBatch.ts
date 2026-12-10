import { setPaletteColorAddWord } from '../material/PaletteColorAdd';
import { MergedSpriteMesh } from './MergedSpriteMesh';
import type { BatchGeometry, BatchMaterial, BatchSceneObject, BatchedMeshLike, MeshBatch } from './BatchMeshTypes';
import { PaletteBasicMaterial } from '../material/PaletteBasicMaterial';
import { isWorldShpFrameTexture } from '../../renderable/builder/ShpFramePageCache';
import { memoryCompressionResourceBudget, type MemoryReservation, type MemoryResourceLease } from '../../../util/MemoryResourceBudget';

interface MergingThreeRuntime {
  Object3D: new () => BatchSceneObject;
}

const ThreeRuntime = THREE as never as MergingThreeRuntime;

let __export_MeshMergingBatch: typeof MeshMergingBatch;
class MeshMergingBatch implements MeshBatch {
  maxInstances: number;
  _castShadow: boolean;
  _receiveShadow: boolean;
  _clippingPlanes: ThreePlaneLike[];
  _renderOrder: number;
  target: BatchSceneObject | undefined;
  mergedGeoMesh: InstanceType<typeof MergedSpriteMesh> | undefined;
  private geometryLease: MemoryResourceLease | undefined;

  get castShadow(): boolean {
    return this._castShadow;
  }

  set castShadow(value: boolean) {
    ((this._castShadow = value), this.mergedGeoMesh && (this.mergedGeoMesh.castShadow = value));
  }

  get receiveShadow(): boolean {
    return this._receiveShadow;
  }

  set receiveShadow(value: boolean) {
    ((this._receiveShadow = value), this.mergedGeoMesh && (this.mergedGeoMesh.receiveShadow = value));
  }

  get clippingPlanes(): ThreePlaneLike[] {
    return this._clippingPlanes;
  }

  set clippingPlanes(value: ThreePlaneLike[]) {
    ((this._clippingPlanes = value), this.mergedGeoMesh && (this.mergedGeoMesh.material.clippingPlanes = value));
  }

  get renderOrder(): number {
    return this._renderOrder;
  }

  set renderOrder(value: number) {
    ((this._renderOrder = value), this.mergedGeoMesh && (this.mergedGeoMesh.renderOrder = value));
  }

  constructor(maxInstances: number) {
    ((this.maxInstances = maxInstances),
      (this._castShadow = false),
      (this._receiveShadow = false),
      (this._clippingPlanes = []),
      (this._renderOrder = 0));
  }

  get3DObject(): BatchSceneObject | undefined {
    return this.target;
  }

  create3DObject(): void {
    if (!this.target) {
      const target = new ThreeRuntime.Object3D();
      ((target.matrixAutoUpdate = false), (this.target = target), this.mergedGeoMesh && target.add(this.mergedGeoMesh));
    }
  }

  setMeshes(meshes: BatchedMeshLike[]): void {
    if (meshes.length > this.maxInstances) throw new RangeError('Meshes array exceeds max number of instances');
    if (meshes.length) {
      const paged = this.isPagedMaterial(meshes[0].material);
      if (!this.mergedGeoMesh) this.createMergedMesh(meshes[0], paged ? meshes.length : this.maxInstances);
      else if (paged && meshes.length > this.mergedGeoMesh.maxInstances) {
        // Keep the existing clone and its budget lease until the larger clone
        // has been allocated and populated successfully.
        this.createMergedMesh(meshes[0], meshes.length, meshes);
        return;
      }
      this.mergedGeoMesh!.updateFromMeshes(meshes);
    } else if (this.mergedGeoMesh) {
      this.target?.remove(this.mergedGeoMesh);
      this.disposeMergedMesh();
    }
  }

  private isPagedMaterial(material: BatchMaterial): boolean {
    return material instanceof PaletteBasicMaterial && isWorldShpFrameTexture(material.map);
  }

  private reservePagedBatch(source: BatchGeometry, material: BatchMaterial, capacity: number): MemoryReservation | undefined {
    if (!this.isPagedMaterial(material)) return;
    let arrayBytes = 0;
    for (const attribute of Object.values(source.attributes)) arrayBytes += attribute.array.byteLength * capacity;
    const vertices = source.getAttribute('position').count;
    arrayBytes += vertices * capacity * 4 * Float32Array.BYTES_PER_ELEMENT;
    if (material.palette) arrayBytes += vertices * capacity * Float32Array.BYTES_PER_ELEMENT;
    const indexBytes = source.index ? source.index.array.length * capacity * Uint32Array.BYTES_PER_ELEMENT : 0;
    arrayBytes += indexBytes;
    // The merging constructor copies these arrays and uploads GPU buffers. Its
    // per-instance Uint32Array.from index copies are temporary staging as well.
    return memoryCompressionResourceBudget.reserveNow(arrayBytes * 2 + indexBytes,
      { label: 'world SHP page merged batch CPU + GPU + staging', stage: 'upload' });
  }

  private createMergedMesh(source: BatchedMeshLike, capacity: number, initialMeshes?: BatchedMeshLike[]): void {
    const allocation = this.reservePagedBatch(source.geometry, source.material, capacity);
    let mesh: InstanceType<typeof MergedSpriteMesh> | undefined;
    let lease: MemoryResourceLease | undefined;
    try {
      mesh = new MergedSpriteMesh(source.geometry, source.material, capacity);
      setPaletteColorAddWord(mesh.material, source.getColorAddWord?.() ?? 0);
      mesh.castShadow = this._castShadow;
      mesh.receiveShadow = this._receiveShadow;
      mesh.renderOrder = this._renderOrder;
      mesh.material.clippingPlanes = this._clippingPlanes;
      if (allocation) {
        const created = mesh;
        let retainedBytes = created.geometry.index?.array.byteLength ?? 0;
        for (const attribute of Object.values(created.geometry.attributes)) retainedBytes += attribute.array.byteLength;
        lease = allocation.commit(created.geometry, () => {
          created.dispose();
          for (const name of Object.keys(created.geometry.attributes)) delete created.geometry.attributes[name];
          created.geometry.index = null;
        }, retainedBytes * 2);
      }
      if (initialMeshes) mesh.updateFromMeshes(initialMeshes);
    } catch (error) {
      if (lease) {
        lease.release();
        memoryCompressionResourceBudget.remove(mesh!.geometry);
      } else mesh?.dispose();
      throw error;
    } finally { allocation?.release(); }
    const previous = this.mergedGeoMesh;
    const previousLease = this.geometryLease;
    this.mergedGeoMesh = mesh;
    this.geometryLease = lease;
    this.target?.add(mesh);
    if (previous) {
      this.target?.remove(previous);
      this.disposeMesh(previous, previousLease);
    }
  }

  private disposeMergedMesh(): void {
    const mesh = this.mergedGeoMesh;
    if (!mesh) return;
    this.mergedGeoMesh = undefined;
    const lease = this.geometryLease;
    this.geometryLease = undefined;
    this.disposeMesh(mesh, lease);
  }

  private disposeMesh(mesh: InstanceType<typeof MergedSpriteMesh>, lease: MemoryResourceLease | undefined): void {
    if (lease) {
      lease.release();
      memoryCompressionResourceBudget.remove(mesh.geometry);
    } else mesh.dispose();
  }

  update(_time: number, _delta: number): void {}

  dispose(): void {
    this.disposeMergedMesh();
  }
}
__export_MeshMergingBatch = MeshMergingBatch;
export { __export_MeshMergingBatch as MeshMergingBatch };
