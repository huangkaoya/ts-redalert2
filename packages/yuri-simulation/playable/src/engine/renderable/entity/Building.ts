import * as __dep0 from "../builder/ShpBuilder";
import { getAirstrikeTintScale } from './building/AirstrikeTint';
import { GameSpeed } from '../../../game/GameSpeed';
import * as __dep1 from "./building/DamageType";
import * as __dep2 from "./building/AnimationType";
import * as __dep3 from "../../gfx/OverlayUtils";
import * as __dep4 from "../../../game/gameobject/Building";
import * as __dep5 from "../../Animation";
import * as __dep6 from "../../../game/map/wallTypes";
import * as __dep7 from "../../../game/Coords";
import * as __dep8 from "../../../util/math";
import * as __dep9 from "../../AnimProps";
import * as __dep10 from "../WithPosition";
import * as __dep11 from "../ShpRenderable";
import * as __dep12 from "../../ImageFinder";
import * as __dep13 from "../../gfx/DebugUtils";
import * as __dep14 from "../MapSpriteTranslation";
import * as __dep15 from "./building/BuildingAnimArtProps";
import * as __dep16 from "../../../util/typeGuard";
import * as __dep17 from "./HighlightAnimRunner";
import * as __dep18 from "../../../game/rules/TechnoRules";
import * as __dep19 from "../../../game/gameobject/trait/AttackTrait";
import * as __dep20 from "../../../game/SideType";
import { isYuriEngine } from '../../../game/yuri/isYuriEngine';
import * as __dep21 from "../../../game/gameobject/trait/FactoryTrait";
import * as __dep22 from "../../../game/gameobject/trait/UnitRepairTrait";
import * as __dep23 from "../../../game/gameobject/common/DeathType";
import * as __dep24 from "./InvulnerableAnimRunner";
import * as __dep25 from "./building/BuildingShpHelper";
import * as __dep26 from "./unit/ExtraLightHelper";
import * as __dep27 from "../AlphaRenderable";
import * as __dep28 from "../DebugRenderable";
import * as __dep29 from "../../gfx/MathUtils";
import type {
  BuildingAnimRenderable,
  BuildingAnimation,
  BuildingAnimationArtLookup,
  BuildingAnimationData,
  BuildingColor,
  BuildingGameObject,
  BuildingGameSpeed,
  BuildingImageFinder,
  BuildingLighting,
  BuildingObjectArt,
  BuildingObjectRules,
  BuildingPlugin,
  BuildingPosition,
  BuildingPipOverlay,
  BuildingRenderableManager,
  BuildingRangeCircle,
  BuildingRoot,
  BuildingShpRenderable,
  BuildingVector,
  BuildingVxlBuilder,
  BuildingVxlBuilderFactory,
  BuildingWorldSound,
  BuildingTurretBuilder,
} from "./BuildingTypes";
import type { Palette } from "../../../data/Palette";
import type { ShpRenderSource } from "../../../data/ShpFrameSource";
import type { AggregatedShp, ShpFrameInfo } from "../builder/ShpAggregator";
import type { WorldShpFrameResidency } from "../builder/WorldShpFrameResidency";
let __export_Building;
var d: typeof __dep0,
  p: typeof __dep1,
  M: typeof __dep2,
  s: typeof __dep3,
  m: typeof __dep4,
  f: typeof __dep5,
  r: typeof __dep6,
  g: typeof __dep7,
  u: typeof __dep8,
  y: typeof __dep9,
  R: typeof __dep10,
  T: typeof __dep11,
  P: typeof __dep12,
  v: typeof __dep13,
  b: typeof __dep14,
  I: typeof __dep15,
  i: typeof __dep16,
  k: typeof __dep17,
  S: typeof __dep18,
  w: typeof __dep19,
  a: typeof __dep20,
  E: typeof __dep21,
  C: typeof __dep22,
  n: typeof __dep23,
  B: typeof __dep24,
  N: typeof __dep25,
  x: typeof __dep26,
  o: typeof __dep27,
  O: typeof __dep28,
  A: typeof __dep29,
  j: Map<number, number>,
  l: Map<number, [number, number]>,
  L;
(function (e) {
  d = e;
})(__dep0);
(function (e) {
  p = e;
})(__dep1);
(function (e) {
  M = e;
})(__dep2);
(function (e) {
  s = e;
})(__dep3);
(function (e) {
  m = e;
})(__dep4);
(function (e) {
  f = e;
})(__dep5);
(function (e) {
  r = e;
})(__dep6);
(function (e) {
  g = e;
})(__dep7);
(function (e) {
  u = e;
})(__dep8);
(function (e) {
  y = e;
})(__dep9);
(function (e) {
  R = e;
})(__dep10);
(function (e) {
  T = e;
})(__dep11);
(function (e) {
  P = e;
})(__dep12);
(function (e) {
  v = e;
})(__dep13);
(function (e) {
  b = e;
})(__dep14);
(function (e) {
  I = e;
})(__dep15);
(function (e) {
  i = e;
})(__dep16);
(function (e) {
  k = e;
})(__dep17);
(function (e) {
  S = e;
})(__dep18);
(function (e) {
  w = e;
})(__dep19);
(function (e) {
  a = e;
})(__dep20);
(function (e) {
  E = e;
})(__dep21);
(function (e) {
  C = e;
})(__dep22);
(function (e) {
  n = e;
})(__dep23);
(function (e) {
  B = e;
})(__dep24);
(function (e) {
  N = e;
})(__dep25);
(function (e) {
  x = e;
})(__dep26);
(function (e) {
  o = e;
})(__dep27);
(function (e) {
  O = e;
})(__dep28);
(function (e) {
  A = e;
})(__dep29);
/** artmd SpecialAnim / SpecialAnimTwo — bunker walls rising (front / back). */
const BUNKER_WALLS_UP_INDICES = [0, 1] as const;
/** artmd SpecialAnimThree / SpecialAnimFour — bunker walls lowering. */
const BUNKER_WALLS_DOWN_INDICES = [2, 3] as const;
/**
 * User-specified NATBNK draw order (底→顶):
 * 坑底 < 后墙 < 坦克 < 前墙
 * (Vehicle uses BUNKER_TANK_RENDER_ORDER = 3.)
 */
const BUNKER_FLOOR_RENDER_ORDER = 1;
const BUNKER_BACK_WALL_RENDER_ORDER = 2;
const BUNKER_FRONT_WALL_RENDER_ORDER = 4;

interface BunkerMaterial {
  clone(): BunkerMaterial;
  depthWrite: boolean;
  depthTest: boolean;
  transparent: boolean;
}

function setBunkerMeshRenderOrder(root: ThreeObject3DLike, renderOrder: number) {
  root.traverse((object) => {
    const mesh = object as ThreeObject3DLike & {
      isMesh?: boolean;
      renderOrder: number;
      material?: BunkerMaterial | BunkerMaterial[];
    };
    if (!mesh.isMesh || !mesh.material) return;
    mesh.renderOrder = renderOrder;
    const prepareMaterial = (material: BunkerMaterial) => {
      const cloned = material.clone();
      // Draw the floor, walls and hull in one transparent pass.
      cloned.depthWrite = false;
      cloned.depthTest = false;
      cloned.transparent = true;
      return cloned;
    };
    mesh.material = Array.isArray(mesh.material)
      ? mesh.material.map(prepareMaterial)
      : prepareMaterial(mesh.material);
  });
}
((j = new Map()
  .set(M.AnimationType.PRODUCTION, M.AnimationType.IDLE)
  .set(M.AnimationType.BUILDUP, M.AnimationType.IDLE)
  .set(M.AnimationType.SPECIAL_DOCKING, M.AnimationType.IDLE)
  .set(
    M.AnimationType.SPECIAL_REPAIR_START,
    M.AnimationType.SPECIAL_REPAIR_LOOP,
  )
  .set(M.AnimationType.SPECIAL_REPAIR_LOOP, M.AnimationType.SPECIAL_REPAIR_END)
  .set(M.AnimationType.SPECIAL_REPAIR_END, M.AnimationType.IDLE)
  .set(M.AnimationType.SUPER_CHARGE_START, M.AnimationType.SUPER_CHARGE_LOOP)
  .set(M.AnimationType.SUPER_CHARGE_LOOP, M.AnimationType.SUPER_CHARGE_END)
  .set(M.AnimationType.SUPER_CHARGE_END, M.AnimationType.IDLE)
  .set(M.AnimationType.FACTORY_DEPLOYING, M.AnimationType.IDLE)
  .set(M.AnimationType.FACTORY_ROOF_DEPLOYING, M.AnimationType.IDLE)),
  (l = new Map()
    .set(M.AnimationType.SUPER_CHARGE_START, [M.AnimationType.SUPER, 1])
    .set(M.AnimationType.SUPER_CHARGE_LOOP, [M.AnimationType.SUPER, 2])
    .set(M.AnimationType.SUPER_CHARGE_END, [M.AnimationType.SUPER, 3])
    .set(M.AnimationType.SPECIAL_REPAIR_START, [M.AnimationType.SPECIAL, 0])
    .set(M.AnimationType.SPECIAL_REPAIR_LOOP, [M.AnimationType.SPECIAL, 1])
    .set(M.AnimationType.SPECIAL_REPAIR_END, [M.AnimationType.SPECIAL, 2])
    .set(M.AnimationType.SPECIAL_DOCKING, [M.AnimationType.SPECIAL, 0])
    .set(M.AnimationType.SPECIAL_SHOOT, [M.AnimationType.SPECIAL, 0])
    .set(M.AnimationType.FACTORY_DEPLOYING, [
      M.AnimationType.FACTORY_DEPLOYING,
      0,
    ])
    .set(M.AnimationType.FACTORY_UNDER_DOOR, [
      M.AnimationType.FACTORY_DEPLOYING,
      1,
    ])
    .set(M.AnimationType.FACTORY_ROOF_DEPLOYING, [
      M.AnimationType.FACTORY_ROOF_DEPLOYING,
      0,
    ])
    .set(M.AnimationType.FACTORY_UNDER_ROOF_DOOR, [
      M.AnimationType.FACTORY_ROOF_DEPLOYING,
      1,
    ])),
  (__export_Building = L =
    class L {
      declare gameObject: BuildingGameObject;
      declare selectionModel: {
        isSelected(): boolean;
        setControlGroupNumber(value: number): void;
        setSelectionLevel(value: number): void;
      };
      declare rules: {
        audioVisual: {
          bunkerWallsDownSound?: string;
          bunkerWallsUpSound?: string;
          conditionRed: number;
          conditionYellow: number;
          fireNames: string[];
          forceShieldColorWord?: number;
          laserTargetColorWord?: number;
        };
        colors: { values(): Iterable<BuildingColor> };
        general: { buildupTime: number };
      };
      static lampTextures: Map<string, ThreeTextureLike>;
      declare art: BuildingAnimationArtLookup;
      declare imageFinder: BuildingImageFinder;
      declare voxels: ReadonlyMap<string, unknown>;
      declare voxelAnims: ReadonlyMap<string, unknown>;
      declare palette: Palette;
      declare animPalette: Palette;
      declare isoPalette: Palette;
      declare camera: ThreeOrthographicCameraLike;
      declare lighting: BuildingLighting;
      declare debugFrame: { value: boolean };
      declare gameSpeed: BuildingGameSpeed;
      declare vxlBuilderFactory: BuildingVxlBuilderFactory;
      declare useSpriteBatching: boolean;
      declare buildingImageDataCache: Map<string, AggregatedShp<ShpRenderSource>>;
      declare pipOverlay: BuildingPipOverlay | undefined;
      declare worldSound: BuildingWorldSound | undefined;
      declare initialAnimType: number;
      declare animObjects: Map<number, BuildingShpRenderable[]>;
      declare animations: Map<BuildingShpRenderable, BuildingAnimation>;
      declare animSounds: Map<
        BuildingShpRenderable,
        { isLoop: boolean; isPlaying(): boolean; stop(): void }
      >;
      declare powered: boolean;
      declare repairStopRequested: boolean;
      declare repairStartRequested: boolean;
      declare highlightAnimRunner: InstanceType<typeof k.HighlightAnimRunner>;
      declare invulnAnimRunner: InstanceType<typeof B.InvulnerableAnimRunner>;
      declare plugins: BuildingPlugin[];
      declare objectArt: BuildingObjectArt;
      declare objectRules: BuildingObjectRules;
      declare type: string;
      declare paletteRemaps: Palette[];
      declare lastOwnerColor: BuildingColor;
      declare baseVxlExtraLight: BuildingVector;
      declare baseShpExtraLight: BuildingVector;
      declare vxlExtraLight: BuildingVector;
      declare shpExtraLight: BuildingVector;
      declare animArtProps: InstanceType<typeof I.BuildingAnimArtProps>;
      declare mainShpFile: ShpRenderSource | undefined;
      declare bibShpFile: ShpRenderSource | undefined;
      declare animShpFiles: Map<BuildingAnimationData, ShpRenderSource>;
      declare shpFrameInfos: Map<ShpRenderSource, ShpFrameInfo>;
      declare aggregatedImageData: AggregatedShp<ShpRenderSource>;
      declare withPosition: BuildingPosition;
      declare target: BuildingRoot | undefined;
      declare intersectTarget: ThreeObject3DLike[] | undefined;
      declare placeholderObj:
        | {
            create3DObject(): void;
            dispose(): void;
            get3DObject(): ThreeObject3DLike | undefined;
            setBatchPalettes(palettes: Palette[]): void;
            setBatched(value: boolean): void;
            setOpacity(value: number): void;
            setPalette(palette: Palette): void;
          }
        | undefined;
      declare mainObj: BuildingShpRenderable | undefined;
      declare bib: BuildingShpRenderable | undefined;
      declare rubbleObj: BuildingShpRenderable | undefined;
      declare fireObjects: BuildingShpRenderable[] | undefined;
      declare turretBuilders: BuildingTurretBuilder[] | undefined;
      declare turret: BuildingRoot | undefined;
      declare turretRot: BuildingRoot;
      declare spriteWrap: BuildingRoot;
      declare spriteOffset: Point2;
      declare muzzleAnims: BuildingAnimRenderable[] | undefined;
      declare renderableManager: BuildingRenderableManager | undefined;
      declare rangeCircleWrapper: BuildingRoot | undefined;
      declare rangeCircle: BuildingRangeCircle | undefined;
      declare currentAnimType: number;
      declare lastHasC4Charge: boolean | undefined;
      declare lastInvulnerable: boolean | undefined;
      lastTintColorWord = 0;
      declare lastWarpedOut: boolean | undefined;
      declare lastAttackState: number | undefined;
      declare lastFactoryStatus: number | undefined;
      declare lastRepairStatus: number | undefined;
      declare lastSuperWeaponAlmostCharged: boolean | undefined;
      declare lastTurretFacing: number | undefined;
      declare lastTurretRotating: boolean | undefined;
      declare lastWallType: unknown;
      declare lastGateStage: number | undefined;
      declare lastOccupiedState: boolean | undefined;
      /** Last observed TankBunkerTrait occupancy (undefined until first sample). */
      declare lastBunkerOccupied: boolean | undefined;
      /**
       * Tank bunker SpecialAnim phase:
       * - idle: walls hidden
       * - up: SpecialAnim/Two visible (walls raised; hold last frame while occupied)
       * - down: SpecialAnimThree/Four playing, then hide
       */
      declare bunkerWallPhase: 'idle' | 'up' | 'down';
      /** YR Bio Reactor: last transport passenger count for ActiveAnimTwo (powered-up) glow. */
      declare lastAbsorbPassengerCount: number | undefined;
      private displayedGrindingStartTick?: number;
      declare lastHealth: number | undefined;
      declare lastOverpowered: boolean | undefined;
      declare lastPowered: boolean | undefined;
      declare turretRotateSound: { stop(): void } | undefined;
      declare poweredSound: { stop(): void } | undefined;
      declare ambientSound: { stop(): void } | undefined;
      private viewportManaged = false;
      private alphaRenderable: { dispose(): void } | undefined;
      private lampMesh: ThreeMeshLike | undefined;
      private readonly worldShpFrameResidency: WorldShpFrameResidency | undefined;

      constructor(
        e: BuildingGameObject,
        t: L["selectionModel"],
        i: L["rules"],
        r: BuildingAnimationArtLookup,
        s: BuildingImageFinder,
        a: unknown,
        n: ReadonlyMap<string, unknown>,
        o: ReadonlyMap<string, unknown>,
        l: Palette,
        c: Palette,
        h: Palette,
        u: ThreeOrthographicCameraLike,
        d: BuildingLighting,
        g: { value: boolean },
        p: BuildingGameSpeed,
        m: BuildingVxlBuilderFactory,
        f: boolean,
        y: {
          aggregate(
            frameInfos: Iterable<ShpFrameInfo>,
            filename: string,
          ): AggregatedShp<ShpRenderSource>;
        },
        T: Map<string, AggregatedShp<ShpRenderSource>>,
        v: BuildingPipOverlay | undefined,
        b: BuildingWorldSound | undefined,
        S = M.AnimationType.IDLE,
        worldShpFrameResidency?: WorldShpFrameResidency,
        private readonly getCurrentTick: () => number = () => 0,
      ) {
        this.worldShpFrameResidency = worldShpFrameResidency;
        ((this.gameObject = e),
          (this.selectionModel = t),
          (this.rules = i),
          (this.art = r),
          (this.imageFinder = s),
          (this.voxels = n),
          (this.voxelAnims = o),
          (this.palette = l),
          (this.animPalette = c),
          (this.isoPalette = h),
          (this.camera = u),
          (this.lighting = d),
          (this.debugFrame = g),
          (this.gameSpeed = p),
          (this.vxlBuilderFactory = m),
          (this.useSpriteBatching = f),
          (this.buildingImageDataCache = T),
          (this.pipOverlay = v),
          (this.worldSound = b),
          (this.initialAnimType = S),
          (this.animObjects = new Map()),
          (this.animations = new Map()),
          (this.animSounds = new Map()),
          (this.powered = !0),
          (this.repairStopRequested = !1),
          (this.repairStartRequested = !1),
          (this.lastBunkerOccupied = void 0),
          (this.bunkerWallPhase = 'idle'),
          (this.lastAbsorbPassengerCount = void 0),
          (this.highlightAnimRunner = new k.HighlightAnimRunner(
            this.gameSpeed,
          )),
          (this.invulnAnimRunner = new B.InvulnerableAnimRunner(
            this.gameSpeed,
          )),
          (this.plugins = []),
          (this.objectArt = e.art),
          (this.objectRules = e.rules),
          (this.type = this.objectRules.name),
          (this.paletteRemaps = [...this.rules.colors.values()].map((e) =>
            this.palette.clone().remap(e),
          )),
          this.palette.remap(this.gameObject.owner.color),
          (this.lastOwnerColor = this.gameObject.owner.color),
          this.updateBaseLight(),
          (this.vxlExtraLight = new THREE.Vector3().copy(
            this.baseVxlExtraLight,
          )),
          (this.shpExtraLight = new THREE.Vector3().copy(
            this.baseShpExtraLight,
          )));
        const animArtProps = (this.animArtProps = new I.BuildingAnimArtProps());
        this.animArtProps.read(this.objectArt.art, this.art);
        const sourceImageFinder = this.worldShpFrameResidency ? this.worldShpFrameResidency.getImageFinder() : this.imageFinder;
        let mainShpFile: ShpRenderSource | undefined;
        try {
          mainShpFile = sourceImageFinder.findByObjectArt(this.objectArt);
        } catch (e) {
          if (!(e instanceof P.ImageFinder.MissingImageError)) throw e;
          console.warn(e.message);
        }
        this.mainShpFile = mainShpFile;
        let bibShpFile: ShpRenderSource | undefined;
        try {
          bibShpFile = this.objectArt.bibShape
            ? sourceImageFinder.find(
                this.objectArt.bibShape,
                this.objectArt.useTheaterExtension,
              )
            : void 0;
        } catch (e) {
          if (!(e instanceof P.ImageFinder.MissingImageError)) throw e;
          console.warn(e.message);
        }
        this.bibShpFile = bibShpFile;
        const shpHelper = new N.BuildingShpHelper(sourceImageFinder);
        const animShpFiles = (this.animShpFiles = shpHelper.collectAnimShpFiles(
          animArtProps,
          this.objectArt,
        ) as Map<BuildingAnimationData, ShpRenderSource>);
        const shpFrameInfos = (this.shpFrameInfos = shpHelper.getShpFrameInfos(
          this.objectArt,
          mainShpFile,
          bibShpFile,
          animShpFiles,
        ));
        let aggregatedImageData = this.buildingImageDataCache.get(
          this.gameObject.name,
        );
        if (!aggregatedImageData) {
          aggregatedImageData = y.aggregate(
            shpFrameInfos.values(),
            `agg_${this.objectRules.name}.shp`,
          );
          this.buildingImageDataCache.set(
            this.gameObject.name,
            aggregatedImageData,
          );
        }
        this.aggregatedImageData = aggregatedImageData;
        this.withPosition = new R.WithPosition();
      }
      updateBaseLight() {
        ((this.baseShpExtraLight = this.lighting
          .compute(this.objectArt.lightingType, this.gameObject.tile)
          .addScalar(-1)),
          (this.baseVxlExtraLight = new THREE.Vector3().setScalar(
            this.lighting.computeNoAmbient(
              this.objectArt.lightingType,
              this.gameObject.tile,
            ),
          )));
      }
      updateLighting() {
        (this.updateBaseLight(),
          this.vxlExtraLight.copy(this.baseVxlExtraLight),
          this.shpExtraLight.copy(this.baseShpExtraLight),
          this.plugins.forEach((e) => e.updateLighting?.()));
      }
      get3DObject() {
        return this.target;
      }
      getIntersectTarget() {
        return this.intersectTarget;
      }
      updateIntersectTarget() {
        this.intersectTarget = [
          this.placeholderObj?.get3DObject(),
          this.mainObj?.getShapeMesh(),
          this.bib?.getShapeMesh(),
          ...[...this.animObjects.values()].flat().map((e) => e.getShapeMesh()),
        ].filter(i.isNotNullOrUndefined);
      }
      getUiName() {
        const nameOverride = this.plugins.reduce<string | undefined>(
          (name, plugin) => plugin.getUiNameOverride?.() ?? name,
          undefined,
        );
        return undefined !== nameOverride
          ? nameOverride
          : this.gameObject.getUiName();
      }
      create3DObject() {
        let t = this.get3DObject();
        if (!t) {
          ((t = new THREE.Object3D() as BuildingRoot),
            (t.name = "building_" + this.type),
            (t.userData.id = this.gameObject.id),
            (this.target = t),
            (t.matrixAutoUpdate = !1),
            (this.withPosition.matrixUpdate = !0),
            this.withPosition.applyTo(this));
          var e = this.gameObject.rules.alphaImage;
          if (e) {
            var i = this.imageFinder.tryFind(e, !1);
            if (i) {
              let e = new o.AlphaRenderable(
                i,
                this.camera,
                new THREE.Vector2(0, (g.Coords.ISO_TILE_SIZE + 1) / 2),
              );
              (e.create3DObject(), t.add(e.get3DObject()!));
              this.alphaRenderable = e;
            } else
              console.warn(
                `<${this.objectRules.name}>: Alpha image "${e}" not found`,
              );
          }
          (this.objectRules.lightIntensity &&
            (this.createLamp(t), this.objectRules.isLightpost)) ||
            (this.createObjects(t),
            this.updateIntersectTarget(),
            this.pipOverlay &&
              (this.pipOverlay.create3DObject(),
              t.add(this.pipOverlay.get3DObject())),
            this.updateImage(
              this.computeDamageType(this.gameObject.healthTrait.health),
            ),
            this.mainObj?.setExtraLight(this.shpExtraLight),
            [...this.animObjects.values()].forEach((e) => {
              e.forEach((e) => {
                const animation = this.animations.get(e);
                if (!animation)
                  throw new Error("Missing animation for building anim object");
                animation.props.getArt().has("UseNormalLight") ||
                  e.setExtraLight(this.shpExtraLight);
              });
            }),
            this.bib?.setExtraLight(this.shpExtraLight),
            this.turretBuilders?.forEach((e) => {
              e instanceof d.ShpBuilder
                ? e.setExtraLight(this.shpExtraLight)
                : e.setExtraLight(this.vxlExtraLight);
            }));
        }
      }
      createLamp(target: BuildingRoot) {
        const rules = this.objectRules;
        let red = rules.lightRedTint;
        let green = rules.lightGreenTint;
        let blue = rules.lightBlueTint;
        const minTint = Math.abs(Math.min(red, green, blue, 0));
        if (0 < minTint) {
          red += minTint;
          green += minTint;
          blue += minTint;
        }
        let adjustedRed = (1 + red) * (1 + Math.abs(rules.lightIntensity)) - 1;
        let adjustedGreen =
          (1 + green) * (1 + Math.abs(rules.lightIntensity)) - 1;
        let adjustedBlue =
          (1 + blue) * (1 + Math.abs(rules.lightIntensity)) - 1;
        const maxTint = Math.max(adjustedRed, adjustedGreen, adjustedBlue);
        if (1 < maxTint) {
          adjustedRed /= maxTint;
          adjustedGreen /= maxTint;
          adjustedBlue /= maxTint;
        }
        const color = new THREE.Color(
          adjustedRed,
          adjustedGreen,
          adjustedBlue,
        ).multiplyScalar(0.9);
        const colorHex = color.getHexString();
        let texture = L.lampTextures.get(colorHex);
        if (!texture) {
          texture = this.createLampTexture(colorHex);
          L.lampTextures.set(colorHex, texture);
        }
        const material = new THREE.MeshBasicMaterial({
          map: texture,
          depthTest: !1,
          depthWrite: !1,
          transparent: !0,
          blending: THREE.CustomBlending,
          blendEquation:
            0 < rules.lightIntensity
              ? THREE.AddEquation
              : THREE.ReverseSubtractEquation,
          blendSrc: THREE.DstColorFactor,
          blendDst: THREE.OneFactor,
        });
        const visibility = rules.lightVisibility;
        const geometry = new THREE.PlaneBufferGeometry(
          2 * visibility,
          2 * visibility,
        );
        const lamp = new THREE.Mesh(geometry, material) as ThreeMeshLike & {
          rotation: ThreeEulerLike;
          renderOrder: number;
        };
        this.lampMesh = lamp;
        ((lamp.rotation.x = -Math.PI / 2),
          (lamp.renderOrder = 999995),
          (lamp.matrixAutoUpdate = !1),
          lamp.updateMatrix(),
          target.add(lamp));
      }
      createLampTexture(e: string): ThreeTextureLike {
        let t = document.createElement("canvas");
        t.width = t.height = 32;
        let i = t.getContext("2d");
        if (!i) throw new Error("Could not create lamp texture canvas context");
        ((i.fillStyle = "black"), i.fillRect(0, 0, 32, 32));
        let r = i.createRadialGradient(16, 16, 0, 16, 16, 16);
        (r.addColorStop(0, "#" + e),
          r.addColorStop(1, "black"),
          i.arc(16, 16, 16, 0, 2 * Math.PI),
          (i.fillStyle = r),
          i.fill());
        let s = new THREE.Texture(t);
        return ((s.needsUpdate = !0), s);
      }
      get onPositionUpdate() {
        return this.withPosition.onPositionUpdate;
      }
      setPosition(position: ThreeVector3Like) {
        const foundationCenterOffset =
          this.gameObject.getFoundationCenterOffset();
        this.withPosition.setPosition(
          position.x - foundationCenterOffset.x,
          position.y,
          position.z - foundationCenterOffset.y,
        );
      }
      getPosition() {
        return this.withPosition.getPosition();
      }
      registerPlugin(plugin: import('./plugin/EntityPluginTypes').RenderableEntityPlugin) {
        this.plugins.push(plugin as BuildingPlugin);
      }
      highlight() {
        this.plugins.some((e) => e.shouldDisableHighlight?.()) ||
          this.highlightAnimRunner.animate(2);
      }
      update(time: number) {
        if (!this.objectRules.isLightpost) {
          if (
            !this.gameObject.isDestroyed &&
            undefined === this.currentAnimType
          )
            this.setAnimation(this.initialAnimType, time);
          this.plugins.forEach((plugin) => plugin.update(time));
          this.pipOverlay?.update(time);
          const hasC4Charge = this.gameObject.c4ChargeTrait?.hasCharge();
          !this.gameObject.isDestroyed &&
            this.lastHasC4Charge !== hasC4Charge &&
            hasC4Charge &&
            ((this.lastHasC4Charge = hasC4Charge), this.highlight());
          const highlightUpdating = this.highlightAnimRunner.shouldUpdate();
          const invulnerable = this.gameObject.invulnerableTrait.isActive();
          const shieldScale = this.gameObject.invulnerableTrait.getForceShieldTintScale?.();
          const shieldColorWord = shieldScale === undefined ? 0 : this.rules.audioVisual.forceShieldColorWord ?? 0;
          const designator = this.gameObject.airstrikeDesignator;
          const airstrikeScale = getAirstrikeTintScale(designator, this.getCurrentTick());
          const airstrikeColorWord = designator ? this.rules.audioVisual.laserTargetColorWord ?? 0 : 0;
          const tintColorWord = shieldColorWord | airstrikeColorWord;
          const tintChanged = tintColorWord !== this.lastTintColorWord;
          if (tintChanged) {
            this.lastTintColorWord = tintColorWord;
            this.mainObj?.setColorAddWord(tintColorWord);
            this.bib?.setColorAddWord(tintColorWord);
            this.animObjects.forEach((renderables) => {
              renderables.forEach((renderable) => renderable.setColorAddWord(tintColorWord));
            });
          }
          const invulnerabilityChanged = invulnerable !== this.lastInvulnerable;
          this.lastInvulnerable = invulnerable;
          if (invulnerable && invulnerabilityChanged)
            this.invulnAnimRunner.animate();
          if (this.invulnAnimRunner.shouldUpdate())
            this.invulnAnimRunner.tick(time);
          if (highlightUpdating || invulnerabilityChanged || invulnerable || airstrikeScale !== undefined || tintChanged) {
            if (highlightUpdating) this.highlightAnimRunner.tick(time);
            const invulnerableExtraLight = invulnerable
              ? this.invulnAnimRunner.getValue()
              : 0;
            const highlightLight = highlightUpdating ? this.highlightAnimRunner.getValue() : 0;
            const baseExtraLight = shieldScale === undefined
              ? highlightLight || invulnerableExtraLight
              : Math.min(2, (1 + highlightLight) * shieldScale) - 1;
            const extraLight = airstrikeScale === undefined ? baseExtraLight : Math.min(2, (1 + baseExtraLight) * airstrikeScale) - 1;
            const ambientIntensity = this.lighting.getAmbientIntensity();
            x.ExtraLightHelper.multiplyVxl(
              this.vxlExtraLight,
              this.baseVxlExtraLight,
              ambientIntensity,
              extraLight,
            );
            x.ExtraLightHelper.multiplyShp(
              this.shpExtraLight,
              this.baseShpExtraLight,
              extraLight,
            );
          }
          const warpedOut = this.gameObject.warpedOutTrait.isActive();
          if (warpedOut !== this.lastWarpedOut) {
            const opacity = (this.lastWarpedOut = warpedOut) ? 0.5 : 1;
            for (const renderable of [
              this.mainObj,
              this.bib,
              ...[...this.animObjects.values()].flat(),
            ])
              renderable?.setOpacity(opacity);
            this.turretBuilders?.forEach((builder) =>
              builder.setOpacity(opacity),
            );
            this.placeholderObj?.setOpacity(opacity);
          }
          if (!this.gameObject.isDestroyed) {
            const ownerColor = this.gameObject.owner.color;
            if (this.lastOwnerColor !== ownerColor) {
              this.palette.remap(ownerColor);
              (this.mainObj?.setPalette(this.palette),
                [...this.animObjects.values()].forEach((renderables) => {
                  renderables.forEach((renderable) =>
                    renderable.setPalette(this.palette),
                  );
                }));
              this.bib?.setPalette(this.palette);
              this.turretBuilders?.forEach((builder) =>
                builder.setPalette(this.palette),
              );
              this.placeholderObj?.setPalette(this.palette);
              this.lastOwnerColor = ownerColor;
            }
          }
          if (
            !this.gameObject.isDestroyed &&
            j.has(this.currentAnimType) &&
            this.hasObjectWithStoppedAnimation(this.currentAnimType)
          )
            this.setAnimation(j.get(this.currentAnimType)!, time);
          if (
            !this.gameObject.isDestroyed &&
            this.gameObject.buildStatus === m.BuildStatus.BuildDown &&
            this.currentAnimType !== M.AnimationType.UNBUILD
          )
            this.setAnimation(M.AnimationType.UNBUILD, time);
          const attackState = this.gameObject.attackTrait?.attackState;
          if (
            (undefined === this.lastAttackState ||
              (this.lastAttackState !== attackState &&
                !this.gameObject.isDestroyed)) &&
            ((this.lastAttackState = attackState),
            !this.gameObject.isDestroyed &&
              this.hasAnimation(M.AnimationType.SPECIAL_SHOOT) &&
              (attackState === w.AttackState.FireUp
                ? this.setAnimation(M.AnimationType.SPECIAL_SHOOT, time)
                : this.currentAnimType === M.AnimationType.SPECIAL_SHOOT &&
                  this.setAnimation(M.AnimationType.IDLE, time)),
            attackState === w.AttackState.JustFired &&
              !(isYuriEngine() && this.gameObject.garrisonTrait?.canYuriOccupyFire?.()) &&
              this.objectArt.muzzleFlash)
          ) {
            const muzzleFlashAnim = this.createMuzzleFlashAnim(
              this.spriteOffset,
              this.renderableManager!,
            );
            muzzleFlashAnim &&
              (muzzleFlashAnim.create3DObject(),
              this.spriteWrap.add(muzzleFlashAnim.get3DObject()),
              (this.muzzleAnims = this.muzzleAnims || []),
              this.muzzleAnims.push(muzzleFlashAnim));
          }
          const factoryTrait = this.gameObject.factoryTrait;
          if (factoryTrait) {
            const factoryStatus = factoryTrait.status;
            if (
              this.lastFactoryStatus !== factoryStatus &&
              !this.gameObject.isDestroyed
            ) {
              const previousFactoryStatus = this.lastFactoryStatus;
              if (
                ((this.lastFactoryStatus = factoryStatus),
                undefined !== previousFactoryStatus)
              ) {
                let factoryAnimationType: number | undefined;
                let resetFactoryAnimation = false;
                if (
                  [
                    S.FactoryType.BuildingType,
                    S.FactoryType.NavalUnitType,
                  ].includes(factoryTrait.type)
                )
                  factoryAnimationType = M.AnimationType.PRODUCTION;
                else if (factoryTrait.type === S.FactoryType.UnitType) {
                  factoryAnimationType = factoryTrait.deliveringUnit?.rules
                    .consideredAircraft
                    ? M.AnimationType.FACTORY_ROOF_DEPLOYING
                    : M.AnimationType.FACTORY_DEPLOYING;
                  resetFactoryAnimation = true;
                }
                if (
                  factoryAnimationType &&
                  this.hasAnimation(factoryAnimationType)
                ) {
                  if (factoryStatus === E.FactoryStatus.Delivering)
                    this.setAnimation(factoryAnimationType, time);
                  else if (resetFactoryAnimation)
                    this.setAnimation(M.AnimationType.IDLE, time);
                }
              }
            }
          }
          const repairStatus = this.gameObject.unitRepairTrait?.status;
          if (
            this.lastRepairStatus !== repairStatus &&
            !this.gameObject.isDestroyed
          ) {
            const previousRepairStatus = this.lastRepairStatus;
            this.lastRepairStatus = repairStatus;
            if (this.hasAnimation(M.AnimationType.SPECIAL_REPAIR_START)) {
              if (repairStatus === C.RepairStatus.Repairing) {
                if (
                  (this.currentAnimType !==
                    M.AnimationType.SPECIAL_REPAIR_LOOP &&
                    this.currentAnimType !==
                      M.AnimationType.SPECIAL_REPAIR_END) ||
                  previousRepairStatus !== C.RepairStatus.Idle
                )
                  this.setAnimation(M.AnimationType.SPECIAL_REPAIR_START, time);
                else this.repairStartRequested = true;
                this.repairStopRequested = false;
              } else {
                if (
                  this.currentAnimType === M.AnimationType.SPECIAL_REPAIR_START
                )
                  this.repairStopRequested = true;
                else this.endCurrentAnimation();
                this.repairStartRequested = false;
              }
            }
          }
          const superWeapon = this.gameObject.superWeaponTrait?.getSuperWeapon(
            this.gameObject,
          );
          if (
            superWeapon &&
            this.hasAnimation(M.AnimationType.SUPER_CHARGE_START) &&
            !this.gameObject.isDestroyed
          ) {
            const superWeaponAlmostCharged =
              superWeapon.getTimerSeconds() <=
              60 * this.objectRules.chargedAnimTime;
            if (
              superWeaponAlmostCharged !== this.lastSuperWeaponAlmostCharged
            ) {
              this.lastSuperWeaponAlmostCharged = superWeaponAlmostCharged;
              if (superWeaponAlmostCharged)
                this.setAnimation(M.AnimationType.SUPER_CHARGE_START, time);
              else this.endCurrentAnimation();
            }
          }
          if (
            this.repairStopRequested &&
            this.currentAnimType === M.AnimationType.SPECIAL_REPAIR_LOOP
          ) {
            this.endCurrentAnimation();
            this.repairStopRequested = false;
          }
          if (
            this.repairStartRequested &&
            this.currentAnimType === M.AnimationType.IDLE
          ) {
            this.setAnimation(M.AnimationType.SPECIAL_REPAIR_START, time);
            this.repairStartRequested = false;
          }
          this.updateTankBunkerWalls(time);
          this.updateGrindingAnimation(time);
          if (this.objectRules.infantryAbsorb) {
            const absorbCount = this.gameObject.transportTrait?.units.length ?? 0;
            if (absorbCount !== this.lastAbsorbPassengerCount) {
              this.lastAbsorbPassengerCount = absorbCount;
              if (this.currentAnimType === M.AnimationType.IDLE)
                this.setActiveAnimationVisible();
            }
          }
          if (this.muzzleAnims) this.updateMuzzleAnims(time);
          if (!warpedOut) {
            this.animations.forEach((animation, renderable) => {
              switch (animation.getState()) {
                case f.AnimationState.STOPPED:
                  return;
                case f.AnimationState.DELAYED:
                  (animation.update(time),
                    (renderable.get3DObject()!.visible =
                      animation.getState() !== f.AnimationState.DELAYED));
                  break;
                case f.AnimationState.NOT_STARTED:
                  animation.start(time);
                case f.AnimationState.RUNNING:
                default:
                  animation.update(time);
              }
              renderable.setFrame(animation.getCurrentFrame());
            });
            this.animObjects.forEach((renderables, animationType) => {
              const animationData = this.animArtProps.getByType(animationType);
              renderables.forEach((renderable, index) => {
                const data = animationData[index]!;
                const animation = this.animations.get(renderable)!;
                const translucent = data.translucent;
                const translucency = data.translucency;
                if (translucent || 0 < translucency!) {
                  const opacity = translucent
                    ? 1 -
                      animation.getCurrentFrame() /
                        (animation.props.end - animation.props.start)
                    : 1 - translucency!;
                  renderable.setOpacity(opacity);
                }
              });
            });
          }
          this.toggleRangeCircleVisibility(
            (this.gameObject.showWeaponRange ||
              (this.selectionModel.isSelected() &&
                -1 !== this.gameObject.rules.techLevel)) &&
              !warpedOut,
          );
          const wallChanged =
            this.gameObject.wallTrait?.wallType !== this.lastWallType;
          const occupancyChanged =
            undefined === this.lastOccupiedState ||
            this.lastOccupiedState !==
              !!this.gameObject.garrisonTrait?.isOccupied();
          const healthChanged =
            undefined === this.lastHealth ||
            this.lastHealth !== this.gameObject.healthTrait.health;
          const gateChanged = this.gameObject.gateTrait?.stage !== this.lastGateStage;
          if (wallChanged || occupancyChanged || healthChanged || gateChanged) {
            const damageType = this.computeDamageType(
              this.gameObject.healthTrait.health,
            );
            const damageFrameChanged =
              healthChanged &&
              damageType !== this.computeDamageType(this.lastHealth);
            this.lastOccupiedState =
              !!this.gameObject.garrisonTrait?.isOccupied();
            this.lastHealth = this.gameObject.healthTrait.health;
            this.lastWallType = this.gameObject.wallTrait?.wallType;
            this.lastGateStage = this.gameObject.gateTrait?.stage;
            if (wallChanged || occupancyChanged || damageFrameChanged || gateChanged)
              this.updateImage(damageType);
            if (
              damageFrameChanged &&
              damageType === p.DamageType.DESTROYED &&
              this.objectRules.explosion.length
            )
              this.createExplosionAnims(this.renderableManager!);
          }
          if (this.gameObject.turretTrait) {
            const turretFacing = this.gameObject.turretTrait.facing;
            if (turretFacing !== this.lastTurretFacing) {
              this.lastTurretFacing = turretFacing;
              this.turretRot.rotation.y = THREE.Math.degToRad(turretFacing);
              this.turretRot.updateMatrix();
            }
            const turretRotating =
              this.gameObject.turretTrait.isRotating() && !warpedOut;
            if (this.lastTurretRotating !== turretRotating) {
              this.lastTurretRotating = turretRotating;
              const turretRotateSound = this.objectRules.turretRotateSound;
              if (turretRotateSound) {
                if (turretRotating && !this.gameObject.isDestroyed)
                  this.turretRotateSound = this.worldSound?.playEffect(
                    turretRotateSound,
                    this.gameObject,
                    this.gameObject.owner,
                  );
                else this.turretRotateSound?.stop();
              }
            }
          }
          if (this.gameObject.poweredTrait) {
            if (this.gameObject.isDestroyed) {
              if (this.poweredSound) {
                this.poweredSound.stop();
                this.poweredSound = undefined;
              }
            } else {
              const powered =
                this.gameObject.poweredTrait.isPoweredOn() && !warpedOut;
              if (powered !== this.lastPowered) {
                this.setPowered(powered);
                this.lastPowered = powered;
                this.poweredSound?.stop();
                const poweredSound = powered
                  ? this.gameObject.rules.workingSound
                  : this.gameObject.rules.notWorkingSound;
                if (poweredSound && !warpedOut)
                  this.poweredSound = this.worldSound?.playEffect(
                    poweredSound,
                    this.gameObject,
                    this.gameObject.owner,
                    0.25,
                  );
              }
            }
          }
        }
      }
      createExplosionAnims(renderableManager: BuildingRenderableManager) {
        const foundation = this.objectArt.foundation;
        const explosionNames = this.objectRules.explosion;
        for (let x = 0; x < foundation.width; x++)
          for (let y = 0; y < foundation.height; y++) {
            const explosionName =
              explosionNames[u.getRandomInt(0, explosionNames.length - 1)]!;
            renderableManager.createTransientAnim(explosionName, (anim) => {
              anim.setPosition(
                g.Coords.tile3dToWorld(x, y, 0).add(
                  this.withPosition.getPosition(),
                ),
              );
            });
          }
      }
      updateMuzzleAnims(time: number) {
        const muzzleAnims = this.muzzleAnims!;
        const completed: BuildingAnimRenderable[] = [];
        muzzleAnims.forEach((anim) => {
          anim.update(time);
          if (anim.isAnimFinished()) {
            this.spriteWrap.remove(anim.get3DObject());
            anim.dispose();
            completed.push(anim);
          }
        });
        completed.forEach((anim) =>
          muzzleAnims.splice(muzzleAnims.indexOf(anim), 1),
        );
      }
      getNormalizedAnimType(type: number): [number, number] {
        return l.get(type) ?? [type, 0];
      }
      hasObjectWithStoppedAnimation(type: number) {
        const [normalizedType, animationIndex] =
          this.getNormalizedAnimType(type);
        const renderables = this.animObjects.get(normalizedType);
        if (renderables) {
          const animation = this.animations.get(renderables[animationIndex]!);
          if (!animation)
            throw new Error(
              `Missing animation for type '${M.AnimationType[type]}'`,
            );
          if (animation.getState() === f.AnimationState.STOPPED) return true;
        }
        return false;
      }
      computeDamageType(health: number | undefined) {
        if (!health) return p.DamageType.DESTROYED;
        let damageType =
          health > 100 * this.rules.audioVisual.conditionYellow
            ? p.DamageType.NORMAL
            : health > 100 * this.rules.audioVisual.conditionRed
              ? p.DamageType.CONDITION_YELLOW
              : p.DamageType.CONDITION_RED;
        if (
          (damageType && this.objectRules.canBeOccupied) ||
          damageType === p.DamageType.CONDITION_RED
        )
          damageType -= 1;
        return damageType;
      }
      updateImage(damageType: number) {
        const destroyed = damageType === p.DamageType.DESTROYED;
        const occupied = !!this.gameObject.garrisonTrait?.isOccupied();
        if (destroyed) {
          if (this.objectRules.leaveRubble && this.rubbleObj)
            this.rubbleObj.get3DObject()!.visible = true;
          if (this.mainObj) this.mainObj.get3DObject()!.visible = false;
        } else if (this.gameObject.wallTrait)
          this.updateWallImage(this.gameObject.wallTrait.wallType, damageType);
        else
          this.updateMainObjFrame(
            occupied,
            damageType,
          );
        if (this.bib) {
          if (destroyed) this.bib.get3DObject()!.visible = false;
          this.bib.setFrame(damageType !== p.DamageType.NORMAL ? 1 : 0);
        }
        if (this.turret && destroyed) this.turret.visible = false;
        this.animObjects.forEach((renderables, animationType) => {
          renderables.forEach((renderable, index) => {
            if (
              animationType === M.AnimationType.BUILDUP ||
              animationType === M.AnimationType.UNBUILD
            )
              return;
            if (destroyed)
              renderables.forEach(
                (object) => (object.get3DObject()!.visible = false),
              );
            const animation = this.animations.get(renderable)!;
            const data = this.animArtProps.getByType(animationType)[index]!;
            const damaged = damageType !== p.DamageType.NORMAL;
            if (occupied && data.garrisonedArt) {
              animation.props.setArt(data.garrisonedArt);
              animation.rewind();
            } else if (!damaged || data.damagedArt) {
              animation.props.setArt(damaged ? data.damagedArt! : data.art);
              animation.rewind();
            } else
              console.warn(
                `<${this.gameObject.name}>: Missing damaged anim ${M.AnimationType[animationType]},` +
                  index,
              );
          });
        });
        const fireVisible = damageType !== p.DamageType.NORMAL && !destroyed;
        this.fireObjects!.forEach((fireObject) => {
          fireObject.get3DObject()!.visible = fireVisible;
          const animation = this.animations.get(fireObject)!;
          animation.rewind();
          const startSound = animation.props.getArt().getString("StartSound");
          if (startSound)
            this.handleSoundChange(startSound, fireObject, fireVisible, 0.15);
        });
      }
      updateMainObjFrame(occupied: boolean, damageType: number) {
        let frame = this.gameObject.gateTrait
          ? this.gameObject.gateTrait.getFrame(damageType !== p.DamageType.NORMAL)
          : occupied ? 2 : damageType;
        if (this.mainShpFile && this.mainObj) {
          const frameCount = this.shpFrameInfos.get(
            this.mainShpFile,
          )!.frameCount;
          if (frame >= frameCount) {
            console.warn(
              `Building ${this.objectRules.name} has damage frame ` +
                frame +
                ` (occupied=${occupied}, damageType=${p.DamageType[damageType]}) out of bounds`,
            );
            frame = p.DamageType.NORMAL;
          }
          this.mainObj.setFrame(frame);
        }
      }
      updateWallImage(wallType: number, damageType: number) {
        if (this.mainObj && this.mainShpFile) {
          const facings =
            this.shpFrameInfos.get(this.mainShpFile)!.frameCount <
            r.wallTypes.length
              ? 1
              : r.wallTypes.length;
          if (facings - 1 < wallType) {
            wallType = facings - 1;
            console.warn(
              `Building ${this.objectRules.name} is a wall but has fewer frames than facings.`,
            );
          }
          this.mainObj.setFrame(wallType + damageType * facings);
        }
      }
      createObjects(target: BuildingRoot) {
        this.lastTintColorWord = 0;
        const foundation = this.objectArt.foundation;
        if (this.debugFrame.value)
          target.add(
            v.DebugUtils.createWireframe(foundation, this.objectArt.height),
          );
        const spriteTranslation = new b.MapSpriteTranslation(
          foundation.width,
          foundation.height,
        );
        const { spriteOffset, anchorPointWorld } = spriteTranslation.compute();
        const spriteAnchorOffset = (this.spriteOffset =
          this.computeSpriteAnchorOffset(spriteOffset));
        const spriteWrap = (this.spriteWrap =
          new THREE.Object3D() as BuildingRoot);
        spriteWrap.matrixAutoUpdate = false;
        let objectTarget = spriteWrap;
        const objectOffset: Point2 = { ...spriteAnchorOffset };
        let zShapeFix = false;
        const zShapePointMove = this.objectArt.zShapePointMove;
        if (
          (this.objectRules.refinery || this.objectRules.nukeSilo) &&
          zShapePointMove.length
        ) {
          objectTarget = new THREE.Object3D() as BuildingRoot;
          objectTarget.matrixAutoUpdate = false;
          spriteWrap.add(objectTarget);
          zShapeFix = true;
          const zShapeOffset = {
            x: -zShapePointMove[0]! / g.Coords.ISO_TILE_SIZE,
            y: -zShapePointMove[1]! / g.Coords.ISO_TILE_SIZE,
          };
          const zShapeTranslation = new b.MapSpriteTranslation(
            zShapeOffset.x,
            zShapeOffset.y,
          );
          const {
            spriteOffset: zShapeSpriteOffset,
            anchorPointWorld: zShapeAnchorPoint,
          } = zShapeTranslation.compute();
          objectTarget.position.x = zShapeAnchorPoint.x;
          objectTarget.position.z = zShapeAnchorPoint.y;
          objectTarget.updateMatrix();
          objectOffset.x += zShapeSpriteOffset.x;
          objectOffset.y += zShapeSpriteOffset.y;
        }
        if (this.mainShpFile) {
          const mainObject = (this.mainObj = this.createMainObject(
            this.mainShpFile,
            objectOffset,
            zShapeFix,
          ));
          // NATBNK pit owns material/renderOrder (no shared SHP batch).
          if (this.objectRules.bunker) mainObject.setBatched(false);
          mainObject.create3DObject();
          const mainObject3D = mainObject.get3DObject()!;
          objectTarget.add(mainObject3D);
          if (mainObject.getFlat()) {
            // Generic Flat floors pull +1 tile toward camera so ground doesn't
            // z-fight. VXL hulls use transparent materials, so an opaque pit
            // writes depth first and the tank fails the depth test. Put the
            // pit in the transparent pass with painter order:
            // floor(1) < back(2) < tank(3) < front(4).
            const flatTowardCamera = this.objectRules.bunker ? -2 : 1;
            A.MathUtils.translateTowardsCamera(
              mainObject3D,
              this.camera,
              flatTowardCamera * g.Coords.ISO_WORLD_SCALE,
            );
            mainObject3D.updateMatrix();
            if (this.objectRules.bunker) {
              setBunkerMeshRenderOrder(mainObject3D, BUNKER_FLOOR_RENDER_ORDER);
            }
          }
        } else {
          const placeholder = (this.placeholderObj = new O.DebugRenderable(
            foundation,
            this.objectArt.height,
            this.palette,
          ));
          placeholder.setBatched(this.useSpriteBatching);
          if (this.useSpriteBatching)
            placeholder.setBatchPalettes(this.paletteRemaps);
          placeholder.create3DObject();
          target.add(placeholder.get3DObject()!);
        }
        if (this.objectRules.leaveRubble) {
          const rubbleObject = (this.rubbleObj =
            this.createRubbleObject(spriteAnchorOffset));
          if (rubbleObject) {
            rubbleObject.setExtraLight(this.shpExtraLight);
            rubbleObject.create3DObject();
            rubbleObject.get3DObject()!.visible = false;
            spriteWrap.add(rubbleObject.get3DObject()!);
          }
        }
        this.createAnimObjects(objectOffset, zShapeFix).forEach((object) =>
          objectTarget.add(object),
        );
        this.fireObjects = this.createFireObjects(spriteAnchorOffset);
        this.fireObjects.forEach((fireObject) =>
          spriteWrap.add(fireObject.get3DObject()!),
        );
        if (this.objectRules.turret) {
          const { turret, turretRot } = this.createTurretObject(
            spriteAnchorOffset,
            anchorPointWorld,
          );
          this.turret = turret;
          this.turretRot = turretRot;
          spriteWrap.add(turret);
        }
        if (this.bibShpFile) {
          const bib = (this.bib = this.createBibObject(
            this.bibShpFile,
            spriteAnchorOffset,
          ));
          bib.create3DObject();
          const bibObject = bib.get3DObject()!;
          A.MathUtils.translateTowardsCamera(
            bibObject,
            this.camera,
            -1,
          );
          bibObject.updateMatrix();
          spriteWrap.add(bibObject);
        }
        if (
          this.gameObject.primaryWeapon ||
          this.objectRules.hasRadialIndicator
        ) {
          const range =
            this.gameObject.psychicDetectorTrait?.radiusTiles ??
            this.gameObject.gapGeneratorTrait?.radiusTiles ??
            this.gameObject.primaryWeapon?.range;
          if (range) {
            const rangeCircle = (this.rangeCircle =
              this.createRangeCircle(range));
            const rangeCircleWrapper = (this.rangeCircleWrapper =
              new THREE.Object3D() as BuildingRoot);
            rangeCircleWrapper.matrixAutoUpdate = false;
            rangeCircleWrapper.position.x = anchorPointWorld.x / 2;
            rangeCircleWrapper.position.z = anchorPointWorld.y / 2;
            rangeCircleWrapper.updateMatrix();
            rangeCircleWrapper.visible = false;
            rangeCircleWrapper.add(rangeCircle);
            target.add(rangeCircleWrapper);
          }
        }
        spriteWrap.position.x = anchorPointWorld.x;
        spriteWrap.position.z = anchorPointWorld.y;
        spriteWrap.updateMatrix();
        target.add(spriteWrap);
      }
      computeSpriteAnchorOffset(e: Pick<ThreeVector2Like, "x" | "y">): Point2 {
        const drawOffset = this.objectArt.getDrawOffset();
        return {
          x: e.x + drawOffset.x,
          y: e.y + drawOffset.y,
        };
      }
      createMainObject(
        file: ShpRenderSource,
        offset: Point2,
        zShapeFix = false,
      ): BuildingShpRenderable {
        // Art Flat=yes (NATBNK pit) must be a ground decal. An upright body
        // billboard covers the docked tank. Turreted buildings keep the old
        // flat-body + voxel-turret split, except the Allied outpost.
        const isFlat =
          this.objectArt.flat ||
          (this.objectRules.turret && "CAOUTP" !== this.objectRules.name);
        const renderable = T.ShpRenderable.factory(
          this.aggregatedImageData.file,
          this.palette,
          this.camera,
          offset,
          this.objectArt.hasShadow,
          0,
          !isFlat,
          0,
          zShapeFix,
        );
        if (this.worldShpFrameResidency) renderable.setWorldFrameResidency(this.worldShpFrameResidency);
        renderable.setSize(file);
        renderable.setFrameOffset(
          this.aggregatedImageData.imageIndexes.get(file)!,
        );
        renderable.setBatched(this.useSpriteBatching);
        if (this.useSpriteBatching)
          renderable.setBatchPalettes(this.paletteRemaps);
        renderable.setFlat(isFlat);
        return renderable;
      }
      createRubbleObject(offset: Point2): BuildingShpRenderable | undefined {
        const mainShpFile = this.mainShpFile;
        if (mainShpFile) {
          const renderable = T.ShpRenderable.factory(
            this.aggregatedImageData.file,
            this.isoPalette,
            this.camera,
            offset,
            this.objectArt.hasShadow,
          );
          if (this.worldShpFrameResidency) renderable.setWorldFrameResidency(this.worldShpFrameResidency);
          renderable.setSize(mainShpFile);
          if (!(this.shpFrameInfos.get(mainShpFile)!.frameCount < 4)) {
            renderable.setFrameOffset(
              this.aggregatedImageData.imageIndexes.get(mainShpFile)!,
            );
            renderable.setBatched(this.useSpriteBatching);
            if (this.useSpriteBatching)
              renderable.setBatchPalettes([this.isoPalette]);
            renderable.setFlat(true);
            renderable.setFrame(3);
            return renderable;
          }
          console.warn(
            `Building image ${this.objectArt.imageName} has no rubble frame (missing 4th frame)`,
          );
        }
      }
      createAnimObjects(
        offset: Point2,
        zShapeFix: boolean,
      ): ThreeObject3DLike[] {
        const objects: ThreeObject3DLike[] = [];
        this.animArtProps.getAll().forEach((animationData, animationType) => {
          const renderables: BuildingShpRenderable[] = [];
          let frameOffset = 1;
          for (const data of animationData) {
            const file = this.animShpFiles.get(data);
            if (file) {
              const renderable = this.createAnimObject(
                data,
                file,
                offset,
                frameOffset++,
                zShapeFix,
              );
              if (renderable) {
                objects.push(renderable.get3DObject()!);
                renderables.push(renderable);
              }
            }
          }
          this.animObjects.set(animationType, renderables);
        });
        return objects;
      }
      createFireObjects(offset: Point2): BuildingShpRenderable[] {
        const objects: BuildingShpRenderable[] = [];
        let index = 0;
        for (;;) {
          const fireOffset = this.objectArt.art.getString(
            "DamageFireOffset" + index++,
          );
          if (!fireOffset) break;
          const fireNames = this.rules.audioVisual.fireNames;
          const fireName = fireNames[u.getRandomInt(0, fireNames.length - 1)]!;
          let file: ShpRenderSource;
          try {
            file = (this.worldShpFrameResidency ? this.worldShpFrameResidency.getImageFinder() : this.imageFinder).find(
              fireName,
              this.objectArt.useTheaterExtension,
            );
          } catch (e) {
            if (e instanceof P.ImageFinder.MissingImageError) {
              console.warn(e.message);
              continue;
            }
            throw e;
          }
          const coordinates = fireOffset
            .split(/\.|,/)
            .filter((coordinate) => "" !== coordinate);
          const x = parseInt(coordinates[0]!, 10);
          const offsetY = parseInt(coordinates[1]!, 10);
          const builder = new d.ShpBuilder(
            file,
            this.animPalette,
            this.camera,
            g.Coords.ISO_WORLD_SCALE,
            true,
            3,
          );
          if (this.worldShpFrameResidency) builder.setWorldFrameResidency(this.worldShpFrameResidency);
          builder.setOffset({
            x: offset.x + x,
            y: offset.y + offsetY,
          });
          const renderable = new T.ShpRenderable(builder);
          renderable.setBatched(this.useSpriteBatching);
          if (this.useSpriteBatching)
            renderable.setBatchPalettes([this.animPalette]);
          renderable.create3DObject();
          renderable.get3DObject()!.visible = false;
          const animationArt = this.art.getAnimation(fireName);
          const animationProps = new y.AnimProps(animationArt.art, file);
          this.animations.set(
            renderable,
            new f.Animation(
              animationProps,
              this.gameSpeed,
            ) as BuildingAnimation,
          );
          objects.push(renderable);
        }
        return objects;
      }
      createMuzzleFlashAnim(
        offset: Point2,
        renderableManager: BuildingRenderableManager,
      ) {
        if (!this.objectArt.muzzleFlash?.length) return;
        const muzzleFlash =
          this.objectArt.muzzleFlash[
            u.getRandomInt(0, this.objectArt.muzzleFlash.length - 1)
          ]!;
        const weapon =
          this.gameObject.owner.country?.side === a.SideType.GDI
            ? this.gameObject.primaryWeapon
            : this.gameObject.secondaryWeapon;
        const animationNames = weapon?.rules.anim;
        if (!animationNames?.length) return;
        const animationName =
          animationNames[u.getRandomInt(0, animationNames.length - 1)]!;
        const extraOffset = {
          x: offset.x + muzzleFlash.x,
          y: offset.y + muzzleFlash.y,
        };
        return renderableManager.createAnim(
          animationName,
          (anim) => {
            anim.extraOffset = extraOffset;
          },
          true,
        );
      }
      createAnimObject(
        data: BuildingAnimationData,
        file: ShpRenderSource,
        offset: Point2,
        frameOffset: number,
        zShapeFix: boolean,
      ): BuildingShpRenderable {
        const animationProps = new y.AnimProps(data.art, file);
        if (
          data.type === M.AnimationType.BUILDUP ||
          data.type === M.AnimationType.UNBUILD
        ) {
          const frameCount = animationProps.shadow
            ? file.numImages / 2
            : file.numImages;
          animationProps.rate =
            frameCount / (60 * this.rules.general.buildupTime);
        }
        const animationOffset = {
          x: offset.x + data.offset.x,
          y: offset.y + data.offset.y,
        };
        // ShpRenderable.factory(…, withShadow, shadowHeightTileAdjust, depth, depthOffset, zShapeFix).
        // Default ZAdjust matches Anim.ts: negative ZAdjust → toward camera
        // (ProductionAnim / IdleAnim / ActiveAnimTwo all use negative values).
        // NATBNK SpecialAnim walls invert that contract on purpose:
        //   SpecialAnim  YSort=750 ZAdjust=+10 = front rim over the tank
        //   SpecialAnimTwo           ZAdjust=-10 = back wall behind the tank
        // YSort only feeds depthOffset (billboard Z). Physically sliding by
        // YSort=750 buries the docked hull under the front rim.
        const bunkerWall =
          !!this.objectRules.bunker && data.type === M.AnimationType.SPECIAL;
        // Front wall art carries YSort (or +ZAdjust); back wall is -ZAdjust only.
        const bunkerFrontWall = bunkerWall && (data.ySort > 0 || data.zAdjust > 0);
        const zTowardCamera = data.zAdjust
          ? bunkerWall
            ? data.zAdjust
            : -data.zAdjust
          : 0;
        let depthOffset = frameOffset;
        if (data.ySort)
          depthOffset += Math.round(data.ySort / g.Coords.ISO_TILE_SIZE);
        if (zTowardCamera)
          depthOffset += Math.round(zTowardCamera / 5);
        const renderable = T.ShpRenderable.factory(
          this.aggregatedImageData.file,
          this.palette,
          this.camera,
          animationOffset,
          animationProps.shadow,
          0,
          !data.flat,
          depthOffset,
          zShapeFix && !data.flat,
        );
        if (this.worldShpFrameResidency) renderable.setWorldFrameResidency(this.worldShpFrameResidency);
        renderable.setSize(file);
        renderable.setFrameOffset(
          this.aggregatedImageData.imageIndexes.get(file)!,
        );
        // Per-mesh renderOrder for the bunker sandwich; shared batches ignore it.
        renderable.setBatched(bunkerWall ? false : this.useSpriteBatching);
        if (!bunkerWall && this.useSpriteBatching)
          renderable.setBatchPalettes(this.paletteRemaps);
        renderable.setFlat(data.flat);
        if (data.translucent || 0 < data.translucency! || bunkerWall)
          renderable.setForceTransparent(true);
        renderable.create3DObject();
        const animObject = renderable.get3DObject()!;
        if (zTowardCamera) {
          A.MathUtils.translateTowardsCamera(
            animObject,
            this.camera,
            zTowardCamera * g.Coords.ISO_WORLD_SCALE,
          );
          animObject.updateMatrix();
        }
        if (bunkerWall) {
          const wallOrder = bunkerFrontWall
            ? BUNKER_FRONT_WALL_RENDER_ORDER
            : BUNKER_BACK_WALL_RENDER_ORDER;
          setBunkerMeshRenderOrder(animObject, wallOrder);
          (animObject as { renderOrder?: number }).renderOrder = wallOrder;
        }
        this.animations.set(
          renderable,
          new f.Animation(animationProps, this.gameSpeed) as BuildingAnimation,
        );
        return renderable;
      }
      createBibObject(file: ShpRenderSource, offset: Point2): BuildingShpRenderable {
        const renderable = T.ShpRenderable.factory(
          this.aggregatedImageData.file,
          this.palette,
          this.camera,
          offset,
          this.objectArt.hasShadow,
        );
        if (this.worldShpFrameResidency) renderable.setWorldFrameResidency(this.worldShpFrameResidency);
        renderable.setSize(file);
        renderable.setFrameOffset(
          this.aggregatedImageData.imageIndexes.get(file)!,
        );
        renderable.setBatched(this.useSpriteBatching);
        if (this.useSpriteBatching)
          renderable.setBatchPalettes(this.paletteRemaps);
        renderable.setFlat(true);
        return renderable;
      }
      createTurretObject(
        offset: Point2,
        anchorPointWorld: Point2,
      ): { turret: BuildingRoot; turretRot: BuildingRoot } {
        this.turretBuilders = [];
        const turret = new THREE.Object3D() as BuildingRoot;
        turret.matrixAutoUpdate = false;
        const turretRot = new THREE.Object3D() as BuildingRoot;
        turretRot.matrixAutoUpdate = false;
        const turretAnim = this.objectRules.turretAnim;
        const turretAnimOffset = {
          x: this.objectRules.turretAnimX,
          y: this.objectRules.turretAnimY,
        };
        let turretObject: BuildingRoot | undefined;
        if (this.objectRules.turretAnimIsVoxel) {
          const hasHva = !this.objectArt.noHva;
          const voxelName = turretAnim.toLowerCase() + ".vxl";
          const voxel = this.voxels.get(voxelName);
          if (voxel) {
            const hva = hasHva
              ? this.voxelAnims.get(voxelName.replace(".vxl", ".hva"))
              : undefined;
            const builder = this.vxlBuilderFactory.create(
              voxel,
              hva,
              this.paletteRemaps,
              this.palette,
            );
            this.turretBuilders.push(builder);
            turretObject = builder.build();
            turretObject.children.forEach(
              (child) => (child.castShadow = false),
            );
          } else
            console.warn(
              `Turret missing for building ${this.type}. Vxl file ${voxelName} not found. `,
            );
          if (turretAnim.toLowerCase().includes("tur")) {
            const barrelVoxelName = voxelName.replace("tur", "barl");
            const barrelVoxel = this.voxels.get(barrelVoxelName);
            if (barrelVoxel) {
              const barrelHva = hasHva
                ? this.voxelAnims.get(barrelVoxelName.replace(".vxl", ".hva"))
                : undefined;
              const barrelBuilder = this.vxlBuilderFactory.create(
                barrelVoxel,
                barrelHva,
                this.paletteRemaps,
                this.palette,
              );
              this.turretBuilders.push(barrelBuilder);
              const barrel = barrelBuilder.build();
              barrel.children.forEach((child) => (child.castShadow = false));
              turretRot.add(barrel);
            }
          }
          const screenOffset = g.Coords.screenDistanceToWorld(
            turretAnimOffset.x,
            turretAnimOffset.y,
          ) as Point2;
          turret.position.x = -anchorPointWorld.x + screenOffset.x;
          turret.position.z = -anchorPointWorld.y + screenOffset.y;
        } else {
          let file: ShpRenderSource | undefined;
          try {
            file = (this.worldShpFrameResidency ? this.worldShpFrameResidency.getImageFinder() : this.imageFinder).find(
              turretAnim,
              this.objectArt.useTheaterExtension,
            );
          } catch (e) {
            if (!(e instanceof P.ImageFinder.MissingImageError)) throw e;
            console.warn(e.message);
          }
          if (file) {
            const builder = new d.ShpBuilder(
              file,
              this.palette,
              this.camera,
              g.Coords.ISO_WORLD_SCALE,
              true,
              2,
            );
            if (this.worldShpFrameResidency) builder.setWorldFrameResidency(this.worldShpFrameResidency);
            builder.setBatched(this.useSpriteBatching);
            if (this.useSpriteBatching)
              builder.setBatchPalettes(this.paletteRemaps);
            this.turretBuilders.push(builder);
            builder.setOffset({
              x: offset.x + turretAnimOffset.x,
              y: offset.y + turretAnimOffset.y,
            });
            turretObject = builder.build();
          }
        }
        if (turretObject) turretRot.add(turretObject);
        turret.add(turretRot);
        A.MathUtils.translateTowardsCamera(
          turret,
          this.camera,
          -(
            this.objectRules.turretAnimZAdjust +
            this.objectRules.turretAnimY / Math.cos(this.camera.rotation.y)
          ) * g.Coords.ISO_WORLD_SCALE,
        );
        turret.updateMatrix();
        return { turret, turretRot };
      }
      createRangeCircle(range: number): BuildingRangeCircle {
        const worldRange = range * g.Coords.getWorldTileSize();
        const rangeCircle = s.OverlayUtils.createGroundCircle(
          worldRange,
          this.gameObject.owner.color.asHex(),
        );
        rangeCircle.matrixAutoUpdate = false;
        rangeCircle.updateMatrix();
        return rangeCircle;
      }
      toggleRangeCircleVisibility(visible: boolean) {
        if (!this.rangeCircleWrapper) return;
        this.rangeCircleWrapper.visible = visible;
        const overpowered = this.gameObject.overpoweredTrait?.isOverpowered();
        if (overpowered !== this.lastOverpowered) {
          this.lastOverpowered = overpowered;
          if (this.rangeCircle) {
            this.rangeCircleWrapper.remove(this.rangeCircle);
            this.rangeCircle.material.dispose();
            this.rangeCircle.geometry.dispose();
          }
          const weaponRange =
            this.gameObject.overpoweredTrait?.getWeapon()?.range;
          if (weaponRange) {
            this.rangeCircle = this.createRangeCircle(weaponRange);
            this.rangeCircleWrapper.add(this.rangeCircle);
          }
        }
      }
      /**
       * YR Tank Bunker walls (artmd [NATBNK]):
       * SpecialAnim/SpecialAnimTwo = walls up (front/back);
       * SpecialAnimThree/SpecialAnimFour = walls going down.
       * Occupancy comes from DockTrait via TankBunkerTrait.isOccupied().
       */
      updateTankBunkerWalls(time: number) {
        if (
          this.gameObject.isDestroyed ||
          !this.gameObject.tankBunkerTrait ||
          !this.hasAnimation(M.AnimationType.SPECIAL)
        )
          return;
        const occupied = this.gameObject.tankBunkerTrait.isOccupied();
        if (this.lastBunkerOccupied !== occupied) {
          if (occupied) this.playTankBunkerWallsUp(time);
          else if (this.lastBunkerOccupied === true)
            this.playTankBunkerWallsDown(time);
          this.lastBunkerOccupied = occupied;
        }
        if (
          this.bunkerWallPhase === 'down' &&
          this.areSpecialAnimIndicesStopped(BUNKER_WALLS_DOWN_INDICES)
        ) {
          this.setSpecialAnimIndicesVisible(BUNKER_WALLS_DOWN_INDICES, false);
          this.bunkerWallPhase = 'idle';
          this.gameObject.tankBunkerTrait?.setWallPhase('idle');
        }
      }
      playTankBunkerWallsUp(time: number) {
        this.setSpecialAnimIndicesVisible(BUNKER_WALLS_DOWN_INDICES, false);
        this.setSpecialAnimIndicesVisible(BUNKER_WALLS_UP_INDICES, true, time);
        // Restore occupied sandwich: back=2, front=4 (createAnimObject defaults).
        this.setSpecialAnimIndicesRenderOrder(
          [BUNKER_WALLS_UP_INDICES[1]],
          BUNKER_BACK_WALL_RENDER_ORDER,
        );
        this.setSpecialAnimIndicesRenderOrder(
          [BUNKER_WALLS_UP_INDICES[0]],
          BUNKER_FRONT_WALL_RENDER_ORDER,
        );
        this.bunkerWallPhase = 'up';
        this.gameObject.tankBunkerTrait?.setWallPhase('up');
        const sound = this.rules.audioVisual.bunkerWallsUpSound;
        if (sound)
          this.worldSound?.playEffect(
            sound,
            this.gameObject,
            this.gameObject.owner,
          );
      }
      playTankBunkerWallsDown(time: number) {
        this.setSpecialAnimIndicesVisible(BUNKER_WALLS_UP_INDICES, false);
        this.setSpecialAnimIndicesVisible(
          BUNKER_WALLS_DOWN_INDICES,
          true,
          time,
        );
        // Descending wall frames are solid pit-covering SHPs. Keep them behind
        // the exiting hull (Vehicle uses RO=5 while wallPhase==='down').
        this.setSpecialAnimIndicesRenderOrder(
          BUNKER_WALLS_DOWN_INDICES,
          BUNKER_BACK_WALL_RENDER_ORDER,
        );
        this.bunkerWallPhase = 'down';
        this.gameObject.tankBunkerTrait?.setWallPhase('down');
        const sound = this.rules.audioVisual.bunkerWallsDownSound;
        if (sound)
          this.worldSound?.playEffect(
            sound,
            this.gameObject,
            this.gameObject.owner,
          );
      }
      /** Re-apply bunker wall SPECIAL visibility after setAnimation hides all SPECIAL. */
      restoreTankBunkerWallVisibility() {
        if (this.bunkerWallPhase === 'up')
          this.setSpecialAnimIndicesVisible(BUNKER_WALLS_UP_INDICES, true);
        else if (this.bunkerWallPhase === 'down')
          this.setSpecialAnimIndicesVisible(BUNKER_WALLS_DOWN_INDICES, true);
      }
      setSpecialAnimIndicesRenderOrder(
        indices: readonly number[],
        renderOrder: number,
      ) {
        const renderables = this.animObjects.get(M.AnimationType.SPECIAL);
        if (!renderables?.length) return;
        for (const index of indices) {
          if (index >= renderables.length) continue;
          const obj = renderables[index]!.get3DObject?.() as
            | {
                renderOrder?: number;
                traverse?: (
                  fn: (node: { isMesh?: boolean; renderOrder?: number }) => void,
                ) => void;
              }
            | undefined;
          if (!obj) continue;
          obj.renderOrder = renderOrder;
          obj.traverse?.((node) => {
            if (node.isMesh) node.renderOrder = renderOrder;
          });
        }
      }
      setSpecialAnimIndicesVisible(
        indices: readonly number[],
        visible: boolean,
        startTime?: number,
      ) {
        const renderables = this.animObjects.get(M.AnimationType.SPECIAL);
        if (!renderables?.length) return;
        for (const index of indices) {
          if (index >= renderables.length) continue;
          this.setAnimationVisibility(
            M.AnimationType.SPECIAL,
            visible,
            index,
          );
          if (visible && undefined !== startTime) {
            const animation = this.animations.get(renderables[index]!);
            animation?.start(startTime);
          }
        }
      }
      areSpecialAnimIndicesStopped(indices: readonly number[]): boolean {
        const renderables = this.animObjects.get(M.AnimationType.SPECIAL);
        if (!renderables?.length) return true;
        let sawAny = false;
        for (const index of indices) {
          if (index >= renderables.length) continue;
          sawAny = true;
          const animation = this.animations.get(renderables[index]!);
          if (!animation || animation.getState() !== f.AnimationState.STOPPED)
            return false;
        }
        return sawAny;
      }
      setAnimationVisibility(
        animationType: number,
        visible: boolean,
        animationIndex = -1,
      ) {
        let renderables = this.animObjects.get(animationType);
        if (undefined === renderables)
          throw new Error(
            `Missing animObjects for animType "${M.AnimationType[animationType]}"`,
          );
        if (-1 !== animationIndex) {
          if (animationIndex >= renderables.length)
            throw new RangeError(
              `Index ${animationIndex} exceeds length of animation objects (${renderables.length}) ` +
                "of type " +
                M.AnimationType[animationType],
            );
          renderables = [renderables[animationIndex]!];
        }
        for (const renderable of renderables) {
          renderable.get3DObject()!.visible = visible;
          const art = this.animations.get(renderable)!.props.getArt();
          const sound = art.getString("Report") || art.getString("StartSound");
          if (sound) this.handleSoundChange(sound, renderable, visible);
        }
      }
      setActiveAnimationVisible() {
        let animationData = this.animArtProps.getByType(M.AnimationType.ACTIVE);
        if (this.objectRules.refinery) animationData = [animationData[0]!];
        // YR Bio Reactor (InfantryAbsorb): ActiveAnimTwo = "powered up" vat glow when
        // at least one infantry is absorbed; empty reactors keep only ActiveAnim (+ IdleAnim lights).
        const absorbPassengers =
          !!this.objectRules.infantryAbsorb &&
          (this.gameObject.transportTrait?.units.length ?? 0) > 0;
        animationData.forEach(({ showWhenUnpowered }, index) => {
          try {
            const poweredUpOnly =
              !!this.objectRules.infantryAbsorb && index > 0;
            const replacedByGrinder = index === 0 && this.displayedGrindingStartTick !== undefined;
            const visible = !replacedByGrinder && (poweredUpOnly
              ? this.powered && absorbPassengers
              : this.powered || showWhenUnpowered);
            this.setAnimationVisibility(M.AnimationType.ACTIVE, visible, index);
          } catch (_error) {
            RangeError;
          }
        });
      }
      private updateGrindingAnimation(time: number) {
        const state = this.gameObject.grindingAnimation;
        if (!state || this.gameObject.isDestroyed) return;
        const special = this.animObjects.get(M.AnimationType.SPECIAL)?.[0];
        const active = this.animObjects.get(M.AnimationType.ACTIVE)?.[0];
        if (!special || !active) return;

        const tick = this.getCurrentTick();
        const idle = this.currentAnimType === M.AnimationType.IDLE;
        const startTick = idle && tick < state.endTick ? state.startTick : undefined;
        if (this.displayedGrindingStartTick === startTick) return;
        this.displayedGrindingStartTick = startTick;
        const animation = this.animations.get(special)!;
        if (startTick === undefined) {
          this.setAnimationVisibility(M.AnimationType.SPECIAL, false, 0);
          animation.stop();
          if (idle) {
            this.setActiveAnimationVisible();
            this.animations.get(active)!.start(time);
          }
        } else {
          this.setAnimationVisibility(M.AnimationType.ACTIVE, false, 0);
          this.setAnimationVisibility(M.AnimationType.SPECIAL, true, 0);
          const age = (tick - startTick) * 1000 / (GameSpeed.BASE_TICKS_PER_SECOND * this.gameSpeed.value);
          animation.start(time - age);
        }
      }
      setPowered(powered: boolean) {
        this.powered = powered;
        if (this.currentAnimType === M.AnimationType.IDLE)
          this.setActiveAnimationVisible();
        if (
          this.objectRules.superWeapon &&
          this.hasAnimation(M.AnimationType.SUPER)
        ) {
          const [normalizedType, animationIndex] = this.getNormalizedAnimType(
            M.AnimationType.SUPER_CHARGE_LOOP,
          );
          const renderables = this.animObjects.get(normalizedType);
          if (undefined === renderables)
            throw new Error(
              `Missing anim object for normalized anim type "${M.AnimationType[normalizedType]}"`,
            );
          const animation = this.animations.get(renderables[animationIndex]!);
          if (powered) animation!.unpause();
          else animation!.pause();
        } else {
          this.animObjects
            .get(M.AnimationType.ACTIVE)!
            .forEach((renderable, index) => {
              const animation = this.animations.get(renderable);
              if (!animation) return;
              if (
                !powered &&
                this.animArtProps.getByType(M.AnimationType.ACTIVE)[index]!
                  .pauseWhenUnpowered
              )
                animation.pause();
              else animation.unpause();
            });
        }
      }
      hasAnimation(animationType: number) {
        if (animationType === M.AnimationType.IDLE) return true;
        const [normalizedType] = this.getNormalizedAnimType(animationType);
        return (
          this.animObjects.has(normalizedType) &&
          !!this.animObjects.get(normalizedType)!.length
        );
      }
      setAnimation(animationType: number, time: number) {
        if (!this.gameObject.healthTrait.health)
          throw new Error(
            "We can't switch building animation for a destroyed building",
          );
        if (!this.hasAnimation(animationType))
          animationType = M.AnimationType.IDLE;
        this.currentAnimType = animationType;
        this.setAnimationVisibility(M.AnimationType.IDLE, false);
        this.setAnimationVisibility(M.AnimationType.SPECIAL, false);
        this.setAnimationVisibility(M.AnimationType.PRODUCTION, false);
        this.setAnimationVisibility(M.AnimationType.SUPER, false);
        this.setAnimationVisibility(M.AnimationType.BUILDUP, false);
        this.setAnimationVisibility(M.AnimationType.UNBUILD, false);
        this.setAnimationVisibility(M.AnimationType.FACTORY_DEPLOYING, false);
        this.setAnimationVisibility(
          M.AnimationType.FACTORY_ROOF_DEPLOYING,
          false,
        );
        this.setActiveAnimationVisible();
        if (
          animationType !== M.AnimationType.BUILDUP &&
          animationType !== M.AnimationType.UNBUILD
        ) {
          if (this.mainObj) this.mainObj.get3DObject()!.visible = true;
          if (this.bib) this.bib.get3DObject()!.visible = true;
          if (this.turret) this.turret.visible = true;
        } else {
          if (this.mainObj) this.mainObj.get3DObject()!.visible = false;
          if (this.bib) this.bib.get3DObject()!.visible = false;
          if (this.turret) this.turret.visible = false;
        }
        if (
          (animationType === M.AnimationType.FACTORY_DEPLOYING ||
            animationType === M.AnimationType.FACTORY_ROOF_DEPLOYING) &&
          this.mainObj
        )
          this.mainObj.get3DObject()!.visible = false;
        switch (animationType) {
          case M.AnimationType.PRODUCTION:
            this.setAnimationVisibility(M.AnimationType.PRODUCTION, true);
            this.animObjects
              .get(M.AnimationType.PRODUCTION)!
              .forEach((renderable) => {
                this.animations.get(renderable)!.start(time);
              });
            break;
          case M.AnimationType.BUILDUP:
            this.setAnimationVisibility(M.AnimationType.ACTIVE, false);
            this.setAnimationVisibility(M.AnimationType.BUILDUP, true);
            this.animObjects
              .get(M.AnimationType.BUILDUP)!
              .forEach((renderable) => {
                this.animations.get(renderable)!.start(time);
              });
            break;
          case M.AnimationType.UNBUILD:
            this.setAnimationVisibility(M.AnimationType.ACTIVE, false);
            this.setAnimationVisibility(M.AnimationType.UNBUILD, true);
            this.animObjects
              .get(M.AnimationType.UNBUILD)!
              .forEach((renderable) => {
                this.animations.get(renderable)!.start(time);
              });
            break;
          case M.AnimationType.FACTORY_DEPLOYING:
            if (
              this.hasAnimation(M.AnimationType.FACTORY_DEPLOYING) &&
              this.objectRules.factory
            ) {
              this.setAnimationVisibility(
                M.AnimationType.FACTORY_DEPLOYING,
                true,
              );
              this.animObjects
                .get(M.AnimationType.FACTORY_DEPLOYING)!
                .forEach((renderable) => {
                  this.animations.get(renderable)!.start(time);
                });
              break;
            }
          case M.AnimationType.FACTORY_ROOF_DEPLOYING:
            if (
              this.hasAnimation(M.AnimationType.FACTORY_ROOF_DEPLOYING) &&
              this.objectRules.factory
            ) {
              this.setAnimationVisibility(
                M.AnimationType.FACTORY_ROOF_DEPLOYING,
                true,
              );
              this.animObjects
                .get(M.AnimationType.FACTORY_ROOF_DEPLOYING)!
                .forEach((renderable) => {
                  this.animations.get(renderable)!.start(time);
                });
              break;
            }
          case M.AnimationType.SPECIAL_REPAIR_START:
          case M.AnimationType.SPECIAL_REPAIR_LOOP:
          case M.AnimationType.SPECIAL_REPAIR_END:
          case M.AnimationType.SPECIAL_DOCKING:
            if (
              this.hasAnimation(M.AnimationType.SPECIAL) &&
              ((animationType === M.AnimationType.SPECIAL_DOCKING &&
                this.objectRules.refinery) ||
                (animationType !== M.AnimationType.SPECIAL_DOCKING &&
                  this.objectRules.unitRepair))
            ) {
              const [normalizedType, animationIndex] =
                this.getNormalizedAnimType(animationType);
              this.setAnimationVisibility(normalizedType, true, animationIndex);
              const renderable =
                this.animObjects.get(normalizedType)![animationIndex]!;
              this.animations.get(renderable)!.start(time);
              break;
            }
          case M.AnimationType.SPECIAL_SHOOT:
            if (this.objectRules.isBaseDefense) {
              this.setAnimationVisibility(M.AnimationType.ACTIVE, !1);
              const [normalizedType, animationIndex] =
                this.getNormalizedAnimType(animationType);
              this.setAnimationVisibility(normalizedType, true, animationIndex);
              const renderable =
                this.animObjects.get(normalizedType)![animationIndex]!;
              this.animations.get(renderable)!.start(time);
              break;
            }
          case M.AnimationType.SUPER_CHARGE_START:
          case M.AnimationType.SUPER_CHARGE_LOOP:
          case M.AnimationType.SUPER_CHARGE_END:
            if (
              this.objectRules.superWeapon &&
              this.hasAnimation(M.AnimationType.SUPER)
            ) {
              const [normalizedType, animationIndex] =
                this.getNormalizedAnimType(animationType);
              this.setAnimationVisibility(normalizedType, true, animationIndex);
              const renderable =
                this.animObjects.get(normalizedType)![animationIndex]!;
              this.animations.get(renderable)!.start(time);
              break;
            }
          case M.AnimationType.IDLE:
          default:
            this.currentAnimType = M.AnimationType.IDLE;
            if (
              this.objectRules.superWeapon &&
              this.hasAnimation(M.AnimationType.SUPER)
            ) {
              this.setAnimationVisibility(M.AnimationType.SUPER, true, 0);
              const renderable = this.animObjects.get(
                M.AnimationType.SUPER,
              )![0]!;
              this.animations.get(renderable)!.start(time);
            } else {
              this.setAnimationVisibility(M.AnimationType.IDLE, true);
              this.animObjects
                .get(M.AnimationType.IDLE)!
                .forEach((renderable) => {
                  this.animations.get(renderable)!.start(time);
                });
            }
        }
        // setAnimation hides all SPECIAL; keep tank bunker walls if raised/lowering.
        this.restoreTankBunkerWallVisibility();
      }
      doWithAnimation(
        animationType: number,
        callback: (
          animation: BuildingAnimation,
          renderable: BuildingShpRenderable,
        ) => void,
      ) {
        const [normalizedType, animationIndex] =
          this.getNormalizedAnimType(animationType);
        let renderables = this.animObjects.get(normalizedType);
        if (undefined === renderables)
          throw new Error(
            `Missing animObjects for anim type "${M.AnimationType[normalizedType]}"`,
          );
        if (normalizedType !== animationType)
          renderables = [renderables[animationIndex]!];
        renderables.forEach((renderable) =>
          callback(this.animations.get(renderable)!, renderable),
        );
      }
      doWithCurrentAnimation(
        callback: (
          animation: BuildingAnimation,
          renderable: BuildingShpRenderable,
        ) => void,
      ) {
        this.doWithAnimation(this.currentAnimType, callback);
      }
      endCurrentAnimation() {
        this.doWithCurrentAnimation((animation) => animation.endLoop());
      }
      handleSoundChange(
        name: string,
        renderable: BuildingShpRenderable,
        visible: boolean,
        volume = 1,
      ) {
        if (visible) {
          const sound = this.animSounds.get(renderable);
          if (!sound || !sound.isPlaying()) {
            const nextSound = this.worldSound?.playEffect(
              name,
              this.gameObject,
              this.gameObject.owner,
              volume,
            );
            if (nextSound) this.animSounds.set(renderable, nextSound);
          }
        } else {
          const sound = this.animSounds.get(renderable);
          if (sound && sound.isLoop) {
            sound.stop();
            this.animSounds.delete(renderable);
          }
        }
      }
      onCreate(renderableManager: BuildingRenderableManager) {
        this.renderableManager = renderableManager;
        this.plugins.forEach((plugin) => plugin.onCreate(renderableManager));
        if (this.objectRules.ambientSound)
          this.ambientSound = this.worldSound?.playEffect(
            this.objectRules.ambientSound,
            this.gameObject,
            void 0,
            0.25,
          );
        this.pipOverlay?.onCreate(renderableManager);
      }
      onRemove(renderableManager: BuildingRenderableManager) {
        this.renderableManager = undefined;
        this.plugins.forEach((plugin) => plugin.onRemove(renderableManager));
        this.animSounds.forEach((sound) => sound.stop());
        this.ambientSound?.stop();
        this.turretRotateSound?.stop();
        this.poweredSound?.stop();
        if (this.gameObject.isDestroyed)
          return this.gameObject.deathType === n.DeathType.Temporal ||
            this.gameObject.deathType === n.DeathType.None
            ? void 0
            : void (
                this.objectRules.explosion.length &&
                this.createExplosionAnims(renderableManager)
              );
      }
      onViewportEnter() {
        this.viewportManaged = true;
        this.plugins.forEach(plugin => plugin.onViewportEnter?.());
        if (this.gameObject.buildStatus !== m.BuildStatus.BuildUp)
          this.initialAnimType = M.AnimationType.IDLE;
        this.lastAttackState = this.gameObject.attackTrait?.attackState;
      }
      onViewportLeave(renderableManager: BuildingRenderableManager) {
        this.renderableManager = undefined;
        this.plugins.forEach(plugin => plugin.onViewportLeave ? plugin.onViewportLeave(renderableManager) : plugin.onRemove?.(renderableManager));
        this.animSounds.forEach(sound => sound.stop());
        this.ambientSound?.stop();
        this.turretRotateSound?.stop();
        this.poweredSound?.stop();
      }
      dispose() {
        if (this.viewportManaged) {
          this.alphaRenderable?.dispose();
          this.alphaRenderable = undefined;
          if (this.lampMesh) {
            this.lampMesh.geometry.dispose();
            const material = this.lampMesh.material;
            if (Array.isArray(material)) material.forEach(value => value.dispose());
            else material.dispose();
            this.lampMesh = undefined;
          }
          if (this.rangeCircle) {
            const { geometry, material } = this.rangeCircle;
            if (!geometry || !material)
              throw new Error("Building range circle is missing its GPU resources");
            geometry.dispose();
            material.dispose();
          }
          this.rangeCircle = undefined;
          this.muzzleAnims?.forEach(animation => animation.dispose());
          this.muzzleAnims = undefined;
        }
        this.plugins.forEach((plugin) => plugin.dispose());
        this.pipOverlay?.dispose();
        this.placeholderObj?.dispose();
        this.mainObj?.dispose();
        this.rubbleObj?.dispose();
        this.bib?.dispose();
        this.fireObjects?.forEach((fireObject) => fireObject.dispose());
        this.turretBuilders?.forEach((builder) => builder.dispose());
        [...this.animObjects.values()].forEach((renderables) =>
          renderables.forEach((renderable) => renderable.dispose()),
        );
      }
    }),
  (L.lampTextures = new Map()));
export { __export_Building as Building };
