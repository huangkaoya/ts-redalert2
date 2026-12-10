import type { RenderableChild, RenderableContainerObject } from '../RenderableContainer';

/**
 * Shared runtime contracts for the legacy THREE mesh-batching pipeline.
 *
 * The project uses THREE r94 globals rather than the current package typings.
 * Keep the common geometry/material/scene boundary here so the batching
 * implementations do not each reconstruct a subtly different shape.
 */
export type BatchBufferArray = ThreeBufferArray;

export interface BatchAttribute extends ThreeBufferAttributeLike {
  dynamic: boolean;
  needsUpdate: boolean;
  updateRange: { count: number };
  setX(index: number, value: number): void;
  setDynamic(value: boolean): void;
  setXYZ(index: number, x: number, y: number, z: number): void;
  setXYZW(index: number, x: number, y: number, z: number, w: number): void;
}

export interface BatchGeometry extends ThreeBufferGeometryLike {
  uuid: string;
  attributes: Record<string, BatchAttribute>;
  index: BatchAttribute | null;
  maxInstancedCount: number;
  addAttribute(name: string, attribute: BatchAttribute): void;
  getIndex(): BatchAttribute | null;
  getAttribute(name: string): BatchAttribute;
  setIndex(attribute: BatchAttribute): void;
  setDrawRange(start: number, count: number): void;
  dispose(): void;
}

export interface BatchMaterial extends ThreeMaterialLike {
  uuid: string;
  palette?: unknown;
  uniforms?: { colorAddBits?: { value: ThreeVector3Like } };
  needsUpdate?: boolean;
  clippingPlanes?: ThreePlaneLike[];
  defines?: Record<string, string>;
  clone(): BatchMaterial;
}

export interface BatchSceneObject extends RenderableContainerObject {
  name: string;
  matrixAutoUpdate: boolean;
  traverseVisible(visitor: (object: unknown) => void): void;
}

export interface BatchMeshObject extends BatchSceneObject {
  geometry: BatchGeometry;
  material: BatchMaterial;
  castShadow: boolean;
  receiveShadow: boolean;
  renderOrder: number;
  frustumCulled: boolean;
  matrixWorld: ThreeMatrix4Like;
  position: ThreeVector3Like;
  rotation: { x: number };
  customDepthMaterial?: BatchMaterial;
  customDistanceMaterial?: BatchMaterial;
  updateMatrix(): void;
}

export interface BatchedMeshLike {
  geometry: BatchGeometry;
  material: BatchMaterial;
  castShadow: boolean;
  receiveShadow: boolean;
  renderOrder: number;
  matrixWorld: ThreeMatrix4Like;
  isBatchedMesh: true;
  batchMode: number;
  getOpacity(): number;
  getExtraLight(): ThreeVector3Like;
  getColorAddWord?(): number;
  getPaletteIndex(): number;
  getClippingPlanes(): ThreePlaneLike[];
  getClippingPlanesHash(): string;
}

export interface MeshBatch extends RenderableChild {
  castShadow: boolean;
  receiveShadow: boolean;
  clippingPlanes: ThreePlaneLike[];
  renderOrder: number;
  setMeshes(meshes: BatchedMeshLike[]): void;
  dispose(): void;
}
