import type { ShpFile } from './ShpFile';
import type { ShpFileLike, ShpImageLike } from '../engine/gfx/ImageUtils';

export type ShpFramePurpose = 'decode' | 'world-upload';

export type ShpSourceUsage = 'world-paged' | 'all-frames';

export interface ShpFrameMetadata {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  /** The legacy imageData.length, including the legacy clip allocation rule. */
  readonly pixelByteLength: number;
}

export interface ShpFrameLease {
  readonly image: Readonly<ShpImageLike>;
  release(): void;
}

export interface ShpSourceLease { release(): void; }

export interface ShpAllFramesLease extends ShpSourceLease {
  readonly file: ShpFile;
}

/** An owned world source deliberately has no getImage/images eager contract. */
export interface ShpFrameSource {
  readonly kind: 'leased-shp-source';
  readonly filename?: string;
  readonly width: number;
  readonly height: number;
  readonly numImages: number;
  getFrameMetadata(index: number): Readonly<ShpFrameMetadata>;
  acquireFrame(index: number, purpose?: ShpFramePurpose): ShpFrameLease;
  acquireAllFrames(): ShpAllFramesLease;
  retainSource(): ShpSourceLease;
  releaseOwner(): void;
  clip(width: number, height: number): ShpFrameSource;
  getFrameResidencyStats(): {
    metadataBytes: number;
    decodedBytes: number;
    residentFrames: number;
    frameReferences: number;
    sourceOwners: number;
  };
}

export type ShpRenderSource = ShpFileLike | ShpFrameSource;

export function isShpFrameSource(file: unknown): file is ShpFrameSource {
  return typeof file === 'object' && file !== null && 'kind' in file && file.kind === 'leased-shp-source';
}

export function requireShpFrameSource(file: ShpRenderSource): ShpFrameSource {
  if (!isShpFrameSource(file)) throw new Error('A paged world SHP draw requires an explicitly prepared frame source');
  return file;
}

export function requireEagerShpFile(file: ShpRenderSource): ShpFileLike {
  if (isShpFrameSource(file)) throw new Error('An eager SHP consumer requires an explicit all-frame lease');
  return file;
}
