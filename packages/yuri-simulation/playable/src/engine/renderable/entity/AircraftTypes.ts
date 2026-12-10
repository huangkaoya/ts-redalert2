import type { Palette } from '../../../data/Palette';
import type { DeathType } from '../../../game/gameobject/common/DeathType';
import type { VeteranLevel } from '../../../game/gameobject/unit/VeteranLevel';
import type { ZoneType } from '../../../game/gameobject/unit/ZoneType';
import type { RotorAnimation } from './unit/RotorHelper';
import type { RenderablePositionTrait } from '../WithPosition';
import type { RenderableEntityPlugin } from './plugin/EntityPluginTypes';

export type AircraftColor = Parameters<Palette['remap']>[0];

export interface AircraftVector extends ThreeVector3Like {
  add(vector: ThreeVector3Like): this;
  clone(): AircraftVector;
  copy(vector: ThreeVector3Like): this;
  multiplyScalar(value: number): this;
  setLength(length: number): this;
  setScalar(value: number): this;
}

export interface AircraftRoot extends ThreeObject3DLike {
  name: string;
  userData: Record<string, unknown> & { id?: number };
}

export interface AircraftThreeRuntime {
  Math: { degToRad(degrees: number): number };
  Object3D: new () => AircraftRoot;
  Vector3: new (x?: number, y?: number, z?: number) => AircraftVector;
}

export type AircraftPosition = RenderablePositionTrait;

export interface AircraftObjectArt {
  hasShadow?: boolean;
  height: number;
  imageName: string;
  lightingType: number;
  noHva: boolean;
  rotors?: (RotorAnimation & { axis: ThreeVector3Like; name: string })[];
}

export interface AircraftObjectRules {
  explosion: string[];
  idleRate?: number;
  missileSpawn: boolean;
  name: string;
  spawned: boolean;
}

export interface AircraftGameObject {
  art: AircraftObjectArt;
  cloakableTrait?: { isCloaked(): boolean };
  deathType: DeathType;
  id: number;
  invulnerableTrait: { isActive(): boolean };
  isDestroyed: boolean;
  moveTrait: { velocity: AircraftVector };
  name: string;
  owner: { color: AircraftColor };
  pitch: number;
  roll: number;
  rules: AircraftObjectRules;
  tile: unknown;
  veteranLevel: VeteranLevel;
  warpedOutTrait: { isActive(): boolean };
  yaw: number;
  zone: ZoneType;
  getUiName(): string;
}

export interface AircraftRules {
  audioVisual: { extraAircraftLight: number };
  colors: { values(): Iterable<AircraftColor> };
  general: { getMissileRules(name: string): { bodyLength: number } };
}

export interface AircraftLighting {
  computeNoAmbient(lightingType: number, tile: unknown): number;
  getAmbientIntensity(): number;
}

export interface AircraftVxlBuilder {
  build(): AircraftRoot;
  dispose(): void;
  getSection(name: string): AircraftRoot | undefined;
  setExtraLight(light: AircraftVector): void;
  setOpacity(opacity: number): void;
  setPalette(palette: Palette): void;
  setShadow(value: boolean): void;
}

export interface AircraftVxlBuilderFactory {
  create(file: unknown, hva: unknown, palettes: Palette[], palette: Palette): AircraftVxlBuilder;
}

export interface AircraftPlugin extends RenderableEntityPlugin {
  dispose(): void;
  onCreate(manager: AircraftRenderableManager): void;
  onRemove(manager: AircraftRenderableManager): void;
  update(time: number): void;
}

export interface AircraftRenderableManager {
  createTransientAnim(name: string, configure: (anim: { setPosition(position: AircraftVector): void }) => void): void;
}
