import { RenderableContainer } from '../RenderableContainer';
import { BatchMode } from './BatchedMesh';
import type { BatchSceneObject, BatchedMeshLike, MeshBatch } from './BatchMeshTypes';
import { MeshInstancingBatch } from './MeshInstancingBatch';
import { MeshMergingBatch } from './MeshMergingBatch';

interface MeshBatchContainer {
  /** UiObject renderable container; runtime root is a THREE Object3D with traverseVisible. */
  get3DObject(): unknown;
}

interface BatchingThreeRuntime {
  Object3D: new () => BatchSceneObject;
}

const ThreeRuntime = THREE as never as BatchingThreeRuntime;

let __export_MeshBatchManager: typeof MeshBatchManager;
class MeshBatchManager extends RenderableContainer {
  renderableContainer: MeshBatchContainer;
  batches: Map<string, MeshBatch[]>;

  constructor(renderableContainer: MeshBatchContainer) {
    (super(), (this.renderableContainer = renderableContainer), (this.batches = new Map()));
  }

  create3DObject(): void {
    let target = this.get3DObject() as BatchSceneObject | undefined;
    (target ||
      ((target = new ThreeRuntime.Object3D()), (target.name = 'mesh_batch_manager'), (target.matrixAutoUpdate = false), this.set3DObject(target)),
      super.create3DObject());
  }

  updateMeshes(beforeFill?: () => void): void {
    const target = this.renderableContainer.get3DObject() as BatchSceneObject | undefined;
    if (target?.traverseVisible) {
      const meshes = this.collectMeshes(target);
      const groups = this.groupMeshesByBatchKey(meshes);
      if (beforeFill) {
        const requiredBatchCounts = new Map<string, number>();
        for (const key of this.batches.keys()) requiredBatchCounts.set(key, 0);
        for (const [key, group] of groups) {
          const maxInstances = group[0].batchMode === BatchMode.Instancing ? 1024 : 128;
          requiredBatchCounts.set(key, Math.ceil(group.length / maxInstances));
        }
        // Every surviving key is referenced by current draw bindings. Discard
        // obsolete clones before their source bindings are retired, then admit
        // new batches against the space actually available in this frame.
        this.cleanUnusedBatches(requiredBatchCounts);
        beforeFill();
      }
      const usedBatchCounts = this.fillBatches(groups);
      this.cleanUnusedBatches(usedBatchCounts);
    }
  }

  collectMeshes(target: BatchSceneObject): BatchedMeshLike[] {
    const meshes: BatchedMeshLike[] = [];
    return (
      target.traverseVisible((object) => {
        const mesh = object as BatchedMeshLike;
        mesh.isBatchedMesh && meshes.push(mesh);
      }),
      meshes
    );
  }

  fillBatches(groups: Map<string, BatchedMeshLike[]>): Map<string, number> {
    const usedBatchCounts = new Map<string, number>();
    for (const key of this.batches.keys()) usedBatchCounts.set(key, 0);
    for (const [key, meshes] of groups) {
      let batches = this.batches.get(key);
      let batchIndex = 0;
      for (; meshes.length; ) {
        const instancing = meshes[0].batchMode === BatchMode.Instancing;
        const maxInstances = instancing ? 1024 : 128;
        const meshBatch = meshes.splice(0, maxInstances);
        let batch = batches?.[batchIndex];
        (batch ||
          (batches || ((batches = []), this.batches.set(key, batches)),
          (batch = new (instancing ? MeshInstancingBatch : MeshMergingBatch)(maxInstances)),
          (batch.castShadow = meshBatch[0].castShadow),
          (batch.receiveShadow = meshBatch[0].receiveShadow),
          (batch.renderOrder = meshBatch[0].renderOrder),
          (batch.clippingPlanes = meshBatch[0].getClippingPlanes()),
          batches.push(batch),
          this.add(batch),
          this.processRenderQueue()),
          batch.setMeshes(meshBatch),
          batchIndex++);
      }
      usedBatchCounts.set(key, batchIndex);
    }
    return usedBatchCounts;
  }

  cleanUnusedBatches(usedBatchCounts: Map<string, number>): void {
    for (const [key, batchCount] of usedBatchCounts) {
      const batches = this.batches.get(key);
      if (batches) {
        for (const batch of batches.splice(batchCount)) (this.remove(batch), batch.dispose());
        batches.length || this.batches.delete(key);
      }
    }
  }

  groupMeshesByBatchKey(meshes: BatchedMeshLike[]): Map<string, BatchedMeshLike[]> {
    const groups = new Map<string, BatchedMeshLike[]>();
    for (let index = 0, length = meshes.length; index < length; index++) {
      const mesh = meshes[index];
      const key = this.getBatchKey(mesh);
      let group = groups.get(key);
      (group || ((group = []), groups.set(key, group)), group.push(mesh));
    }
    return groups;
  }

  getBatchKey(mesh: BatchedMeshLike): string {
    return (
      mesh.batchMode +
      '_' +
      (mesh.batchMode === BatchMode.Instancing ? mesh.geometry.uuid : mesh.geometry.attributes.position.count) +
      '_' +
      mesh.material.uuid +
      '_' +
      Number(mesh.castShadow) +
      '_' +
      mesh.renderOrder +
      '_' +
      Number(mesh.receiveShadow) +
      '_' +
      mesh.getClippingPlanesHash() +
      '_' +
      (mesh.getColorAddWord?.() ?? 0)
    );
  }

  dispose(): void {
    this.batches.forEach((batches) => batches.forEach((batch) => batch.dispose()));
  }
}
__export_MeshBatchManager = MeshBatchManager;
export { __export_MeshBatchManager as MeshBatchManager };
