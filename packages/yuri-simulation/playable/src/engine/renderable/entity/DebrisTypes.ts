import type { IniSection } from '../../../data/IniSection';
import type { Palette } from '../../../data/Palette';
import type { AnimationSpeed } from '../../Animation';
import { SimpleRunner } from '../../animation/SimpleRunner';
import type { ShpFileLike } from '../../gfx/ImageUtils';
import type { ShpRenderable } from '../ShpRenderable';
import type { RenderablePositionTrait } from '../WithPosition';
import type { RenderableEntityPlugin } from './plugin/EntityPluginTypes';
import type { MapLayerCamera, MapLayerTile } from './map/MapLayerTypes';

export interface DebrisObjectArt {
  art: IniSection;
  flat: boolean;
  getDrawOffset(): ThreeVector2Like;
  imageName: string;
  lightingType: number;
}

export interface DebrisObjectRules {
  name: string;
  shareBarrelData?: boolean;
  shareSource?: string;
  shareTurretData?: boolean;
}

export interface DebrisGameObject {
  angularVelocity: number;
  art: DebrisObjectArt;
  explodeAnim?: string;
  isDestroyed: boolean;
  name: string;
  position: { worldPosition: ThreeVector3Like };
  rotationAxis: ThreeVector3Like;
  rules: DebrisObjectRules;
  tile: MapLayerTile;
  tileElevation: number;
  velocity: ThreeVector3Like;
}

export interface DebrisRules {
  voxelAnimRules: ReadonlySet<string>;
}

export interface DebrisLighting {
  compute(type: number, tile: MapLayerTile, elevation: number): ThreeVector3Like;
  computeNoAmbient(type: number, tile: MapLayerTile, elevation: number): number;
}

export interface DebrisImageFinder {
  findByObjectArt(art: DebrisObjectArt): ShpFileLike;
}

export type DebrisPosition = RenderablePositionTrait;

export interface DebrisRoot extends ThreeObject3DLike {
  name: string;
  rotateOnAxis(axis: ThreeVector3Like, angle: number): void;
}

export interface DebrisThreeRuntime {
  Math: { degToRad(value: number): number };
  Object3D: new () => DebrisRoot;
  Vector3: new () => ThreeVector3Like;
}

export type DebrisShpRenderable = ShpRenderable;
export type DebrisRunner = InstanceType<typeof SimpleRunner>;
export type DebrisGameSpeed = AnimationSpeed;

export interface DebrisVxlBuilder {
  build(): DebrisRoot;
  dispose(): void;
  setExtraLight(light: ThreeVector3Like): void;
}

export interface DebrisVxlFactory {
  create(file: unknown, hva: undefined, palettes: Palette[], palette: Palette): DebrisVxlBuilder;
}

export interface DebrisPlugin extends RenderableEntityPlugin {
  dispose(): void;
  onCreate(manager: DebrisRenderableManager): void;
  onRemove(manager: DebrisRenderableManager): void;
  update(time: number): void;
}

export interface DebrisRenderableManager {
  createTransientAnim(name: string, configure: (anim: { setPosition(position: ThreeVector3Like): void }) => void): void;
}
