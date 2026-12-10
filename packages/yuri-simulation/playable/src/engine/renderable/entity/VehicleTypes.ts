import type { Palette } from '../../../data/Palette';
import type { PoweredUnitTrait } from '../../../game/gameobject/trait/PoweredUnitTrait';
import type { ObjectArt } from '../../../game/art/ObjectArt';
import type { DeathType } from '../../../game/gameobject/common/DeathType';
import type { VehicleObject, VehicleRuleValues } from '../../../game/gameobject/Vehicle';
import type { HarvesterStatus } from '../../../game/gameobject/trait/HarvesterTrait';
import type { VeteranLevel } from '../../../game/gameobject/unit/VeteranLevel';
import type { ZoneType } from '../../../game/gameobject/unit/ZoneType';
import type { SpeedType } from '../../../game/type/SpeedType';
import type { TechnoRules } from '../../../game/rules/TechnoRules';
import type { ValueRef } from '../../../util/ValueRef';
import { Animation } from '../../Animation';
import { SimpleRunner } from '../../animation/SimpleRunner';
import type { ShpFileLike } from '../../gfx/ImageUtils';
import type { DebugRenderable } from '../DebugRenderable';
import type { ShpRenderable } from '../ShpRenderable';
import type { RenderablePositionTrait } from '../WithPosition';
import type { RenderableEntityPlugin } from './plugin/EntityPluginTypes';
import type { RotorAnimation } from './unit/RotorHelper';

export type VehicleColor = Parameters<Palette['remap']>[0];
export type VehicleObjectArt = InstanceType<typeof ObjectArt>;
export type VehicleObjectRules = VehicleRuleValues & Pick<
  InstanceType<typeof TechnoRules>,
  | 'ambientSound'
  | 'deathWeapon'
  | 'deployToLand'
  | 'explosion'
  | 'idleRate'
  | 'isChargeTurret'
  | 'name'
  | 'naval'
  | 'noSpawnAlt'
  | 'organic'
  | 'spawns'
  | 'speedType'
  | 'turretCount'
  | 'turretSpins'
  | 'underwater'
  | 'unloadingClass'
  | 'walkRate'
>;

export interface VehicleVector extends ThreeVector3Like {
  add(vector: ThreeVector3Like): this;
  addScalar(value: number): this;
  clone(): VehicleVector;
  copy(vector: ThreeVector3Like): this;
  multiplyScalar(value: number): this;
  set(x: number, y: number, z: number): this;
}

export interface VehicleVector2 extends ThreeVector2Like {
  clone(): VehicleVector2;
  normalize(): this;
  rotateAround(center: ThreeVector2Like, angle: number): this;
  setLength(length: number): this;
  toArray(): number[];
}

export interface VehicleRoot extends ThreeObject3DLike {
  position: VehicleVector;
  rotation: ThreeEulerLike;
  scale: ThreeScaleLike;
  userData: Record<string, unknown> & { id?: number };
  add(object: ThreeObject3DLike): void;
  remove(object: ThreeObject3DLike): void;
  rotateOnAxis(axis: ThreeVector3Like, angle: number): void;
  translateX(distance: number): void;
  translateZ(distance: number): void;
}

export interface VehicleBox2 {
  min: { x: number; y: number };
  max: { x: number; y: number };
  getSize(target: VehicleVector2): VehicleVector2;
}

export interface VehicleThreeRuntime {
  Color: new (hex: number) => ThreeColorLike;
  Box2: new (min: VehicleVector2, max: VehicleVector2) => VehicleBox2;
  Math: { degToRad(degrees: number): number };
  Object3D: new () => VehicleRoot;
  Plane: new (normal: VehicleVector, constant: number) => unknown;
  Vector2: new (x?: number, y?: number) => VehicleVector2;
  Vector3: new (x?: number, y?: number, z?: number) => VehicleVector;
}

export type VehiclePosition = RenderablePositionTrait;

export type VehicleRotor = RotorAnimation & { axis: ThreeVector3Like; name: string };

export interface VehicleVxlBuilder {
  build(): VehicleRoot;
  dispose(): void;
  getLocalBoundingBox(): { max: { x: number; y: number }; min: { x: number; y: number } };
  getSection(name: string): VehicleRoot | undefined;
  setClippingPlanes(planes: unknown[]): void;
  setExtraLight(light: VehicleVector): void;
  setColorAddWord(word: number): void;
  setOpacity(value: number): void;
  setPalette(palette: Palette): void;
  setShadow(value: boolean): void;
}

export interface VehicleVxlBuilderFactory {
  create(file: unknown, hva: unknown, remaps: Palette[], palette: Palette): VehicleVxlBuilder;
}

export type VehicleShpRenderable = ShpRenderable;
export type VehiclePlaceholder = DebugRenderable;
export type VehicleAnimation = InstanceType<typeof Animation>;
export type VehicleAnimationRunner = Omit<InstanceType<typeof SimpleRunner>, 'animation'> & {
  animation: VehicleAnimation | undefined;
};
export type VehicleImage = ShpFileLike;

export interface VehicleAnimRenderable {
  whenReady(configure: () => void): void;
  create3DObject(): void;
  dispose(): void;
  extraOffset?: Point2;
  get3DObject(): VehicleRoot;
  getAnimProps(): {
    end: number;
    loopCount: number;
    loopEnd: number;
    loopStart: number;
    rate: number;
    start: number;
  };
  isAnimFinished(): boolean;
  remapColor(color: VehicleColor): void;
  reset(): void;
  setExtraLight(light: VehicleVector): void;
  setPosition(position: VehicleVector): void;
  update(time: number): void;
}

export interface VehiclePlugin extends RenderableEntityPlugin {
  dispose(): void;
  onCreate(manager: VehicleRenderableManager): void;
  onRemove(manager: VehicleRenderableManager): void;
  update(time: number): void;
}

export interface VehicleRenderableManager {
  addEffect(effect: InstanceType<typeof import('../fx/SparkFx').SparkFx>): void;
  createFrameControlledAnim(name: string, init: (anim: import('./Anim').Anim) => void, palette?: Palette): import('./Anim').Anim;
  createAnim(name: string, configure: ((anim: VehicleAnimRenderable) => void) | undefined, transient: boolean): VehicleAnimRenderable;
  createTransientAnim(name: string, configure: (anim: VehicleAnimRenderable) => void): void;
}

export interface VehicleLighting {
  compute(lightingType: number, tile: unknown, elevation: number): VehicleVector;
  computeNoAmbient(lightingType: number, tile: unknown, elevation: number): number;
  getAmbientIntensity(): number;
}

export interface VehicleRules {
  audioVisual: { extraUnitLight: number; wake: string; berserkColorWord?: number };
  colors: { values(): Iterable<VehicleColor> };
  combatDamage: { splashList: string[] };
  getObject(name: string, type: number): { imageName: string };
  hasObject(name: string, type: number): boolean;
}

export interface VehicleWorldSound {
  playEffect(name: string, object: VehicleGameObject): { stop(): void } | undefined;
}

export type VehicleGameObject = Omit<VehicleObject, 'art' | 'rules'> & {
  berserkTrait?: { isActive(): boolean };
  airSpawnTrait?: { availableSpawns: unknown[] };
  art: VehicleObjectArt;
  cloakableTrait?: { isCloaked(): boolean };
  deployerTrait?: { isDeployed(): boolean; landDeploymentFrame?: { image: string; frame: number } };
  drainPowerTrait?: { isActive(): boolean };
  deathType: DeathType;
  direction: number;
  explodes: boolean;
  harvesterTrait?: { status: HarvesterStatus };
  invulnerableTrait: { isActive(): boolean };
  id: number;
  isDestroyed: boolean;
  isFiring: boolean;
  isMoving: boolean;
  isSinker: boolean;
  isVehicle(): boolean;
  name: string;
  moveTrait: VehicleObject['moveTrait'] & { velocity: VehicleVector };
  owner: { color: VehicleColor };
  poweredUnitTrait?: Pick<InstanceType<typeof PoweredUnitTrait>, 'isOffline' | 'lastSpark'>;
  parasiteableTrait?: {
    getParasite(): { owner: { color: VehicleColor }; rules: { organic: boolean } } | undefined;
    isInfested(): boolean;
  };
  position: { worldPosition: VehicleVector };
  rocking?: { facing: number; factor: number };
  rules: VehicleObjectRules;
  spinVelocity: number;
  submergibleTrait?: { isSubmerged(): boolean };
  tilterTrait?: { tilt: { pitch: number; yaw: number } };
  turretNo: number;
  turretTrait?: { facing: number };
  veteranLevel: VeteranLevel;
  warpedOutTrait: { isActive(): boolean };
  zone: ZoneType;
  tile: { rx: number; ry: number; z: number };
  tileElevation: number;
};

export type VehicleGameSpeed = ValueRef<number>;
export type VehicleSpeedType = SpeedType;
