import type { Palette } from '../../../data/Palette';
import type { ShpRenderSource } from '../../../data/ShpFrameSource';
import type { PaletteBasicMaterial } from '../../gfx/material/PaletteBasicMaterial';
import type { BatchGeometry, BatchedMeshLike } from '../../gfx/batch/BatchMeshTypes';
import type { BatchedMesh } from '../../gfx/batch/BatchedMesh';
import type { WorldShpFrameResidency } from './WorldShpFrameResidency';

export interface ShpSpriteSize {
  width: number;
  height: number;
}

export interface ShpSpritePoint {
  x: number;
  y: number;
}

export interface ShpSpriteMaterial {
  depthTest: boolean;
  depthWrite: boolean;
  transparent: boolean;
  blending: unknown;
  blendEquation: unknown;
  blendSrc: unknown;
  blendDst: unknown;
}

export interface ShpSpriteMesh extends ThreeObject3DLike {
  visible: boolean;
  renderOrder: number;
  material: ShpSpriteMaterial;
}

/**
 * Methods UiObjectSprite actually uses — shared by ShpBuilder and CanvasSpriteBuilder.
 */
export interface UiSpriteBuilder {
  frameCount: number;
  getSize(): ShpSpriteSize;
  setFrame(frame: number): void;
  getFrame(): number;
  setForceTransparent(forceTransparent: boolean): void;
  setOpacity(opacity: number): void;
  setExtraLight(extraLight: ThreeVector3Like): void;
  build(): ThreeObject3DLike;
  dispose(): void;
}

export interface ShpSpriteBuilder extends UiSpriteBuilder {
  flat: boolean;
  setBatched(batched: boolean): void;
  setBatchPalettes(palettes: Palette[]): void;
  setOffset(offset: ShpSpritePoint): void;
  setFrameOffset(frameOffset: number): void;
  setSize(size: ShpSpriteSize): void;
  setPalette(palette: Palette): void;
  setColorAddWord(word: number): void;
  setWorldFrameResidency(residency: WorldShpFrameResidency): void;
  build(): ShpSpriteMesh;
}

/** Minimal camera face used by SHP builders (full THREE ortho cameras satisfy this). */
export interface ShpSpriteCamera {
  rotation: { y: number };
}

/** Alpha atlas texture used by SHP sprite builders. */
export interface ShpSpriteTexture extends ThreeTextureLike {
  image: {
    width: number;
    height: number;
  };
}

/** Sprite geometry produced by SpriteUtils and consumed by ShpBuilder / batching. */
export type ShpSpriteGeometry = BatchGeometry;

/** Palette material used by ShpBuilder meshes. */
export type ShpSpritePaletteMaterial = InstanceType<typeof PaletteBasicMaterial>;

/** Built SHP sprite mesh (non-batched or batched). */
export interface ShpSpriteBuildMesh extends ShpSpriteMesh {
  castShadow: boolean;
  geometry: ShpSpriteGeometry;
  material: ShpSpritePaletteMaterial;
  matrixAutoUpdate: boolean;
}

/** Batched SHP sprite mesh — reuse BatchedMesh directly. */
export type ShpBatchedSpriteMesh = InstanceType<typeof BatchedMesh> & BatchedMeshLike;

export interface ShpSpriteGeometryOptions {
  texture: ShpSpriteTexture;
  textureArea: ScreenRect;
  flat: boolean;
  align: ShpSpritePoint;
  offset: ShpSpritePoint;
  camera: ShpSpriteCamera;
  depth: boolean;
  depthOffset: number;
  scale: number;
}

export type ShpSpriteBuilderConstructor = new (
  file: ShpRenderSource,
  palette: Palette,
  camera: ShpSpriteCamera,
  scale?: number,
  depth?: boolean,
  depthOffset?: number,
) => ShpSpriteBuilder;
