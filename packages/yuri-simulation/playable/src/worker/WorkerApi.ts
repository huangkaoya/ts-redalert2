import type { PlainVxlFile } from '../data/VxlFile';
import type { PlainVxlSection } from '../data/vxl/Section';
import type { CompactVxlGeometryPlan } from '../engine/renderable/builder/vxlGeometry/CompactVxlGeometry';

export type WorkerBinaryInput =
  | string
  | Uint8Array
  | ArrayBuffer
  | ArrayBufferView;

export interface WorkerRuntimeApi {
  getBuildInfo(): Promise<{ assetVersion: string; protocol: number }>;
  decodeWav(input: WorkerBinaryInput): Promise<Uint8Array>;
  generateVxlGeometry(
    vxlFile: PlainVxlFile,
    modelQuality: number,
  ): Promise<ArrayBuffer[]>;
  planVxlGeometry(section: PlainVxlSection, modelQuality: number): Promise<CompactVxlGeometryPlan>;
  generatePlannedVxlGeometry(section: PlainVxlSection, modelQuality: number, plan: CompactVxlGeometryPlan): Promise<ArrayBuffer>;
}

export interface WorkerTaskApi extends WorkerRuntimeApi {
  compressFile(input: WorkerBinaryInput, fileName: string): Promise<Uint8Array>;
}
