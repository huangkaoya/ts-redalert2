import type { AnimProps } from '../../AnimProps';
import type { Animation } from '../../Animation';
import type { Palette } from '../../../data/Palette';
import type { ObjectArt } from '../../../game/art/ObjectArt';
import type { DeathType } from '../../../game/gameobject/common/DeathType';
import type { BuildingObject, BuildingRuleValues } from '../../../game/gameobject/Building';
import type { TankBunkerTrait } from '../../../game/gameobject/trait/TankBunkerTrait';
import type { TechnoRules } from '../../../game/rules/TechnoRules';
import type { ValueRef } from '../../../util/ValueRef';
import type { BuildingAnimData } from './building/BuildingAnimData';
import type { PipOverlayRenderable } from './PipOverlayTypes';
import type { ShpRenderable } from '../ShpRenderable';
import type { ShpBuilder } from '../builder/ShpBuilder';
import type { ShpFile } from '../../../data/ShpFile';
import type { IniSection } from '../../../data/IniSection';
import type { RenderablePositionTrait } from '../WithPosition';
import type { RenderableEntityPlugin } from './plugin/EntityPluginTypes';

export type BuildingColor = Parameters<Palette['remap']>[0];
export type BuildingObjectArt = InstanceType<typeof ObjectArt>;
export type BuildingAnimationData = InstanceType<typeof BuildingAnimData>;
export type BuildingObjectRules = BuildingRuleValues &
  Pick<
    InstanceType<typeof TechnoRules>,
    | 'ambientSound'
    | 'alphaImage'
    | 'chargedAnimTime'
    | 'explosion'
    | 'factory'
    | 'isBaseDefense'
    | 'isLightpost'
    | 'leaveRubble'
    | 'lightBlueTint'
    | 'lightGreenTint'
    | 'lightIntensity'
    | 'lightRedTint'
    | 'lightVisibility'
    | 'name'
    | 'nukeSilo'
    | 'notWorkingSound'
    | 'refinery'
    | 'superWeapon'
    | 'techLevel'
    | 'turret'
    | 'turretAnim'
    | 'turretAnimIsVoxel'
    | 'turretAnimX'
    | 'turretAnimY'
    | 'turretAnimZAdjust'
    | 'turretRotateSound'
    | 'unitRepair'
    | 'workingSound'
    | 'hasRadialIndicator'
    | 'infantryAbsorb'
    | 'passengers'
  >;

export interface BuildingVector extends ThreeVector3Like {
  add(vector: ThreeVector3Like): this;
  addScalar(value: number): this;
  clone(): BuildingVector;
  copy(value: ThreeVector3Like): this;
  multiplyScalar(value: number): this;
  set(x: number, y: number, z: number): this;
  setScalar(value: number): this;
}

export type BuildingRoot = ThreeObject3DLike & {
  children?: Array<ThreeObject3DLike & { castShadow?: boolean }>;
  userData: Record<string, unknown> & { id?: number };
};

export type BuildingPosition = RenderablePositionTrait;

export type BuildingShpRenderable = ShpRenderable;

export interface BuildingVxlBuilder {
  build(): BuildingRoot;
  dispose(): void;
  setExtraLight(light: BuildingVector): void;
  setOpacity(value: number): void;
  setPalette(palette: Palette): void;
}

export type BuildingTurretBuilder = BuildingVxlBuilder | ShpBuilder;

export interface BuildingVxlBuilderFactory {
  create(file: unknown, hva: unknown, remaps: Palette[], palette: Palette): BuildingVxlBuilder;
}

export type BuildingAnimation = InstanceType<typeof Animation> & { props: InstanceType<typeof AnimProps> };

export type BuildingRangeCircle = ThreeLineLike;

export interface BuildingAnimRenderable {
  create3DObject(): void;
  dispose(): void;
  extraOffset?: Point2;
  get3DObject(): ThreeObject3DLike;
  isAnimFinished(): boolean;
  setExtraLight(light: BuildingVector): void;
  setFrame(frame: number): void;
  setOpacity(value: number): void;
  setPalette(palette: Palette): void;
  setPosition(position: ThreeVector3Like): void;
  update(time: number): void;
}

export interface BuildingRenderableManager {
  createAnim(
    name: string,
    configure: ((anim: BuildingAnimRenderable) => void) | undefined,
    transient: boolean,
  ): BuildingAnimRenderable;
  createTransientAnim(name: string, configure: (anim: BuildingAnimRenderable) => void): void;
}

export interface BuildingImageFinder {
  find(name: string, useTheaterExtension: boolean): ShpFile;
  findByObjectArt(art: BuildingObjectArt): ShpFile;
  tryFind(name: string, useTheaterExtension: boolean): ShpFile | undefined;
}

export interface BuildingAnimationArtLookup {
  getAnimation(name: string): { art: IniSection };
  getObject(name: string, type: number): { art: IniSection; translucent: boolean | undefined; translucency: number | undefined };
  hasObject(name: string, type: number): boolean | undefined;
}

export interface BuildingLighting {
  compute(lightingType: number, tile: unknown): BuildingVector;
  computeNoAmbient(lightingType: number, tile: unknown): number;
  getAmbientIntensity(): number;
}

export interface BuildingWorldSound {
  playEffect(
    name: string,
    object: BuildingGameObject,
    owner?: BuildingGameObject['owner'],
    volume?: number,
  ): { isLoop: boolean; isPlaying(): boolean; stop(): void } | undefined;
}

export interface BuildingPlugin extends RenderableEntityPlugin {
  dispose(): void;
  onCreate(manager: BuildingRenderableManager): void;
  onRemove(manager: BuildingRenderableManager): void;
  update(time: number): void;
}

export type BuildingGameObject = Omit<BuildingObject, 'art' | 'owner' | 'rules' | 'tile'> & {
  airstrikeDesignator?: import('./building/AirstrikeTint').AirstrikeDesignator;
  art: BuildingObjectArt;
  attackTrait?: { attackState: number };
  c4ChargeTrait?: { hasCharge(): boolean };
  deathType: DeathType;
  factoryTrait?: {
    deliveringUnit?: { rules: { consideredAircraft: boolean } };
    status: number;
    type: number;
  };
  gapGeneratorTrait?: { radiusTiles: number };
  gateTrait?: { getFrame(damaged: boolean): number; stage: number };
  getFoundationCenterOffset(): Point2;
  garrisonTrait?: { isOccupied(): boolean; canYuriOccupyFire?(): boolean; units: unknown[] };
  /** YR Tank Bunker: dock occupancy drives SpecialAnim wall up/down. */
  tankBunkerTrait?: Pick<TankBunkerTrait, 'isOccupied' | 'setWallPhase'>;
  /** YR Bio Reactor InfantryAbsorb cargo. */
  transportTrait?: { units: unknown[] };
  healthTrait: { health: number };
  id: number;
  invulnerableTrait: { isActive(): boolean; getForceShieldTintScale?(): number | undefined };
  isDisposed: boolean;
  isDestroyed: boolean;
  overpoweredTrait?: {
    getWeapon(): { range: number } | undefined;
    isOverpowered(): boolean;
  };
  owner: { color: BuildingColor; country?: { side: number } };
  position: { setCenterOffset(offset: ThreeVector2Like): void; tile: { rampType: number; rx: number; ry: number; z: number } };
  poweredTrait?: { isPoweredOn(): boolean };
  primaryWeapon?: { range: number; rules: { anim: string[] } };
  psychicDetectorTrait?: { radiusTiles: number };
  rules: BuildingObjectRules;
  secondaryWeapon?: { rules: { anim: string[] } };
  superWeaponTrait?: { getSuperWeapon(object: BuildingGameObject): { getTimerSeconds(): number } | undefined };
  tile: { z: number };
  turretTrait?: { facing: number; isRotating(): boolean };
  unitRepairTrait?: { status: number };
  wallTrait?: { wallType: number };
  warpedOutTrait: { isActive(): boolean; debugSetActive?(value: boolean): void };
};

export interface BuildingRenderable {
  dispose(): void;
  endCurrentAnimation(): void;
  get3DObject(): BuildingRoot | undefined;
  getIntersectTarget(): BuildingRoot[] | undefined;
  getUiName(): string;
  hasAnimation(type: number): boolean;
  selectionModel: { setControlGroupNumber(value: number): void; setSelectionLevel(value: number): void };
  setAnimation(type: number, time: number): void;
  setPowered(active: boolean): void;
}

/**
 * The standalone Building tester drives a deliberately small, renderer-facing
 * slice of a full Building object.  Keeping it here makes that slice reusable
 * by the renderer migration instead of re-declaring a divergent test object.
 */
export interface BuildingTesterGameObject<Color> {
  dispose(): void;
  garrisonTrait?: { units: unknown[] };
  getFoundationCenterOffset(): unknown;
  healthTrait: { health: number };
  isDestroyed: boolean;
  isDisposed: boolean;
  owner: { color: Color };
  position: {
    setCenterOffset(offset: unknown): void;
    tile: { rampType: number; rx: number; ry: number; z: number };
  };
  rules: { maxNumberOccupants: number; selectable: boolean };
  traits: { get(key: unknown): { isDisabled(): boolean; setDisabled(disabled: boolean): void } };
  warpedOutTrait: { debugSetActive(value: boolean): void };
}

export interface BuildingTesterRenderable {
  endCurrentAnimation(): void;
  hasAnimation(type: number): boolean;
  selectionModel: { setControlGroupNumber(value: number): void; setSelectionLevel(value: number): void };
  setAnimation(type: number, time: number): void;
  setPowered(active: boolean): void;
}

export interface BuildingTesterObjectFactory<Rules, Art, Color> {
  create(type: number, name: string, rules: Rules, art: Art): BuildingTesterGameObject<Color>;
}

export interface BuildingTesterRenderableManager<Object, Renderable> {
  getRenderableByGameObject(object: Object): Renderable | undefined;
  init(): void;
}

export type BuildingGameSpeed = ValueRef<number>;
export type BuildingPipOverlay = PipOverlayRenderable<BuildingRoot> & { onCreate(manager: BuildingRenderableManager): void };
