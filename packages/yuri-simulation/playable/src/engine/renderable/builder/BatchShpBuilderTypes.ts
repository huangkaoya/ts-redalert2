import type { Palette } from '../../../data/Palette';
import type { ShpFileLike } from '../../gfx/ImageUtils';

export interface BatchShpTexture { dispose(): void; }

export interface BatchShpCamera {
  rotation: { x: number; y?: number };
}

export interface BatchShpSpriteSpec {
  lightMult?: ThreeVector3Like;
  position: ThreeVector3Like;
  shpFile: ShpFileLike;
  depth: boolean;
  flat: boolean;
  frameNo: number;
  offset: { x: number; y: number };
}

export interface BatchShpBuilder {
  add(spec: BatchShpSpriteSpec): void;
  build(): BatchShpMesh;
  dispose(): void;
  has(spec: BatchShpSpriteSpec): boolean;
  isEmpty(): boolean;
  isFull(): boolean;
  remove(spec: BatchShpSpriteSpec): void;
  update(spec: BatchShpSpriteSpec): void;
  updateLighting(): void;
}

export interface BatchShpMesh extends ThreeMeshLike {
  frustumCulled: boolean;
  matrixAutoUpdate: boolean;
}

export type BatchShpBuilderConstructor = new (
  file: ShpFileLike,
  palette: Palette,
  camera: BatchShpCamera,
  textureCache: Map<ShpFileLike, BatchShpTexture>,
  opacity?: number,
  transparent?: boolean,
  batchSize?: number,
  scale?: number,
) => BatchShpBuilder;
