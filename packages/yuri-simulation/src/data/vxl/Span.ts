import type { Voxel } from './Voxel';

export interface Span {
  x: number;
  y: number;
  voxels: Voxel[];
}
