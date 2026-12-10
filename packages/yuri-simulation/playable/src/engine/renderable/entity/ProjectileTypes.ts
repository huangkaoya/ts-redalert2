import type { Palette } from '../../../data/Palette';
import type { StanceType } from '../../../game/gameobject/infantry/StanceType';
import type { ZoneType } from '../../../game/gameobject/unit/ZoneType';
import type { WeaponType } from '../../../game/WeaponType';
import type { ShpFileLike } from '../../gfx/ImageUtils';
import type { ShpSpriteCamera } from '../builder/ShpBuilderTypes';
import type { LineFxCamera } from '../fx/LineFxTypes';
import type { LineTrailFx } from '../fx/LineTrailFx';
import type { RenderablePositionTrait } from '../WithPosition';
import type { ShpRenderable } from '../ShpRenderable';
import type { RenderableEntityPlugin } from './plugin/EntityPluginTypes';
import type { BlobShadow } from './unit/BlobShadow';

export type ProjectileCamera = ShpSpriteCamera & LineFxCamera & { rotation: unknown };

export type ProjectilePaletteColor = Parameters<Palette['remap']>[0];

export type ProjectileVector = ThreeVector3Like;

export type ProjectileColor = ThreeColorLike;

export interface ProjectileRoot extends ThreeObject3DLike {
  name: string;
  rotation: ThreeEulerLike;
}

export type ProjectileSonicGeometry = ThreeBufferGeometryLike;

export interface ProjectileThreeRuntime {
  AddEquation: unknown;
  Color: {
    new (color?: number | string): ProjectileColor;
    new (red: number, green: number, blue: number): ProjectileColor;
  };
  CustomBlending: unknown;
  DstColorFactor: unknown;
  Math: { degToRad(value: number): number };
  Mesh: new (geometry: ProjectileSonicGeometry, material: unknown) => ProjectileRoot;
  MeshBasicMaterial: new (parameters: Record<string, unknown>) => ThreeMaterialLike;
  Object3D: new () => ProjectileRoot;
  OneFactor: unknown;
  PlaneBufferGeometry: new (
    width: number,
    height: number,
    widthSegments: number,
    heightSegments: number,
  ) => ProjectileSonicGeometry;
  Vector3: new (x?: number, y?: number, z?: number) => ProjectileVector;
}

export type ProjectilePosition = RenderablePositionTrait;

export interface ProjectileObjectArt {
  customPaletteName?: string;
  getDrawOffset(): Point2;
  imageName: string;
  isVoxel: boolean;
  lightingType: number;
  lineTrailColor: number[];
  lineTrailColorDecrement: number;
  noHva: boolean;
  paletteType: number;
  remapable: boolean;
  rotates: boolean;
  useLineTrail: boolean;
}

export interface ProjectileObjectRules {
  arcing: boolean | undefined;
  firersPalette: boolean | undefined;
  imageName: string;
  inviso: boolean | undefined;
  name: string;
  shadow: boolean | undefined;
  vertical: boolean | undefined;
}

export interface ProjectileSourceObject {
  art: {
    customPaletteName?: string;
    paletteType: number;
    primaryFireFlh: { vertical: number };
    primaryFirePixelOffset: number[];
    secondaryFirePixelOffset: number[];
  };
  name: string;
  getFoundationCenterOffset(): { x: number; y: number };
  isBuilding(): boolean;
}

export interface ProjectileWeapon {
  rules: {
    anim: string[];
    openToppedAnim?: string;
    isAlternateColor: boolean;
    isElectricBolt: boolean;
    isHouseColor: boolean;
    isLaser: boolean;
    isRadBeam: boolean;
    isSonic: boolean;
    laserDuration: number;
    limboLaunch: boolean;
    useSparkParticles: boolean;
  };
  type: WeaponType;
  warhead: { rules: { nukeMaker: boolean; temporal: boolean } };
}

export interface ProjectileGameObject {
  firedFromOpenTransport?: boolean;
  firedFromGarrison?: boolean;
  art: ProjectileObjectArt;
  baseDamageMultiplier: number;
  direction: number;
  fromObject?: ProjectileSourceObject;
  fromPlayer: { color: ProjectilePaletteColor };
  fromWeapon: ProjectileWeapon;
  impactAnim: string;
  isDestroyed: boolean;
  isNuke: boolean;
  overshootTiles: unknown;
  position: {
    getBridgeBelow(): { tileElevation: number } | undefined;
    worldPosition: ProjectileVector;
  };
  rules: ProjectileObjectRules;
  state: number;
  stance: StanceType;
  target: { obj?: unknown; getWorldCoords(): ProjectileVector };
  tile: { onBridgeLandType: boolean; z: number };
  tileElevation: number;
  velocity: ProjectileVector;
  zone: ZoneType;
  isInfantry(): boolean;
}

export interface ProjectileRules {
  audioVisual: {
    chronoBeamColor: [number, number, number];
    nukeTakeOff: string | undefined;
  };
  colors: { values(): Iterable<ProjectilePaletteColor> };
  general: { prism: { type: string } };
  radiation: { radColor: [number, number, number] };
}

export interface ProjectileLighting {
  compute(lightingType: number, tile: ProjectileGameObject['tile'], elevation: number): ProjectileVector;
  computeNoAmbient(lightingType: number, tile: ProjectileGameObject['tile'], elevation: number): number;
}

export interface ProjectileTheater {
  getPalette(type: number, customName: string | undefined): Palette;
}

export type ProjectileShpRenderable = ShpRenderable;

export interface ProjectileVxlBuilder {
  build(): ThreeObject3DLike;
  dispose(): void;
  setExtraLight(light: ProjectileVector): void;
}

export interface ProjectileVxlBuilderFactory {
  create(file: unknown, hva: unknown, palettes: Palette[], palette: Palette): ProjectileVxlBuilder;
}

export interface ProjectilePlugin extends RenderableEntityPlugin {
  dispose(): void;
  onCreate(manager: ProjectileRenderableManager): void;
  onRemove(manager: ProjectileRenderableManager): void;
  update(time: number): void;
}

export interface ProjectileRenderableManager {
  addEffect(effect: unknown): void;
  createTransientAnim(name: string, configure: (anim: {
    extraOffset?: Point2;
    setPosition(position: ProjectileVector): void;
  }) => void): void;
}

export type ProjectileBlobShadow = InstanceType<typeof BlobShadow>;

export type ProjectileLineTrailFx = InstanceType<typeof LineTrailFx>;
