import type { ActiveDisguise } from '../../../game/gameobject/trait/DisguiseTrait';
import type { HarvesterStatus } from '../../../game/gameobject/trait/HarvesterTrait';
import type { PsychicDetectionLine } from '../../../game/gameobject/trait/PsychicDetectorTrait';
import type { AircraftGameObject } from './AircraftTypes';
import type { AnimArt } from './AnimTypes';
import type { BuildingGameObject } from './BuildingTypes';
import type { DebrisGameObject } from './DebrisTypes';
import type { InfantryGameObject } from './InfantryTypes';
import type { OverlayLayer, OverlayObject } from './OverlayTypes';
import type { PipOverlayRenderable } from './PipOverlayTypes';
import type {
  RenderableEntityConstructor,
  RenderableEntityPlugin,
  RenderableFactoryProduct,
  RenderablePluginHost,
} from './plugin/EntityPluginTypes';
import type { ProjectileGameObject } from './ProjectileTypes';
import type { SmudgeBatchLayer, SmudgeGameObject } from './SmudgeTypes';
import type { TerrainBatchLayer, TerrainObject } from './TerrainTypes';
import type { VehicleGameObject } from './VehicleTypes';

export type {
  RenderableEntityConstructor,
  RenderableEntityPlugin,
  RenderableFactoryProduct,
  RenderablePluginHost,
} from './plugin/EntityPluginTypes';

export interface RenderableFactoryPalette {
  clone(): RenderableFactoryPalette;
  remap?(color: unknown): RenderableFactoryPalette | void;
}

export interface RenderableFactoryPaletteRegistry {
  get(name: string): RenderableFactoryPalette;
}

export interface RenderableFactoryArt {
  getObject(name: string, type: unknown): unknown;
  hasObject(name: string, type: unknown): boolean;
}

export interface RenderableFactoryTheater {
  animPalette: unknown;
  getPalette(type: unknown, customName: string | undefined): RenderableFactoryPalette;
  isoPalette: unknown;
}

export interface RenderableFactoryRules {
  audioVisual: { benderOfSpoons?: string; behind: string; chronoSparkle1: string; flyerHelper: string; forceShieldColorWord?: number; laserTargetColorWord?: number };
  combatDamage: { ivanIconFlickerRate: number; drainAnimationType?: string; controlledAnimationType?: string; permaControlledAnimationType?: string };
  general: { paradrop: unknown };
}

/** Map batch layers consumed when constructing terrain/overlay/smudge renderables. */
export interface RenderableFactoryMapRenderable {
  overlayLayer?: OverlayLayer;
  smudgeLayer?: SmudgeBatchLayer<SmudgeGameObject>;
  terrainLayer?: TerrainBatchLayer;
}

/** Cloak presence + `isCloaked` used by ObjectCloakPlugin. */
export interface FactoryCloakableTrait {
  isCloaked(): boolean;
}

/** Disguise surface shared by Vehicle/Infantry disguise plugins. */
export interface FactoryDisguiseTrait {
  getDisguise(): ActiveDisguise | undefined;
  hasTerrainDisguise(): boolean;
  isDisguised(): boolean;
}

/** Harvester status bag for HarvesterPlugin. */
export interface FactoryHarvesterTrait {
  status: HarvesterStatus;
}

/** Mind-control link source trait. */
export interface FactoryMindControllerTrait {
  getTargets(): Array<{ position: { worldPosition: ThreeVector3Like } }>;
}

/** Psychic detector lines + radius (plugin + building art). */
export interface FactoryPsychicDetectorTrait {
  detectionLines: PsychicDetectionLine[];
  radiusTiles: number;
}

/** TNT charge timer surface for TntFxPlugin. */
export interface FactoryTntChargeTrait<Owner = unknown> {
  getChargeOwner(): Owner;
  getInitialTicks(): number;
  getTicksLeft(): number;
  hasCharge(): boolean;
}

export interface FactoryWarpedOutTrait {
  isActive(): boolean;
}

export interface RenderableFactoryOwner {
  color?: { asHex(): number | string };
}

export interface RenderableFactoryPosition {
  worldPosition?: ThreeVector3Like;
}

/**
 * Lightweight anim host that can drop the product on dispose.
 * Opaque `object` keeps createTransientAnim's configure/container union assignable
 * without forcing every caller through a remove() duck.
 */
export type RenderableFactoryAnimContainer = object;

/**
 * Minimum factory object surface plus control-flow narrowing to unique entity contracts.
 * Runtime values are full game objects; predicates only refine the type checker.
 */
export interface RenderableFactoryGameObject {
  airstrikeTrait?: { getTarget(): unknown };
  art: { customPaletteName: string | undefined; paletteType: unknown };
  cloakableTrait?: FactoryCloakableTrait;
  disguiseTrait?: FactoryDisguiseTrait;
  harvesterTrait?: FactoryHarvesterTrait;
  isCrashing?: boolean;
  isDestroyed?: boolean;
  mindControllableTrait?: { getController(): unknown };
  mindControllerTrait?: FactoryMindControllerTrait;
  owner?: RenderableFactoryOwner;
  position?: RenderableFactoryPosition;
  psychicDetectorTrait?: FactoryPsychicDetectorTrait;
  rules: {
    damageParticleSystems: unknown[];
    isHuman: boolean;
    locomotor: unknown;
    moveSound?: string;
    movementZone: unknown;
    openTopped?: boolean;
  };
  tntChargeTrait?: FactoryTntChargeTrait;
  transportTrait?: unknown;
  type: unknown;
  warpedOutTrait?: FactoryWarpedOutTrait;
  isAircraft(): this is this & AircraftGameObject;
  isBuilding(): this is this & BuildingGameObject;
  isDebris(): this is this & DebrisGameObject;
  isInfantry(): this is this & InfantryGameObject;
  isOverlay(): this is this & OverlayObject;
  isProjectile(): this is this & ProjectileGameObject;
  isSmudge(): this is this & SmudgeGameObject;
  isTechno(): boolean;
  isTerrain(): this is this & TerrainObject;
  isUnit(): boolean;
  isVehicle(): this is this & VehicleGameObject;
}

export interface RenderableFactoryUnitSelection {
  getOrCreateSelectionModel(object: RenderableFactoryGameObject): unknown;
  isSelected?(object: RenderableFactoryGameObject): boolean;
}

export interface RenderableFactoryLightweight {
  forAnim(
    name: string,
    palette: RenderableFactoryPalette,
    options?: { transient?: boolean; container?: RenderableFactoryAnimContainer },
  ): RenderableFactoryProduct & RenderablePluginHost;
  forGameObject(
    object: RenderableFactoryGameObject,
    palette: RenderableFactoryPalette,
    options?: { pipOverlay?: PipOverlayRenderable; forceShieldColorWord?: number; laserTargetColorWord?: number; getCurrentTick?: () => number },
  ): RenderableFactoryProduct & RenderablePluginHost;
}

export type { AnimArt };

/** @deprecated Prefer {@link RenderableEntityConstructor}. */
export type FactoryConstructor = RenderableEntityConstructor;
