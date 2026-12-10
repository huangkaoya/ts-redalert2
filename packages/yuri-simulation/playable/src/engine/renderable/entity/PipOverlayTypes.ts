import type { IndexedBitmap } from '../../../data/Bitmap';
import type { Palette } from '../../../data/Palette';
import type { ShpFile } from '../../../data/ShpFile';
import type { ShpImage } from '../../../data/ShpImage';
import type { PipColor } from '../../../game/type/PipColor';
import type { HouseSelfHealArm } from '../../../game/gameobject/trait/HouseSelfHealTrait';
import type { PowerTrait } from '../../../game/player/trait/PowerTrait';

/**
 * The renderable surface shared by the infantry, vehicle, and aircraft
 * consumers of PipOverlay.  PipOverlay owns the concrete implementation;
 * callers only attach it to their root and advance it each frame.
 */
export interface PipOverlayRenderable<Root extends ThreeObject3DLike = ThreeObject3DLike> {
  create3DObject(): void;
  dispose(): void;
  get3DObject(): Root;
  update(time: number): void;
}

export type PipOverlayDataKey = number | string | undefined;

export interface PipOverlayPlayer {
  isObserver?: boolean;
}

export interface PipOverlayColor {
  asHex(): number;
  asHexString(): string;
}

export interface PipOverlayObjectOwner extends PipOverlayNameTagPlayer {
  color: PipOverlayColor;
  name: string;
  getHouseSelfHealCount?(arm: HouseSelfHealArm): number;
  powerTrait?: Pick<PowerTrait, 'getEffectivePower'>;
  production?: {
    getPrimaryFactory(factory: string): PipOverlayPrimaryFactoryObject | undefined;
  };
}

export interface PipOverlayValue<Value> {
  value: Value;
}

export interface PipOverlayStrings extends StringLookup {
  has(key: string): boolean;
}

export interface PipOverlayRallyPoint {
  rx: number;
  ry: number;
  z: number;
}

export interface PipOverlayGameObject extends PipOverlayPipSpriteObject, PipOverlayNameTagObject, PipOverlayPrimaryFactoryObject {
  art: {
    canBeHidden: boolean;
    foundation: { height: number; width: number };
    height: number;
    isVoxel: boolean;
  };
  autoRepairTrait: {
    isDisabled(): boolean;
  };
  castProgressTrait?: {
    getProgress(): number;
    isCasting(): boolean;
  };
  debugLabel?: string;
  garrisonTrait?: {
    units: Array<{ rules?: { occupyPip?: number } }>;
  };
  healthTrait: {
    health: number;
    level: number;
  };
  houseSelfHealTrait?: {
    getIndicator(owner: PipOverlayObjectOwner, health: number): { frame: number; pulsing: boolean } | undefined;
  };
  isCrashing: boolean;
  isDestroyed: boolean;
  isInfantry(): boolean;
  isSpawned: boolean;
  isUnit(): boolean;
  getUiName?(): string | undefined;
  owner: PipOverlayObjectOwner;
  position: {
    worldPosition: ThreeVector3Like;
  };
  rallyTrait?: {
    getRallyPoint(): PipOverlayRallyPoint | undefined;
  };
  rules: PipOverlayPipSpriteObject['rules'] & {
    consideredAircraft: boolean;
    factory?: string;
    infantryAbsorb?: boolean;
    maxNumberOccupants: number;
    power?: number;
    storage?: number;
    unitAbsorb?: boolean;
  };
  slaveMinerTrait?: { storedOre?: number };
  secureProgressTrait?: {
    getProgress(): number;
    getSecuringPlayer(): PipOverlayObjectOwner | undefined;
    isActive(): boolean;
  };
  tile: {
    occluded: boolean;
  };
  veteranLevel?: number;
  zone: number;
}

export interface PipOverlaySelectionModel {
  getControlGroupNumber(): number | undefined;
  getSelectionLevel(): number;
  isHovered(): boolean;
}

export interface PipOverlayImageFinder {
  find(name: string, useCache: boolean): ShpFile;
}

export interface PipOverlayCamera {
  right: number;
  rotation: ThreeEulerLike;
  top: number;
}

export interface PipOverlayAnimation {
  create3DObject(): void;
  dispose(): void;
  get3DObject(): ThreeObject3DLike;
  setFrameOverride?(frame: number, opacity: number): void;
  setRenderOrder(order: number): void;
  update(time: number): void;
}

export interface PipOverlayOverlayObject extends ThreeObject3DLike {
  applyMatrix(matrix: ThreeMatrix4Like): void;
  receiveShadow: boolean;
  renderOrder: number;
  rotation: ThreeEulerLike;
  scale: ThreeScaleLike;
}

export interface PipOverlayTransformObject extends ThreeObject3DLike {
  applyMatrix(matrix: ThreeMatrix4Like): void;
}

export interface PipOverlayCanvasTexture extends ThreeTextureLike {
  image: { height: number; width: number };
}

export interface PipOverlayVisibleObject {
  visible: boolean;
}

export interface PipOverlaySelectionCorner extends ThreeObject3DLike {
  rotation: ThreeEulerLike;
  scale: ThreeScaleLike;
}

export interface PipOverlayLabel {
  create3DObject(): void;
  dispose(): void;
  get3DObject(): ThreeObject3DLike & { renderOrder: number };
}

export interface PipOverlayRallyLine {
  color: ThreeColorLike;
  dispose(): void;
  needsUpdate: boolean;
  remove(): void;
  sourcePos: ThreeVector3Like;
  targetPos: ThreeVector3Like;
  visible: boolean;
}

export interface PipOverlayEffectManager {
  addEffect(effect: PipOverlayRallyLine): void;
}

export interface PipOverlayMapRenderable {
  mapShroud?: PipOverlayMapShroud;
}

export interface PipOverlayConstructorArguments {
  alliances: PipOverlayAlliances;
  animFactory: (name: string) => PipOverlayAnimation;
  audioVisualRules: {
    behind: string;
    conditionRed: number;
    conditionYellow: number;
    flyerHelper: string;
  };
  camera: PipOverlayCamera;
  debugTextEnabled: PipOverlayValue<boolean>;
  flyerHelperOpt: PipOverlayValue<number>;
  gameObject: PipOverlayGameObject;
  getRepairWrenchFrame: () => number;
  hiddenObjectsOpt: PipOverlayValue<boolean>;
  imageFinder: PipOverlayImageFinder;
  mapRenderable: PipOverlayMapRenderable | undefined;
  palette: Palette;
  paradropRules: {
    paradropPlane: string;
  };
  persistentHoverTags: PipOverlayValue<boolean> | undefined;
  selectionModel: PipOverlaySelectionModel;
  strings: PipOverlayStrings;
  useMeshInstancing: boolean;
  useSpriteBatching: boolean;
  viewer: PipOverlayValue<PipOverlayObjectOwner | undefined>;
}

export interface PipOverlayImageHandle {
  bitmap: IndexedBitmap;
  shpFile: ShpFile;
}

export interface PipOverlayGeometry extends ThreeBufferGeometryLike {
  applyMatrix(matrix: ThreeMatrix4Like): PipOverlayGeometry;
  clone(): PipOverlayGeometry;
}

export interface PipOverlayCacheGeometryMap {
  clear(): void;
  get(image: ShpImage): PipOverlayGeometry;
  set(image: ShpImage, geometry: PipOverlayGeometry): this;
}

export interface PipOverlayPipDataObject {
  airSpawnTrait?: { availableSpawns: number };
  ammo?: number;
  garrisonTrait?: {
    units: Array<{ rules?: { occupyPip?: number } }>;
  };
  harvesterTrait?: { gems: number; ore: number };
  mindControllerTrait?: {
    getTargets(): readonly unknown[];
    maxCapacity: number;
    infinite: boolean;
    overloadPipCountdown: number;
  };
  owner: PipOverlayPlayer;
  primaryWeapon?: { rules: { damage: number } };
  rules?: { mindControlPips?: boolean; pipsDrawForAll?: boolean; passengers?: number; storage?: number };
  /** Infantry Tiberium load (SLAV bails). */
  slaveCargo?: number;
  slaveMinerTrait?: { storedOre?: number };
  transportTrait?: { units: unknown[] };
  isAircraft(): boolean;
  isBuilding(): boolean;
  isInfantry?(): boolean;
  isVehicle(): boolean;
}

export interface PipOverlayPipColorValues {
  Blue: PipColor;
  Green: PipColor;
  Red: PipColor;
  Yellow: PipColor;
}

export interface PipOverlayPipSpriteObject extends PipOverlayPipDataObject {
  name: string;
  rules: {
    missileSpawn: boolean;
    mindControlPips?: boolean;
    pipsDrawForAll?: boolean;
    passengers: number;
    spawnsNumber: number;
    storage: number;
  };
  slaveCargo?: number;
  transportTrait?: {
    units: Array<{
      isVehicle(): boolean;
      rules: { pip: PipColor; size: number };
    }>;
  };
  isBuilding(): boolean;
  isInfantry?(): boolean;
  isVehicle(): boolean;
  isAircraft(): boolean;
}

export interface PipOverlayPipSpriteData {
  alternatePalette: boolean;
  colors: PipColor[];
  slotCount: number;
}

export interface PipOverlayBuildingHealthInput {
  conditionRed: number;
  conditionYellow: number;
  foundationHeight: number;
  health: number;
  isoWorldScale: number;
  worldTileSize: number;
}

export interface PipOverlayBuildingHealthState {
  cacheKey: string;
  emptyPipImageIndex: 0;
  filledPipCount: number;
  filledPipImageIndex: number;
  pipSize: number;
  totalPipCount: number;
}

export interface PipOverlayUnitHealthInput {
  borderWidth: number;
  health: number;
  isInfantry: boolean;
  pipWidth: number;
}

export interface PipOverlayUnitHealthState {
  cacheKey: string;
  filledPipCount: number;
  totalPipCount: number;
}

export interface VeteranIndicatorScreenOffsetInput {
  isBuilding: boolean;
  pipBrdHeight: number;
  pipBrdWidth: number;
  veteranPipWidth: number;
}

export interface VeteranIndicatorScreenOffset {
  x: number;
  y: number;
}

export interface PipOverlayPrimaryFactoryObject {
  owner: {
    production?: {
      getPrimaryFactory(factory: string): PipOverlayPrimaryFactoryObject | undefined;
    };
  };
  rules: {
    factory?: string;
  };
  isBuilding(): boolean;
}

export type PipOverlayElement = 0 | 1 | 2 | 3 | 4 | 5;

export interface PipOverlaySelectionLevels {
  Hover: number;
  Selected: number;
}

export interface PipOverlayFlyerHelperModes {
  Always: number;
  Never: number;
  Selected: number;
}

export interface PipOverlayNameTagPlayer extends PipOverlayPlayer {
  color: PipOverlayColor;
  name: string;
  sharedDetectDisguiseTrait?: { has?(object: PipOverlayNameTagObject): boolean };
}

export interface PipOverlayNameTagObject {
  cloakableTrait?: { isCloaked?(): boolean };
  disguiseTrait?: { getDisguise?(): unknown };
  owner: PipOverlayNameTagPlayer;
  submergibleTrait?: { isSubmerged?(): boolean };
  tile: unknown;
  tileElevation: number;
}

export interface PipOverlayNameTagAlliances {
  haveSharedIntel(first: PipOverlayNameTagPlayer, second: PipOverlayNameTagPlayer): boolean;
}

export interface PipOverlayMapShroud {
  isShrouded?(tile: unknown, elevation: number): boolean;
}

export interface PipOverlayAlliances extends PipOverlayNameTagAlliances {
  areAllied(first: PipOverlayPlayer, second: PipOverlayPlayer): boolean;
}

export interface PipOverlayCacheResource {
  dispose(): void;
}

export interface PipOverlayCacheStore<Resource extends PipOverlayCacheResource = PipOverlayCacheResource> {
  clear(): void;
  values(): IterableIterator<Resource>;
}

export interface PipOverlayCacheState {
  atlasCache?: PipOverlayCacheResource;
  atlasImageHandles: { clear(): void };
  buildingHealthGeoCache: PipOverlayCacheStore;
  controlGroupMaterials: PipOverlayCacheStore;
  controlGroupTextures: PipOverlayCacheStore;
  geometries: PipOverlayCacheStore;
  houseSelfHealPulseMaterial?: PipOverlayCacheResource;
  material?: PipOverlayCacheResource;
  primaryFactoryMaterials: PipOverlayCacheStore;
  primaryFactoryTextures: PipOverlayCacheStore;
  unitHealthGeoCache: PipOverlayCacheStore;
  unitHealthMaterials: PipOverlayCacheStore;
  unitHealthTextures: PipOverlayCacheStore;
}
