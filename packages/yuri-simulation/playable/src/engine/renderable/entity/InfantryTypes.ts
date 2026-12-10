import type { Palette } from '../../../data/Palette';
import type { IniSection } from '../../../data/IniSection';
import type { SequenceType } from '../../../game/art/SequenceType';
import type { DeathType } from '../../../game/gameobject/common/DeathType';
import type { InfDeathType } from '../../../game/gameobject/infantry/InfDeathType';
import type { StanceType } from '../../../game/gameobject/infantry/StanceType';
import type { VeteranLevel } from '../../../game/gameobject/unit/VeteranLevel';
import type { ZoneType } from '../../../game/gameobject/unit/ZoneType';
import type { ValueRef } from '../../../util/ValueRef';
import { Animation } from '../../Animation';
import { SimpleRunner } from '../../animation/SimpleRunner';
import type { ShpRenderSource } from '../../../data/ShpFrameSource';
import type { RenderablePositionTrait } from '../WithPosition';
import type { DebugRenderable } from '../DebugRenderable';
import type { ShpRenderable } from '../ShpRenderable';
import type { RenderableEntityPlugin } from './plugin/EntityPluginTypes';
import { BlobShadow } from './unit/BlobShadow';

export type InfantryColor = Parameters<Palette['remap']>[0];
export type InfantrySequence = SequenceType;

export type InfantryVector = ThreeVector3Like;

export interface InfantryRoot extends ThreeObject3DLike {
  name: string;
  userData: Record<string, unknown> & { id?: number };
}

export interface InfantryThreeRuntime {
  Object3D: new () => InfantryRoot;
  Vector3: new (x?: number, y?: number, z?: number) => InfantryVector;
}

export type InfantryPosition = RenderablePositionTrait;

export interface InfantrySequenceParams {
  facingMult: number;
  frameCount: number;
  onlyFacing?: number;
  startFrame: number;
  type: InfantrySequence;
}

export interface InfantryObjectArt {
  getDrawOffset(): Point2;
  hasShadow: boolean | undefined;
  height: number;
  imageName: string;
  isVoxel: boolean;
  lightingType: number;
  sequences: ReadonlyMap<InfantrySequence, InfantrySequenceParams>;
  useTheaterExtension: boolean;
}

export interface InfantryRules {
  animationNames: Iterable<string>;
  audioVisual: {
    deadBodies: string[];
    extraInfantryLight: number;
    berserkColorWord?: number;
    flamingInfantry?: string;
    infantryExplode?: string;
    infantryHeadPop?: string;
    infantryNuked?: string;
    infantryVirus?: string;
    infantryMutate?: string;
    parachute: string;
  };
  colors: { values(): Iterable<InfantryColor> };
}

export interface InfantryObjectRules {
  ambientSound?: string;
  consideredAircraft?: boolean;
  enterWaterSound?: string;
  isHuman: boolean;
  leaveWaterSound?: string;
  missileSpawn?: boolean;
  movementZone: number;
  name: string;
  storage?: number;
}

export interface InfantryGameObject {
  berserkTrait?: { isActive(): boolean };
  art: InfantryObjectArt;
  castProgressTrait?: unknown;
  cloakableTrait?: { isCloaked(): boolean };
  deathType: DeathType;
  debugLabel?: string;
  direction: number;
  garrisonTrait?: { units: unknown[] };
  healthTrait: { health: number };
  id: number;
  idleActionTrait: { actionDueThisTick(): boolean };
  infDeathType: InfDeathType;
  isAircraft(): boolean;
  isBuilding(): boolean;
  isCrashing: boolean;
  isDestroyed: boolean;
  isFiring: boolean;
  isInfantry(): boolean;
  isMoving: boolean;
  isPanicked: boolean;
  /** YR Slave Miner: dig-in-place flag → SlaveSequence Shovel. */
  slaveHarvesting?: boolean;
  /** YR Slave Miner: a full load uses the Carry sequence while managed. */
  slaveCargo?: number;
  slaveOwner?: object;
  /** Verify harness: last selected sequence for SLAV. */
  slaveAnimDebug?: {
    selected?: string;
    shoveling: boolean;
    carrying: boolean;
    hasShovel: boolean;
    hasCarry: boolean;
    startFrame?: number;
  };
  isUnit(): boolean;
  name: string;
  owner: { color: InfantryColor };
  mutationOwner?: { color: InfantryColor };
  position: { getBridgeBelow(): { tileElevation: number } | undefined };
  rules: InfantryObjectRules;
  secureProgressTrait?: unknown;
  stance: StanceType;
  tile: { z: number; onBridgeLandType: boolean };
  tileElevation: number;
  veteranLevel: VeteranLevel;
  warpedOutTrait: { isActive(): boolean };
  zone: ZoneType;
  getUiName(): string;
}

export interface InfantryLighting {
  compute(lightingType: number, tile: InfantryGameObject['tile'], elevation: number): InfantryVector;
}

export interface InfantryPlugin extends RenderableEntityPlugin {
  dispose(): void;
  onCreate(manager: InfantryRenderableManager): void;
  onRemove(manager: InfantryRenderableManager): void;
  update(time: number): void;
}

export type InfantryShpRenderable = ShpRenderable;
export type InfantryPlaceholder = DebugRenderable;
export type InfantryBlobShadow = InstanceType<typeof BlobShadow>;
export type InfantryEngineAnimation = InstanceType<typeof Animation>;
export type InfantryAnimationRunner = Omit<InstanceType<typeof SimpleRunner>, 'animation'> & {
  animation: InfantryEngineAnimation;
};

export interface InfantryAnimRenderable {
  whenReady(configure: () => void): void;
  create3DObject(): void;
  dispose(): void;
  endAnimationLoop(): void;
  get3DObject(): InfantryRoot;
  getAnimProps(): { setArt(art: { set(key: string, value: string): void }): void };
  isAnimFinished(): boolean;
  remapColor(color: InfantryColor): void;
  update(time: number): void;
}

export interface InfantryRenderableManager {
  createAnim(name: string, unknownValue: undefined, transient: boolean): InfantryAnimRenderable;
}

export interface InfantryWorldSound {
  playEffect(name: string, object: InfantryGameObject, owner?: InfantryGameObject['owner']): { stop(): void } | undefined;
}

export interface InfantryDisguise {
  objectArt: InfantryObjectArt;
  owner: InfantryGameObject['owner'];
}

export type InfantryGameSpeed = ValueRef<number>;

export type InfantryImage = ShpRenderSource;
export type InfantryArtSection = IniSection;
