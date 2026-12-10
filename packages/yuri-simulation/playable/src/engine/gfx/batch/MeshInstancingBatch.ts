import { setPaletteColorAddWord } from '../material/PaletteColorAdd';
import { InstancedMesh } from './InstancedMesh';
import type { BatchAttribute, BatchSceneObject, BatchedMeshLike, MeshBatch } from './BatchMeshTypes';

interface InstancingThreeRuntime {
  Object3D: new () => BatchSceneObject;
  InstancedBufferAttribute: new (array: Float32Array, itemSize: number) => BatchAttribute;
}

const ThreeRuntime = THREE as never as InstancingThreeRuntime;

let __export_MeshInstancingBatch: typeof MeshInstancingBatch;
class MeshInstancingBatch implements MeshBatch {
  maxInstances: number;
  _castShadow: boolean;
  _receiveShadow: boolean;
  _clippingPlanes: ThreePlaneLike[];
  _renderOrder: number;
  target: BatchSceneObject | undefined;
  instancedMesh: InstanceType<typeof InstancedMesh> | undefined;

  get castShadow(): boolean {
    return this._castShadow;
  }

  set castShadow(value: boolean) {
    ((this._castShadow = value), this.instancedMesh && (this.instancedMesh.castShadow = value));
  }

  get receiveShadow(): boolean {
    return this._receiveShadow;
  }

  set receiveShadow(value: boolean) {
    ((this._receiveShadow = value), this.instancedMesh && (this.instancedMesh.receiveShadow = value));
  }

  get clippingPlanes(): ThreePlaneLike[] {
    return this._clippingPlanes;
  }

  set clippingPlanes(value: ThreePlaneLike[]) {
    ((this._clippingPlanes = value), this.instancedMesh && (this.instancedMesh.material.clippingPlanes = value));
  }

  get renderOrder(): number {
    return this._renderOrder;
  }

  set renderOrder(value: number) {
    ((this._renderOrder = value), this.instancedMesh && (this.instancedMesh.renderOrder = value));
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
      ((target.matrixAutoUpdate = false), (this.target = target), this.instancedMesh && target.add(this.instancedMesh));
    }
  }

  setMeshes(meshes: BatchedMeshLike[]): void {
    if (meshes.length > this.maxInstances) throw new RangeError('Meshes array exceeds max number of instances');
    let usesPalette: boolean;
    meshes.length
      ? ((usesPalette = !!meshes[0].material.palette),
        this.instancedMesh ||
          ((this.instancedMesh = new InstancedMesh(meshes[0].geometry, meshes[0].material, this.maxInstances, true)),
          setPaletteColorAddWord(this.instancedMesh.material, meshes[0].getColorAddWord?.() ?? 0),
          (this.instancedMesh.castShadow = this._castShadow),
          (this.instancedMesh.renderOrder = this._renderOrder),
          (this.instancedMesh.material.clippingPlanes = this._clippingPlanes),
          usesPalette &&
            (this.instancedMesh.geometry.addAttribute(
              'instancePaletteOffset',
              new ThreeRuntime.InstancedBufferAttribute(new Float32Array(this.maxInstances), 1),
            ),
            this.instancedMesh.geometry.addAttribute(
              'instanceExtraLight',
              new ThreeRuntime.InstancedBufferAttribute(new Float32Array(3 * this.maxInstances), 3),
            )),
          this.target?.add(this.instancedMesh)),
        this.instancedMesh.updateFromMeshes(meshes))
      : this.instancedMesh &&
        (this.target?.remove(this.instancedMesh), this.instancedMesh.dispose(), (this.instancedMesh = undefined));
  }

  update(_time: number, _delta: number): void {}

  dispose(): void {
    this.instancedMesh?.dispose();
  }
}
__export_MeshInstancingBatch = MeshInstancingBatch;
export { __export_MeshInstancingBatch as MeshInstancingBatch };
