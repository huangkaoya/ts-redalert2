import type { Palette } from '../../../data/Palette';
import type { ShpFile } from '../../../data/ShpFile';
import type { ShpRenderable } from '../ShpRenderable';
import type { MapLayerCamera, MapLayerTile } from './map/MapLayerTypes';

export interface OverlayArt {
  flat: boolean;
  getDrawOffset(): ThreeVector2Like;
  hasShadow: boolean;
  lightingType: number;
}

export interface OverlayRules {
  isRubble: boolean;
  name: string;
  wall: boolean;
}

export interface OverlayObject {
  art: OverlayArt;
  deathType: unknown;
  getFoundation(): { width: number; height: number };
  getUiName(): string;
  healthTrait?: { health: number };
  id: unknown;
  isBridge(): boolean;
  isBridgePlaceholder(): boolean;
  isDestroyed: boolean;
  isHighBridge(): boolean;
  isLowBridge(): boolean;
  isTiberium(): boolean;
  isXBridge(): boolean;
  name: string;
  overlayId: number;
  rules: OverlayRules;
  tile: MapLayerTile;
  value: number;
  wallTrait?: unknown;
}

export interface OverlayRuleSource {
  audioVisual: { bridgeExplosions: string[]; conditionYellow: number };
  getOverlay(name: string): { name: string };
  getOverlayName(id: number): string;
}

export interface OverlayArtSource { getObject(name: string, type: unknown): OverlayArt; }
export interface OverlayImageFinder { findByObjectArt(art: OverlayArt): OverlayShpFile; }
export type OverlayShpFile = ShpFile;
export interface OverlayLighting { compute(type: number, tile: MapLayerTile, elevation: number): ThreeVector3Like; }
export type OverlayPosition = import('../WithPosition').RenderablePositionTrait;
export interface OverlayRoot extends ThreeObject3DLike { name: string; receiveShadow?: boolean; renderOrder?: number; }
export interface OverlayThreeRuntime { Matrix4: new () => { makeRotationX(value: number): unknown; makeTranslation(x: number, y: number, z: number): { multiply(value: unknown): unknown } }; Mesh: new (geometry: unknown, material: unknown) => OverlayRoot; Object3D: new () => OverlayRoot; PlaneGeometry: new (width: number, height: number) => { applyMatrix(matrix: unknown): void; dispose(): void }; ShadowMaterial: new () => { opacity: number; transparent: boolean; dispose(): void }; Vector3: new (x?: number, y?: number, z?: number) => ThreeVector3Like; }
export type OverlayRenderable = ShpRenderable;
export interface OverlayLayer { addObject(object: OverlayObject): void; getObjectFrameCount(object: OverlayObject): number; hasObject(object: OverlayObject): boolean; removeObject(object: OverlayObject): void; setObjectFrame(object: OverlayObject, frame: number): void; shouldBeBatched(object: OverlayObject): boolean; }
export interface OverlayManager { createTransientAnim(name: string, configure: (anim: { setPosition(position: ThreeVector3Like): void }) => void): void; }
