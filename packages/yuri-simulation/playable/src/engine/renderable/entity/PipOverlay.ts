import * as __dep0 from '../../gfx/TextureAtlas';
import * as __dep1 from '../../../data/Bitmap';
import * as __dep2 from '../../gfx/SpriteUtils';
import * as __dep3 from '../../../game/Coords';
import * as __dep4 from '../../gfx/TextureUtils';
import * as __dep5 from '../../../game/gameobject/selection/SelectionLevel';
import * as __dep6 from '../../../game/type/PipColor';
import * as __dep7 from '../../../util/disposable/CompositeDisposable';
import * as __dep8 from '../../gfx/OverlayUtils';
import * as __dep9 from '../fx/RallyPointFx';
import * as __dep10 from './unit/FlyerHelperMode';
import * as __dep11 from '../../../game/gameobject/unit/ZoneType';
import * as __dep12 from '../../gfx/BufferGeometryUtils';
import * as __dep13 from '../../gfx/material/PaletteBasicMaterial';
import * as __dep14 from '../../gfx/batch/BatchedMesh';
import * as __dep15 from '../../../game/gameobject/unit/HealthLevel';
import * as __dep16 from './unit/DebugLabel';
import * as __dep17 from '../../Engine';
import * as __dep18 from '../../EngineType';
import * as __dep19 from './UnitCastBarSprite';
import * as __dep20 from './SecureProgressSprite';
import * as __dep21 from '../../../gui/screen/game/TooltipTextResolver';
import { VeteranLevel } from '../../../game/gameobject/unit/VeteranLevel';
import {
  ABSORBER_UNIT_PIP_FRAME,
  OCCUPY_PIP_DEFAULT_FRAME,
  OCCUPY_PIP_EMPTY_FRAME,
  PASSENGER_PIP_EMPTY_FRAME,
  pipColorToFrame,
} from '../../../game/rules/pipFrame';
import { buildingGarrisonPipLocal, buildingScalePipLocal, clearPipOverlayCaches, computeBuildingHealthState, computeMindControlPipFrames, computePipsDataKey, computePipSpriteData, computeUnitHealthState, computeVeteranIndicatorScreenOffset, isFlyerHelperVisible, isPipOverlayElementVisible, isPrimaryFactory, isUnitNameTagVisible, objectIsOpaqueToViewer } from './PipOverlayModel';
import type {
  PipOverlayAnimation,
  PipOverlayCanvasTexture,
  PipOverlayConstructorArguments,
  PipOverlayDataKey,
  PipOverlayElement,
  PipOverlayEffectManager,
  PipOverlayColor,
  PipOverlayGameObject,
  PipOverlayGeometry,
  PipOverlayImageHandle,
  PipOverlayLabel,
  PipOverlayObjectOwner,
  PipOverlayOverlayObject,
  PipOverlayRallyLine,
  PipOverlayRallyPoint,
  PipOverlaySelectionCorner,
  PipOverlayTransformObject,
  PipOverlayVisibleObject,
} from './PipOverlayTypes';
import type { BatchGeometry, BatchMaterial } from '../../gfx/batch/BatchMeshTypes';
let __export_PipOverlay;
var i: typeof __dep0,
  g: typeof __dep1,
  d: typeof __dep2,
  p: typeof __dep3,
  m: typeof __dep4,
  a: typeof __dep5,
  u: typeof __dep6,
  f: typeof __dep7,
  r: typeof __dep8,
  s: typeof __dep9,
  n: typeof __dep10,
  o: typeof __dep11,
  y: typeof __dep12,
  T: typeof __dep13,
  v: typeof __dep14,
  b: typeof __dep15,
  l: typeof __dep16,
  S: typeof __dep17,
  w: typeof __dep18,
  c: typeof __dep19,
  h: typeof __dep20,
  q: typeof __dep21,
  E: number,
  C: number,
  x: { height: number; width: number },
  O: number,
  A: unknown,
  M: Map<number, Map<number, number>>,
  R;

function createPipOverlayBatchedMesh(
  geometry: ThreeBufferGeometryLike,
  material: ThreeMaterialLike,
  mode: import('../../gfx/batch/BatchedMesh').BatchMode,
): ThreeMeshLike {
  return new v.BatchedMesh(geometry as BatchGeometry, material as BatchMaterial, mode);
}

function requirePipOverlayLabelObject(label: InstanceType<typeof __dep16.DebugLabel>) {
  const labelObject = label.get3DObject();
  if (!labelObject) throw new Error('Pip overlay label must create its 3D object before use');
  return labelObject;
}
(function (e) {
  i = e;
})(__dep0);
(function (e) {
  g = e;
})(__dep1);
(function (e) {
  d = e;
})(__dep2);
(function (e) {
  p = e;
})(__dep3);
(function (e) {
  m = e;
})(__dep4);
(function (e) {
  a = e;
})(__dep5);
(function (e) {
  u = e;
})(__dep6);
(function (e) {
  f = e;
})(__dep7);
(function (e) {
  r = e;
})(__dep8);
(function (e) {
  s = e;
})(__dep9);
(function (e) {
  n = e;
})(__dep10);
(function (e) {
  o = e;
})(__dep11);
(function (e) {
  y = e;
})(__dep12);
(function (e) {
  T = e;
})(__dep13);
(function (e) {
  v = e;
})(__dep14);
(function (e) {
  b = e;
})(__dep15);
(function (e) {
  l = e;
})(__dep16);
(function (e) {
  S = e;
})(__dep17);
(function (e) {
  w = e;
})(__dep18);
(function (e) {
  c = e;
})(__dep19);
(function (e) {
  h = e;
})(__dep20);
(function (e) {
  q = e;
})(__dep21);
((E = -1),
  (x = {
    width: 8,
    height: 11,
  }),
  (O = C = 1),
  (M = new Map()
    .set(
      w.EngineType.RedAlert2,
      new Map().set(b.HealthLevel.Green, 15).set(b.HealthLevel.Yellow, 16).set(b.HealthLevel.Red, 17),
    )
    .set(
      w.EngineType.YurisRevenge,
      new Map().set(b.HealthLevel.Green, 16).set(b.HealthLevel.Yellow, 17).set(b.HealthLevel.Red, 18),
    )),
  (__export_PipOverlay = R =
    class R {
      static atlasCache: InstanceType<typeof __dep0.TextureAtlas> | undefined;
      static atlasImageHandles: Map<import('../../../data/ShpImage').ShpImage, PipOverlayImageHandle>;
      static buildingHealthGeoCache: Map<string, PipOverlayGeometry>;
      static controlGroupMaterials: Map<ThreeTextureLike, ThreeMeshBasicMaterialLike>;
      static controlGroupTextures: Map<number, PipOverlayCanvasTexture>;
      static geometries: Map<import('../../../data/ShpImage').ShpImage, PipOverlayGeometry>;
      static material: InstanceType<typeof __dep13.PaletteBasicMaterial> | undefined;
      static houseSelfHealPulseMaterial: InstanceType<typeof __dep13.PaletteBasicMaterial> | undefined;
      static pipBrdFile: import('../../../data/ShpFile').ShpFile;
      static pips2File: import('../../../data/ShpFile').ShpFile;
      static pipsFile: import('../../../data/ShpFile').ShpFile;
      static primaryFactoryMaterials: Map<ThreeTextureLike, ThreeMeshBasicMaterialLike>;
      static primaryFactoryTextures: Map<number, PipOverlayCanvasTexture>;
      static unitHealthGeoCache: Map<string, PipOverlayGeometry>;
      static unitHealthMaterials: Map<boolean, InstanceType<typeof __dep13.PaletteBasicMaterial>>;
      static unitHealthTextures: Map<boolean, ThreeDataTextureLike>;

      declare paradropRules: PipOverlayConstructorArguments['paradropRules'];
      declare audioVisualRules: PipOverlayConstructorArguments['audioVisualRules'];
      declare gameObject: PipOverlayConstructorArguments['gameObject'];
      declare viewer: PipOverlayConstructorArguments['viewer'];
      declare alliances: PipOverlayConstructorArguments['alliances'];
      declare selectionModel: PipOverlayConstructorArguments['selectionModel'];
      declare imageFinder: PipOverlayConstructorArguments['imageFinder'];
      declare palette: PipOverlayConstructorArguments['palette'];
      declare camera: PipOverlayConstructorArguments['camera'];
      declare strings: PipOverlayConstructorArguments['strings'];
      declare flyerHelperOpt: PipOverlayConstructorArguments['flyerHelperOpt'];
      declare hiddenObjectsOpt: PipOverlayConstructorArguments['hiddenObjectsOpt'];
      declare debugTextEnabled: PipOverlayConstructorArguments['debugTextEnabled'];
      declare animFactory: PipOverlayConstructorArguments['animFactory'] | undefined;
      declare useSpriteBatching: PipOverlayConstructorArguments['useSpriteBatching'];
      declare useMeshInstancing: PipOverlayConstructorArguments['useMeshInstancing'];
      declare persistentHoverTags: PipOverlayConstructorArguments['persistentHoverTags'];
      declare mapRenderable: PipOverlayConstructorArguments['mapRenderable'];
      declare rootObj: ThreeObject3DLike;
      declare healthBar: ThreeObject3DLike;
      declare selectionBox: ThreeObject3DLike | undefined;
      declare pipsSprite: ThreeObject3DLike | undefined;
      declare controlGroupSprite: ThreeObject3DLike | undefined;
      declare primaryFactorySprite: ThreeObject3DLike | undefined;
      declare veteranIndicator: ThreeMeshLike | undefined;
      declare houseSelfHealIndicator: ThreeMeshLike | undefined;
      declare houseSelfHealFrame: number | undefined;
      declare rallyLine: InstanceType<typeof __dep9.RallyPointFx> | undefined;
      declare repairWrench: PipOverlayAnimation | undefined;
      declare getRepairWrenchFrame: PipOverlayConstructorArguments['getRepairWrenchFrame'];
      declare flyHelper: PipOverlayAnimation | undefined;
      declare behindAnim: PipOverlayAnimation | undefined;
      declare debugLabel: InstanceType<typeof __dep16.DebugLabel> | undefined;
      declare unitNameTag: InstanceType<typeof __dep16.DebugLabel> | undefined;
      declare powerLabel: {
        mesh: ThreeMeshLike;
        material: ThreeMeshBasicMaterialLike;
        texture: PipOverlayCanvasTexture;
        power: number;
        drain: number;
        owner: PipOverlayObjectOwner;
      } | undefined;
      declare unitCastBarSprite: InstanceType<typeof __dep19.UnitCastBarSprite> | undefined;
      declare secureProgressSprite: InstanceType<typeof __dep20.SecureProgressSprite> | undefined;
      declare lastHealth: number;
      declare lastOwner: PipOverlayObjectOwner;
      declare lastPipsDataKey: PipOverlayDataKey;
      declare lastControlGroup: number | undefined;
      declare lastPrimaryFactory: boolean;
      declare lastRallyPoint: PipOverlayRallyPoint | undefined;
      declare lastRepairState: boolean | undefined;
      declare lastVeteranLevel: number | undefined;
      declare lastSelectionLevel: number | undefined;
      declare lastDebugLabel: string | undefined;
      declare lastDebugTextEnabled: boolean | undefined;
      declare lastUnitNameTagKey: string | undefined;
      declare invalidatedElements: Array<boolean | undefined>;
      declare disposables: { add(...items: Array<{ dispose(): void } | (() => void)>): void; dispose(): void };

      static clearCaches() {
        clearPipOverlayCaches(R);
      }
      constructor(
        e: PipOverlayConstructorArguments['paradropRules'],
        t: PipOverlayConstructorArguments['audioVisualRules'],
        i: PipOverlayConstructorArguments['gameObject'],
        r: PipOverlayConstructorArguments['viewer'],
        s: PipOverlayConstructorArguments['alliances'],
        a: PipOverlayConstructorArguments['selectionModel'],
        n: PipOverlayConstructorArguments['imageFinder'],
        o: PipOverlayConstructorArguments['palette'],
        l: PipOverlayConstructorArguments['camera'],
        c: PipOverlayConstructorArguments['strings'],
        h: PipOverlayConstructorArguments['flyerHelperOpt'],
        u: PipOverlayConstructorArguments['hiddenObjectsOpt'],
        d: PipOverlayConstructorArguments['debugTextEnabled'],
        g: PipOverlayConstructorArguments['animFactory'],
        p: PipOverlayConstructorArguments['useSpriteBatching'],
        m: PipOverlayConstructorArguments['useMeshInstancing'],
        V: PipOverlayConstructorArguments['persistentHoverTags'],
        P: PipOverlayConstructorArguments['mapRenderable'],
        getRepairWrenchFrame: PipOverlayConstructorArguments['getRepairWrenchFrame'],
      ) {
        ((this.paradropRules = e),
          (this.audioVisualRules = t),
          (this.gameObject = i),
          (this.viewer = r),
          (this.alliances = s),
          (this.selectionModel = a),
          (this.imageFinder = n),
          (this.palette = o),
          (this.camera = l),
          (this.strings = c),
          (this.flyerHelperOpt = h),
          (this.hiddenObjectsOpt = u),
          (this.debugTextEnabled = d),
          (this.animFactory = g),
          (this.useSpriteBatching = p),
          (this.useMeshInstancing = m),
          (this.persistentHoverTags = V),
          (this.mapRenderable = P),
          (this.getRepairWrenchFrame = getRepairWrenchFrame),
          (this.lastPrimaryFactory = !1),
          (this.invalidatedElements = []),
          (this.disposables = new f.CompositeDisposable()));
      }
      create3DObject() {
        let root = this.rootObj;
        if (!root) {
          ((root = new THREE.Object3D()), (root.name = 'pip_overlay'), (root.matrixAutoUpdate = !1));
          R.atlasCache ||
            ((R.atlasCache = this.initTexture()),
            [...R.atlasImageHandles.keys()].forEach((image) => {
              const spriteGeometry = d.SpriteUtils.createSpriteGeometry(this.buildSpriteGeometry(image));
              R.geometries.set(image, spriteGeometry);
            }),
            (R.material = new T.PaletteBasicMaterial({
                map: R.atlasCache.getTexture(),
                palette: m.TextureUtils.textureFromPalette(this.palette),
                alphaTest: 0.5,
                flatShading: !0,
                transparent: !0,
                depthTest: !1,
              })));
          if (this.gameObject.isBuilding()) {
            ((this.healthBar = this.createBuildingHealthBar(this.gameObject)),
              root.add(this.healthBar),
              1 <= this.gameObject.art.height &&
                ((this.selectionBox = this.createBuildingSelectionBox(this.gameObject)), root.add(this.selectionBox)));
            // Building status pips use the same foundation strip for occupants and scale rows.
            const occupationInfo = this.createBuildingOccupationInfo(this.gameObject);
            if (
              (occupationInfo && (root.add(occupationInfo), (this.pipsSprite = occupationInfo)),
              (this.lastPipsDataKey = this.computePipsDataKey(this.gameObject)),
              this.gameObject.secureProgressTrait)
            ) {
              let e = (this.secureProgressSprite = new h.SecureProgressSprite(
                this.gameObject,
                this.camera,
                this.viewer,
                this.alliances,
                this.selectionModel,
              ));
              (e.create3DObject(), root.add(e.get3DObject()));
            }
          } else {
            const { healthBarWrapper, selectionBox } = this.createUnitHealthBar(this.gameObject);
            if (
              ((this.healthBar = healthBarWrapper), (this.selectionBox = selectionBox), root.add(this.healthBar), this.gameObject.castProgressTrait)
            ) {
              const infantryBorderImage = R.pipBrdFile.getImage(1);
              let e = (this.unitCastBarSprite = new c.UnitCastBarSprite(
                this.gameObject.castProgressTrait,
                this.camera,
                infantryBorderImage.width - 2 * C,
                E,
                Math.floor(infantryBorderImage.height / 2),
                this.healthBar.position.y,
              ));
              (e.create3DObject(), root.add(e.get3DObject()));
            }
            if (
              this.gameObject.art.isVoxel &&
              (this.gameObject.rules.consideredAircraft || this.gameObject.isAircraft()) &&
              !this.gameObject.rules.missileSpawn
            ) {
              let e = this.animFactory!(this.audioVisualRules.flyerHelper);
              ((this.flyHelper = e), e.create3DObject(), root.add(e.get3DObject()));
            }
            if (this.gameObject.isUnit()) {
              let e = this.animFactory!(this.audioVisualRules.behind);
              (e.setRenderOrder(999995), (this.behindAnim = e));
            }
          }
          if (this.gameObject.debugLabel && this.debugTextEnabled.value) {
            const debugLabel = new l.DebugLabel(this.gameObject.debugLabel, this.gameObject.owner.color.asHex(), this.camera);
            debugLabel.create3DObject();
            const debugLabelObject = requirePipOverlayLabelObject(debugLabel);
            ((this.debugLabel = debugLabel), (debugLabelObject.renderOrder = 999999), root.add(debugLabelObject));
          }
          ((this.lastHealth = this.gameObject.healthTrait.health),
            (this.lastOwner = this.gameObject.owner),
            (this.rootObj = root));
        }
      }
      onCreate(e: PipOverlayEffectManager) {
        if (this.gameObject.isBuilding() && this.gameObject.rallyTrait) {
          const rallyLine = new s.RallyPointFx(
            this.camera,
            new THREE.Vector3(),
            new THREE.Vector3(),
            new THREE.Color(),
            999999,
          );
          ((this.rallyLine = rallyLine), (rallyLine.visible = !1), e.addEffect(rallyLine), this.disposables.add(() => rallyLine.remove(), rallyLine));
        }
      }
      initTexture() {
        ((R.pipBrdFile = this.imageFinder.find('pipbrd', !1)),
          (R.pipsFile = this.imageFinder.find('pips', !1)),
          (R.pips2File = this.imageFinder.find('pips2', !1)));
        const files = [R.pipBrdFile, R.pipsFile, R.pips2File];
        const bitmaps: Array<InstanceType<typeof __dep1.IndexedBitmap>> = [];
        files.forEach((file) => {
          for (let index = 0; index < file.numImages; index++) {
            const image = file.getImage(index);
            const bitmap = new g.IndexedBitmap(image.width, image.height, image.imageData);
            (bitmaps.push(bitmap),
              R.atlasImageHandles.set(image, {
                bitmap,
                shpFile: file,
              }));
          }
        });
        const atlas = new i.TextureAtlas();
        return (atlas.pack(bitmaps), atlas);
      }
      buildSpriteGeometry(e: import('../../../data/ShpImage').ShpImage) {
        if (!R.atlasCache) throw new Error('Must build texture atlas before geometry');
        const atlas = R.atlasCache;
        const { bitmap, shpFile } = R.atlasImageHandles.get(e)!;
        return {
          texture: atlas.getTexture(),
          textureArea: atlas.getImageRect(bitmap),
          align: {
            x: 1,
            y: -1,
          },
          offset: {
            x: e.x - Math.floor(shpFile.width / 2),
            y: e.y - Math.floor(shpFile.height / 2),
          },
          camera: this.camera,
          scale: p.Coords.ISO_WORLD_SCALE,
        };
      }
      createBuildingHealthBar(e: PipOverlayGameObject) {
        const healthState = computeBuildingHealthState({
          conditionRed: this.audioVisualRules.conditionRed,
          conditionYellow: this.audioVisualRules.conditionYellow,
          foundationHeight: e.art.foundation.height,
          health: e.healthTrait.health,
          isoWorldScale: p.Coords.ISO_WORLD_SCALE,
          worldTileSize: p.Coords.getWorldTileSize(),
        });
        let geometry = R.buildingHealthGeoCache.get(healthState.cacheKey);
        if (!geometry) {
          const pipGeometries = [];
          const emptyPipImage = R.pipsFile.getImage(healthState.emptyPipImageIndex);
          const filledPipImage = R.pipsFile.getImage(healthState.filledPipImageIndex);
          for (let index = 0; index < healthState.totalPipCount; index++) {
            const pipImage = index < healthState.filledPipCount ? filledPipImage : emptyPipImage;
            const pipGeometry = R.geometries.get(pipImage)!.clone();
            const offset = healthState.pipSize * index + healthState.pipSize / 2;
            (pipGeometry.applyMatrix(new THREE.Matrix4().makeTranslation(healthState.pipSize, 0, offset)), pipGeometries.push(pipGeometry));
          }
          ((geometry = y.BufferGeometryUtils.mergeBufferGeometries(pipGeometries)),
            R.buildingHealthGeoCache.set(healthState.cacheKey, geometry));
        }
        const mesh = this.useMeshInstancing
          ? createPipOverlayBatchedMesh(geometry, R.material!, v.BatchMode.Instancing)
          : new THREE.Mesh(geometry, R.material);
        ((mesh.matrixAutoUpdate = !1), (mesh.renderOrder = 999999));
        const artHeight = e.art.height || 0.5;
        return ((mesh.position.y = p.Coords.tileHeightToWorld(artHeight)), mesh.updateMatrix(), mesh);
      }
      createUnitHealthBar(e: PipOverlayGameObject) {
        const vehicleHealthBar = !e.isInfantry();
        const health = e.healthTrait.health;
        const healthLevel = e.healthTrait.level;
        let healthTexture = R.unitHealthTextures.get(vehicleHealthBar);
        healthTexture || ((healthTexture = this.createUnitHealthTexture(vehicleHealthBar)), R.unitHealthTextures.set(vehicleHealthBar, healthTexture));
        const borderImage = R.pipBrdFile.getImage(vehicleHealthBar ? 0 : 1);
        const healthPipFrame = M.get(S.Engine.getActiveEngine())?.get(healthLevel);
        if (void 0 === healthPipFrame) throw new Error(`Unhandled health level "${healthLevel}"`);
        const healthPipImage = R.pipsFile.getImage(healthPipFrame);
        const healthState = computeUnitHealthState({
          borderWidth: borderImage.width,
          health,
          isInfantry: !vehicleHealthBar,
          pipWidth: healthPipImage.width,
        });
        let healthGeometry = R.unitHealthGeoCache.get(healthState.cacheKey);
        healthGeometry ||
          ((healthGeometry = d.SpriteUtils.createSpriteGeometry({
            texture: healthTexture,
            textureArea: {
              x: 0,
              y: (healthState.filledPipCount - 1) * borderImage.height,
              width: borderImage.width,
              height: borderImage.height,
            },
            camera: this.camera,
            align: {
              x: 0,
              y: 0,
            },
            scale: p.Coords.ISO_WORLD_SCALE,
          })),
          R.unitHealthGeoCache.set(healthState.cacheKey, healthGeometry));
        let healthMaterial = R.unitHealthMaterials.get(vehicleHealthBar);
        healthMaterial ||
          ((healthMaterial = new T.PaletteBasicMaterial({
            map: healthTexture,
            palette: m.TextureUtils.textureFromPalette(this.palette),
            alphaTest: 0.5,
            flatShading: !0,
            transparent: !0,
            depthTest: !1,
          })),
          R.unitHealthMaterials.set(vehicleHealthBar, healthMaterial));
        const healthSprite = this.useSpriteBatching
          ? createPipOverlayBatchedMesh(healthGeometry, healthMaterial, v.BatchMode.Merging)
          : new THREE.Mesh(healthGeometry, healthMaterial);
        ((healthSprite.matrixAutoUpdate = !1), (healthSprite.renderOrder = 999998));
        const healthOffset = p.Coords.screenDistanceToWorld(Math.floor(borderImage.width / 2) + E, 0);
        (healthSprite.applyMatrix(new THREE.Matrix4().makeTranslation(healthOffset.x, 0, healthOffset.y)), healthSprite.updateMatrix());
        const selectionGeometry = R.geometries.get(borderImage);
        if (!selectionGeometry) throw new Error('Missing unit health selection geometry');
        const selectionBox = this.useSpriteBatching
          ? createPipOverlayBatchedMesh(selectionGeometry, R.material!, v.BatchMode.Merging)
          : new THREE.Mesh(selectionGeometry, R.material);
        selectionBox.matrixAutoUpdate = !1;
        const selectionOffset = p.Coords.screenDistanceToWorld(Math.floor(R.pipBrdFile.getImage(0).width / 2) + E, 0);
        (selectionBox.applyMatrix(new THREE.Matrix4().makeTranslation(selectionOffset.x, 0, selectionOffset.y)), selectionBox.updateMatrix(), (selectionBox.renderOrder = 999997));
        const healthBarWrapper: PipOverlayTransformObject = new THREE.Object3D();
        ((healthBarWrapper.matrixAutoUpdate = !1), healthBarWrapper.add(selectionBox), healthBarWrapper.add(healthSprite));
        const wrapperOffset = p.Coords.screenDistanceToWorld(-Math.floor(borderImage.width / 2), 0);
        return (
          healthBarWrapper.applyMatrix(new THREE.Matrix4().makeTranslation(wrapperOffset.x, p.Coords.tileHeightToWorld(2), wrapperOffset.y)),
          healthBarWrapper.updateMatrix(),
          {
            healthBarWrapper,
            selectionBox,
          }
        );
      }
      createUnitHealthTexture(e: boolean) {
        const borderImage = R.pipBrdFile.getImage(e ? 0 : 1);
        const healthFrames = M.get(S.Engine.getActiveEngine());
        if (!healthFrames) throw new Error('Unhandled engine type ' + w.EngineType[S.Engine.getActiveEngine()]);
        const firstHealthFrame = healthFrames.values().next().value;
        if (void 0 === firstHealthFrame) throw new Error('Missing health frame configuration');
        const pipWidth = R.pipsFile.getImage(firstHealthFrame).width;
        const pipCount = Math.floor((borderImage.width - 2 * C) / pipWidth);
        const textureBitmap = new g.IndexedBitmap(borderImage.width, borderImage.height * pipCount);
        for (let filledPipCount = 1; filledPipCount <= pipCount; ++filledPipCount) {
          const healthPercent = (filledPipCount / pipCount) * 100;
          const healthLevel =
            healthPercent > 100 * this.audioVisualRules.conditionYellow
              ? b.HealthLevel.Green
              : healthPercent > 100 * this.audioVisualRules.conditionRed
                ? b.HealthLevel.Yellow
                : b.HealthLevel.Red;
          const healthFrame = healthFrames.get(healthLevel);
          if (void 0 === healthFrame) throw new Error(`Unhandled health level "${healthLevel}"`);
          const healthImage = R.pipsFile.getImage(healthFrame);
          const healthBitmap = new g.IndexedBitmap(healthImage.width, healthImage.height, healthImage.imageData);
          const rowOffset = (filledPipCount - 1) * borderImage.height;
          for (let pipIndex = 0; pipIndex < filledPipCount; pipIndex++) {
            const columnOffset = healthImage.width * pipIndex;
            textureBitmap.drawIndexedImage(healthBitmap, columnOffset + C, rowOffset + C);
          }
        }
        const texture = new THREE.DataTexture(textureBitmap.data, textureBitmap.width, textureBitmap.height, THREE.AlphaFormat);
        return (
          (texture.minFilter = THREE.NearestFilter),
          (texture.magFilter = THREE.NearestFilter),
          (texture.flipY = !0),
          (texture.needsUpdate = !0),
          texture
        );
      }
      createBuildingSelectionBox(s: PipOverlayGameObject) {
        const selectionBox = new THREE.Object3D();
        selectionBox.matrixAutoUpdate = !1;
        const foundation = s.art.foundation;
        const tileSize = p.Coords.getWorldTileSize();
        const corners: Array<[number, number]> = [[0, 0], [0, 1], [1, 1], [1, 0]];
        corners.forEach(([x, z], index) => {
          const cornerMesh = this.createBuildingSelectionCornerMesh();
          ((cornerMesh.matrixAutoUpdate = !1),
            cornerMesh.position.set(x * tileSize * foundation.width, p.Coords.tileHeightToWorld(s.art.height), z * tileSize * foundation.height),
            (cornerMesh.rotation.y = (index * Math.PI) / 2),
            cornerMesh.scale.set(
              ((index % 2 == 0 ? foundation.width : foundation.height) / 4) * tileSize,
              p.Coords.tileHeightToWorld(s.art.height / 4),
              ((index % 2 == 0 ? foundation.height : foundation.width) / 4) * tileSize,
            ),
            cornerMesh.updateMatrix(),
            selectionBox.add(cornerMesh));
        });
        return selectionBox;
      }
      createBuildingSelectionCornerMesh() {
        const vertices = [0, 0, 0, 1, 0, 0, 0, 0, 0, 0, -1, 0, 0, 0, 0, 0, 0, 1];
        const colors = new Array<number>(vertices.length).fill(1);
        const geometry = new THREE.BufferGeometry();
        (geometry.addAttribute('position', new THREE.BufferAttribute(new Float32Array(vertices), 3)),
          geometry.addAttribute('color', new THREE.BufferAttribute(new Float32Array(colors), 3)));
        const material = new THREE.LineBasicMaterial({
          vertexColors: THREE.VertexColors,
        });
        return (this.disposables.add(geometry, material), new THREE.LineSegments(geometry, material) as PipOverlaySelectionCorner);
      }
      createBuildingOccupationInfo(r: PipOverlayGameObject) {
        if (!r.rules.pipsDrawForAll && this.objectIsOpaqueToViewer()) return;
        // Native Building6F682C → DrawPipScalePips709A90 (absorber_pips oracle):
        // PIPS.SHP, origin+(6,-1), step(4,2). Garrison uses OccupyPip; absorbers
        // use empty frame0 + Infantry Pip= / Unit frame4 (not person icons, not PIPS2).
        const rows: Array<{ frames: number[]; garrison: boolean }> = [];

        const garrisonUnits = r.garrisonTrait?.units;
        const garrisonCapacity = r.rules.maxNumberOccupants ?? 0;
        if (garrisonCapacity > 0 && garrisonUnits?.length) {
          const row: number[] = [];
          for (let slot = 0; slot < garrisonCapacity; slot++) {
            const occupant = garrisonUnits[slot];
            row.push(
              occupant
                ? (occupant.rules?.occupyPip ?? OCCUPY_PIP_DEFAULT_FRAME)
                : OCCUPY_PIP_EMPTY_FRAME,
            );
          }
          rows.push({ frames: row, garrison: true });
        }

        const passengerCapacity = r.rules.passengers ?? 0;
        if (r.transportTrait && passengerCapacity > 0) {
          const cargo = r.transportTrait.units as Array<{
            isVehicle(): boolean;
            rules: { pip: import('../../../game/type/PipColor').PipColor; size: number };
          }>;
          const row = new Array(passengerCapacity).fill(PASSENGER_PIP_EMPTY_FRAME);
          const absorbs = !!r.rules.infantryAbsorb || !!r.rules.unitAbsorb;
          if (absorbs) {
            // 709DD4: one slot per passenger, head order, no Size fillers.
            for (let slot = 0; slot < Math.min(cargo.length, passengerCapacity); slot++) {
              const unit = cargo[slot];
              row[slot] = unit.isVehicle()
                ? ABSORBER_UNIT_PIP_FRAME
                : pipColorToFrame(unit.rules.pip);
            }
          } else {
            // Ordinary transport on a building: Size fillers (frame3) then Pip/Unit5.
            let cursor = cargo.reduce((sum, unit) => sum + (unit.rules.size || 1), 0);
            if (cursor <= passengerCapacity) {
              for (const unit of cargo) {
                const frame = unit.isVehicle() ? 5 : pipColorToFrame(unit.rules.pip);
                const fillers = Math.max(0, (unit.rules.size || 1) - 1);
                for (let i = 0; i < fillers; i++) {
                  const index = --cursor;
                  if (index < 0) break;
                  row[index] = 3;
                }
                const index = --cursor;
                if (index < 0) break;
                row[index] = frame;
              }
            }
          }
          rows.push({ frames: row, garrison: false });
        }
        const mindControlFrames = computeMindControlPipFrames(r);
        if (mindControlFrames) rows.push({ frames: mindControlFrames, garrison: false });

        // Native Drawing709B61 suppresses Building Tiberium tails — do not draw
        // a YAREFN/slave-miner storedOre progress bar here.

        if (!rows.length) return;
        // Sprite vertex space is camera-skewed — XZ in geometry only.
        // Garrison + PipScale (bio) share the far-edge +X strip (lower-left).
        // Lift passenger/ore slightly so they sit above the foundation slab
        // without using a zero-bounds Object3D parent (that frustum-culls).
        const foundationHeight = r.art.foundation.height;
        const worldTileSize = p.Coords.getWorldTileSize();
        const iso = p.Coords.ISO_WORLD_SCALE;
        const scaleLift = p.Coords.tileHeightToWorld(1);
        const buildRowMesh = (row: { frames: number[]; garrison: boolean }) => {
          const pipGeometries = row.frames.map((frame, slot) => {
            const pipImage = R.pipsFile.getImage(frame);
            const pipGeometry = R.geometries.get(pipImage)!.clone();
            const local = row.garrison
              ? buildingGarrisonPipLocal(slot, foundationHeight, iso, worldTileSize)
              : buildingScalePipLocal(slot, foundationHeight, iso, worldTileSize);
            pipGeometry.applyMatrix(
              new THREE.Matrix4().makeTranslation(local.x, 0, local.z),
            );
            return pipGeometry;
          });
          const geometry = y.BufferGeometryUtils.mergeBufferGeometries(pipGeometries);
          const mesh = new THREE.Mesh(geometry, R.material);
          mesh.matrixAutoUpdate = !1;
          mesh.frustumCulled = !1;
          mesh.renderOrder = 999999;
          // Garrison on the slab; absorber/ore slightly above so snow/floor
          // decals do not hide empty frame-0 slots.
          mesh.position.y = row.garrison ? 0 : scaleLift;
          mesh.updateMatrix();
          return mesh;
        };
        if (rows.length === 1) return buildRowMesh(rows[0]!);
        const group = new THREE.Object3D();
        group.matrixAutoUpdate = !1;
        group.frustumCulled = !1;
        group.name = 'building_occupation_pips';
        for (const row of rows) group.add(buildRowMesh(row));
        group.updateMatrix();
        return group;
      }
      createPipsSprite(s: import('../../../game/type/PipColor').PipColor[], t: number, a = !1) {
        const yuriRevenge = S.Engine.getActiveEngine() === w.EngineType.YurisRevenge;
        const alternateFilledFrame = yuriRevenge ? 13 : 12;
        const emptyFrame = a ? (yuriRevenge ? 14 : 13) : 0;
        const pipWidth = R.pips2File.getImage(a ? alternateFilledFrame : 0).width;
        const frames = Array.from({ length: t }, (_, slot) => {
          if (slot >= s.length) return emptyFrame;
          const color = s[slot];
          if (color === u.PipColor.Blue) return 5;
          if (color === u.PipColor.Red) return 4;
          if (color === u.PipColor.Yellow) return 2;
          return a ? alternateFilledFrame : 3;
        });
        return this.createMobilePipRow(frames, emptyFrame, pipWidth);
      }
      createMobilePipRow(frames: readonly number[], emptyFrame: number, pipWidth: number) {
        const emptyPipImage = R.pips2File.getImage(emptyFrame);
        const left = -Math.floor(R.pipBrdFile.getImage(this.gameObject.isInfantry() ? 1 : 0).width / 2);
        const pipGeometries = frames.map((frame, slot) => {
          const pipGeometry = R.geometries.get(R.pips2File.getImage(frame))!.clone();
          const worldOffset = p.Coords.screenDistanceToWorld(
            left + pipWidth * slot + pipWidth / 2,
            Math.floor(emptyPipImage.height / 2) + 3,
          );
          return pipGeometry.applyMatrix(new THREE.Matrix4().makeTranslation(worldOffset.x, 0, worldOffset.y));
        });
        const geometry = y.BufferGeometryUtils.mergeBufferGeometries(pipGeometries);
        const mesh = this.useSpriteBatching
          ? createPipOverlayBatchedMesh(geometry, R.material!, v.BatchMode.Merging)
          : new THREE.Mesh(geometry, R.material);
        mesh.renderOrder = 999996;
        return mesh;
      }
      createControlGroupTexture(e: PipOverlayColor): PipOverlayCanvasTexture {
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d', {
          alpha: !1,
          });
        if (!context) throw new Error('Could not create control group canvas context');
        const borderSize = O;
        const digitSize = x;
        ((canvas.width = 10 * (digitSize.width + 2 * borderSize)),
          (canvas.height = digitSize.height + 2 * borderSize),
          (context.fillStyle = '#000'),
          context.fillRect(0, 0, canvas.width, canvas.height),
          (context.strokeStyle = e.asHexString()),
          (context.fillStyle = e.asHexString()),
          (context.font = 'bold 12px Arial, sans-serif'));
        for (let digit = 0; digit < 10; digit++) {
          const digitOffset = (digitSize.width + 2 * borderSize) * digit;
          (context.strokeRect(0.5 + digitOffset, 0.5, digitSize.width + 2 * borderSize - 1, canvas.height - 1), context.fillText(String(digit), digitOffset + borderSize + 0.5, digitSize.height));
        }
        const texture = new THREE.Texture(canvas) as PipOverlayCanvasTexture;
        return ((texture.minFilter = THREE.NearestFilter), (texture.magFilter = THREE.NearestFilter), (texture.needsUpdate = !0), texture);
      }
      createControlGroupSprite(e: number) {
        const ownerColor = this.gameObject.owner.color;
        const colorKey = ownerColor.asHex();
        R.controlGroupTextures.has(colorKey) || R.controlGroupTextures.set(colorKey, this.createControlGroupTexture(ownerColor));
        const texture = R.controlGroupTextures.get(colorKey)!;
        const geometry = d.SpriteUtils.createSpriteGeometry({
            texture,
            textureArea: {
              x: e * (x.width + 2 * O),
              y: 0,
              width: x.width + 2 * O,
              height: x.height + 2 * O,
            },
            camera: this.camera,
            align: {
              x: 1,
              y: -1,
            },
            scale: p.Coords.ISO_WORLD_SCALE,
          });
        let material = R.controlGroupMaterials.get(texture);
        material ||
          ((material = new THREE.MeshBasicMaterial({
            map: texture,
            alphaTest: 0.5,
            transparent: !0,
            depthTest: !1,
            flatShading: !0,
          })),
          R.controlGroupMaterials.set(texture, material));
        const mesh = this.useSpriteBatching ? createPipOverlayBatchedMesh(geometry, material, v.BatchMode.Merging) : new THREE.Mesh(geometry, material);
        return ((mesh.matrixAutoUpdate = !1), (mesh.renderOrder = 999996), mesh);
      }
      private createBuildingStatusTexture(text: string, color: PipOverlayColor): PipOverlayCanvasTexture {
        const canvas = r.OverlayUtils.createTextBox(text, {
          color: color.asHexString(),
          borderColor: color.asHexString(),
          backgroundColor: '#000',
          fontFamily: "'Fira Sans Condensed', Arial, sans-serif",
          fontSize: 12,
          fontWeight: '500',
          paddingTop: 5,
          paddingBottom: 5,
          paddingLeft: 2,
          paddingRight: 4,
        });
        const texture = new THREE.Texture(canvas) as PipOverlayCanvasTexture;
        texture.minFilter = THREE.NearestFilter;
        texture.magFilter = THREE.NearestFilter;
        texture.needsUpdate = true;
        return texture;
      }
      private createBuildingStatusGeometry(texture: PipOverlayCanvasTexture) {
        return d.SpriteUtils.createSpriteGeometry({
          texture,
          camera: this.camera,
          align: { x: 1, y: -1 },
          offset: { x: -Math.floor(texture.image.width / 2), y: -Math.floor(texture.image.height / 2) },
          scale: p.Coords.ISO_WORLD_SCALE,
        });
      }
      private createBuildingStatusMaterial(texture: PipOverlayCanvasTexture): ThreeMeshBasicMaterialLike {
        return new THREE.MeshBasicMaterial({
          map: texture,
          alphaTest: 0.5,
          transparent: true,
          depthTest: false,
          flatShading: true,
        });
      }
      createPrimaryFactorySprite() {
        if (!this.objectIsOpaqueToViewer()) {
          const ownerColor = this.gameObject.owner.color;
          const colorKey = ownerColor.asHex();
          R.primaryFactoryTextures.has(colorKey) || R.primaryFactoryTextures.set(colorKey,
            this.createBuildingStatusTexture(this.strings.get('TXT_PRIMARY'), ownerColor));
          const texture = R.primaryFactoryTextures.get(colorKey)!;
          const geometry = this.createBuildingStatusGeometry(texture);
          let material = R.primaryFactoryMaterials.get(texture);
          if (!material) {
            material = this.createBuildingStatusMaterial(texture);
            R.primaryFactoryMaterials.set(texture, material);
          }
          const mesh = this.useSpriteBatching ? createPipOverlayBatchedMesh(geometry, material, v.BatchMode.Merging) : new THREE.Mesh(geometry, material);
          return ((mesh.renderOrder = 999999), mesh);
        }
      }
      createVeteranIndicator(t: PipOverlayGameObject) {
        if (t.veteranLevel !== VeteranLevel.Veteran && t.veteranLevel !== VeteranLevel.Elite) return;
        // Yuri's Revenge uses frame 13 for the hospital cross. Its rank insignia follow it.
        const veteranFrame = S.Engine.getActiveEngine() === w.EngineType.YurisRevenge ? 14 : 13;
        const veteranImage = R.pipsFile.getImage(veteranFrame + (t.veteranLevel === VeteranLevel.Elite ? 1 : 0));
        const geometry = R.geometries.get(veteranImage)!;
        const mesh = this.useSpriteBatching
          ? createPipOverlayBatchedMesh(geometry, R.material!, v.BatchMode.Merging)
          : new THREE.Mesh(geometry, R.material);
        mesh.name = 'pip_veterancy';
        mesh.matrixAutoUpdate = false;
        mesh.renderOrder = 999996;
        mesh.receiveShadow = false;
        const pipBrdImage = R.pipBrdFile.getImage(t.isInfantry() ? 1 : 0);
        const screenOffset = computeVeteranIndicatorScreenOffset({
          isBuilding: t.isBuilding(),
          pipBrdHeight: pipBrdImage.height,
          pipBrdWidth: pipBrdImage.width,
          veteranPipWidth: veteranImage.width,
        });
        const worldOffset = p.Coords.screenDistanceToWorld(screenOffset.x, screenOffset.y);
        mesh.position.x = worldOffset.x;
        mesh.position.z = worldOffset.y;
        mesh.updateMatrix();
        return mesh;
      }
      get3DObject() {
        return this.rootObj;
      }
      update(e: number) {
        const gameObject = this.gameObject;
        if (gameObject.isDestroyed || gameObject.isCrashing) {
          this.clearPowerLabel();
          this.rootObj.visible = false;
        }
        else {
          gameObject.healthTrait.health !== this.lastHealth &&
            ((this.lastHealth = gameObject.healthTrait.health), (this.invalidatedElements[0] = !0));
          const selectionLevel = this.selectionModel.getSelectionLevel();
          this.updateHouseSelfHealIndicator(selectionLevel);
          this.invalidatedElements[0] &&
            (isPipOverlayElementVisible(0, selectionLevel, a.SelectionLevel) || isPipOverlayElementVisible(3, selectionLevel, a.SelectionLevel)) &&
            ((this.invalidatedElements[0] = void 0), this.updateHealthBarSprite(selectionLevel));
          const pipsDataKey = this.computePipsDataKey(gameObject);
          (this.lastPipsDataKey === pipsDataKey && this.lastOwner === gameObject.owner) ||
            ((this.lastPipsDataKey = pipsDataKey), (this.invalidatedElements[1] = !0));
          this.invalidatedElements[1] &&
            isPipOverlayElementVisible(1, selectionLevel, a.SelectionLevel) &&
            ((this.invalidatedElements[1] = void 0), this.updatePipsSprite());
          const controlGroupNumber = this.selectionModel.getControlGroupNumber();
          this.lastControlGroup !== controlGroupNumber && ((this.lastControlGroup = controlGroupNumber), (this.invalidatedElements[3] = !0));
          this.invalidatedElements[3] &&
            isPipOverlayElementVisible(3, selectionLevel, a.SelectionLevel) &&
            ((this.invalidatedElements[3] = void 0), this.updateControlGroupSprite(controlGroupNumber));
          const primaryFactory = isPrimaryFactory(gameObject);
          if (gameObject.isBuilding()) this.updatePowerLabel(selectionLevel, primaryFactory);
          (this.lastPrimaryFactory === primaryFactory && this.lastOwner === gameObject.owner) ||
            ((this.lastPrimaryFactory = primaryFactory), (this.invalidatedElements[4] = !0));
          this.invalidatedElements[4] &&
            isPipOverlayElementVisible(4, selectionLevel, a.SelectionLevel) &&
            ((this.invalidatedElements[4] = void 0), this.updatePrimaryFactorySprite(primaryFactory));
          const rallyPoint = (gameObject.isBuilding() && gameObject.rallyTrait?.getRallyPoint()) || void 0;
          let repairState: boolean;
          if (
            ((this.lastRallyPoint === rallyPoint && this.lastOwner === gameObject.owner) ||
              ((this.lastRallyPoint = rallyPoint), (this.invalidatedElements[5] = !0)),
            this.invalidatedElements[5] &&
            isPipOverlayElementVisible(5, selectionLevel, a.SelectionLevel) &&
              this.rallyLine &&
              ((this.invalidatedElements[5] = void 0), this.updateRallyPointLine(rallyPoint, this.rallyLine)),
            gameObject.isBuilding()
              ? (this.secureProgressSprite?.update(e),
                (repairState = !gameObject.autoRepairTrait.isDisabled()),
                this.lastRepairState !== repairState && ((this.lastRepairState = repairState), this.updateRepairWrenchSprite(repairState)))
              : this.unitCastBarSprite?.update(e),
            this.lastVeteranLevel !== gameObject.veteranLevel &&
              ((this.lastVeteranLevel = gameObject.veteranLevel), this.updateVeteranIndicatorSprite(gameObject)),
            this.updateFlyerHelper(selectionLevel, e),
            this.updateBehindAnim(e),
            this.updateUnitNameTag(),
            this.updateDebugLabel(),
            void 0 === this.lastSelectionLevel || this.lastSelectionLevel !== selectionLevel)
          ) {
            this.lastSelectionLevel = selectionLevel;
            const elements = new Map<PipOverlayElement, PipOverlayVisibleObject | undefined>([
              [0, this.healthBar],
              [2, this.selectionBox],
              [1, this.pipsSprite],
              [3, this.controlGroupSprite],
              [4, this.primaryFactorySprite],
              [5, this.rallyLine],
            ]);
            elements.forEach((element, elementType) => {
              element && (element.visible = isPipOverlayElementVisible(elementType, selectionLevel, a.SelectionLevel));
            });
          }
          this.lastOwner = gameObject.owner;
          this.lastDebugTextEnabled = this.debugTextEnabled.value;
          this.repairWrench?.setFrameOverride?.(this.getRepairWrenchFrame(), 1);
          this.repairWrench?.update(e);
        }
      }
      updateFlyerHelper(i: number, r: number) {
        if (this.flyHelper && this.gameObject.isUnit()) {
          const e = isFlyerHelperVisible(
            this.flyerHelperOpt.value,
            i,
            this.gameObject.zone === o.ZoneType.Air,
            n.FlyerHelperMode,
            a.SelectionLevel,
          );
          let t = this.flyHelper.get3DObject();
          var s;
          ((t.visible = e),
            e &&
              (this.flyHelper.update(r),
              (s = -p.Coords.tileHeightToWorld(this.gameObject.tileElevation)) !== t.position.y &&
                ((t.position.y = s), t.updateMatrix())));
        }
      }
      updateBehindAnim(e: number) {
        this.behindAnim &&
          (this.hiddenObjectsOpt.value &&
          this.gameObject.isSpawned &&
          this.gameObject.tile.occluded &&
          this.gameObject.art.canBeHidden &&
          this.gameObject.zone !== o.ZoneType.Air
            ? (this.behindAnim?.update(e),
              this.behindAnim.get3DObject()?.parent ||
                (this.behindAnim.create3DObject(),
                this.rootObj.add(this.behindAnim.get3DObject()),
                this.behindAnim.get3DObject().updateMatrix()))
            : this.behindAnim.get3DObject()?.parent && this.rootObj.remove(this.behindAnim.get3DObject()));
      }
      clearUnitNameTag() {
        (this.unitNameTag &&
          (this.rootObj?.remove(this.unitNameTag.get3DObject()),
          this.unitNameTag.dispose(),
          (this.unitNameTag = void 0)),
          (this.lastUnitNameTagKey = void 0));
      }
      private clearPowerLabel(): void {
        if (!this.powerLabel) return;
        const { mesh, material, texture } = this.powerLabel;
        this.rootObj.remove(mesh);
        mesh.geometry.dispose();
        material.dispose();
        texture.dispose();
        this.powerLabel = undefined;
      }
      private updatePowerLabel(selectionLevel: number, primaryFactory: boolean): void {
        const { owner, rules } = this.gameObject;
        const viewer = this.viewer.value;
        // Native DrawExtraInfo gives the primary factory label precedence over House power.
        const totals = (rules.power ?? 0) > 0 && !primaryFactory && selectionLevel >= a.SelectionLevel.Selected &&
          viewer && (owner === viewer || this.alliances.areAllied(owner, viewer))
          ? owner.powerTrait?.getEffectivePower() : undefined;
        if (!totals) {
          this.clearPowerLabel();
          return;
        }
        const { power, drain } = totals;
        if (this.powerLabel?.owner === owner && this.powerLabel.power === power && this.powerLabel.drain === drain) return;
        this.clearPowerLabel();

        const texture = this.createBuildingStatusTexture(this.strings.get('TXT_POWER_DRAIN2', power, drain), owner.color);
        const material = this.createBuildingStatusMaterial(texture);
        const mesh = new THREE.Mesh(this.createBuildingStatusGeometry(texture), material);
        mesh.name = 'selected_power_label';
        mesh.renderOrder = 999999;
        this.rootObj.add(mesh);
        this.powerLabel = { mesh, material, texture, power, drain, owner };
      }
      updateUnitNameTag() {
        if (!this.rootObj) return;
        if (!isUnitNameTagVisible(this.persistentHoverTags?.value ?? !1, this.gameObject, this.viewer?.value, this.alliances, this.mapRenderable?.mapShroud))
          return void this.clearUnitNameTag();
        let w = q.resolveUiNameText(this.gameObject.getUiName?.(), this.strings);
        if (!w) return void this.clearUnitNameTag();
        let E = w + '|' + this.gameObject.owner.color.asHex();
        if (this.lastUnitNameTagKey === E && this.unitNameTag) return;
        this.clearUnitNameTag();
        const unitNameTag = new l.DebugLabel(w, this.gameObject.owner.color.asHex(), this.camera);
        unitNameTag.create3DObject();
        const unitNameTagObject = requirePipOverlayLabelObject(unitNameTag);
        ((this.unitNameTag = unitNameTag),
          (unitNameTagObject.renderOrder = 999999),
          this.rootObj.add(unitNameTagObject),
          (this.rootObj.matrixWorldNeedsUpdate = !0),
          (unitNameTagObject.matrixWorldNeedsUpdate = !0),
          (this.lastUnitNameTagKey = E));
      }
      updateDebugLabel() {
        const debugLabelText = this.gameObject.debugLabel;
        if (
          this.gameObject.debugLabel !== this.lastDebugLabel ||
          this.gameObject.owner !== this.lastOwner ||
          this.debugTextEnabled.value !== this.lastDebugTextEnabled
        ) {
          ((this.lastDebugLabel = this.gameObject.debugLabel),
            this.debugLabel &&
              (this.rootObj.remove(this.debugLabel.get3DObject()), this.debugLabel.dispose(), (this.debugLabel = void 0)));
          if (debugLabelText && this.debugTextEnabled.value) {
            const debugLabel = new l.DebugLabel(debugLabelText, this.gameObject.owner.color.asHex(), this.camera);
            debugLabel.create3DObject();
            const debugLabelObject = requirePipOverlayLabelObject(debugLabel);
            ((this.debugLabel = debugLabel), (debugLabelObject.renderOrder = 999999), this.rootObj.add(debugLabelObject));
          }
        }
      }
      updateRepairWrenchSprite(repairing: boolean) {
        if (this.repairWrench) {
          this.rootObj.remove(this.repairWrench.get3DObject());
          this.repairWrench.dispose();
          this.repairWrench = undefined;
        }
        if (!repairing) return;
        const wrench = this.repairWrench = this.createRepairWrench();
        wrench.create3DObject();
        this.rootObj.add(wrench.get3DObject());
      }
      updateHouseSelfHealIndicator(selectionLevel: number) {
        const object = this.gameObject;
        const viewer = this.viewer?.value;
        const indicator = viewer && object.houseSelfHealTrait &&
          isPipOverlayElementVisible(0, selectionLevel, a.SelectionLevel) &&
          (viewer === object.owner || this.alliances.areAllied(object.owner, viewer))
          ? object.houseSelfHealTrait.getIndicator(object.owner, object.healthTrait.health)
          : undefined;
        if (this.houseSelfHealFrame !== indicator?.frame) {
          if (this.houseSelfHealIndicator) this.rootObj.remove(this.houseSelfHealIndicator);
          this.houseSelfHealIndicator = undefined;
          this.houseSelfHealFrame = indicator?.frame;
          if (indicator && indicator.frame < R.pipsFile.numImages) {
            const image = R.pipsFile.getImage(indicator.frame);
            const geometry = R.geometries.get(image)!;
            const mesh = this.useSpriteBatching
              ? createPipOverlayBatchedMesh(geometry, R.material!, v.BatchMode.Merging)
              : new THREE.Mesh(geometry, R.material);
            mesh.name = 'pip_house_self_heal';
            mesh.matrixAutoUpdate = false;
            mesh.renderOrder = 999996;
            mesh.receiveShadow = false;
            const offset = object.isInfantry() ? p.Coords.screenDistanceToWorld(15, -25) : p.Coords.screenDistanceToWorld(23, -22);
            mesh.position.x = offset.x;
            mesh.position.z = offset.y;
            mesh.updateMatrix();
            this.rootObj.add(mesh);
            this.houseSelfHealIndicator = mesh;
          }
        }
        if (!indicator || !this.houseSelfHealIndicator) return;
        if (indicator.pulsing && !R.houseSelfHealPulseMaterial) {
          R.houseSelfHealPulseMaterial = new T.PaletteBasicMaterial({
            map: R.atlasCache!.getTexture(),
            palette: m.TextureUtils.textureFromPalette(this.palette),
            alphaTest: 0.5,
            transparent: true,
            flatShading: true,
            opacity: 0.5,
            depthTest: false,
          });
        }
        this.houseSelfHealIndicator.material = indicator.pulsing ? R.houseSelfHealPulseMaterial! : R.material!;
      }
      updateVeteranIndicatorSprite(e: PipOverlayGameObject) {
        if (this.veteranIndicator) this.rootObj.remove(this.veteranIndicator);
        const indicator = this.createVeteranIndicator(e);
        this.veteranIndicator = indicator;
        if (indicator) this.rootObj.add(indicator);
      }
      updateRallyPointLine(e: PipOverlayRallyPoint | undefined, t: PipOverlayRallyLine) {
        ((t.visible = !1),
          e &&
            (this.objectIsOpaqueToViewer() ||
              ((t.sourcePos = this.gameObject.position.worldPosition),
              (t.targetPos = p.Coords.tile3dToWorld(e.rx + 0.5, e.ry + 0.5, e.z)),
              (t.color = new THREE.Color(this.gameObject.owner.color.asHex())),
              (t.needsUpdate = !0),
              (t.visible = !0))));
      }
      updatePrimaryFactorySprite(e: boolean) {
        var t;
        (this.primaryFactorySprite && this.rootObj.remove(this.primaryFactorySprite),
          !e || ((t = this.primaryFactorySprite = this.createPrimaryFactorySprite()) && this.rootObj.add(t)));
      }
      updateControlGroupSprite(i: number | undefined) {
        if ((this.controlGroupSprite && this.rootObj.remove(this.controlGroupSprite), void 0 !== i)) {
          let e = (this.controlGroupSprite = this.createControlGroupSprite(i)),
            t = this.gameObject;
          var r;
          (t.isBuilding()
            ? ((e.position.x = 1),
              (e.position.y = p.Coords.tileHeightToWorld(t.art.height - 0.5)),
              (e.position.z = p.Coords.getWorldTileSize() * t.art.foundation.height))
            : t.isInfantry()
              ? ((r = p.Coords.screenDistanceToWorld(
                  -(x.width + 2 * O + R.pipBrdFile.getImage(1).width / 2 + 1),
                  -R.pipBrdFile.height / 2,
                )),
                (e.position.x = r.x),
                (e.position.y = this.healthBar.position.y),
                (e.position.z = r.y))
              : ((r = p.Coords.screenDistanceToWorld(-R.pipBrdFile.getImage(0).width / 2, R.pipBrdFile.height / 2)),
                (e.position.x = r.x),
                (e.position.y = this.healthBar.position.y),
                (e.position.z = r.y)),
            e.updateMatrix(),
            this.rootObj.add(e));
        }
      }
      updatePipsSprite() {
        this.pipsSprite && (this.rootObj.remove(this.pipsSprite), (this.pipsSprite = void 0));
        let t = this.gameObject,
          r;
        if (t.isBuilding()) r = this.createBuildingOccupationInfo(t);
        else if (!this.objectIsOpaqueToViewer()) {
          const mindControlFrames = computeMindControlPipFrames(t);
          if (mindControlFrames) r = this.createMobilePipRow(mindControlFrames, 0, 4);
          else {
            const e = computePipSpriteData(t, this.paradropRules.paradropPlane, u.PipColor);
            e && (r = this.createPipsSprite(e.colors, e.slotCount, e.alternatePalette));
          }
        }
        r && (r.updateMatrix(), this.rootObj.add(r), (this.pipsSprite = r));
      }
      computePipsDataKey(e: PipOverlayGameObject) {
        if (e.rules.mindControlPips && !(e.isBuilding() && e.rules.pipsDrawForAll) && this.objectIsOpaqueToViewer()) return;
        return computePipsDataKey(e);
      }
      updateHealthBarSprite(i: number) {
        if (this.healthBar) {
          if ((this.rootObj.remove(this.healthBar), this.gameObject.isBuilding()))
            this.healthBar = this.createBuildingHealthBar(this.gameObject);
          else {
            let { healthBarWrapper: e, selectionBox: t } = this.createUnitHealthBar(this.gameObject);
            ((this.healthBar = e), (this.selectionBox = t), (t.visible = isPipOverlayElementVisible(2, i, a.SelectionLevel)));
          }
          this.rootObj.add(this.healthBar);
        }
      }
      createRepairWrench() {
        const wrench = this.animFactory!('WRENCH');
        wrench.setRenderOrder(999998);
        return wrench;
      }
      objectIsOpaqueToViewer() {
        return objectIsOpaqueToViewer(this.gameObject, this.viewer.value, this.alliances);
      }
      dispose() {
        this.clearPowerLabel();
        (this.disposables.dispose(),
          this.unitCastBarSprite?.dispose(),
          this.secureProgressSprite?.dispose(),
          this.repairWrench?.dispose(),
          this.flyHelper?.dispose(),
          this.behindAnim?.dispose(),
          this.debugLabel?.dispose(),
          (this.animFactory = void 0));
      }
    }),
  (R.atlasImageHandles = new Map()),
  (R.geometries = new Map()),
  (R.buildingHealthGeoCache = new Map()),
  (R.unitHealthGeoCache = new Map()),
  (R.unitHealthTextures = new Map()),
  (R.unitHealthMaterials = new Map()),
  (R.controlGroupTextures = new Map()),
  (R.controlGroupMaterials = new Map()),
  (R.primaryFactoryTextures = new Map()),
  (R.primaryFactoryMaterials = new Map()));
export { __export_PipOverlay as PipOverlay };
