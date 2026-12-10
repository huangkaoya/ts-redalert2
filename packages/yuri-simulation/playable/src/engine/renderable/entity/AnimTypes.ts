import type { IniSection } from '../../../data/IniSection';
import type { Palette } from '../../../data/Palette';
import { Animation } from '../../Animation';
import type { AnimationProps } from '../../Animation';
import { SimpleRunner } from '../../animation/SimpleRunner';
import type { ShpFileLike } from '../../gfx/ImageUtils';
import type { ShpSourceUsage } from '../../../data/ShpFrameSource';
import type { ShpRenderable } from '../ShpRenderable';
import type { RenderablePositionTrait } from '../WithPosition';
import type { ViewportResourceLease } from '../../ViewportEntityResidency';
import type { WorldShpFrameResidency } from '../builder/WorldShpFrameResidency';

export interface AnimResourcePreparation {
  prepare(signal: AbortSignal, usage: ShpSourceUsage): Promise<ViewportResourceLease>;
  onError(error: unknown): void;
  isVisible?(position: ThreeVector3Like): boolean;
  readonly worldFrameResidency?: WorldShpFrameResidency;
}

export interface AnimationResourceProvider {
  prepareAnimation(name: string, signal?: AbortSignal, usage?: ShpSourceUsage): Promise<ViewportResourceLease>;
  onAnimationError(error: unknown, name: string): void;
  isVisible(position: ThreeVector3Like): boolean;
}

export interface AnimArt {
  art: IniSection;
  customPaletteName: unknown;
  flat: boolean;
  getDrawOffset(): ThreeVector2Like;
  imageName: string;
  paletteType: unknown;
  report?: string;
  startSound?: string;
  translucent?: boolean;
  translucency: number;
  useTheaterExtension: boolean;
  zAdjust?: number;
}

export interface AnimTheater {
  getPalette(type: unknown, name: unknown): Palette;
}

/** ObjectArt-shaped lookup; shared with ImageFinder / map batch layers for assignability. */
export interface AnimImageFinder {
  findByObjectArt(art: { imageName: string; useTheaterExtension: boolean }): ShpFileLike;
}

export interface AnimSoundHandle {
  isLoop?: boolean;
  stop(): void;
}

export interface AnimWorldSound {
  playEffect(
    name: string,
    position: ThreeVector3Like,
    arg?: unknown,
    volume?: number,
    pitch?: number,
  ): AnimSoundHandle | undefined;
}

export interface AnimRoot extends ThreeObject3DLike {
  name: string;
  children: ThreeObject3DLike[];
}

export interface AnimThreeRuntime {
  Object3D: new () => AnimRoot;
  Vector3: new (x: number, y: number, z: number) => ThreeVector3Like;
}

export type AnimPosition = RenderablePositionTrait;
export type AnimAnimation = InstanceType<typeof Animation>;
export type AnimRunner = InstanceType<typeof SimpleRunner>;
export type AnimMain = ShpRenderable;
export type AnimPropsShape = AnimationProps;
