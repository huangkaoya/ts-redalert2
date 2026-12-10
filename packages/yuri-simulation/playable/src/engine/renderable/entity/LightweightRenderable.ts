import { Coords } from '../../../game/Coords';
import { TiberiumType } from '../../type/TiberiumType';
import { wallTypes } from '../../../game/map/wallTypes';
import { BoxIntersectObject3D } from './BoxIntersectObject3D';
import { RotorHelper, type RotorAnimation, type RotorObject } from './unit/RotorHelper';
import { WithPosition } from '../WithPosition';
import { getAirstrikeTintScale, type AirstrikeDesignator } from './building/AirstrikeTint';

const TILE_SIZE = Coords.getWorldTileSize();

const COLORS = {
  animation: 0x8aa0ff,
  building: 0x6d7886,
  wall: 0x8a7b4f,
  infantry: 0xded5a2,
  vehicle: 0x8296a7,
  aircraft: 0xa7d5ef,
  projectile: 0xffcc4d,
  debris: 0x777777,
  terrain: 0x53743c,
  ore: 0xc7a634,
  gems: 0xb75dff,
  cloak: 0xb8d8ff,
  damage: 0x151515,
  repair: 0xf0f4ff,
  animationLabel: 0xffeb66,
  parasiteSplash: 0x8fd8ff,
  parasiteSplashDark: 0x2f7dbc,
  rubble: 0x8d846f,
  rubbleLight: 0xb7aa86,
  rubbleDark: 0x2d2922,
  sandbag: 0x424242,
  accent: 0xf3ec8b,
  bridgeDeckLine: 0xb49a5d,
  oreColumn: 0xd6a12c,
  oreColumnDark: 0x6d4b1f,
};

type LightweightShapeKind =
  | 'animation'
  | 'aircraft'
  | 'bridge'
  | 'building'
  | 'debris'
  | 'empty'
  | 'infantry'
  | 'object'
  | 'ore'
  | 'projectile'
  | 'terrain'
  | 'vehicle'
  | 'wall';

type LightweightFoundation = { width: number; height: number };
type LightweightFoundationInput = Partial<LightweightFoundation>;
type LightweightColor = { asHex?(): number };
type LightweightRotor = { axis?: ThreeVector3Like; idleSpeed?: number; speed?: number };
type LightweightPalette = { clone(): LightweightPalette; remap?(color: LightweightColor): LightweightPalette | void };
type LightweightContainer = { remove(renderable: LightweightRenderable): void };
type LightweightPlugin = import('./plugin/EntityPluginTypes').RenderableEntityPlugin;
type LightweightPipOverlay = Omit<LightweightPlugin, 'update'> & {
  create3DObject(): void;
  get3DObject(): ThreeObject3DLike | undefined;
  update?(time: number): void;
};
type LightweightRules = {
  idleRate?: number;
  isRubble?: boolean;
  leaveRubble?: boolean;
  name?: string;
  organic?: boolean;
  spawned?: boolean;
  spawns?: number;
  spawnsNumber?: number;
  spawnsTiberium?: boolean;
  tiberium?: boolean;
  tiberiumType?: number;
  turret?: boolean;
  turretCount?: number;
  wall?: boolean;
};
type LightweightGameObject = {
  airstrikeDesignator?: AirstrikeDesignator;
  airSpawnTrait?: { availableSpawns?: number };
  art?: {
    foundation?: LightweightFoundationInput;
    height?: number;
    rotors?: LightweightRotor[];
    turretOffset?: number;
  };
  cloakableTrait?: { isCloaked?(): boolean };
  deployerTrait?: { isDeployed?(): boolean };
  direction?: number;
  factoryTrait?: { status?: number };
  garrisonTrait?: { isOccupied?(): boolean; units?: unknown[] };
  healthTrait?: { conditionRed?: number; conditionYellow?: number; health?: number; level?: number };
  invulnerableTrait?: { getForceShieldTintScale(): number | undefined };
  id?: number | string;
  isDestroyed?: boolean;
  name?: string;
  overlayId?: number;
  owner?: { color?: LightweightColor };
  parasiteableTrait?: { getParasite?(): LightweightGameObject | undefined; isInfested?(): boolean };
  pitch?: number;
  poweredUnitTrait?: { isOffline(): boolean };
  rocking?: { factor?: number };
  roll?: number;
  rules?: LightweightRules;
  stance?: number;
  submergibleTrait?: { isSubmerged?(): boolean };
  tilterTrait?: { tilt?: { pitch?: number } };
  turretNo?: number;
  turretTrait?: { facing?: number };
  type?: string;
  unitRepairTrait?: { status?: number };
  wallTrait?: { wallType?: number };
  warpedOutTrait?: { isActive?(): boolean };
  yaw?: number;
  zone?: RotorObject['zone'];
  getFoundation?(): LightweightFoundationInput | undefined;
  getUiName?(): string;
  isAircraft?(): boolean;
  isBridge?(): boolean;
  isBridgePlaceholder?(): boolean;
  isBuilding?(): boolean;
  isDebris?(): boolean;
  isHighBridge?(): boolean;
  isInfantry?(): boolean;
  isProjectile?(): boolean;
  isTechno?(): boolean;
  isTerrain?(): boolean;
  isTiberium?(): boolean;
  isVehicle?(): boolean;
};
type LightweightMaterial = ThreeLambertMaterialLike;
type LightweightObject3D = ThreeObject3DLike & {
  rotateOnAxis(axis: ThreeVector3Like, angle: number): void;
  rotation: ThreeEulerLike;
  scale: ThreeScaleLike;
};
type LightweightPart = LightweightObject3D & { material: LightweightMaterial; renderOrder: number };
type LightweightMeshOptions = {
  body?: boolean;
  depthTest?: boolean;
  doubleSide?: boolean;
  opacity?: number;
  renderOrder?: number;
  rx?: number;
  ry?: number;
  rz?: number;
  shade?: number;
  state?: boolean;
  sx?: number;
  sy?: number;
  sz?: number;
  turret?: boolean;
  x?: number;
  y?: number;
  z?: number;
};
type LightweightDirectionalBodyOptions = LightweightMeshOptions & { backWidth?: number; frontWidth?: number };
type LightweightRubbleMeshOptions = LightweightMeshOptions & { order?: number };
type LightweightSpriteMaterialOptions = {
  color: number;
  depthTest: boolean;
  depthWrite: boolean;
  map?: ThreeTextureLike;
  opacity: number;
  transparent: boolean;
};
type LightweightAnimProps = {
  end: number;
  getArt(): { get(): undefined; getString(): string; has(): false };
  loopCount: number;
  loopEnd: number;
  loopStart: number;
  rate: number;
  start: number;
};
type LightweightRenderableOptions = {
  animation?: boolean;
  container?: LightweightContainer;
  gameObject?: LightweightGameObject;
  forceShieldColorWord?: number;
  laserTargetColorWord?: number;
  getCurrentTick?: () => number;
  name: string;
  palette?: LightweightPalette;
  pipOverlay?: LightweightPipOverlay;
  transient?: boolean;
};

function getNumberUserData(object: ThreeObject3DLike, key: string, fallback = 0): number {
  const value = object.userData[key];
  return typeof value === 'number' ? value : fallback;
}

function createLightweightObject3D(): LightweightObject3D {
  return new THREE.Object3D() as LightweightObject3D;
}

function asLightweightPart(object: ThreeMeshLike | ThreeSpriteLike): LightweightPart {
  return object as LightweightPart;
}

function worldHeight(tileHeight: number): number {
  return Coords.tileHeightToWorld(tileHeight);
}

function cloneFoundation(foundation: LightweightFoundationInput | undefined): LightweightFoundation | undefined {
  return foundation
    ? {
        width: Math.max(0.125, Number(foundation.width) || 1),
        height: Math.max(0.125, Number(foundation.height) || 1),
      }
    : void 0;
}

function getFoundation(gameObject: LightweightGameObject | undefined): LightweightFoundation {
  if (gameObject?.getFoundation) return cloneFoundation(gameObject.getFoundation()) ?? { width: 1, height: 1 };
  if (gameObject?.art?.foundation) return cloneFoundation(gameObject.art.foundation) ?? { width: 1, height: 1 };
  return { width: 1, height: 1 };
}

function ownerColor(gameObject: LightweightGameObject | undefined, fallback: number): number {
  return gameObject?.owner?.color?.asHex?.() ?? fallback;
}

function isTechno(gameObject: LightweightGameObject | undefined): boolean {
  return !!gameObject?.isTechno?.();
}

function isWall(gameObject: LightweightGameObject | undefined): boolean {
  return !!gameObject?.wallTrait || !!gameObject?.rules?.wall;
}

function isTiberium(gameObject: LightweightGameObject | undefined): boolean {
  return !!gameObject?.isTiberium?.() || !!gameObject?.rules?.tiberium;
}

function getTiberiumType(gameObject: LightweightGameObject | undefined): number | undefined {
  return typeof gameObject?.overlayId === 'number' && gameObject?.isTiberium?.()
    ? gameObject.rules?.tiberiumType ?? gameObject.overlayId
    : undefined;
}

function isGemOre(gameObject: LightweightGameObject | undefined): boolean {
  const tiberiumType = getTiberiumType(gameObject);
  return (
    tiberiumType === TiberiumType.Gems ||
    (typeof gameObject?.overlayId === 'number' && gameObject.overlayId >= 27 && gameObject.overlayId <= 38)
  );
}

function isCloaked(gameObject: LightweightGameObject | undefined): boolean {
  return (
    !!gameObject?.cloakableTrait?.isCloaked?.() ||
    !!gameObject?.warpedOutTrait?.isActive?.() ||
    !!gameObject?.submergibleTrait?.isSubmerged?.()
  );
}

function hasTurret(gameObject: LightweightGameObject | undefined): boolean {
  return !!gameObject?.turretTrait || !!gameObject?.rules?.turret;
}

function bodyDirection(gameObject: LightweightGameObject | undefined): number {
  return Number(gameObject?.direction) || 0;
}

function turretDirection(gameObject: LightweightGameObject | undefined): number {
  return Number(gameObject?.turretTrait?.facing ?? gameObject?.direction) || 0;
}

function bodyRotation(gameObject: LightweightGameObject | undefined, kind: LightweightShapeKind): { x: number; y: number; z: number } {
  if (kind === 'aircraft') {
    return {
      x: THREE.Math.degToRad(Number(gameObject?.pitch) || 0),
      y: THREE.Math.degToRad(Number(gameObject?.yaw ?? gameObject?.direction) || 0),
      z: THREE.Math.degToRad(Number(gameObject?.roll) || 0),
    };
  }
  const tilt = gameObject?.tilterTrait?.tilt;
  return {
    x: THREE.Math.degToRad(Number(tilt?.pitch) || 0),
    y: THREE.Math.degToRad(bodyDirection(gameObject)),
    z: 0,
  };
}

function shouldSuppressOverlay(gameObject: LightweightGameObject | undefined): boolean {
  return (
    !!gameObject?.rules?.isRubble ||
    !!gameObject?.isBridgePlaceholder?.() ||
    (!!gameObject?.isBridge?.() && (!!gameObject?.isDestroyed || Number(gameObject?.healthTrait?.health ?? 100) <= 0))
  );
}

function shapeKindFor(gameObject: LightweightGameObject | undefined, animation: boolean): LightweightShapeKind {
  if (animation) return 'animation';
  if (shouldSuppressOverlay(gameObject)) return 'empty';
  if (isTiberium(gameObject)) return 'ore';
  if (gameObject?.isBridge?.()) return 'bridge';
  if (isWall(gameObject)) return 'wall';
  if (gameObject?.isInfantry?.()) return 'infantry';
  if (gameObject?.isVehicle?.()) return 'vehicle';
  if (gameObject?.isAircraft?.()) return 'aircraft';
  if (gameObject?.isBuilding?.()) return 'building';
  if (gameObject?.isProjectile?.()) return 'projectile';
  if (gameObject?.isDebris?.()) return 'debris';
  if (gameObject?.isTerrain?.()) return 'terrain';
  return 'object';
}

function baseRenderOrder(kind: LightweightShapeKind): number {
  switch (kind) {
    case 'ore':
      return 2;
    case 'terrain':
      return 3;
    case 'wall':
    case 'bridge':
      return 4;
    case 'debris':
      return 8;
    case 'building':
      return 12;
    case 'infantry':
      return 18;
    case 'vehicle':
      return 20;
    case 'aircraft':
      return 24;
    case 'projectile':
      return 28;
    case 'animation':
      return 32;
    default:
      return 10;
  }
}

function isDirectionalKind(kind: LightweightShapeKind): boolean {
  return kind === 'infantry' || kind === 'vehicle' || kind === 'aircraft';
}

function baseYOffset(kind: LightweightShapeKind): number {
  switch (kind) {
    case 'ore':
      return worldHeight(0.01);
    case 'wall':
    case 'bridge':
      return worldHeight(0.02);
    case 'terrain':
      return worldHeight(0.03);
    case 'building':
      return worldHeight(0.06);
    case 'infantry':
    case 'vehicle':
      return worldHeight(0.1);
    case 'aircraft':
      return worldHeight(0.65);
    case 'projectile':
    case 'animation':
      return worldHeight(0.28);
    default:
      return worldHeight(0.08);
  }
}

function shadeHex(color: number, factor: number): number {
  const base = new THREE.Color(color);
  if (factor >= 0) base.lerp(new THREE.Color(0xffffff), factor);
  else base.lerp(new THREE.Color(0x000000), -factor);
  return base.getHex();
}

function addTintColor(color: number, scale: number, word: number): number {
  const red = (Math.min(255, (color >>> 16) * scale) >>> 3) | (word >>> 11);
  const green = (Math.min(255, (color >>> 8 & 255) * scale) >>> 2) | (word >>> 5 & 63);
  const blue = (Math.min(255, (color & 255) * scale) >>> 3) | (word & 31);
  return Math.round(red * 255 / 31) << 16 | Math.round(green * 255 / 63) << 8 | Math.round(blue * 255 / 31);
}

function material(color: number, opacity = 1, depthTest = true, side = THREE.FrontSide): LightweightMaterial {
  const matColor = new THREE.Color(color);
  const emissive = matColor.clone().multiplyScalar(0.16);
  return new THREE.MeshLambertMaterial({
    color,
    emissive,
    side,
    transparent: opacity < 1 || !depthTest,
    opacity,
    depthTest,
    depthWrite: depthTest && opacity >= 1,
  });
}

function setMaterialColor(mesh: LightweightPart | undefined, color: number, shade = 0): void {
  const shaded = shade ? shadeHex(color, shade) : color;
  mesh?.material?.color?.setHex?.(shaded);
  mesh?.material?.emissive?.setHex?.(shadeHex(shaded, -0.75));
}

function setMaterialOpacity(mesh: LightweightPart | undefined, opacity: number): void {
  if (!mesh?.material) return;
  mesh.material.opacity = opacity;
  mesh.material.transparent = opacity < 1 || mesh.material.depthTest === false;
  mesh.material.depthWrite = mesh.material.depthTest !== false && opacity >= 1;
}

function stubAnimProps(): LightweightAnimProps {
  return {
    start: 0,
    end: 1,
    loopStart: 0,
    loopEnd: 1,
    loopCount: 0,
    rate: 1,
    getArt() {
      return {
        has() {
          return false;
        },
        get() {
          return undefined;
        },
        getString() {
          return '';
        },
      };
    },
  };
}

function getObjectHeight(gameObject: LightweightGameObject | undefined, kind: LightweightShapeKind): number {
  if (kind === 'building') {
    const height = Number(gameObject?.art?.height);
    return worldHeight(Number.isFinite(height) && height > 0 ? height : 0.75);
  }
  if (kind === 'infantry') return Coords.LEPTONS_PER_TILE * (2 / 3);
  if (kind === 'vehicle') return Coords.LEPTONS_PER_TILE / 3;
  if (kind === 'aircraft') return Coords.LEPTONS_PER_TILE / 3;
  if (kind === 'bridge') return worldHeight(gameObject?.isHighBridge?.() ? 0.16 : 0.08);
  return worldHeight(0.3);
}

function getIntersectSize(gameObject: LightweightGameObject | undefined, kind: LightweightShapeKind): ThreeVector3Like {
  if (kind === 'infantry') {
    return new THREE.Vector3(0.5, 2 / 3, 0.5).multiplyScalar(Coords.LEPTONS_PER_TILE);
  }
  if (kind === 'vehicle') {
    return new THREE.Vector3(1, 1 / 3, 1).multiplyScalar(Coords.LEPTONS_PER_TILE);
  }
  if (kind === 'aircraft') {
    const scale = gameObject?.rules?.spawned ? 0.5 : 1;
    return new THREE.Vector3(1, 1 / 3, 1).multiplyScalar(Coords.LEPTONS_PER_TILE * scale);
  }
  if (kind === 'building') {
    const foundation = getFoundation(gameObject);
    return new THREE.Vector3(
      foundation.width * Coords.LEPTONS_PER_TILE,
      Math.max(getObjectHeight(gameObject, kind), Coords.LEPTONS_PER_TILE / 3),
      foundation.height * Coords.LEPTONS_PER_TILE,
    );
  }
  if (kind === 'bridge') {
    return new THREE.Vector3(1, 0.05, 1).multiplyScalar(Coords.LEPTONS_PER_TILE);
  }
  if (kind === 'terrain') {
    const foundation = getFoundation(gameObject);
    return new THREE.Vector3(
      foundation.width * Coords.LEPTONS_PER_TILE,
      Math.max(getObjectHeight(gameObject, kind), Coords.LEPTONS_PER_TILE / 2),
      foundation.height * Coords.LEPTONS_PER_TILE,
    );
  }
  return new THREE.Vector3(1, 1 / 3, 1).multiplyScalar(Coords.LEPTONS_PER_TILE);
}

function usesFoundationAnchor(kind: LightweightShapeKind): boolean {
  return kind === 'bridge' || kind === 'wall' || kind === 'ore' || kind === 'terrain';
}

function getFoundationAnchorOffset(gameObject: LightweightGameObject | undefined, kind: LightweightShapeKind): ThreeVector3Like {
  if (kind === 'bridge') return new THREE.Vector3(Coords.LEPTONS_PER_TILE / 2, 0, Coords.LEPTONS_PER_TILE / 2);
  const foundation = getFoundation(gameObject);
  return new THREE.Vector3(
    (Math.max(0.125, Number(foundation.width) || 1) * Coords.LEPTONS_PER_TILE) / 2,
    0,
    (Math.max(0.125, Number(foundation.height) || 1) * Coords.LEPTONS_PER_TILE) / 2,
  );
}

function getVisualAnchorOffset(gameObject: LightweightGameObject | undefined, kind: LightweightShapeKind): ThreeVector3Like {
  if (kind === 'bridge') return getFoundationCenterOffset(gameObject);
  return getFoundationAnchorOffset(gameObject, kind);
}

function usesFoundationCenteredModel(kind: LightweightShapeKind): boolean {
  return kind === 'building';
}

function getFoundationCenterOffset(gameObject: LightweightGameObject | undefined): ThreeVector3Like {
  const foundation = getFoundation(gameObject);
  return new THREE.Vector3((foundation.width * Coords.LEPTONS_PER_TILE) / 2, 0, (foundation.height * Coords.LEPTONS_PER_TILE) / 2);
}

function isBuildingDamaged(gameObject: LightweightGameObject | undefined): boolean {
  return !!gameObject?.isBuilding?.() && Number(gameObject?.healthTrait?.health ?? 100) < 100;
}

function isBuildingHeavilyDamaged(gameObject: LightweightGameObject | undefined): boolean {
  return (
    !!gameObject?.isBuilding?.() &&
    (Number(gameObject?.healthTrait?.health ?? 100) <= 50 || Number(gameObject?.healthTrait?.level) === 2)
  );
}

function healthThresholdPercent(value: number | undefined, fallback: number): number {
  const threshold = Number(value);
  if (!Number.isFinite(threshold) || threshold <= 0) return fallback;
  return threshold <= 1 ? threshold * 100 : threshold;
}

function getBuildingDamageMarkCount(gameObject: LightweightGameObject | undefined): number {
  if (!isBuildingDamaged(gameObject) || isBuildingDestroyed(gameObject)) return 0;
  const health = Number(gameObject?.healthTrait?.health ?? 100);
  const redThreshold = healthThresholdPercent(gameObject?.healthTrait?.conditionRed, 25);
  const yellowThreshold = healthThresholdPercent(gameObject?.healthTrait?.conditionYellow, 50);
  if (Number.isFinite(health)) {
    if (health <= redThreshold) return 7;
    if (health <= yellowThreshold) return 3;
    return 1;
  }
  const level = Number(gameObject?.healthTrait?.level);
  if (level === 2) return 7;
  if (level === 1) return 3;
  return 1;
}

function isDeployedInfantry(gameObject: LightweightGameObject | undefined): boolean {
  return !!gameObject?.isInfantry?.() && (!!gameObject?.deployerTrait?.isDeployed?.() || Number(gameObject?.stance) === 3);
}

function isBuildingOccupied(gameObject: LightweightGameObject | undefined): boolean {
  return !!gameObject?.garrisonTrait?.isOccupied?.() || !!gameObject?.garrisonTrait?.units?.length;
}

function isBuildingDestroyed(gameObject: LightweightGameObject | undefined): boolean {
  return !!gameObject?.isBuilding?.() && (!!gameObject?.isDestroyed || Number(gameObject?.healthTrait?.health ?? 100) <= 0);
}

function shouldShowBuildingRubble(gameObject: LightweightGameObject | undefined): boolean {
  return isBuildingDestroyed(gameObject) && !!gameObject?.rules?.leaveRubble;
}

function isOreSpawner(gameObject: LightweightGameObject | undefined): boolean {
  if (!gameObject?.isTerrain?.()) return false;
  if (gameObject?.rules?.spawnsTiberium) return true;
  const name = String(gameObject?.rules?.name ?? gameObject?.name ?? gameObject?.type ?? '').toLowerCase();
  return name.includes('矿柱') || (name.includes('tiberium') && name.includes('tree'));
}

function isBuildingEventAnimationActive(gameObject: LightweightGameObject | undefined): boolean {
  return (
    !!gameObject?.isBuilding?.() &&
    !isBuildingDestroyed(gameObject) &&
    (Number(gameObject?.factoryTrait?.status) === 1 || Number(gameObject?.unitRepairTrait?.status) === 1)
  );
}

function isParasiteInfested(gameObject: LightweightGameObject | undefined): boolean {
  return !!gameObject?.parasiteableTrait?.isInfested?.();
}

function getParasite(gameObject: LightweightGameObject | undefined): LightweightGameObject | undefined {
  return gameObject?.parasiteableTrait?.getParasite?.();
}

function hasOrganicParasite(gameObject: LightweightGameObject | undefined): boolean {
  return isParasiteInfested(gameObject) && !!getParasite(gameObject)?.rules?.organic;
}

function shouldRockModel(gameObject: LightweightGameObject | undefined): boolean {
  return !!gameObject?.rocking || isParasiteInfested(gameObject);
}

function getRockingTilt(gameObject: LightweightGameObject | undefined, time: number | undefined): number {
  if (!shouldRockModel(gameObject)) return 0;
  const factor = Math.max(0.45, Math.min(1.8, Number(gameObject?.rocking?.factor) || (hasOrganicParasite(gameObject) ? 0.85 : 0.65)));
  return Math.sin((Number(time) || 0) / 120) * THREE.Math.degToRad(7) * factor;
}

class LightweightRenderable {
  static geometryCache = new Map<string, ThreeBufferGeometryLike>();
  private readonly forceShieldColorWord: number;
  private readonly laserTargetColorWord: number;
  private readonly getCurrentTick: () => number;

  declare allTurrets?: LightweightObject3D[];
  declare animFinished: boolean;
  declare animProps: LightweightAnimProps;
  declare animStarted: boolean;
  declare animationLabel?: LightweightPart;
  declare baseRenderOrder: number;
  declare bodyParts: LightweightPart[];
  declare bodyRoot?: LightweightObject3D;
  declare bridgeTileMarkers?: LightweightPart[];
  declare container?: LightweightContainer;
  declare currentTurretIdx?: number;
  declare damageMarks?: LightweightPart[];
  declare deployedInfantryBody?: LightweightPart;
  declare deployedInfantryParts?: LightweightPart[];
  declare extraLight: ThreeVector3Like;
  declare foundationRoot?: LightweightObject3D;
  declare gameObject?: LightweightGameObject;
  declare garrisonSandbags?: LightweightPart[];
  declare intersectTarget?: InstanceType<typeof BoxIntersectObject3D>;
  declare isAnimation: boolean;
  declare isTransient: boolean;
  declare kind: LightweightShapeKind;
  declare lastAvailableSpawns?: number;
  declare lastAnimationLabelDestroyed?: boolean;
  declare lastBodyRotationKey?: string;
  declare lastBuildingDamageDestroyed?: boolean;
  declare lastBuildingDamageMarkCount?: number;
  declare lastBuildingDestroyed?: boolean;
  declare lastBuildingOccupancyDestroyed?: boolean;
  declare lastBuildingOccupied?: boolean;
  declare lastBuildingRubble?: boolean;
  declare lastColor?: number;
  declare lastEffectiveOpacity?: number;
  declare lastInfantryDeployed?: boolean;
  declare lastShowAnimationLabel?: boolean;
  declare lastShowParasiteSplash?: boolean;
  declare lastTurretBuildingDestroyed?: boolean;
  declare lastTurretDirection?: number;
  declare lastUpdateTime?: number;
  declare mainBody?: LightweightPart;
  declare modelRoot?: LightweightObject3D;
  declare name: string;
  declare opacity: number;
  declare palette?: LightweightPalette;
  declare parasiteSplashParts?: LightweightPart[];
  declare parts: LightweightPart[];
  declare pipOverlay?: LightweightPipOverlay;
  declare plugins: LightweightPlugin[];
  declare renderOrder: number;
  declare repairWrenchParts?: LightweightPart[];
  declare rotorDefs?: LightweightRotor[];
  declare rotorSpeeds?: number[];
  declare rotors: LightweightObject3D[];
  declare rubbleParts: LightweightPart[];
  declare spawnPods: LightweightPart[];
  declare standingInfantryBody?: LightweightPart;
  declare standingInfantryParts?: LightweightPart[];
  declare stateParts: LightweightPart[];
  declare target?: LightweightObject3D;
  declare turretParts: LightweightPart[];
  declare turretRoot?: LightweightObject3D;
  declare withPosition: InstanceType<typeof WithPosition>;

  static forGameObject(
    gameObject: LightweightGameObject | undefined,
    palette?: LightweightPalette,
    options: Pick<LightweightRenderableOptions, 'forceShieldColorWord' | 'laserTargetColorWord' | 'getCurrentTick' | 'pipOverlay'> = {},
  ): LightweightRenderable {
    return new LightweightRenderable({
      gameObject,
      forceShieldColorWord: options.forceShieldColorWord,
      laserTargetColorWord: options.laserTargetColorWord,
      getCurrentTick: options.getCurrentTick,
      palette,
      pipOverlay: options.pipOverlay,
      name: gameObject?.rules?.name ?? gameObject?.name ?? gameObject?.type ?? 'object',
    });
  }

  static forAnim(
    name: string,
    palette?: LightweightPalette,
    options: Pick<LightweightRenderableOptions, 'container' | 'transient'> = {},
  ): LightweightRenderable {
    return new LightweightRenderable({
      name,
      palette,
      animation: true,
      container: options.container,
      transient: options.transient,
    });
  }

  static boxGeometry(width: number, height: number, depth: number): ThreeBufferGeometryLike {
    const key = `box:${width}:${height}:${depth}`;
    let geometry = this.geometryCache.get(key);
    if (!geometry) {
      geometry = new THREE.BoxBufferGeometry(width, height, depth);
      this.geometryCache.set(key, geometry);
    }
    return geometry;
  }

  static trapezoidGeometry(frontWidth: number, backWidth: number, height: number, depth: number): ThreeBufferGeometryLike {
    const key = `trapezoid:${frontWidth}:${backWidth}:${height}:${depth}`;
    let geometry = this.geometryCache.get(key);
    if (!geometry) {
      const fw = frontWidth / 2;
      const bw = backWidth / 2;
      const zf = -depth / 2;
      const zb = depth / 2;
      const y0 = -height / 2;
      const y1 = height / 2;
      const positions = [
        -fw,
        y0,
        zf,
        fw,
        y0,
        zf,
        bw,
        y0,
        zb,
        -bw,
        y0,
        zb,
        -fw,
        y1,
        zf,
        fw,
        y1,
        zf,
        bw,
        y1,
        zb,
        -bw,
        y1,
        zb,
      ];
      const indices = [
        0, 1, 2, 0, 2, 3, // bottom
        4, 6, 5, 4, 7, 6, // top
        0, 4, 5, 0, 5, 1, // short front edge
        1, 5, 6, 1, 6, 2,
        2, 6, 7, 2, 7, 3,
        3, 7, 4, 3, 4, 0,
      ];
      geometry = new THREE.BufferGeometry();
      geometry.setIndex(indices);
      geometry.addAttribute('position', new THREE.BufferAttribute(new Float32Array(positions), 3));
      geometry.computeVertexNormals();
      geometry.userData.lightweightGeometryKind = 'trapezoid';
      this.geometryCache.set(key, geometry);
    }
    return geometry;
  }

  static jaggedPatchGeometry(radius: number): ThreeBufferGeometryLike {
    const key = `jagged:${radius}`;
    let geometry = this.geometryCache.get(key);
    if (!geometry) {
      const points = [
        [0, radius],
        [radius * 0.42, radius * 0.34],
        [radius * 0.95, radius * 0.18],
        [radius * 0.35, -radius * 0.18],
        [radius * 0.55, -radius * 0.82],
        [0, -radius * 0.42],
        [-radius * 0.62, -radius * 0.78],
        [-radius * 0.38, -radius * 0.16],
        [-radius * 0.96, radius * 0.15],
        [-radius * 0.32, radius * 0.34],
      ];
      const positions = [0, 0, 0];
      const indices = [];
      for (const [x, y] of points) positions.push(x, y, 0);
      for (let i = 1; i <= points.length; i++) indices.push(0, i, i === points.length ? 1 : i + 1);
      geometry = new THREE.BufferGeometry();
      geometry.setIndex(indices);
      geometry.addAttribute('position', new THREE.BufferAttribute(new Float32Array(positions), 3));
      geometry.computeVertexNormals();
      geometry.userData.lightweightGeometryKind = 'jaggedPatch';
      this.geometryCache.set(key, geometry);
    }
    return geometry;
  }

  static cylinderGeometry(radiusTop: number, radiusBottom: number, height: number, radialSegments = 8): ThreeBufferGeometryLike {
    const key = `cylinder:${radiusTop}:${radiusBottom}:${height}:${radialSegments}`;
    let geometry = this.geometryCache.get(key);
    if (!geometry) {
      geometry = new THREE.CylinderBufferGeometry(radiusTop, radiusBottom, height, radialSegments);
      this.geometryCache.set(key, geometry);
    }
    return geometry;
  }

  static coneGeometry(radius: number, height: number, radialSegments = 6): ThreeBufferGeometryLike {
    const key = `cone:${radius}:${height}:${radialSegments}`;
    let geometry = this.geometryCache.get(key);
    if (!geometry) {
      geometry = new THREE.ConeBufferGeometry(radius, height, radialSegments);
      this.geometryCache.set(key, geometry);
    }
    return geometry;
  }

  static sphereGeometry(radius: number, widthSegments = 8, heightSegments = 4): ThreeBufferGeometryLike {
    const key = `sphere:${radius}:${widthSegments}:${heightSegments}`;
    let geometry = this.geometryCache.get(key);
    if (!geometry) {
      geometry = new THREE.SphereBufferGeometry(radius, widthSegments, heightSegments);
      this.geometryCache.set(key, geometry);
    }
    return geometry;
  }

  constructor(options: LightweightRenderableOptions) {
    this.gameObject = options.gameObject;
    this.forceShieldColorWord = options.forceShieldColorWord ?? 0;
    this.laserTargetColorWord = options.laserTargetColorWord ?? 0;
    this.getCurrentTick = options.getCurrentTick ?? (() => 0);
    this.name = options.name;
    this.palette = options.palette;
    this.pipOverlay = options.pipOverlay;
    this.isAnimation = !!options.animation;
    this.isTransient = !!options.transient;
    this.container = options.container;
    this.plugins = [];
    this.withPosition = new WithPosition();
    this.extraLight = new THREE.Vector3();
    this.renderOrder = 0;
    this.opacity = 1;
    this.animProps = stubAnimProps();
    this.animFinished = false;
    this.animStarted = false;
    this.parts = [];
    this.bodyParts = [];
    this.turretParts = [];
    this.stateParts = [];
    this.rubbleParts = [];
    this.rotors = [];
    this.spawnPods = [];
    this.kind = shapeKindFor(options.gameObject, !!options.animation);
    this.baseRenderOrder = baseRenderOrder(this.kind);
  }

  get3DObject(): LightweightObject3D | undefined {
    return this.target;
  }

  create3DObject(): void {
    if (this.target) return;
    const anchored = usesFoundationAnchor(this.kind);
    const centered = usesFoundationCenteredModel(this.kind);
    const root = (this.kind === 'animation' || this.kind === 'empty' || anchored || centered
      ? new THREE.Object3D()
      : new BoxIntersectObject3D(getIntersectSize(this.gameObject, this.kind))) as LightweightObject3D;
    root.name = (this.isAnimation ? 'lightweight_anim_' : 'lightweight_object_') + this.name;
    root.matrixAutoUpdate = false;
    if (this.gameObject) root.userData.id = this.gameObject.id;
    this.target = root;
    this.withPosition.matrixUpdate = true;
    this.withPosition.applyTo(this);
    const modelRoot = anchored
      ? this.createAnchoredModelRoot(root)
      : centered
        ? this.createFoundationCenteredModelRoot(root)
        : root;
    this.buildModel(modelRoot);
    if (this.pipOverlay) {
      this.pipOverlay.create3DObject();
      root.add(this.pipOverlay.get3DObject());
    }
    this.updateModelState(true);
  }

  createAnchoredModelRoot(root: LightweightObject3D): LightweightObject3D {
    const visualAnchor = getVisualAnchorOffset(this.gameObject, this.kind);
    const intersectAnchor = getFoundationAnchorOffset(this.gameObject, this.kind);
    return this.createModelRootWithIntersect(root, visualAnchor, intersectAnchor, true);
  }

  createFoundationCenteredModelRoot(root: LightweightObject3D): LightweightObject3D {
    const anchor = getFoundationCenterOffset(this.gameObject);
    return this.createModelRootWithIntersect(root, anchor, anchor, false);
  }

  createModelRootWithIntersect(
    root: LightweightObject3D,
    visualAnchor: ThreeVector3Like,
    intersectAnchor: ThreeVector3Like,
    exposeAsModelRoot: boolean,
  ): LightweightObject3D {
    const modelRoot = createLightweightObject3D();
    modelRoot.matrixAutoUpdate = false;
    modelRoot.position.copy(visualAnchor);
    modelRoot.updateMatrix();
    root.add(modelRoot);
    if (exposeAsModelRoot) this.modelRoot = modelRoot;
    else this.foundationRoot = modelRoot;

    this.intersectTarget = new BoxIntersectObject3D(getIntersectSize(this.gameObject, this.kind));
    this.intersectTarget.name = `${root.name}_intersect`;
    this.intersectTarget.matrixAutoUpdate = false;
    this.intersectTarget.userData.id = this.gameObject?.id;
    this.intersectTarget.userData.lightweightHitTarget = true;
    this.intersectTarget.position.copy(intersectAnchor);
    this.intersectTarget.updateMatrix();
    root.add(this.intersectTarget);
    return modelRoot;
  }

  buildModel(root: LightweightObject3D): void {
    switch (this.kind) {
      case 'empty':
        break;
      case 'ore':
        this.createOre(root);
        break;
      case 'bridge':
        this.createBridge(root);
        break;
      case 'wall':
        this.createWall(root);
        break;
      case 'infantry':
        this.createInfantry(root);
        break;
      case 'vehicle':
        this.createVehicle(root);
        break;
      case 'aircraft':
        this.createAircraft(root);
        break;
      case 'building':
        this.createBuilding(root);
        break;
      case 'projectile':
        this.createProjectile(root);
        break;
      case 'debris':
        this.createDebris(root);
        break;
      case 'terrain':
        this.createTerrain(root);
        break;
      case 'animation':
        this.createAnimation(root);
        break;
      default:
        this.createObject(root);
    }
  }

  addMesh(
    root: LightweightObject3D,
    geometry: ThreeBufferGeometryLike,
    color: number,
    options: LightweightMeshOptions = {},
  ): LightweightPart {
    const opacity = options.opacity ?? 1;
    const depthTest = options.depthTest ?? true;
    const shade = options.shade ?? 0;
    const side = options.doubleSide ? THREE.DoubleSide : THREE.FrontSide;
    const mesh = asLightweightPart(new THREE.Mesh(geometry, material(shade ? shadeHex(color, shade) : color, opacity, depthTest, side)));
    mesh.matrixAutoUpdate = false;
    mesh.renderOrder = options.renderOrder ?? this.baseRenderOrder;
    mesh.userData.id = this.gameObject?.id;
    mesh.userData.lightweightRenderOrderOffset = mesh.renderOrder - this.baseRenderOrder;
    mesh.userData.lightweightShade = shade;
    mesh.position.set(options.x ?? 0, options.y ?? 0, options.z ?? 0);
    mesh.rotation.set(options.rx ?? 0, options.ry ?? 0, options.rz ?? 0);
    mesh.scale.set(options.sx ?? 1, options.sy ?? 1, options.sz ?? 1);
    mesh.updateMatrix();
    root.add(mesh);
    this.parts.push(mesh);
    if (options.body !== false) this.bodyParts.push(mesh);
    if (options.turret) this.turretParts.push(mesh);
    if (options.state) this.stateParts.push(mesh);
    return mesh;
  }

  createBodyBox(
    root: LightweightObject3D,
    width: number,
    height: number,
    depth: number,
    color: number,
    options: LightweightMeshOptions = {},
  ): LightweightPart {
    const y = (options.y ?? baseYOffset(this.kind)) + height / 2;
    return this.addMesh(root, LightweightRenderable.boxGeometry(width, height, depth), color, { ...options, y });
  }

  createDirectionalBody(
    root: LightweightObject3D,
    width: number,
    height: number,
    depth: number,
    color: number,
    options: LightweightDirectionalBodyOptions = {},
  ): void {
    this.bodyRoot = createLightweightObject3D();
    this.bodyRoot.matrixAutoUpdate = false;
    root.add(this.bodyRoot);
    const frontWidth = options.frontWidth ?? width * 0.48;
    const backWidth = options.backWidth ?? width;
    const y = baseYOffset(this.kind) + height / 2;
    this.mainBody = this.addMesh(
      this.bodyRoot,
      LightweightRenderable.trapezoidGeometry(frontWidth, backWidth, height, depth),
      color,
      { y },
    );
    this.addMesh(
      this.bodyRoot,
      LightweightRenderable.trapezoidGeometry(frontWidth * 0.62, backWidth * 0.62, worldHeight(0.035), depth * 0.58),
      color,
      {
        y: baseYOffset(this.kind) + height + worldHeight(0.024),
        shade: 0.35,
        renderOrder: this.baseRenderOrder + 1,
      },
    );
  }

  createObject(root: LightweightObject3D): void {
    this.mainBody = this.createBodyBox(root, TILE_SIZE * 0.45, worldHeight(0.35), TILE_SIZE * 0.45, ownerColor(this.gameObject, COLORS.vehicle));
  }

  createAnimation(root: LightweightObject3D): void {
    if (String(this.name).toUpperCase() === 'WRENCH') {
      this.createWrenchIcon(root, TILE_SIZE * 0.42, worldHeight(0.08), TILE_SIZE * 0.42, baseYOffset(this.kind), true);
      return;
    }
    this.mainBody = this.createBodyBox(root, TILE_SIZE * 0.35, worldHeight(0.22), TILE_SIZE * 0.35, COLORS.animation, {
      opacity: 0.55,
      ry: Math.PI / 4,
    });
  }

  createOre(root: LightweightObject3D): void {
    this.mainBody = this.createBodyBox(root, TILE_SIZE * 0.34, worldHeight(0.05), TILE_SIZE * 0.34, isGemOre(this.gameObject) ? COLORS.gems : COLORS.ore, {
      ry: Math.PI / 4,
    });
  }

  createWall(root: LightweightObject3D): void {
    const color = ownerColor(this.gameObject, COLORS.wall);
    const height = worldHeight(0.22);
    const bitset = wallTypes[this.gameObject?.wallTrait?.wallType ?? 0] ?? wallTypes[0];
    this.mainBody = this.createBodyBox(root, TILE_SIZE * 0.36, height, TILE_SIZE * 0.36, color);
    const dims = [
      [0, -TILE_SIZE * 0.21, TILE_SIZE * 0.18, TILE_SIZE * 0.32],
      [TILE_SIZE * 0.21, 0, TILE_SIZE * 0.32, TILE_SIZE * 0.18],
      [0, TILE_SIZE * 0.21, TILE_SIZE * 0.18, TILE_SIZE * 0.32],
      [-TILE_SIZE * 0.21, 0, TILE_SIZE * 0.32, TILE_SIZE * 0.18],
    ];
    bitset.forEach((enabled, index) => {
      if (!enabled) return;
      const [x, z, width, depth] = dims[index];
      this.createBodyBox(root, width, height, depth, color, { x, z });
    });
  }

  createBridge(root: LightweightObject3D): void {
    const foundation = getFoundation(this.gameObject);
    const width = foundation.width * TILE_SIZE * 0.96;
    const depth = foundation.height * TILE_SIZE * 0.96;
    const height = getObjectHeight(this.gameObject, this.kind);
    this.mainBody = this.createBodyBox(root, width, height, depth, COLORS.wall, {
      shade: this.gameObject?.isHighBridge?.() ? 0.1 : -0.05,
    });
    this.createBridgeTileMarkers(root, width, height, depth, foundation.width, foundation.height);
  }

  createBridgeTileMarkers(
    root: LightweightObject3D,
    width: number,
    height: number,
    depth: number,
    tileWidth: number,
    tileHeight: number,
  ): void {
    const lineHeight = worldHeight(0.012);
    const lineWidth = Math.max(TILE_SIZE * 0.025, Math.min(width, depth) * 0.025);
    const y = baseYOffset(this.kind) + height + lineHeight / 2 + worldHeight(0.004);
    const bridgeTileMarkers: LightweightPart[] = (this.bridgeTileMarkers = []);
    const addMarker = (x: number, z: number, markerWidth: number, markerDepth: number): void => {
      const marker = this.addMesh(root, LightweightRenderable.boxGeometry(markerWidth, lineHeight, markerDepth), COLORS.bridgeDeckLine, {
        x,
        z,
        y,
        body: false,
        state: true,
        shade: -0.18,
        renderOrder: this.baseRenderOrder + 1,
      });
      bridgeTileMarkers.push(marker);
    };
    for (let i = 1; i < Math.round(tileWidth); i++) {
      const x = -width / 2 + (width * i) / tileWidth;
      addMarker(x, 0, lineWidth, depth * 0.96);
    }
    for (let i = 1; i < Math.round(tileHeight); i++) {
      const z = -depth / 2 + (depth * i) / tileHeight;
      addMarker(0, z, width * 0.96, lineWidth);
    }
  }

  createInfantry(root: LightweightObject3D): void {
    this.bodyRoot = createLightweightObject3D();
    this.bodyRoot.matrixAutoUpdate = false;
    root.add(this.bodyRoot);
    const height = getObjectHeight(this.gameObject, this.kind);
    const color = ownerColor(this.gameObject, COLORS.infantry);
    this.standingInfantryParts = [];
    this.deployedInfantryParts = [];
    this.standingInfantryBody = this.addMesh(
      this.bodyRoot,
      LightweightRenderable.trapezoidGeometry(TILE_SIZE * 0.1, TILE_SIZE * 0.25, height, TILE_SIZE * 0.34),
      color,
      { y: baseYOffset(this.kind) + height / 2 },
    );
    this.standingInfantryParts.push(this.standingInfantryBody);
    const standingCap = this.addMesh(
      this.bodyRoot,
      LightweightRenderable.trapezoidGeometry(TILE_SIZE * 0.062, TILE_SIZE * 0.155, worldHeight(0.035), TILE_SIZE * 0.1972),
      color,
      {
        y: baseYOffset(this.kind) + height + worldHeight(0.024),
        shade: 0.35,
        renderOrder: this.baseRenderOrder + 1,
      },
    );
    this.standingInfantryParts.push(standingCap);
    this.createDeployedInfantry(this.bodyRoot, color, height);
  }

  createDeployedInfantry(root: LightweightObject3D, color: number, height: number): void {
    const baseY = baseYOffset(this.kind);
    const coneHeight = height * 0.76;
    const radius = TILE_SIZE * 0.22;
    this.deployedInfantryBody = this.addMesh(root, LightweightRenderable.coneGeometry(radius, coneHeight, 8), color, {
      y: baseY + coneHeight / 2,
    });
    this.deployedInfantryParts!.push(this.deployedInfantryBody);
    const cap = this.addMesh(root, LightweightRenderable.sphereGeometry(radius * 0.82, 8, 4), color, {
      y: baseY + coneHeight + radius * 0.2,
      sx: 1,
      sy: 0.56,
      sz: 1,
      shade: 0.24,
      renderOrder: this.baseRenderOrder + 1,
    });
    this.deployedInfantryParts!.push(cap);
  }

  createVehicle(root: LightweightObject3D): void {
    const height = getObjectHeight(this.gameObject, this.kind);
    this.createDirectionalBody(root, TILE_SIZE * 0.62, height, TILE_SIZE * 0.8, ownerColor(this.gameObject, COLORS.vehicle));
    if (hasTurret(this.gameObject)) this.createTurret(root, height, TILE_SIZE * 0.34);
    this.createSpawnPods(root, height, TILE_SIZE * 0.62, TILE_SIZE * 0.8);
    this.createRotors(root, height, TILE_SIZE * 0.62, TILE_SIZE * 0.8);
    this.createParasiteSplash(root, TILE_SIZE * 0.62, height, TILE_SIZE * 0.8);
  }

  createAircraft(root: LightweightObject3D): void {
    const height = getObjectHeight(this.gameObject, this.kind);
    this.createDirectionalBody(root, TILE_SIZE * 0.74, height, TILE_SIZE * 0.5, ownerColor(this.gameObject, COLORS.aircraft), {
      frontWidth: TILE_SIZE * 0.28,
      backWidth: TILE_SIZE * 0.74,
    });
    this.createSpawnPods(root, height, TILE_SIZE * 0.74, TILE_SIZE * 0.5);
    this.createRotors(root, height, TILE_SIZE * 0.74, TILE_SIZE * 0.5);
    this.createParasiteSplash(root, TILE_SIZE * 0.74, height, TILE_SIZE * 0.5);
  }

  createParasiteSplash(root: LightweightObject3D, width: number, height: number, depth: number): void {
    const parent = this.bodyRoot ?? root;
    this.parasiteSplashParts = [];
    const splashHeight = worldHeight(0.035);
    const y = baseYOffset(this.kind) + splashHeight / 2;
    const defs = [
      [-0.46, -0.24, 0.16, 0.05, -Math.PI / 10, COLORS.parasiteSplash],
      [0.44, -0.18, 0.13, 0.045, Math.PI / 12, COLORS.parasiteSplashDark],
      [-0.24, 0.34, 0.12, 0.045, Math.PI / 8, COLORS.parasiteSplash],
      [0.28, 0.32, 0.1, 0.04, -Math.PI / 7, COLORS.parasiteSplashDark],
    ];
    for (const [x, z, w, d, ry, color] of defs) {
      const splash = this.addMesh(parent, LightweightRenderable.boxGeometry(width * w, splashHeight, Math.max(TILE_SIZE * 0.025, depth * d)), color, {
        x: width * x,
        z: depth * z,
        y,
        ry,
        body: false,
        state: true,
        opacity: 0.82,
        depthTest: false,
        renderOrder: this.baseRenderOrder + 7,
      });
      splash.visible = false;
      this.parasiteSplashParts.push(splash);
    }
  }

  createBuilding(root: LightweightObject3D): void {
    const foundation = getFoundation(this.gameObject);
    const height = Math.max(worldHeight(0.42), getObjectHeight(this.gameObject, this.kind));
    const width = foundation.width * TILE_SIZE;
    const depth = foundation.height * TILE_SIZE;
    this.mainBody = this.createBodyBox(root, width, height, depth, ownerColor(this.gameObject, COLORS.building), {
      shade: isBuildingDamaged(this.gameObject) ? -0.08 : 0,
    });
    this.addMesh(root, LightweightRenderable.boxGeometry(width * 0.74, worldHeight(0.035), depth * 0.74), ownerColor(this.gameObject, COLORS.building), {
      y: baseYOffset(this.kind) + height + worldHeight(0.025),
      shade: 0.28,
      renderOrder: this.baseRenderOrder + 1,
    });
    this.createDamageMarks(root, width, height, depth);
    this.createGarrisonSandbags(root, width, height, depth);
    this.createAnimationLabel(root, width, height, depth);
    this.createRubble(root, width, depth);
    if (hasTurret(this.gameObject)) this.createTurret(root, height, Math.min(width, depth) * 0.26);
  }

  createWrenchIcon(root: LightweightObject3D, width: number, height: number, depth: number, y: number, visible = false): void {
    this.repairWrenchParts = this.repairWrenchParts ?? [];
    const handle = this.addMesh(root, LightweightRenderable.boxGeometry(width * 0.64, height, Math.max(TILE_SIZE * 0.035, depth * 0.12)), COLORS.repair, {
      y,
      ry: -Math.PI / 4,
      body: false,
      state: true,
      shade: 0.08,
      renderOrder: this.baseRenderOrder + 90,
    });
    const head = this.addMesh(root, LightweightRenderable.boxGeometry(width * 0.28, height, Math.max(TILE_SIZE * 0.035, depth * 0.14)), COLORS.repair, {
      x: width * 0.2,
      z: -depth * 0.2,
      y,
      ry: Math.PI / 4,
      body: false,
      state: true,
      shade: 0.26,
      renderOrder: this.baseRenderOrder + 91,
    });
    if (!this.mainBody) this.mainBody = handle;
    this.repairWrenchParts.push(handle, head);
    this.repairWrenchParts!.forEach((mesh) => {
      mesh.visible = visible;
    });
  }

  createAnimationLabel(root: LightweightObject3D, width: number, height: number, depth: number): void {
    this.animationLabel = this.addTextLabel(root, '动画播放中', Math.min(TILE_SIZE * 2.2, width * 0.86), worldHeight(0.26), {
      y: baseYOffset(this.kind) + height + worldHeight(0.28),
      z: -depth * 0.08,
      renderOrder: this.baseRenderOrder + 95,
    });
    this.animationLabel.visible = false;
  }

  addTextLabel(
    root: LightweightObject3D,
    text: string,
    width: number,
    height: number,
    options: LightweightMeshOptions = {},
  ): LightweightPart {
    let materialOptions: LightweightSpriteMaterialOptions = {
      color: COLORS.animationLabel,
      depthTest: false,
      depthWrite: false,
      transparent: true,
      opacity: 0.94,
    };
    if (typeof document !== 'undefined') {
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 64;
      const context = canvas.getContext('2d');
      if (context) {
        context.clearRect(0, 0, canvas.width, canvas.height);
        context.fillStyle = 'rgba(0, 0, 0, 0.72)';
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.strokeStyle = '#ffeb66';
        context.lineWidth = 4;
        context.strokeRect(2, 2, canvas.width - 4, canvas.height - 4);
        context.font = 'bold 30px sans-serif';
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.fillStyle = '#ffeb66';
        context.fillText(text, canvas.width / 2, canvas.height / 2 + 1);
      }
      materialOptions = { ...materialOptions, map: new THREE.CanvasTexture(canvas) };
    }
    const sprite = asLightweightPart(new THREE.Sprite(new THREE.SpriteMaterial(materialOptions)));
    sprite.matrixAutoUpdate = false;
    sprite.renderOrder = options.renderOrder ?? this.baseRenderOrder + 95;
    sprite.userData.id = this.gameObject?.id;
    sprite.userData.lightweightRenderOrderOffset = sprite.renderOrder - this.baseRenderOrder;
    sprite.userData.lightweightLabelText = text;
    sprite.position.set(options.x ?? 0, options.y ?? 0, options.z ?? 0);
    sprite.scale.set(width, height, 1);
    sprite.updateMatrix();
    root.add(sprite);
    this.parts.push(sprite);
    this.stateParts.push(sprite);
    return sprite;
  }

  createRubble(root: LightweightObject3D, width: number, depth: number): void {
    const slabHeight = worldHeight(0.035);
    const topHeight = worldHeight(0.006);
    const y = worldHeight(0.012) + slabHeight / 2;
    const addRubble = (
      geometry: ThreeBufferGeometryLike,
      color: number,
      options: LightweightRubbleMeshOptions = {},
    ): LightweightPart => {
      const mesh = this.addMesh(root, geometry, color, {
        body: false,
        state: false,
        renderOrder: this.baseRenderOrder + (options.order ?? 0),
        ...options,
      });
      mesh.visible = false;
      this.rubbleParts.push(mesh);
      return mesh;
    };
    addRubble(LightweightRenderable.boxGeometry(width * 0.92, slabHeight, depth * 0.92), COLORS.rubble, {
      y,
      shade: -0.05,
    });
    addRubble(LightweightRenderable.boxGeometry(width * 0.66, topHeight, depth * 0.58), COLORS.rubbleLight, {
      x: -width * 0.07,
      z: -depth * 0.04,
      y: y + slabHeight / 2 + topHeight / 2,
      order: 1,
    });
    const crackY = y + slabHeight / 2 + topHeight + worldHeight(0.004);
    const crackDefs = [
      [-0.24, -0.23, 0.36, Math.PI / 9],
      [0.18, -0.06, 0.48, -Math.PI / 13],
      [-0.03, 0.2, 0.42, Math.PI / 16],
      [0.31, 0.23, 0.26, -Math.PI / 7],
    ];
    for (const [x, z, scale, ry] of crackDefs) {
      addRubble(LightweightRenderable.boxGeometry(width * scale, topHeight, Math.max(TILE_SIZE * 0.018, depth * 0.018)), COLORS.rubbleDark, {
        x: width * x,
        z: depth * z,
        y: crackY,
        ry,
        order: 2,
      });
    }
  }

  createDamageMarks(root: LightweightObject3D, width: number, height: number, depth: number): void {
    const radius = Math.max(TILE_SIZE * 0.14, Math.min(width, depth) * 0.18);
    const markDefs = [
      [radius, -0.22, -0.14, 1.04, -Math.PI / 2, 0, -Math.PI / 11],
      [radius * 0.9, 0.18, -0.51, 0.62, 0, 0, Math.PI / 9],
      [radius * 0.74, 0.51, 0.12, 0.42, 0, Math.PI / 2, -Math.PI / 7],
      [radius * 0.78, -0.18, 0.51, 0.5, 0, Math.PI, Math.PI / 10],
      [radius * 0.68, -0.51, 0.08, 0.36, 0, -Math.PI / 2, -Math.PI / 13],
      [radius * 0.58, 0.18, 0.08, 1.04, -Math.PI / 2, 0, Math.PI / 6],
      [radius * 0.52, -0.04, -0.34, 1.04, -Math.PI / 2, 0, -Math.PI / 5],
    ];
    this.damageMarks = markDefs.map(([markRadius, x, z, yFactor, rx, ry, rz]) =>
      this.addMesh(root, LightweightRenderable.jaggedPatchGeometry(markRadius), COLORS.damage, {
        x: width * x,
        z: depth * z,
        y: baseYOffset(this.kind) + height * yFactor + worldHeight(0.075),
        rx,
        ry,
        rz,
        body: false,
        state: true,
        doubleSide: true,
        depthTest: false,
        renderOrder: this.baseRenderOrder + 80,
      }),
    );
  }

  createGarrisonSandbags(root: LightweightObject3D, width: number, height: number, depth: number): void {
    const blockWidth = Math.min(TILE_SIZE * 0.18, width * 0.18);
    const blockHeight = worldHeight(0.09);
    const blockDepth = Math.min(TILE_SIZE * 0.14, depth * 0.18);
    const y = baseYOffset(this.kind) + blockHeight / 2;
    this.garrisonSandbags = [];
    const add = (x: number, z: number, w = blockWidth, d = blockDepth): void => {
      const bag = this.addMesh(root, LightweightRenderable.boxGeometry(w, blockHeight, d), COLORS.sandbag, {
        x,
        z,
        y,
        shade: 0.08,
        body: false,
        state: true,
        renderOrder: this.baseRenderOrder + 5,
      });
      this.garrisonSandbags!.push(bag);
    };
    const nx = Math.max(2, Math.floor(width / (blockWidth * 1.8)));
    const nz = Math.max(2, Math.floor(depth / (blockDepth * 1.8)));
    for (let i = 0; i < nx; i++) {
      const x = -width * 0.42 + (width * 0.84 * i) / Math.max(1, nx - 1);
      add(x, -depth * 0.5 - blockDepth * 0.18);
      add(x, depth * 0.5 + blockDepth * 0.18);
    }
    for (let i = 0; i < nz; i++) {
      const z = -depth * 0.42 + (depth * 0.84 * i) / Math.max(1, nz - 1);
      add(-width * 0.5 - blockWidth * 0.18, z, blockDepth, blockWidth);
      add(width * 0.5 + blockWidth * 0.18, z, blockDepth, blockWidth);
    }
  }

  createTurret(root: LightweightObject3D, bodyHeight: number, radius: number): void {
    const parent = this.bodyRoot ?? root;
    this.turretRoot = createLightweightObject3D();
    this.turretRoot.matrixAutoUpdate = false;
    if (this.gameObject?.art?.turretOffset) this.turretRoot.position.z = -this.gameObject.art.turretOffset;
    parent.add(this.turretRoot);
    const color = ownerColor(this.gameObject, COLORS.vehicle);
    const y = baseYOffset(this.kind) + bodyHeight + worldHeight(0.08);
    const count = Math.max(1, Number(this.gameObject?.rules?.turretCount) || 1);
    this.allTurrets = [];
    for (let i = 0; i < count; i++) {
      const turret = createLightweightObject3D();
      turret.matrixAutoUpdate = false;
      turret.visible = i === (Number(this.gameObject?.turretNo) || 0);
      this.turretRoot.add(turret);
      this.addMesh(turret, LightweightRenderable.boxGeometry(radius * 0.8, worldHeight(0.14), radius * 0.62), color, {
        y,
        shade: 0.18,
        body: false,
        turret: true,
        renderOrder: this.baseRenderOrder + 2,
      });
      this.addMesh(turret, LightweightRenderable.boxGeometry(radius * 0.2, worldHeight(0.07), radius * 1.28), color, {
        z: -radius * 0.7,
        y: y + worldHeight(0.045),
        shade: 0.32,
        body: false,
        turret: true,
        renderOrder: this.baseRenderOrder + 3,
      });
      turret.updateMatrix();
      this.allTurrets.push(turret);
    }
    this.turretRoot.updateMatrix();
  }

  createSpawnPods(root: LightweightObject3D, bodyHeight: number, width: number, depth: number): void {
    const parent = this.bodyRoot ?? root;
    const total = Number(this.gameObject?.rules?.spawnsNumber ?? this.gameObject?.rules?.spawns) || 0;
    const available = Number(this.gameObject?.airSpawnTrait?.availableSpawns ?? total);
    if (!total) return;
    const count = Math.min(4, total);
    const y = baseYOffset(this.kind) + bodyHeight + worldHeight(0.08);
    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const row = Math.floor(i / 2);
      const pod = this.addMesh(parent, LightweightRenderable.boxGeometry(width * 0.18, worldHeight(0.09), depth * 0.22), ownerColor(this.gameObject, COLORS.aircraft), {
        x: side * width * 0.52,
        z: (row ? 0.2 : -0.22) * depth,
        y,
        shade: 0.12,
        renderOrder: this.baseRenderOrder + 1,
      });
      pod.visible = i < available;
      this.spawnPods.push(pod);
    }
  }

  createRotors(root: LightweightObject3D, bodyHeight: number, width: number, depth: number): void {
    const parent = this.bodyRoot ?? root;
    const rotorDefs = this.gameObject?.art?.rotors;
    if (!rotorDefs?.length) return;
    const count = Math.min(4, rotorDefs.length);
    const y = baseYOffset(this.kind) + bodyHeight + worldHeight(0.14);
    for (let i = 0; i < count; i++) {
      const rotor = createLightweightObject3D();
      rotor.matrixAutoUpdate = false;
      rotor.position.set((i % 2 ? 0.32 : -0.32) * width, y, (i > 1 ? 0.24 : -0.24) * depth);
      parent.add(rotor);
      this.addMesh(rotor, LightweightRenderable.boxGeometry(width * 0.62, worldHeight(0.035), depth * 0.055), COLORS.accent, {
        body: false,
        renderOrder: this.baseRenderOrder + 4,
      });
      rotor.updateMatrix();
      this.rotors.push(rotor);
    }
    this.rotorDefs = rotorDefs.slice(0, count);
    this.rotorSpeeds = new Array(count).fill(0);
  }

  createProjectile(root: LightweightObject3D): void {
    this.mainBody = this.createBodyBox(root, TILE_SIZE * 0.16, worldHeight(0.12), TILE_SIZE * 0.42, COLORS.projectile);
  }

  createDebris(root: LightweightObject3D): void {
    this.mainBody = this.createBodyBox(root, TILE_SIZE * 0.22, worldHeight(0.14), TILE_SIZE * 0.22, COLORS.debris, { ry: Math.PI / 4 });
  }

  createTerrain(root: LightweightObject3D): void {
    if (isOreSpawner(this.gameObject)) {
      this.createOreSpawner(root);
      return;
    }
    const foundation = getFoundation(this.gameObject);
    this.mainBody = this.createBodyBox(root, foundation.width * TILE_SIZE * 0.55, worldHeight(0.22), foundation.height * TILE_SIZE * 0.55, COLORS.terrain, {
      ry: Math.PI / 4,
    });
  }

  createOreSpawner(root: LightweightObject3D): void {
    const height = worldHeight(0.86);
    const radius = TILE_SIZE * 0.18;
    const barRadius = TILE_SIZE * 0.055;
    const baseY = baseYOffset(this.kind);
    this.mainBody = this.addMesh(root, LightweightRenderable.cylinderGeometry(barRadius, barRadius, height * 0.72, 8), COLORS.oreColumnDark, {
      y: baseY + height * 0.5,
      body: false,
      state: true,
      renderOrder: this.baseRenderOrder + 1,
    });
    this.addMesh(root, LightweightRenderable.sphereGeometry(radius, 8, 5), COLORS.oreColumn, {
      y: baseY + height * 0.18,
      sx: 1,
      sy: 0.72,
      sz: 1,
      body: false,
      state: true,
      shade: -0.05,
      renderOrder: this.baseRenderOrder + 2,
    });
    this.addMesh(root, LightweightRenderable.sphereGeometry(radius, 8, 5), COLORS.oreColumn, {
      y: baseY + height * 0.82,
      sx: 1,
      sy: 0.72,
      sz: 1,
      body: false,
      state: true,
      shade: 0.12,
      renderOrder: this.baseRenderOrder + 3,
    });
  }

  updateModelState(force = false): void {
    if (!this.target) return;
    const bodyColor = this.computeBodyColor();
    const shieldScale = this.kind === 'building' ? this.gameObject?.invulnerableTrait?.getForceShieldTintScale() : undefined;
    const designator = this.kind === 'building' ? this.gameObject?.airstrikeDesignator : undefined;
    const airstrikeScale = getAirstrikeTintScale(designator, this.getCurrentTick());
    const unitColor = this.gameObject?.poweredUnitTrait?.isOffline() ? shadeHex(bodyColor, -0.5) : bodyColor;
    const tintWord = (designator ? this.laserTargetColorWord : 0) | (shieldScale === undefined ? 0 : this.forceShieldColorWord);
    const color = !designator && shieldScale === undefined
      ? unitColor
      : addTintColor(unitColor, Math.min(2, (shieldScale ?? 1) * (airstrikeScale ?? 1)), tintWord);
    if (force || color !== this.lastColor) {
      this.lastColor = color;
      for (const mesh of this.bodyParts) setMaterialColor(mesh, color, getNumberUserData(mesh, 'lightweightShade'));
      for (const mesh of this.turretParts) setMaterialColor(mesh, color, getNumberUserData(mesh, 'lightweightShade'));
    }

    const targetOpacity = this.opacity * (isCloaked(this.gameObject) ? 0.36 : 1);
    if (force || targetOpacity !== this.lastEffectiveOpacity) {
      this.lastEffectiveOpacity = targetOpacity;
      for (const mesh of this.bodyParts) setMaterialOpacity(mesh, targetOpacity);
      for (const mesh of this.turretParts) setMaterialOpacity(mesh, targetOpacity);
      for (const mesh of this.stateParts) setMaterialOpacity(mesh, targetOpacity);
      for (const mesh of this.rubbleParts) setMaterialOpacity(mesh, targetOpacity);
    }

    this.updateStateParts(force);
    this.updateDirections(force);
  }

  updateStateParts(force = false): void {
    if (this.standingInfantryParts && this.deployedInfantryParts) {
      const deployed = isDeployedInfantry(this.gameObject);
      if (force || deployed !== this.lastInfantryDeployed) {
        this.lastInfantryDeployed = deployed;
        this.mainBody = deployed ? this.deployedInfantryBody : this.standingInfantryBody;
        this.standingInfantryParts.forEach((mesh) => {
          mesh.visible = !deployed;
        });
        this.deployedInfantryParts.forEach((mesh) => {
          mesh.visible = deployed;
        });
      }
    }
    const buildingDestroyed = this.kind === 'building' && isBuildingDestroyed(this.gameObject);
    const showRubble = this.kind === 'building' && shouldShowBuildingRubble(this.gameObject);
    if (this.kind === 'building' && (force || buildingDestroyed !== this.lastBuildingDestroyed || showRubble !== this.lastBuildingRubble)) {
      this.lastBuildingDestroyed = buildingDestroyed;
      this.lastBuildingRubble = showRubble;
      this.bodyParts.forEach((mesh) => {
        mesh.visible = !buildingDestroyed;
      });
      this.turretParts.forEach((mesh) => {
        mesh.visible = !buildingDestroyed;
      });
      if (this.turretRoot) this.turretRoot.visible = !buildingDestroyed;
      if (this.intersectTarget) this.intersectTarget.visible = !buildingDestroyed || showRubble;
      this.rubbleParts.forEach((mesh) => {
        mesh.visible = showRubble;
      });
    }
    if (this.damageMarks) {
      const damageMarkCount = getBuildingDamageMarkCount(this.gameObject);
      if (
        force ||
        damageMarkCount !== this.lastBuildingDamageMarkCount ||
        buildingDestroyed !== this.lastBuildingDamageDestroyed
      ) {
        this.lastBuildingDamageMarkCount = damageMarkCount;
        this.lastBuildingDamageDestroyed = buildingDestroyed;
        this.damageMarks.forEach((mesh, index) => {
          mesh.visible = !buildingDestroyed && index < damageMarkCount;
        });
      }
    }
    if (this.animationLabel) {
      const showAnimationLabel = isBuildingEventAnimationActive(this.gameObject);
      if (force || showAnimationLabel !== this.lastShowAnimationLabel || buildingDestroyed !== this.lastAnimationLabelDestroyed) {
        this.lastShowAnimationLabel = showAnimationLabel;
        this.lastAnimationLabelDestroyed = buildingDestroyed;
        this.animationLabel.visible = showAnimationLabel;
      }
    }
    if (this.garrisonSandbags) {
      const occupied = isBuildingOccupied(this.gameObject);
      if (force || occupied !== this.lastBuildingOccupied || buildingDestroyed !== this.lastBuildingOccupancyDestroyed) {
        this.lastBuildingOccupied = occupied;
        this.lastBuildingOccupancyDestroyed = buildingDestroyed;
        this.garrisonSandbags.forEach((mesh) => {
          mesh.visible = !buildingDestroyed && occupied;
        });
      }
    }
    if (this.spawnPods?.length) {
      const available = Number(this.gameObject?.airSpawnTrait?.availableSpawns ?? this.spawnPods.length);
      if (force || available !== this.lastAvailableSpawns) {
        this.lastAvailableSpawns = available;
        this.spawnPods.forEach((mesh, index) => {
          mesh.visible = index < available;
        });
      }
    }
    if (this.allTurrets?.length) {
      const turretNo = Number(this.gameObject?.turretNo) || 0;
      if (force || turretNo !== this.currentTurretIdx || buildingDestroyed !== this.lastTurretBuildingDestroyed) {
        this.currentTurretIdx = turretNo;
        this.lastTurretBuildingDestroyed = buildingDestroyed;
        this.allTurrets.forEach((turret, index) => {
          turret.visible = !buildingDestroyed && index === turretNo;
        });
      }
    }
    if (this.parasiteSplashParts?.length) {
      const showSplash = hasOrganicParasite(this.gameObject);
      if (force || showSplash !== this.lastShowParasiteSplash) {
        this.lastShowParasiteSplash = showSplash;
        this.parasiteSplashParts.forEach((mesh) => {
          mesh.visible = showSplash;
        });
      }
    }
  }

  computeBodyColor(): number {
    const gameObject = this.gameObject;
    if (isCloaked(gameObject)) return COLORS.cloak;
    if (this.kind === 'ore') return isGemOre(gameObject) ? COLORS.gems : COLORS.ore;
    if (this.kind === 'wall') return ownerColor(gameObject, COLORS.wall);
    if (this.kind === 'bridge') return COLORS.wall;
    if (this.kind === 'building') return ownerColor(gameObject, COLORS.building);
    if (this.kind === 'infantry') return ownerColor(gameObject, COLORS.infantry);
    if (this.kind === 'vehicle') return ownerColor(gameObject, COLORS.vehicle);
    if (this.kind === 'aircraft') return ownerColor(gameObject, COLORS.aircraft);
    if (this.kind === 'projectile') return COLORS.projectile;
    if (this.kind === 'debris') return COLORS.debris;
    if (this.kind === 'terrain') return COLORS.terrain;
    return ownerColor(gameObject, COLORS.vehicle);
  }

  updateDirections(force: boolean): void {
    if (this.bodyRoot) {
      const rotation = bodyRotation(this.gameObject, this.kind);
      const rockingTilt = getRockingTilt(this.gameObject, this.lastUpdateTime);
      const key = `${rotation.x}:${rotation.y}:${rotation.z}:${rockingTilt}`;
      if (force || key !== this.lastBodyRotationKey) {
        this.lastBodyRotationKey = key;
        this.bodyRoot.rotation.set(rotation.x, rotation.y, rotation.z + rockingTilt);
        this.bodyRoot.updateMatrix();
      }
    }
    if (this.turretRoot) {
      const baseDirection = isDirectionalKind(this.kind) ? bodyDirection(this.gameObject) : 0;
      const direction = THREE.Math.degToRad(turretDirection(this.gameObject) - baseDirection);
      if (force || direction !== this.lastTurretDirection) {
        this.lastTurretDirection = direction;
        this.turretRoot.rotation.y = direction;
        this.turretRoot.updateMatrix();
      }
    }
    this.updateRotors();
  }

  updateRotors(): void {
    if (!this.rotors?.length) return;
    const gameObject = this.gameObject;
    if (!gameObject || !gameObject.rules) return;
    const rotorObject: RotorObject = { zone: gameObject.zone, rules: gameObject.rules };
    this.rotors.forEach((rotor, index) => {
      const def = this.rotorDefs?.[index] ?? gameObject.art?.rotors?.[index];
      if (!def) return;
      const speed = RotorHelper.computeRotationStep(rotorObject, this.rotorSpeeds?.[index] ?? 0, def as RotorAnimation);
      if (!this.rotorSpeeds) this.rotorSpeeds = [];
      this.rotorSpeeds[index] = speed;
      if (speed) {
        rotor.rotateOnAxis(def.axis ?? new THREE.Vector3(0, 1, 0), speed);
        rotor.updateMatrix();
      }
    });
  }

  get onPositionUpdate() {
    return this.withPosition.onPositionUpdate;
  }

  setPosition(position: ThreeVector3Like): void {
    if (this.kind === 'building') {
      const centerOffset = getFoundationCenterOffset(this.gameObject);
      this.withPosition.setPosition(position.x - centerOffset.x, position.y, position.z - centerOffset.z);
      return;
    }
    this.withPosition.setPosition(position.x, position.y, position.z);
  }

  getPosition(): ThreeVector3Like {
    return this.withPosition.getPosition();
  }

  getIntersectTarget(): ThreeObject3DLike | undefined {
    return this.intersectTarget ?? this.target;
  }

  getUiName(): string {
    return this.gameObject?.getUiName?.() ?? this.name;
  }

  registerPlugin(plugin: LightweightPlugin): void {
    this.plugins.push(plugin);
  }

  onCreate(world: unknown): void {
    this.pipOverlay?.onCreate?.(world);
    for (const plugin of this.plugins) plugin.onCreate?.(world);
  }

  onViewportEnter(): void {
    for (const plugin of this.plugins) plugin.onViewportEnter?.();
  }

  onViewportLeave(world: unknown): void {
    for (const plugin of this.plugins)
      plugin.onViewportLeave ? plugin.onViewportLeave(world) : plugin.onRemove?.(world);
  }

  onRemove(world: unknown): Promise<unknown[]> | undefined {
    const promises: Promise<unknown>[] = [];
    for (const plugin of this.plugins) {
      const promise = plugin.onRemove?.(world);
      if (promise instanceof Promise) promises.push(promise);
    }
    return promises.length ? Promise.all(promises) : undefined;
  }

  update(time: number, world: unknown): void {
    this.animStarted = true;
    this.lastUpdateTime = time;
    this.pipOverlay?.update?.(time);
    for (const plugin of this.plugins) plugin.update?.(time, world);
    this.updateModelState();
    if (this.isTransient) {
      this.animFinished = true;
      this.remove();
      this.dispose();
    }
  }

  updateLighting(): void {
    for (const plugin of this.plugins) plugin.updateLighting?.();
  }

  highlight(): void {}

  setPalette(palette: LightweightPalette | undefined): void {
    this.palette = palette;
  }

  setOpacity(opacity: number): void {
    this.opacity = opacity;
    this.updateModelState(true);
  }

  setExtraLight(extraLight: ThreeVector3Like): void {
    this.extraLight.copy(extraLight);
  }

  setRenderOrder(renderOrder: number): void {
    this.renderOrder = renderOrder;
    for (const part of this.parts) part.renderOrder = renderOrder + getNumberUserData(part, 'lightweightRenderOrderOffset');
  }

  remapColor(color: LightweightColor): void {
    if (!this.palette?.clone) return;
    const palette = this.palette.clone();
    palette.remap(color);
    this.setPalette(palette);
    this.updateModelState(true);
  }

  getAnimProps(): LightweightAnimProps {
    return this.animProps;
  }
  whenReady(configure: () => void): void { configure(); }

  getShpFile(): { numImages: number } {
    return { numImages: 8 };
  }

  isAnimFinished(): boolean {
    return this.animFinished;
  }

  isAnimNotStarted(): boolean {
    return !this.animStarted;
  }

  endAnimationLoop(): void {
    this.animFinished = true;
  }

  reset(): void {
    this.animFinished = false;
    this.animStarted = false;
  }

  remove(): void {
    this.container?.remove?.(this);
  }

  dispose(): void {
    this.plugins.forEach((plugin) => plugin.dispose?.());
    this.pipOverlay?.dispose?.();
    this.parts.forEach((mesh) => mesh.material?.dispose?.());
    this.parts = [];
    this.bodyParts = [];
    this.turretParts = [];
    this.stateParts = [];
    this.rubbleParts = [];
    this.rotors = [];
    this.spawnPods = [];
    this.target = void 0;
  }
}

export { LightweightRenderable };
