import type { Section } from '../../../../data/vxl/Section';

/** The shared runtime contract of the Three.js buffer geometries used for VXL sections. */
export interface VxlGeometry {
  attributes: Record<string, ThreeBufferAttributeLike>;
  boundingBox?: { min: ThreeVector3Like; max: ThreeVector3Like };
  computeBoundingBox(): void;
  dispose(): void;
  removeAttribute(name: string): void;
}

/** Read-only surface used by VXL render builders. */
export interface VxlGeometryPool {
  get(section: Section): VxlGeometry;
}
