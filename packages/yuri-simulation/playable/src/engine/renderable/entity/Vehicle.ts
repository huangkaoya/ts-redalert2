import { clip as clipLine } from '../../../runtime/liang-barsky';
import { ROCKING_TICKS } from '../../../game/gameobject/Vehicle';
import { Coords } from '../../../game/Coords';
import { WithPosition } from '../WithPosition';
import { DebugUtils } from '../../gfx/DebugUtils';
import { ShpRenderable } from '../ShpRenderable';
import { ImageFinder } from '../../ImageFinder';
import { MapSpriteTranslation } from '../MapSpriteTranslation';
import { Animation, AnimationState } from '../../Animation';
import { AnimProps } from '../../AnimProps';
import { IniSection } from '../../../data/IniSection';
import { SimpleRunner } from '../../animation/SimpleRunner';
import { getRandomInt } from '../../../util/math';
import { ObjectType } from '../../type/ObjectType';
import { SpeedType } from '../../../game/type/SpeedType';
import { HighlightAnimRunner } from './HighlightAnimRunner';
import { VeteranLevel } from '../../../game/gameobject/unit/VeteranLevel';
import { HarvesterStatus } from '../../../game/gameobject/trait/HarvesterTrait';
import { DeathType } from '../../../game/gameobject/common/DeathType';
import { FacingUtil } from '../../../game/gameobject/unit/FacingUtil';
import { ZoneType } from '../../../game/gameobject/unit/ZoneType';
import { InvulnerableAnimRunner } from './InvulnerableAnimRunner';
import { GameSpeed } from '../../../game/GameSpeed';
import { BoxIntersectObject3D } from './BoxIntersectObject3D';
import { RotorHelper } from './unit/RotorHelper';
import { ExtraLightHelper } from './unit/ExtraLightHelper';
import { DebugRenderable } from '../DebugRenderable';
import { MathUtils } from '../../gfx/MathUtils';
import { Color } from '../../../util/Color';
import { SparkFx } from '../fx/SparkFx';
import type { Anim } from './Anim';
import type { Palette } from '../../../data/Palette';
import type {
  VehicleAnimRenderable,
  VehicleAnimationRunner,
  VehicleGameObject,
  VehicleGameSpeed,
  VehicleImage,
  VehicleLighting,
  VehicleObjectArt,
  VehicleObjectRules,
  VehiclePlaceholder,
  VehiclePlugin,
  VehiclePosition,
  VehicleRenderableManager,
  VehicleRoot,
  VehicleRules,
  VehicleThreeRuntime,
  VehicleVector,
  VehicleVxlBuilder,
  VehicleVxlBuilderFactory,
  VehicleShpRenderable,
  VehicleWorldSound,
} from './VehicleTypes';
import type { PipOverlayRenderable } from './PipOverlayTypes';
import { isMemoryCompressionEnabled } from '../../../util/MemoryCompressionRuntime';
import { FileNotFoundError } from '../../../data/vfs/FileNotFoundError';
import { TOY_DIAGNOSTIC_BUILD, isToyDiagnosticBuild } from '../../../diagnostics/ToyDiagnosticBuild';

const ThreeRuntime = THREE as never as VehicleThreeRuntime;
const warnedMissingRotorSections = new Set();
function warnMissingRotorSection(objectName: string, sectionName: string): void {
  const key = `${objectName}:${sectionName}`;
  if (warnedMissingRotorSections.has(key)) return;
  warnedMissingRotorSections.add(key);
  console.warn(`Vehicle "${objectName}" VXL section "${sectionName}" not found. Skipping configured rotor.`);
}
const ROCKING_ANGLE = Math.PI / 4;
enum SquidGrabAnimType {
  Grab,
  Shake1,
  Shake2,
}

export class Vehicle {
  private readonly memoryCompression = isMemoryCompressionEnabled();
  private readonly rotorSpeeds: number[] = [];
  private readonly vxlBuilders: VehicleVxlBuilder[] = [];
  private readonly plugins: VehiclePlugin[] = [];
  private readonly gameObject: VehicleGameObject;
  private readonly rules: VehicleRules;
  private readonly imageFinder: { findByObjectArt(art: VehicleObjectArt): VehicleImage };
  private readonly voxels: ReadonlyMap<string, unknown>;
  private readonly voxelAnims: ReadonlyMap<string, unknown>;
  private readonly camera: ThreeOrthographicCameraLike;
  private readonly lighting: VehicleLighting;
  private readonly debugFrame: { value: boolean };
  private readonly gameSpeed: VehicleGameSpeed;
  private readonly selectionModel: unknown;
  private readonly vxlBuilderFactory: VehicleVxlBuilderFactory;
  private readonly useSpriteBatching: boolean;
  private readonly pipOverlay: PipOverlayRenderable<VehicleRoot> | undefined;
  private readonly worldSound: VehicleWorldSound | undefined;
  private readonly highlightAnimRunner: InstanceType<typeof HighlightAnimRunner>;
  private readonly invulnAnimRunner: InstanceType<typeof InvulnerableAnimRunner>;
  private readonly objectRules: VehicleObjectRules;
  private readonly objectArt: VehicleObjectArt;
  private readonly label: string;
  private palette: Palette;
  private paletteRemaps: Palette[];
  private lastOwnerColor: VehicleGameObject['owner']['color'];
  private lastOffline = false;
  private renderedPowerSpark: NonNullable<VehicleGameObject['poweredUnitTrait']>['lastSpark'];
  private deploymentAnimation: Anim | undefined;
  private deploymentAnimationReady = false;
  private withPosition: VehiclePosition;
  private baseShpExtraLight!: VehicleVector;
  private baseVxlExtraLight!: VehicleVector;
  private shpExtraLight!: VehicleVector;
  private vxlExtraLight!: VehicleVector;
  private target: VehicleRoot | undefined;
  private tiltObj!: VehicleRoot;
  private dirWrapObj!: VehicleRoot;
  private mainObj!: VehicleRoot;
  private rockingTiltObj!: VehicleRoot;
  private posObj: VehicleRoot | undefined;
  private mainVxl: VehicleRoot | undefined;
  private deployedVxl: VehicleRoot | undefined;
  private turretSpinAngle = 0;
  private lastTurretSpinTime: number | undefined;
  private bodyVxlBuilder: VehicleVxlBuilder | undefined;
  private noSpawnAltVxl: VehicleRoot | undefined;
  private harvesterAltVxl: VehicleRoot | undefined;
  private truckAltVxl: VehicleRoot | undefined;
  private allTurrets: (VehicleRoot | undefined)[] = [];
  private turret: VehicleRoot | undefined;
  private barrel: VehicleRoot | undefined;
  private rotors: VehicleRoot[] | undefined;
  private rotorDefs: NonNullable<VehicleObjectArt['rotors']> | undefined;
  private placeholder: VehiclePlaceholder | undefined;
  private shpRenderable: VehicleShpRenderable | undefined;
  private shpAnimRunner: VehicleAnimationRunner | undefined;
  private chargeTurretRunner: VehicleAnimationRunner | undefined;
  private renderableManager: VehicleRenderableManager | undefined;
  private sinkWakeAnims: VehicleAnimRenderable[] = [];
  private squidGrabAnim: VehicleAnimRenderable | undefined;
  private ambientSound: { stop(): void } | undefined;
  private resolveObjectRemove: ((value?: void | PromiseLike<void>) => void) | undefined;
  private currentTurretIdx: number | undefined;
  private lastVeteranLevel: VehicleGameObject['veteranLevel'] | undefined;
  private lastElevation: number | undefined;
  private lastBerserk = false;
  private lastInvulnerable: boolean | undefined;
  private lastWarpedOut: boolean | undefined;
  private lastCloaked: boolean | undefined;
  private lastSubmerged: boolean | undefined;
  private lastDirection: number | undefined;
  private lastDirectionDelta: number | undefined;
  private lastMoving: boolean | undefined;
  private lastFiring: boolean | undefined;
  private lastRockingFacing: number | undefined;
  private lastSquidGrabbed: boolean | undefined;
  private lastTilt: { pitch: number; yaw: number } | undefined;
  private lastTurretFacing: number | undefined;
  private destroyStartTime: number | undefined;
  private rockingStartTime: number | undefined;
  private rockingFactor = 0;
  private rockingPoint!: VehicleVector;
  private rockingAxis!: VehicleVector;

  constructor(gameObject: VehicleGameObject, rules: VehicleRules, _theater: unknown, imageFinder: Vehicle['imageFinder'], _imageFinderConfig: unknown, voxels: ReadonlyMap<string, unknown>, voxelAnims: ReadonlyMap<string, unknown>, palette: Palette, camera: ThreeOrthographicCameraLike, lighting: VehicleLighting, debugFrame: { value: boolean }, gameSpeed: VehicleGameSpeed, selectionModel: unknown, vxlBuilderFactory: VehicleVxlBuilderFactory, useSpriteBatching: boolean, pipOverlay: PipOverlayRenderable<VehicleRoot> | undefined, worldSound: VehicleWorldSound | undefined) {
    this.gameObject = gameObject;
    this.rules = rules;
    this.imageFinder = imageFinder;
    this.voxels = voxels;
    this.voxelAnims = voxelAnims;
    this.palette = palette;
    this.camera = camera;
    this.lighting = lighting;
    this.debugFrame = debugFrame;
    this.gameSpeed = gameSpeed;
    this.selectionModel = selectionModel;
    this.vxlBuilderFactory = vxlBuilderFactory;
    this.useSpriteBatching = useSpriteBatching;
    this.pipOverlay = pipOverlay;
    this.worldSound = worldSound;
    this.highlightAnimRunner = new HighlightAnimRunner(this.gameSpeed);
    this.invulnAnimRunner = new InvulnerableAnimRunner(this.gameSpeed);
    this.objectRules = gameObject.rules;
    this.objectArt = gameObject.art;
    this.label = 'vehicle_' + this.objectRules.name;
    this.paletteRemaps = [...this.rules.colors.values()].map((color) => this.palette.clone().remap(color));
    this.palette.remap(this.gameObject.owner.color);
    this.lastOwnerColor = this.gameObject.owner.color;
    this.updateBaseLight();
    this.vxlExtraLight = new ThreeRuntime.Vector3().copy(this.baseVxlExtraLight);
    this.shpExtraLight = new ThreeRuntime.Vector3().copy(this.baseShpExtraLight);
    this.withPosition = new WithPosition();
  }
  updateBaseLight(): void {
    this.baseShpExtraLight = this.lighting
      .compute(this.objectArt.lightingType, this.gameObject.tile, this.gameObject.tileElevation)
      .addScalar(-1)
      .addScalar(this.rules.audioVisual.extraUnitLight);
    this.baseVxlExtraLight = new ThreeRuntime.Vector3().addScalar(
      this.lighting.computeNoAmbient(
        this.objectArt.lightingType,
        this.gameObject.tile,
        this.gameObject.tileElevation,
      ) + this.rules.audioVisual.extraUnitLight,
    );
  }
  registerPlugin(plugin: import('./plugin/EntityPluginTypes').RenderableEntityPlugin): void {
    this.plugins.push(plugin as VehiclePlugin);
  }
  updateLighting(): void {
    this.plugins.forEach((plugin) => plugin.updateLighting?.());
    this.updateBaseLight();
    this.vxlExtraLight.copy(this.baseVxlExtraLight);
    this.shpExtraLight.copy(this.baseShpExtraLight);
  }
  get3DObject(): VehicleRoot | undefined {
        return this.target;
      }
  create3DObject(): void {
    let target = this.get3DObject();
    if (target) return;
    target = new BoxIntersectObject3D(
      new ThreeRuntime.Vector3(1, 1 / 3, 1).multiplyScalar(Coords.LEPTONS_PER_TILE),
    ) as unknown as VehicleRoot;
    target.name = this.label;
    target.userData.id = this.gameObject.id;
    this.target = target;
    target.matrixAutoUpdate = false;
    this.withPosition.matrixUpdate = true;
    this.withPosition.applyTo(this);
    this.createObjects(target);
    this.vxlBuilders.forEach((builder) => builder.setExtraLight(this.vxlExtraLight));
    this.shpRenderable?.setExtraLight(this.shpExtraLight);
    if (this.pipOverlay) {
      this.pipOverlay.create3DObject();
      this.posObj?.add(this.pipOverlay.get3DObject());
    }
  }
  updateClippingPlanes(height: number, force = false): void {
    if (!force && (!this.objectRules.naval || this.objectRules.underwater)) return;
    const worldHeight = Coords.tileHeightToWorld(height);
    const planes = [new ThreeRuntime.Plane(new ThreeRuntime.Vector3(0, 1, 0), -worldHeight)];
    this.vxlBuilders.forEach((builder) => builder.setClippingPlanes(planes));
  }
  getIntersectTarget(): VehicleRoot | undefined { return this.target; }
  getUiName(): string {
    const override = this.plugins.reduce<string | undefined>((name, plugin) => plugin.getUiNameOverride?.() ?? name, undefined);
    return override ?? this.gameObject.getUiName();
  }
  get onPositionUpdate() {
    return this.withPosition.onPositionUpdate;
  }
  setPosition(position: ThreeVector3Like): void {
    const dockable = this.gameObject.dockableTrait as
      | {
          dock?: {
            rules?: { bunker?: boolean };
            tile?: { rx: number; ry: number };
            getFoundation?: () => { width: number; height: number };
            tankBunkerTrait?: { wallPhase?: string };
          };
          lingerBunker?: {
            rules?: { bunker?: boolean };
            tile?: { rx: number; ry: number };
            getFoundation?: () => { width: number; height: number };
            tankBunkerTrait?: { wallPhase?: string };
            isDisposed?: boolean;
          };
          clearLingerBunker?: () => void;
        }
      | undefined;
    const dock = dockable?.dock;
    const linger = dockable?.lingerBunker;
    const unitTile = this.gameObject.tile;
    const onFoundation = (
      bunker: { tile?: { rx: number; ry: number }; getFoundation?: () => { width: number; height: number } } | undefined,
    ): boolean => {
      if (!bunker?.tile || !unitTile) return false;
      const foundation = bunker.getFoundation?.() ?? { width: 2, height: 2 };
      return (
        unitTile.rx >= bunker.tile.rx &&
        unitTile.rx < bunker.tile.rx + foundation.width &&
        unitTile.ry >= bunker.tile.ry &&
        unitTile.ry < bunker.tile.ry + foundation.height
      );
    };
    // Keep the pit sandwich while docked, and after EmptyBunker while walls-down
    // still plays or the hull remains on the foundation (otherwise undock drops
    // RO=3 and the descending front wall covers the tank).
    const lingerActive =
      !!linger &&
      !linger.isDisposed &&
      !!linger.rules?.bunker &&
      (linger.tankBunkerTrait?.wallPhase === 'down' || onFoundation(linger));
    if (linger && !lingerActive) dockable?.clearLingerBunker?.();
    const inBunkerSandwich = !!dock?.rules?.bunker || lingerActive;
    const wallPhase =
      linger?.tankBunkerTrait?.wallPhase ?? dock?.tankBunkerTrait?.wallPhase ?? null;
    // Occupied: 坑底(1) < 后墙(2) < 坦克(3) < 前墙(4).
    // Walls-down (SpecialAnimThree/Four) sprites are taller solid frames that
    // fully cover the pit at RO=4; keep the hull above them while exiting.
    const BUNKER_TANK_RENDER_ORDER = wallPhase === 'down' ? 5 : 3;
    const y = inBunkerSandwich
      ? position.y + Coords.tileHeightToWorld(0.5)
      : position.y;
    this.withPosition.setPosition(position.x, y, position.z);
    if (inBunkerSandwich) {
      const root = this.get3DObject() as
        | {
            position?: { x: number; y: number; z: number };
            updateMatrix?: () => void;
          }
        | undefined;
      if (root) {
        // Extra camera bias while walls drop so the transparent VXL sorts
        // clearly ahead of the descending SHP frames.
        const bias =
          (wallPhase === 'down' ? 14 : 6) * Coords.ISO_WORLD_SCALE;
        MathUtils.translateTowardsCamera(root as never, this.camera, bias);
        // Only touch renderOrder on hull meshes (VXL materials are shared —
        // never mutate depthTest on them). Floor/walls disable their own depth
        // so this RO places the hull in the transparent sandwich.
        const orderHull = (obj: { traverse?: (fn: (n: { isMesh?: boolean; renderOrder?: number }) => void) => void } | undefined) => {
          obj?.traverse?.((node) => {
            if (!node.isMesh) return;
            node.renderOrder = BUNKER_TANK_RENDER_ORDER;
          });
        };
        orderHull(this.mainVxl as never);
        orderHull(this.turret as never);
        orderHull(this.noSpawnAltVxl as never);
        orderHull(this.harvesterAltVxl as never);
        orderHull(this.truckAltVxl as never);
        orderHull(this.mainObj as never);
        root.updateMatrix?.();
      }
    }
  }
  getPosition(): VehicleVector { return this.withPosition.getPosition(); }
  highlight(): void {
    if (this.plugins.some((plugin) => plugin.shouldDisableHighlight?.())) return;
    if (this.highlightAnimRunner.animation.getState() !== AnimationState.RUNNING) this.highlightAnimRunner.animate(2);
  }
  update(time: number, interpolation = 0): void {
    this.plugins.forEach((plugin) => plugin.update(time));
    this.pipOverlay?.update(time);
    if (this.gameObject.veteranLevel !== this.lastVeteranLevel) {
      if (this.gameObject.veteranLevel === VeteranLevel.Elite && this.lastVeteranLevel !== undefined)
        this.highlightAnimRunner.animate(30);
      this.lastVeteranLevel = this.gameObject.veteranLevel;
    }
    const elevation = this.gameObject.tile.z + this.gameObject.tileElevation;
    const elevationChanged = this.lastElevation === undefined || this.lastElevation !== elevation;
    if (elevationChanged) {
      this.lastElevation = elevation;
      this.updateBaseLight();
      this.updateClippingPlanes(this.gameObject.tile.z);
    }
    const invulnerable = this.gameObject.invulnerableTrait.isActive();
    const invulnerabilityChanged = invulnerable !== this.lastInvulnerable;
    this.lastInvulnerable = invulnerable;
    const highlightChanged = this.highlightAnimRunner.shouldUpdate();
    if (highlightChanged) this.highlightAnimRunner.tick(time);
    if (invulnerable && invulnerabilityChanged) this.invulnAnimRunner.animate();
    if (this.invulnAnimRunner.shouldUpdate()) this.invulnAnimRunner.tick(time);
    const warpedOut = this.gameObject.warpedOutTrait.isActive();
    const warpedOutChanged = warpedOut !== this.lastWarpedOut;
    this.lastWarpedOut = warpedOut;
    const cloaked = this.gameObject.cloakableTrait?.isCloaked();
    const cloakedChanged = cloaked !== this.lastCloaked;
    this.lastCloaked = cloaked;
    const submerged = this.gameObject.submergibleTrait?.isSubmerged();
    const submergedChanged = submerged !== this.lastSubmerged;
    this.lastSubmerged = submerged;
    if (warpedOutChanged || cloakedChanged || submergedChanged) {
      const opacity = warpedOut || cloaked || submerged ? 0.5 : 1;
      this.shpRenderable?.setOpacity(opacity);
      this.shpRenderable?.setFlat(!!submerged);
      this.vxlBuilders.forEach((builder) => {
        builder.setOpacity(opacity);
        builder.setShadow(!submerged);
      });
      this.placeholder?.setOpacity(opacity);
    }
    const berserk = this.gameObject.berserkTrait?.isActive() ?? false;
    if (elevationChanged || invulnerabilityChanged || invulnerable || highlightChanged) {
      const invulnerabilityAmount = invulnerable ? this.invulnAnimRunner.getValue() : 0;
      const highlightAmount = (highlightChanged ? this.highlightAnimRunner.getValue() : 0) || invulnerabilityAmount;
      const ambientIntensity = this.lighting.getAmbientIntensity();
      ExtraLightHelper.multiplyVxl(this.vxlExtraLight, this.baseVxlExtraLight, ambientIntensity, highlightAmount);
      ExtraLightHelper.multiplyShp(this.shpExtraLight, this.baseShpExtraLight, highlightAmount);
    }
    if (berserk !== this.lastBerserk) {
      this.lastBerserk = berserk;
      const word = berserk ? this.rules.audioVisual.berserkColorWord ?? 0 : 0;
      this.vxlBuilders.forEach(builder => builder.setColorAddWord(word));
    }
    if (this.gameObject.isDestroyed && this.resolveObjectRemove) {
      if (this.squidGrabAnim) {
        this.posObj?.remove(this.squidGrabAnim.get3DObject());
        this.squidGrabAnim.dispose();
        this.squidGrabAnim = undefined;
      }
      if (!this.destroyStartTime) this.destroyStartTime = time;
      if (this.isSinker()) {
        const sinkProgress = (time - this.destroyStartTime) / 3000;
        const sunk = sinkProgress >= 1;
        if (sunk) this.mainObj.visible = false;
        else {
          if (this.objectRules.naval) this.mainObj.rotation.x = (Math.PI / 4) * sinkProgress;
          this.mainObj.position.y = -16 * Coords.ISO_WORLD_SCALE * sinkProgress;
          this.mainObj.position.z = 8 * Coords.ISO_WORLD_SCALE * sinkProgress;
          this.mainObj.updateMatrix();
        }
        this.sinkWakeAnims.forEach((animation) => animation.update(time));
        let allWakeAnimationsFinished = false;
        if (!this.sinkWakeAnims.filter((animation) => !animation.isAnimFinished()).length) {
          const target = this.get3DObject();
          if (target) this.sinkWakeAnims.forEach((animation) => target.remove(animation.get3DObject()));
          this.sinkWakeAnims.length = 0;
          allWakeAnimationsFinished = true;
        }
        if (sunk && allWakeAnimationsFinished) this.resolveObjectRemove();
      }
      return;
    }
    if (this.gameObject.warpedOutTrait.isActive()) return;
    let direction = (Math.floor(this.gameObject.direction + this.gameObject.spinVelocity * interpolation) + 360) % 360;
    const directionChanged = direction !== this.lastDirection;
    if (
      directionChanged &&
      this.lastDirection !== undefined &&
      this.objectArt.isVoxel &&
      this.gameObject.zone === ZoneType.Air
    ) {
      const directionDelta = direction - this.lastDirection;
      if (
        this.lastDirectionDelta !== undefined &&
        Math.abs(directionDelta) < 2 &&
        Math.abs(this.lastDirectionDelta) < 2 &&
        Math.sign(directionDelta) !== Math.sign(this.lastDirectionDelta)
      ) direction = this.lastDirection;
      else this.lastDirectionDelta = directionDelta;
    }
    this.lastDirection = direction;
    const ownerColor = this.gameObject.owner.color;
    const poweredUnit = this.gameObject.poweredUnitTrait;
    const offline = poweredUnit?.isOffline() ?? false;
    const ownerChanged = this.lastOwnerColor !== ownerColor;
    if (ownerChanged || this.lastOffline !== offline) {
      if (ownerChanged) this.palette.remap(ownerColor);
      this.lastOwnerColor = ownerColor;
      this.lastOffline = offline;
      const displayPalette = offline ? this.palette.clone() : this.palette;
      if (offline) {
        // The retail voxel draw halves brightness without replacing the house colors.
        displayPalette.setColors(this.palette.colors.map((color) => Color.fromRgb(color.r >> 1, color.g >> 1, color.b >> 1)));
      }
      this.vxlBuilders.forEach((builder) => builder.setPalette(displayPalette));
      this.shpRenderable?.setPalette(displayPalette);
      this.placeholder?.setPalette(displayPalette);
    }
    const spark = poweredUnit?.lastSpark;
    if (spark && this.renderedPowerSpark !== spark && this.renderableManager) {
      this.renderedPowerSpark = spark;
      this.renderableManager.addEffect(new SparkFx(
        new ThreeRuntime.Vector3(spark.x, spark.y, spark.z),
        new ThreeRuntime.Color(spark.color),
        spark.spawnFrames / GameSpeed.BASE_TICKS_PER_SECOND,
        this.gameSpeed,
        spark.particleCount,
        spark.light,
      ));
    }
    const moving = this.gameObject.isMoving || (!this.objectArt.isVoxel && !!this.gameObject.spinVelocity);
    const firing = this.gameObject.isFiring;
    const movingChanged = this.lastMoving === undefined || this.lastMoving !== moving;
    const firingChanged = this.lastFiring === undefined || this.lastFiring !== firing;
    if (interpolation > 0 && (moving || movingChanged)) {
      const position = this.gameObject.moveTrait.velocity.clone().multiplyScalar(interpolation).add(this.gameObject.position.worldPosition);
      this.setPosition(position);
    }
    if (movingChanged || firingChanged) {
      this.lastMoving = moving;
      this.lastFiring = firing;
      if (!this.objectArt.isVoxel) this.updateShapeAnimation(moving, firing);
    }
    let turretChanged: boolean;
    if (this.gameObject.rules.isChargeTurret) {
      if (firingChanged && firing) {
        const props = new AnimProps(new IniSection('dummy'), this.gameObject.rules.turretCount);
        props.reverse = true;
        props.rate = 5;
        this.chargeTurretRunner = Object.assign(new SimpleRunner(), {
          animation: new Animation(props, this.gameSpeed),
        });
      }
      this.chargeTurretRunner?.tick(time);
      const turretIndex = this.chargeTurretRunner?.getCurrentFrame() ?? 0;
      turretChanged = turretIndex !== this.currentTurretIdx;
      this.currentTurretIdx = turretIndex;
      if (this.chargeTurretRunner?.animation?.getState() === AnimationState.STOPPED)
        this.chargeTurretRunner = undefined;
    } else {
      turretChanged = this.gameObject.turretNo !== this.currentTurretIdx;
      this.currentTurretIdx = this.gameObject.turretNo;
    }
    if (this.objectArt.isVoxel) {
      this.updateVxlRotation(direction, directionChanged, time, interpolation);
      this.updateDeploymentAnimation();
      this.updateBodyVxl();
      const rockingFacing = this.gameObject.rocking?.facing;
      const rockingChanged = rockingFacing !== this.lastRockingFacing;
      this.lastRockingFacing = rockingFacing;
      const rockingFactor = this.gameObject.rocking?.factor;
      if (rockingChanged && rockingFacing !== undefined && rockingFactor !== undefined && rockingFactor > 0)
        this.startRocking(rockingFacing, rockingFactor, time);
      const squidGrabbed = !(
        !this.gameObject.parasiteableTrait?.isInfested() ||
        !this.gameObject.parasiteableTrait.getParasite()?.rules.organic
      );
      const squidGrabbedChanged = squidGrabbed !== this.lastSquidGrabbed;
      this.lastSquidGrabbed = squidGrabbed;
      this.updateRocking(time, squidGrabbed);
      if (this.gameObject.turretTrait && (this.objectRules.turretCount > 1 || this.memoryCompression) && turretChanged)
        this.updateActiveTurret(this.currentTurretIdx);
      this.updateSquidGrab(time, squidGrabbed, squidGrabbedChanged, directionChanged, direction, rockingFacing, rockingChanged);
    } else if (this.shpAnimRunner) {
      this.shpAnimRunner.tick(time);
      this.updateShapeFrame(direction, moving, firing);
    }
  }
  updateVxlRotation(direction: number, directionChanged: boolean, time: number, interpolation = 0): void {
    const tilt = this.gameObject.tilterTrait?.tilt ?? { yaw: 0, pitch: 0 };
    const tiltChanged = !this.lastTilt || tilt.pitch !== this.lastTilt.pitch || tilt.yaw !== this.lastTilt.yaw;
    if (tiltChanged || directionChanged) {
      this.lastTilt = tilt;
      this.tiltObj.rotation.y = ThreeRuntime.Math.degToRad(tilt.yaw);
      this.tiltObj.rotation.x = ThreeRuntime.Math.degToRad(tilt.pitch);
      this.tiltObj.updateMatrix();
      this.dirWrapObj.rotation.y = ThreeRuntime.Math.degToRad(direction - tilt.yaw);
    }
    const crushPitch = this.gameObject.getCrushPitch?.(interpolation) ?? 0;
    const rockingRoll = this.gameObject.getRockingRoll(interpolation);
    if (tiltChanged || directionChanged || crushPitch !== this.dirWrapObj.rotation.x || rockingRoll !== this.dirWrapObj.rotation.z) {
      this.dirWrapObj.rotation.x = crushPitch;
      this.dirWrapObj.rotation.z = rockingRoll;
      this.dirWrapObj.updateMatrix();
    }
    if (this.turret && this.gameObject.turretTrait) {
      const turretFacing = Math.floor(this.gameObject.turretTrait.facing);
      const turretChanged = turretFacing !== this.lastTurretFacing;
      this.lastTurretFacing = turretFacing;
      if (this.objectRules.turretSpins) {
        const elapsedTicks = Math.max(0, time - (this.lastTurretSpinTime ?? time)) * GameSpeed.BASE_TICKS_PER_SECOND * this.gameSpeed.value / 1000;
        // Retail UnitClass advances the independent turret facing by 8/256 of a turn per tick.
        this.turretSpinAngle = (this.turretSpinAngle + elapsedTicks * Math.PI / 16) % (2 * Math.PI);
        this.lastTurretSpinTime = time;
      }
      if (turretChanged || directionChanged || this.objectRules.turretSpins) {
        const turretRotation = this.objectRules.turretSpins
          ? this.turretSpinAngle - ThreeRuntime.Math.degToRad(direction)
          : ThreeRuntime.Math.degToRad(turretFacing - direction);
        this.turret.rotation.y = turretRotation;
        this.turret.updateMatrix();
        if (this.barrel) {
          this.barrel.rotation.y = turretRotation;
          this.barrel.updateMatrix();
        }
      }
    }
    this.rotors?.forEach((rotor, index) => {
      const definition = this.rotorDefs?.[index] ?? this.objectArt.rotors?.[index];
      if (!definition) return;
      this.rotorSpeeds[index] = RotorHelper.computeRotationStep(
        this.gameObject,
        this.rotorSpeeds[index] ?? 0,
        definition,
      );
      const speed = this.rotorSpeeds[index];
      if (speed) {
        rotor.rotateOnAxis(definition.axis, speed);
        rotor.updateMatrix();
      }
    });
  }
  startRocking(facing: number, factor: number, time: number): void {
    if (!this.bodyVxlBuilder) return;
    this.rockingStartTime = time;
    this.rockingFactor = factor;
    const bounds = this.bodyVxlBuilder.getLocalBoundingBox();
    const box = new ThreeRuntime.Box2(
      new ThreeRuntime.Vector2(bounds.min.x, bounds.min.y),
      new ThreeRuntime.Vector2(bounds.max.x, bounds.max.y),
    );
    const rotation = ThreeRuntime.Math.degToRad(FacingUtil.toWorldDeg(facing));
    const boxSize = new ThreeRuntime.Vector2();
    const direction = new ThreeRuntime.Vector2(10, 0)
      .rotateAround(new ThreeRuntime.Vector2(), rotation)
      .setLength(box.getSize(boxSize).length() + 1);
    const intersection = direction.toArray() as [number, number];
    clipLine([0, 0], intersection, [box.min.x, box.min.y, box.max.x, box.max.y]);
    this.rockingPoint = new ThreeRuntime.Vector3(intersection[0]!, 0, intersection[1]!);
    const axis = direction.clone().rotateAround(new ThreeRuntime.Vector2(), -Math.PI / 2).normalize();
    this.rockingAxis = new ThreeRuntime.Vector3(axis.x, 0, axis.y);
  }
  updateRocking(time: number, squidGrabbed: boolean): void {
    if (!this.rockingStartTime) return;
    const elapsed = time - this.rockingStartTime;
    let factor = this.rockingFactor;
    if (!squidGrabbed) factor *= 1 - Math.min(1, this.gameObject.rules.weight / 5);
    const progress = elapsed || factor
      ? Math.min(1, ((elapsed / ((ROCKING_TICKS / GameSpeed.BASE_TICKS_PER_SECOND) * 1000)) * this.gameSpeed.value) / factor)
      : 0;
    const angle = ROCKING_ANGLE * factor * (1 - Math.pow(2 * (progress - 0.5), 2));
    this.rockingTiltObj.position.set(0, 0, 0);
    this.rockingTiltObj.rotation.set(0, 0, 0);
    this.rockingTiltObj.scale.set(1, 1, 1);
    MathUtils.rotateObjectAboutPoint(this.rockingTiltObj, this.rockingPoint, this.rockingAxis, angle);
    this.rockingTiltObj.updateMatrix();
    if (progress === 1 || factor === 0) this.rockingStartTime = undefined;
  }
  updateSquidGrab(time: number, squidGrabbed: boolean, squidGrabbedChanged: boolean, directionChanged: boolean, direction: number, rockingFacing: number | undefined, rockingChanged: boolean): void {
    if (squidGrabbedChanged) {
      if (this.squidGrabAnim) {
        this.posObj?.remove(this.squidGrabAnim.get3DObject());
        this.squidGrabAnim.dispose();
        this.squidGrabAnim = undefined;
      }
      if (squidGrabbed) {
        this.squidGrabAnim = this.renderableManager!.createAnim(
          'SQDG',
          (animation) => {
            animation.extraOffset = { x: 0, y: -Coords.ISO_TILE_SIZE / 4 };
            animation.setExtraLight(this.shpExtraLight);
          },
          true,
        );
        this.squidGrabAnim.remapColor(this.gameObject.parasiteableTrait!.getParasite()!.owner.color);
        this.squidGrabAnim.create3DObject();
        this.posObj?.add(this.squidGrabAnim.get3DObject());
      }
    }
    if (squidGrabbed && (directionChanged || squidGrabbedChanged)) {
      const animation = this.squidGrabAnim!;
      animation.whenReady(() => this.updateSquidGrabAnim(animation.getAnimProps(), direction, SquidGrabAnimType.Grab));
    }
    if (squidGrabbed && rockingChanged && rockingFacing) {
      const shake = rockingFacing > 0 ? SquidGrabAnimType.Shake1 : SquidGrabAnimType.Shake2;
      const animation = this.squidGrabAnim!;
      animation.whenReady(() => { this.updateSquidGrabAnim(animation.getAnimProps(), direction, shake); animation.reset(); });
    }
    if (squidGrabbed && rockingChanged && !rockingFacing) {
      const splashList = this.rules.combatDamage.splashList;
      for (let index = 0; index < 3; index++) {
        const animationName = splashList[getRandomInt(0, splashList.length - 1)]!;
        this.renderableManager!.createTransientAnim(animationName, (animation) => {
          const position = this.withPosition.getPosition().clone();
          const offset = {
            x: getRandomInt(-Coords.ISO_TILE_SIZE / 2, Coords.ISO_TILE_SIZE / 2) * Coords.ISO_WORLD_SCALE,
            y: getRandomInt(-Coords.ISO_TILE_SIZE / 2, Coords.ISO_TILE_SIZE / 2) * Coords.ISO_WORLD_SCALE,
          };
          animation.setPosition(position.add(new ThreeRuntime.Vector3(offset.x, 0, offset.y)));
        });
      }
    }
    this.squidGrabAnim?.update(time);
  }
  updateShapeAnimation(moving: boolean, firing: boolean): void {
    const animation = this.shpAnimRunner?.animation;
    if (!animation) return;
    const props = animation.props;
    if (firing) {
      props.loopEnd = this.objectArt.firingFrames - 1;
      props.rate = AnimProps.defaultRate / 2;
    } else if (moving || this.objectRules.naval) {
      props.loopEnd = this.objectArt.walkFrames - 1;
      const rate = this.objectRules.naval && !moving ? this.objectRules.idleRate : this.objectRules.walkRate;
      props.rate = AnimProps.defaultRate / rate;
    } else props.loopEnd = this.objectArt.standingFrames - 1;
    animation.rewind();
  }
  updateShapeFrame(direction: number, moving: boolean, firing: boolean): void {
    const animation = this.shpAnimRunner?.animation;
    if (!this.shpRenderable || !animation) return;
    const facings = this.objectArt.facings;
    const facing = Math.round((((45 - direction + 360) % 360) / 360) * facings) % facings;
    const frame = animation.getCurrentFrame();
    const shapeFrame = firing
      ? this.objectArt.startFiringFrame + this.objectArt.firingFrames * facing + frame
      : moving || this.objectRules.naval
        ? this.objectArt.startWalkFrame + this.objectArt.walkFrames * facing + frame
        : this.objectArt.startStandFrame + this.objectArt.standingFrames * facing + frame;
    this.shpRenderable.setFrame(shapeFrame);
  }
  updateSquidGrabAnim(props: ReturnType<VehicleAnimRenderable['getAnimProps']>, direction: number, type: SquidGrabAnimType): void {
    const facing = Math.round((((360 - direction) % 360) / 360) * 8) % 8;
    props.start = 10 * facing + 80 * type;
    props.end = 10 * facing + 9 + 80 * type;
    props.loopStart = props.start;
    props.loopEnd = props.end;
    props.loopCount = 0;
    props.rate = 10 / (ROCKING_TICKS / GameSpeed.BASE_TICKS_PER_SECOND / (this.rockingFactor ?? 1));
  }
  createObjects(target: VehicleRoot): void {
    if (this.debugFrame.value) {
      const debugFrame = DebugUtils.createWireframe({ width: 1, height: 1 }, 1);
      debugFrame.translateX(-Coords.getWorldTileSize() / 2);
      debugFrame.translateZ(-Coords.getWorldTileSize() / 2);
      target.add(debugFrame);
    }
    const tilt = this.tiltObj = new ThreeRuntime.Object3D();
    tilt.matrixAutoUpdate = false;
    tilt.rotation.order = 'YXZ';
    const directionWrapper = this.dirWrapObj = new ThreeRuntime.Object3D();
    directionWrapper.matrixAutoUpdate = false;
    directionWrapper.rotation.order = 'YXZ';
    const mainObject = this.mainObj = this.createMainObject();
    const rockingTilt = this.rockingTiltObj = new ThreeRuntime.Object3D();
    rockingTilt.matrixAutoUpdate = false;
    rockingTilt.rotation.order = 'YXZ';
    rockingTilt.add(mainObject);
    directionWrapper.add(rockingTilt);
    tilt.add(directionWrapper);
    const position = this.posObj = new ThreeRuntime.Object3D();
    position.matrixAutoUpdate = false;
    position.add(tilt);
    target.add(position);
  }
  computeSpriteAnchorOffset(offset: Point2): Point2 {
    const drawOffset = this.objectArt.getDrawOffset();
    return { x: offset.x + drawOffset.x, y: offset.y + drawOffset.y };
  }
  createMainObject(): VehicleRoot {
    const mainObject = new ThreeRuntime.Object3D();
    mainObject.matrixAutoUpdate = false;
    if (this.objectArt.isVoxel) {
      const hasHva = !this.objectArt.noHva;
      const imageName = this.objectArt.imageName.toLowerCase();
      const deploymentImage = this.objectRules.deployToLand && this.objectRules.unloadingClass
        ? this.rules.getObject(this.objectRules.unloadingClass, ObjectType.Vehicle).imageName.toLowerCase() : undefined;
      const turretImage = deploymentImage ?? imageName;
      const activeIndex = this.memoryCompression && this.gameObject.turretTrait
        ? this.validateActiveTurretIndex(this.gameObject.turretNo) : this.gameObject.turretNo;
      const useMissingTurretPlaceholder = TOY_DIAGNOSTIC_BUILD && isToyDiagnosticBuild();
      if (this.memoryCompression && this.gameObject.turretTrait && !useMissingTurretPlaceholder) {
        const requiredName = turretImage + `tur${activeIndex || ''}.vxl`;
        if (!this.voxels.has(requiredName))
          throw new FileNotFoundError(`Vehicle "${this.gameObject.name}" required active turret file "${requiredName}" not found`);
      }
      const vxlName = imageName + '.vxl';
      const voxel = this.voxels.get(vxlName);
      if (voxel) {
        const hva = hasHva ? this.voxelAnims.get(imageName + '.hva') : undefined;
        const builder = this.bodyVxlBuilder = this.vxlBuilderFactory.create(voxel, hva, this.paletteRemaps, this.palette);
        this.vxlBuilders.push(builder);
        this.mainVxl = builder.build();
        mainObject.add(this.mainVxl);
        if (this.objectArt.rotors) {
          this.rotors = [];
          this.rotorDefs = [];
          this.objectArt.rotors.forEach((rotor) => {
            const section = builder.getSection(rotor.name);
            if (section) {
              this.rotors!.push(section);
              this.rotorDefs!.push(rotor);
            } else warnMissingRotorSection(this.objectRules.name, rotor.name);
          });
          if (!this.rotors.length) {
            this.rotors = undefined;
            this.rotorDefs = undefined;
          }
        }
      } else {
        console.warn(`VXL missing for vehicle ${this.objectRules.name}. Vxl file ${vxlName} not found. `);
        mainObject.add(this.createPlaceholder());
      }
      if (deploymentImage) {
        const deployedFile = this.voxels.get(deploymentImage + '.vxl');
        if (!deployedFile) throw new FileNotFoundError(`Vehicle "${this.gameObject.name}" deployed model "${deploymentImage}.vxl" not found`);
        const hva = hasHva ? this.voxelAnims.get(deploymentImage + '.hva') : undefined;
        const builder = this.vxlBuilderFactory.create(deployedFile, hva, this.paletteRemaps, this.palette);
        this.vxlBuilders.push(builder);
        this.deployedVxl = builder.build();
        mainObject.add(this.deployedVxl);
      }
      if (this.objectRules.spawns && this.objectRules.noSpawnAlt) {
        const noSpawnAltName = imageName + 'wo.vxl';
        const noSpawnAlt = this.voxels.get(noSpawnAltName);
        if (noSpawnAlt) {
          const hva = hasHva ? this.voxelAnims.get(noSpawnAltName.replace('.vxl', '.hva')) : undefined;
          const builder = this.vxlBuilderFactory.create(noSpawnAlt, hva, this.paletteRemaps, this.palette);
          this.vxlBuilders.push(builder);
          this.noSpawnAltVxl = builder.build();
          this.noSpawnAltVxl.visible = false;
          mainObject.add(this.noSpawnAltVxl);
        } else console.warn(`<${this.gameObject.name}>: Couldn't find noSpawnAlt image "${noSpawnAltName}"`);
      }
      const truckAltName = imageName === 'trucka' ? 'truckb' : imageName === 'truckb' ? 'trucka' : undefined;
      if (truckAltName) {
        const truckAltVoxel = this.voxels.get(truckAltName + '.vxl');
        if (truckAltVoxel) {
          const hva = hasHva ? this.voxelAnims.get(truckAltName + '.hva') : undefined;
          const builder = this.vxlBuilderFactory.create(truckAltVoxel, hva, this.paletteRemaps, this.palette);
          this.vxlBuilders.push(builder);
          this.truckAltVxl = builder.build();
          this.truckAltVxl.visible = false;
          mainObject.add(this.truckAltVxl);
        } else console.warn(`<${this.gameObject.name}>: Couldn't find alternate truck image "${truckAltName}.vxl"`);
      }
      if (this.gameObject.harvesterTrait && this.objectRules.unloadingClass) {
        const unloadingImageName = this.rules.hasObject(this.objectRules.unloadingClass, ObjectType.Vehicle)
          ? this.rules.getObject(this.objectRules.unloadingClass, ObjectType.Vehicle).imageName.toLowerCase()
          : undefined;
        const unloadingVoxel = unloadingImageName ? this.voxels.get(unloadingImageName + '.vxl') : undefined;
        if (unloadingVoxel) {
          const hva = hasHva ? this.voxelAnims.get(unloadingImageName!.replace('.vxl', '.hva')) : undefined;
          const builder = this.vxlBuilderFactory.create(unloadingVoxel, hva, this.paletteRemaps, this.palette);
          this.vxlBuilders.push(builder);
          this.harvesterAltVxl = builder.build();
          this.harvesterAltVxl.visible = false;
          mainObject.add(this.harvesterAltVxl);
        } else console.warn(`<${this.gameObject.name}>: Couldn't find UnloadingClass image "${unloadingImageName}.vxl"`);
      }
      if (this.gameObject.turretTrait) {
        const turretOffset = this.objectArt.turretOffset;
        let turretParent = mainObject;
        if (turretOffset) {
          const offsetParent = new ThreeRuntime.Object3D();
          offsetParent.matrixAutoUpdate = false;
          offsetParent.position.z = -turretOffset;
          offsetParent.updateMatrix();
          mainObject.add(offsetParent);
          turretParent = offsetParent;
        }
        const turrets: (VehicleRoot | undefined)[] = [];
        for (let index = 0; index < this.objectRules.turretCount; ++index) {
          const turretName = turretImage + `tur${index || ''}.vxl`;
          const turretVoxel = this.voxels.get(turretName);
          if (turretVoxel) {
            const hva = hasHva ? this.voxelAnims.get(turretName.replace('.vxl', '.hva')) : undefined;
            const builder = this.vxlBuilderFactory.create(turretVoxel, hva, this.paletteRemaps, this.palette);
            this.vxlBuilders.push(builder);
            const turret = builder.build();
            turret.visible = index === activeIndex;
            turrets.push(turret);
          } else {
            console.warn(`<${this.gameObject.name}>: Missing turret file "${turretName}"`);
            if (this.memoryCompression && (!useMissingTurretPlaceholder || this.voxels.has(turretName))) {
              if (index === activeIndex) throw new FileNotFoundError(`Vehicle "${this.gameObject.name}" required active turret file "${turretName}" not found`);
              turrets.push(undefined);
            } else {
              const turretCube = this.createCube();
              turretCube.visible = index === activeIndex;
              turrets.push(turretCube);
            }
          }
        }
        this.currentTurretIdx = activeIndex;
        this.allTurrets = turrets;
        let activeTurret: VehicleRoot | undefined;
        if (turrets.length > 1) {
          activeTurret = this.turret = new ThreeRuntime.Object3D();
          activeTurret.matrixAutoUpdate = false;
          turrets.forEach((turret) => { if (turret) activeTurret!.add(turret); });
        } else activeTurret = this.turret = turrets[0];
        if (activeTurret) turretParent.add(activeTurret);
        const barrelName = turretImage + 'barl.vxl';
        const barrelVoxel = this.voxels.get(barrelName);
        if (barrelVoxel) {
          const hva = hasHva ? this.voxelAnims.get(barrelName.replace('.vxl', '.hva')) : undefined;
          const builder = this.vxlBuilderFactory.create(barrelVoxel, hva, this.paletteRemaps, this.palette);
          this.vxlBuilders.push(builder);
          this.barrel = builder.build();
          turretParent.add(this.barrel);
        }
      }
      if (this.deployedVxl) this.updateBodyVxl();
    } else {
      const translation = new MapSpriteTranslation(1, 1).compute();
      const spriteOffset = this.computeSpriteAnchorOffset(translation.spriteOffset);
      let image: VehicleImage | undefined;
      try {
        image = this.imageFinder.findByObjectArt(this.objectArt);
      } catch (error) {
        if (!(error instanceof ImageFinder.MissingImageError)) throw error;
        console.warn(`<${this.gameObject.name}>: ` + (error as Error).message);
      }
      if (image) {
        const renderable = this.shpRenderable = ShpRenderable.factory(
          image,
          this.palette,
          this.camera,
          spriteOffset,
          this.objectArt.hasShadow,
        );
        renderable.setBatched(this.useSpriteBatching);
        if (this.useSpriteBatching) renderable.setBatchPalettes(this.paletteRemaps);
        renderable.create3DObject();
        mainObject.add(renderable.get3DObject());
        mainObject.position.x = translation.anchorPointWorld.x;
        mainObject.position.z = translation.anchorPointWorld.y;
        mainObject.updateMatrix();
        const props = new AnimProps(new IniSection('dummy'), image);
        props.loopCount = -1;
        this.shpAnimRunner = Object.assign(new SimpleRunner(), {
          animation: new Animation(props, this.gameSpeed),
        });
      } else mainObject.add(this.createPlaceholder());
    }
    return mainObject;
  }
  createCube(): ThreeObject3DLike {
    const cube = new DebugRenderable(
      { width: 0.5, height: 0.5 },
      this.objectArt.height,
      this.palette,
      { centerFoundation: true },
    );
    cube.setBatched(this.useSpriteBatching);
    if (this.useSpriteBatching) cube.setBatchPalettes(this.paletteRemaps);
    cube.create3DObject();
    const object = cube.get3DObject();
    if (!object) throw new Error('Missing-art cube must create a 3D object');
    return object;
  }
  createPlaceholder(): ThreeObject3DLike {
    this.placeholder = new DebugRenderable(
      { width: 0.5, height: 0.5 },
      this.objectArt.height,
      this.palette,
      { centerFoundation: true },
    );
    this.placeholder.setBatched(this.useSpriteBatching);
    if (this.useSpriteBatching) this.placeholder.setBatchPalettes(this.paletteRemaps);
    this.placeholder.create3DObject();
    const object = this.placeholder.get3DObject();
    if (!object) throw new Error('Missing-art cube must create a 3D object');
    return object;
  }
  updateActiveTurret(index: number | undefined): void {
    if (this.memoryCompression) {
      const active = this.validateActiveTurretIndex(index);
      if (!this.allTurrets[active]) {
        const filename = this.objectArt.imageName.toLowerCase() + `tur${active || ''}.vxl`;
        throw new FileNotFoundError(`Vehicle "${this.gameObject.name}" required active turret file "${filename}" not found`);
      }
    }
    this.allTurrets.forEach((turret, turretIndex) => {
      if (turret) turret.visible = turretIndex === index;
    });
  }
  private validateActiveTurretIndex(index: number | undefined): number {
    const count = this.objectRules.turretCount;
    if (!Number.isInteger(count) || count < 1)
      throw new RangeError(`Vehicle "${this.gameObject.name}" TurretCount must be a positive integer, received ${count}`);
    if (typeof index !== 'number' || !Number.isInteger(index) || index < 0 || index >= count)
      throw new RangeError(`Vehicle "${this.gameObject.name}" active turret index must be an integer in 0..${count - 1}, received ${String(index)}`);
    return index;
  }
  updateBodyVxl(): void {
    if (this.deployedVxl) {
      const deployed = this.gameObject.deployerTrait?.isDeployed() === true;
      this.deployedVxl.visible = deployed && !this.deploymentAnimationReady;
      if (this.mainVxl) this.mainVxl.visible = !deployed && !this.deploymentAnimationReady;
      if (this.turret) this.turret.visible = this.deployedVxl.visible;
      if (this.barrel) this.barrel.visible = this.deployedVxl.visible;
      return;
    }
    const noSpawnAltActive = !!this.noSpawnAltVxl && !this.gameObject.airSpawnTrait!.availableSpawns;
    const harvesterAltActive = !!this.harvesterAltVxl && !!this.gameObject.harvesterTrait &&
      [HarvesterStatus.PreparingToUnload, HarvesterStatus.Unloading].includes(this.gameObject.harvesterTrait.status);
    const truckAltActive = !!this.truckAltVxl &&
      this.gameObject.scenarioTruckLoaded !== (this.objectRules.name.toUpperCase() === 'TRUCKB');
    if (this.noSpawnAltVxl) this.noSpawnAltVxl.visible = noSpawnAltActive;
    if (this.harvesterAltVxl) this.harvesterAltVxl.visible = harvesterAltActive;
    if (this.truckAltVxl) this.truckAltVxl.visible = truckAltActive;
    if (this.mainVxl) this.mainVxl.visible = !noSpawnAltActive && !harvesterAltActive && !truckAltActive;
  }
  private updateDeploymentAnimation(): void {
    const pose = this.gameObject.deployerTrait?.landDeploymentFrame;
    if (!pose || !this.renderableManager) {
      this.removeDeploymentAnimation();
      return;
    }
    if (!this.deploymentAnimation) {
      // Mission_Unload attaches the unit's palette conversion to the transition Anim.
      const animation = this.renderableManager.createFrameControlledAnim(pose.image, animation => {
        animation.setPosition(this.gameObject.position.worldPosition);
        animation.setFrameOverride(pose.frame, 1);
      }, this.palette.clone());
      this.deploymentAnimation = animation;
      animation.whenReady(() => { this.deploymentAnimationReady = true; });
    }
    this.deploymentAnimation.setPosition(this.gameObject.position.worldPosition);
    this.deploymentAnimation.setFrameOverride(pose.frame, 1);
  }
  private removeDeploymentAnimation(): void {
    this.deploymentAnimation?.dispose();
    this.deploymentAnimation = undefined;
    this.deploymentAnimationReady = false;
  }
  isSinker(): boolean { return this.gameObject.zone === ZoneType.Water && this.gameObject.isSinker; }
  onCreate(manager: VehicleRenderableManager): void {
    this.renderableManager = manager;
    this.plugins.forEach((plugin) => plugin.onCreate(manager));
    if (this.objectRules.ambientSound)
      this.ambientSound = this.worldSound?.playEffect(this.objectRules.ambientSound, this.gameObject);
  }
  onViewportEnter(): void {
    this.plugins.forEach(plugin => plugin.onViewportEnter?.());
  }
  onViewportLeave(manager: VehicleRenderableManager): void {
    this.removeDeploymentAnimation();
    this.renderableManager = undefined;
    this.plugins.forEach(plugin => plugin.onViewportLeave ? plugin.onViewportLeave(manager) : plugin.onRemove?.(manager));
    this.ambientSound?.stop();
  }
  onRemove(manager: VehicleRenderableManager): Promise<void> | void {
    this.removeDeploymentAnimation();
    this.renderableManager = undefined;
    this.plugins.forEach((plugin) => plugin.onRemove(manager));
    this.ambientSound?.stop();
    if (!this.gameObject.isDestroyed || !this.gameObject.isVehicle() || !this.get3DObject()) return;
    if (this.gameObject.deathType === DeathType.Temporal) return;
    if (this.gameObject.deathType === DeathType.None) return;
    if (this.gameObject.deathType === DeathType.Crush) return;
    if (
      !this.isSinker() ||
      this.objectRules.underwater ||
      (this.gameObject.deathType !== DeathType.Sink && this.objectRules.speedType === SpeedType.Hover)
    ) {
      if (this.objectRules.underwater && this.objectRules.organic) return;
      if (!this.objectRules.explosion.length) return;
      if (this.gameObject.explodes && this.objectRules.deathWeapon) return;
      const animationName = this.objectRules.explosion[getRandomInt(0, this.objectRules.explosion.length - 1)]!;
      manager.createTransientAnim(animationName, (animation) => animation.setPosition(this.withPosition.getPosition()));
      return;
    }
    if (this.isSinker()) {
      const wake = this.rules.audioVisual.wake;
      this.sinkWakeAnims = [];
      const target = this.get3DObject()!;
      for (let index = 0; index < 5; index++) {
        const wakeAnimation = manager.createAnim(wake, undefined, true);
        const offset = {
          x: getRandomInt(-15, 15) * Coords.ISO_WORLD_SCALE,
          y: getRandomInt(-15, 15) * Coords.ISO_WORLD_SCALE,
        };
        wakeAnimation.setPosition(new ThreeRuntime.Vector3(offset.x, 0, offset.y));
        this.sinkWakeAnims.push(wakeAnimation);
        wakeAnimation.create3DObject();
        target.add(wakeAnimation.get3DObject());
      }
      if (!this.gameObject.rules.naval) this.updateClippingPlanes(this.gameObject.tile.z, true);
    }
    return new Promise<void>((resolve) => { this.resolveObjectRemove = resolve; });
  }
      dispose(): void {
        (this.plugins.forEach((e) => e.dispose()),
          this.pipOverlay?.dispose(),
          this.shpRenderable?.dispose(),
          this.vxlBuilders.forEach((e) => e.dispose()),
          this.sinkWakeAnims?.forEach((e) => e.dispose()),
          this.squidGrabAnim?.dispose(),
          this.placeholder?.dispose());
      }
}
