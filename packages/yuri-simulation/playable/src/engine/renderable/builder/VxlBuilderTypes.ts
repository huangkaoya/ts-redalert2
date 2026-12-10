import type { VxlGeometry, VxlGeometryPool } from './vxlGeometry/VxlGeometryTypes';

export type { VxlGeometry, VxlGeometryPool } from './vxlGeometry/VxlGeometryTypes';

export interface VxlCamera {
  rotation: { y: number };
}

export interface VxlMesh {
  matrixAutoUpdate: boolean;
  geometry: VxlGeometry;
  castShadow: boolean;
  applyMatrix(matrix: unknown): void;
}

export interface VxlBatchedMesh extends VxlMesh {
  material: unknown;
  setClippingPlanes(clippingPlanes: ThreePlaneLike[]): void;
  setExtraLight(extraLight: ThreeVector3Like): void;
  setColorAddWord(word: number): void;
  setOpacity(opacity: number): void;
  setPaletteIndex(paletteIndex: number): void;
}
