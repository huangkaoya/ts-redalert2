import { Coords } from '../../../game/Coords';
import { WithPosition } from '../WithPosition';
import { ImageFinder } from '../../ImageFinder';
import { DebugUtils } from '../../gfx/DebugUtils';
import { ShpRenderable } from '../ShpRenderable';
import type { WorldShpFrameResidency } from '../builder/WorldShpFrameResidency';
import { SimpleRunner } from '../../animation/SimpleRunner';
import { Animation, AnimationState } from '../../Animation';
import { AnimProps } from '../../AnimProps';
import { IniSection } from '../../../data/IniSection';
import {
  findSequence,
  getCrashingSequences,
  getDeathAnim,
  getDeathSequence,
  getIdleSequenceBy,
  getStanceTransitionSequenceBy,
} from '../../../game/gameobject/infantry/sequenceMap';
import { ZoneType } from '../../../game/gameobject/unit/ZoneType';
import { StanceType } from '../../../game/gameobject/infantry/StanceType';
import { SequenceType } from '../../../game/art/SequenceType';
import { getRandomInt } from '../../../util/math';
import { InfDeathType } from '../../../game/gameobject/infantry/InfDeathType';
import { VeteranLevel } from '../../../game/gameobject/unit/VeteranLevel';
import { HighlightAnimRunner } from './HighlightAnimRunner';
import { DeathType } from '../../../game/gameobject/common/DeathType';
import { MovementZone } from '../../../game/type/MovementZone';
import { BlobShadow } from './unit/BlobShadow';
import { BoxIntersectObject3D } from './BoxIntersectObject3D';
import { ExtraLightHelper } from './unit/ExtraLightHelper';
import { DebugRenderable } from '../DebugRenderable';
import { MathUtils } from '../../gfx/MathUtils';
import type { Palette } from '../../../data/Palette';
import type {
  InfantryAnimRenderable,
  InfantryAnimationRunner,
  InfantryBlobShadow,
  InfantryDisguise,
  InfantryGameObject,
  InfantryGameSpeed,
  InfantryImage,
  InfantryLighting,
  InfantryObjectArt,
  InfantryPlaceholder,
  InfantryPlugin,
  InfantryPosition,
  InfantryRenderableManager,
  InfantryRoot,
  InfantryRules,
  InfantrySequence,
  InfantrySequenceParams,
  InfantryShpRenderable,
  InfantryThreeRuntime,
  InfantryVector,
  InfantryWorldSound,
} from './InfantryTypes';
import type { PipOverlayRenderable } from './PipOverlayTypes';
import type { RenderableEntityPlugin } from './plugin/EntityPluginTypes';

const ThreeRuntime = THREE as never as InfantryThreeRuntime;
const FIRE_SEQUENCES: SequenceType[] = [SequenceType.FireUp, SequenceType.FireProne];
const IDLE_SEQUENCES: SequenceType[] = [SequenceType.Idle1, SequenceType.Idle2];
const DEPLOY_RATE_SEQUENCES: SequenceType[] = [SequenceType.Deploy, SequenceType.Undeploy, SequenceType.Paradrop];
const WALK_SEQUENCES: SequenceType[] = [SequenceType.Walk, SequenceType.Carry];
const GUNFIRE_DEATHS: InfDeathType[] = [InfDeathType.Gunfire, InfDeathType.Explode];

export class Infantry {
  private readonly plugins: InfantryPlugin[] = [];
  private readonly label: string;
  private readonly withPosition: InfantryPosition;
  private readonly highlightAnimRunner: InstanceType<typeof HighlightAnimRunner>;
  private readonly gameObject: InfantryGameObject;
  private readonly rules: InfantryRules;
  private readonly art: { getAnimation(name: string): { art: { clone(): { set(key: string, value: string): void } }; isFlamingGuy: boolean; runningFrames: number } };
  private readonly imageFinder: { findByObjectArt(art: InfantryObjectArt): InfantryImage };
  private readonly camera: ThreeOrthographicCameraLike;
  private readonly lighting: InfantryLighting;
  private readonly debugFrame: { value: boolean };
  private readonly gameSpeed: InfantryGameSpeed;
  private readonly selectionModel: unknown;
  private readonly useSpriteBatching: boolean;
  private readonly useMeshInstancing: boolean;
  private readonly pipOverlay: PipOverlayRenderable | undefined;
  private readonly worldSound: InfantryWorldSound | undefined;
  private palette: Palette;
  private paletteRemaps: Palette[];
  private objectArt: InfantryObjectArt;
  private baseExtraLight!: InfantryVector;
  private extraLight!: InfantryVector;
  private target: InfantryRoot | undefined;
  private posWrap!: InfantryRoot;
  private shpRenderable: InfantryShpRenderable | undefined;
  private placeholder: InfantryPlaceholder | undefined;
  private blobShadow: InfantryBlobShadow | undefined;
  private animRunner: InfantryAnimationRunner | undefined;
  private currentSequenceParams: InfantrySequenceParams | undefined;
  private sequenceQueue: InfantrySequence[] = [];
  private renderableManager: InfantryRenderableManager | undefined;
  private ambientSound: { stop(): void } | undefined;
  private deathPromiseResolve: (() => void) | undefined;
  private deathAnimRenderable: InfantryAnimRenderable | undefined;
  private deadBodyAnimRenderable: InfantryAnimRenderable | undefined;
  private paradropAnim: InfantryAnimRenderable | undefined;
  private disguise: InfantryDisguise | undefined;
  private lastVeteranLevel: InfantryGameObject['veteranLevel'] | undefined;
  private lastElevation: number | undefined;
  private lastBerserk = false;
  private lastOwnerColor: InfantryGameObject['owner']['color'] | undefined;
  private lastWarpedOut: boolean | undefined;
  private lastCloaked: boolean | undefined;
  private lastZone: InfantryGameObject['zone'] | undefined;
  private lastDirection: number | undefined;
  private computedDirection!: number;
  private lastMoving: boolean | undefined;
  private lastFiring: boolean | undefined;
  private lastPanicked: boolean | undefined;
  private lastSlaveHarvesting: boolean | undefined;
  private lastSlaveCarrying: boolean | undefined;
  private lastStance: InfantryGameObject['stance'] | undefined;
  private crashingSequencePlaying = false;
  private deathAnimSequencePlaying = false;
  private idleActionDue = false;
  private disguiseChanged = false;

  constructor(gameObject: InfantryGameObject, rules: InfantryRules, art: Infantry['art'], imageFinder: Infantry['imageFinder'], _theater: unknown, palette: Palette, camera: ThreeOrthographicCameraLike, lighting: InfantryLighting, debugFrame: { value: boolean }, gameSpeed: InfantryGameSpeed, selectionModel: unknown, useSpriteBatching: boolean, useMeshInstancing: boolean, pipOverlay: PipOverlayRenderable | undefined, worldSound: InfantryWorldSound | undefined, private readonly worldFrameResidency?: WorldShpFrameResidency) {
    ((this.gameObject = gameObject),
      (this.rules = rules),
      (this.art = art),
      (this.imageFinder = imageFinder),
      (this.palette = palette),
      (this.camera = camera),
      (this.lighting = lighting),
      (this.debugFrame = debugFrame),
      (this.gameSpeed = gameSpeed),
      (this.selectionModel = selectionModel),
      (this.useSpriteBatching = useSpriteBatching),
      (this.useMeshInstancing = useMeshInstancing),
      (this.pipOverlay = pipOverlay),
      (this.worldSound = worldSound),
      (this.highlightAnimRunner = new HighlightAnimRunner(this.gameSpeed)),
      (this.objectArt = gameObject.art),
      (this.label = 'infantry_' + gameObject.rules.name),
      (this.paletteRemaps = [...this.rules.colors.values()].map((e) => this.palette.clone().remap(e))),
      (this.palette = this.palette.remap(this.gameObject.owner.color)),
      (this.withPosition = new WithPosition()),
      this.updateBaseLight(),
      (this.extraLight = new ThreeRuntime.Vector3().copy(this.baseExtraLight)));
  }
  updateBaseLight(): void {
    this.baseExtraLight = this.lighting
      .compute(this.objectArt.lightingType, this.gameObject.tile, this.gameObject.tileElevation)
      .addScalar(-1 + this.rules.audioVisual.extraInfantryLight);
  }
  registerPlugin(e: RenderableEntityPlugin): void {
    this.plugins.push(e as InfantryPlugin);
  }
  updateLighting(): void {
    (this.plugins.forEach((e) => e.updateLighting?.()),
      this.updateBaseLight(),
      this.extraLight.copy(this.baseExtraLight));
  }
  get3DObject(): InfantryRoot | undefined {
    return this.target;
  }
  getIntersectTarget(): InfantryRoot | undefined {
    return this.target;
  }
  getUiName(): string {
    const override = this.plugins.reduce<string | undefined>((name, plugin) => plugin.getUiNameOverride?.() ?? name, undefined);
    return override ?? this.gameObject.getUiName();
  }
  create3DObject(): void {
    let target = this.get3DObject();
    if (target) return;
    target = new BoxIntersectObject3D(new ThreeRuntime.Vector3(0.5, 2 / 3, 0.5).multiplyScalar(Coords.LEPTONS_PER_TILE)) as InfantryRoot;
    target.name = this.label;
    target.userData.id = this.gameObject.id;
    this.target = target;
    target.matrixAutoUpdate = false;
    this.withPosition.matrixUpdate = true;
    this.withPosition.applyTo(this);
    this.createObjects(target);
    this.shpRenderable?.setExtraLight(this.extraLight);
    if (this.pipOverlay) {
      this.pipOverlay.create3DObject();
      this.posWrap.add(this.pipOverlay.get3DObject());
    }
  }
  get onPositionUpdate() {
    return this.withPosition.onPositionUpdate;
  }
  setPosition(position: ThreeVector3Like): void {
    this.withPosition.setPosition(position.x, position.y, position.z);
  }
  getPosition(): InfantryVector {
    return this.withPosition.getPosition();
  }
  highlight(): void {
    this.plugins.some((e) => e.shouldDisableHighlight?.()) ||
      (this.highlightAnimRunner.animation.getState() !== AnimationState.RUNNING &&
        this.highlightAnimRunner.animate(2));
  }
  update(time: number): void {
    const { zone, stance, isCrashing, isMoving, isFiring, isPanicked, owner, veteranLevel } = this.gameObject;
    this.plugins.forEach((plugin) => plugin.update(time));
    this.pipOverlay?.update(time);
    this.blobShadow?.update(time);
    if (veteranLevel !== this.lastVeteranLevel) {
      if (veteranLevel === VeteranLevel.Elite && this.lastVeteranLevel !== undefined) this.highlightAnimRunner.animate(30);
      this.lastVeteranLevel = veteranLevel;
    }
    const elevation = this.gameObject.tile.z + this.gameObject.tileElevation;
    const elevationChanged = this.lastElevation !== elevation;
    if (elevationChanged) {
      this.lastElevation = elevation;
      this.updateBaseLight();
      this.extraLight.copy(this.baseExtraLight);
    }
    const highlightChanged = this.highlightAnimRunner.shouldUpdate();
    if (highlightChanged) this.highlightAnimRunner.tick(time);
    const berserk = this.gameObject.berserkTrait?.isActive() ?? false;
    if (highlightChanged) ExtraLightHelper.multiplyShp(this.extraLight, this.baseExtraLight, this.highlightAnimRunner.getValue() ?? 0);
    if (berserk !== this.lastBerserk) {
      this.lastBerserk = berserk;
      this.shpRenderable?.setColorAddWord(berserk ? this.rules.audioVisual.berserkColorWord ?? 0 : 0);
    }
    const currentOwner = this.disguise?.owner ?? owner;
    if (this.lastOwnerColor !== currentOwner.color) {
      this.palette.remap(currentOwner.color);
      (this.shpRenderable ?? this.placeholder)?.setPalette(this.palette);
      this.lastOwnerColor = currentOwner.color;
    }
    const warpedOut = this.gameObject.warpedOutTrait.isActive();
    const warpedOutChanged = warpedOut !== this.lastWarpedOut;
    this.lastWarpedOut = warpedOut;
    const cloaked = this.gameObject.cloakableTrait?.isCloaked();
    const cloakedChanged = cloaked !== this.lastCloaked;
    this.lastCloaked = cloaked;
    if (warpedOutChanged || cloakedChanged) (this.shpRenderable ?? this.placeholder)?.setOpacity(warpedOut || cloaked ? 0.5 : 1);
    if (!isCrashing && (this.lastZone === undefined || this.lastZone !== zone)) {
      if (zone === ZoneType.Water && this.gameObject.rules.enterWaterSound) this.worldSound?.playEffect(this.gameObject.rules.enterWaterSound, this.gameObject, owner);
      else if (this.lastZone === ZoneType.Water && this.gameObject.rules.leaveWaterSound) this.worldSound?.playEffect(this.gameObject.rules.leaveWaterSound, this.gameObject, owner);
      if (this.blobShadow) this.shpRenderable?.setShadowVisible(!this.blobShadow.get3DObject()!.visible);
    }
    if (this.gameObject.isDestroyed && this.deathPromiseResolve) {
      const display = (this.shpRenderable ?? this.placeholder)!;
      if (this.deadBodyAnimRenderable) {
        display.get3DObject()!.visible = false;
        this.deadBodyAnimRenderable.update(time);
        if (this.deadBodyAnimRenderable.isAnimFinished()) this.deathPromiseResolve();
        return;
      }
      if (!this.deathAnimRenderable) {
        if (this.deathAnimSequencePlaying) {
          if (this.animRunner && this.animRunner.animation.getState() !== AnimationState.STOPPED) {
            this.animRunner.tick(time);
            this.updateShapeFrame(this.computeFacingNumber(this.gameObject.direction));
          } else if (GUNFIRE_DEATHS.includes(this.gameObject.infDeathType) && this.gameObject.rules.isHuman && zone === ZoneType.Ground) this.prepareDeadBodyAnim();
          else this.deathPromiseResolve();
          return;
        }
        const sequence = this.sequenceQueue.shift();
        if (!sequence) throw new Error('We should have a death sequence scheduled right now');
        this.deathAnimSequencePlaying = true;
        this.setAnimParams(sequence, time, false);
        return;
      }
      display.get3DObject()!.visible = false;
      this.deathAnimRenderable.update(time);
      if (this.deathAnimRenderable.isAnimFinished()) {
        if (GUNFIRE_DEATHS.includes(this.gameObject.infDeathType) && this.gameObject.rules.isHuman) this.prepareDeadBodyAnim();
        else this.deathPromiseResolve();
      }
      return;
    }
    if (warpedOut) return;
    if (isCrashing && !this.crashingSequencePlaying) {
      this.crashingSequencePlaying = true;
      const crashingSequences = getCrashingSequences(this.gameObject);
      if (crashingSequences) this.sequenceQueue = crashingSequences;
    }
    if (this.lastDirection === undefined || this.lastDirection !== this.gameObject.direction) {
      this.lastDirection = this.gameObject.direction;
      this.computedDirection = this.gameObject.direction;
    }
    const wasIdleActionDue = this.idleActionDue;
    this.idleActionDue = this.gameObject.idleActionTrait.actionDueThisTick();
    let shouldTriggerIdleAction = this.idleActionDue && !wasIdleActionDue;
    const slaveHarvesting = !!this.gameObject.slaveOwner && !!this.gameObject.slaveHarvesting;
    const slaveCarrying = this.isCarryingSlaveCargo();
    if (
      this.lastMoving === undefined ||
      this.lastMoving !== isMoving ||
      this.lastFiring === undefined ||
      this.lastFiring !== isFiring ||
      this.lastZone === undefined ||
      this.lastZone !== zone ||
      this.lastPanicked === undefined ||
      this.lastPanicked !== isPanicked ||
      this.lastSlaveHarvesting !== slaveHarvesting ||
      this.lastSlaveCarrying !== slaveCarrying ||
      this.disguiseChanged
    ) {
      const disguiseChanged = this.disguiseChanged;
      const firingChanged = this.lastFiring !== isFiring;
      this.lastMoving = isMoving;
      this.lastFiring = isFiring;
      this.lastZone = zone;
      this.lastPanicked = isPanicked;
      this.lastSlaveHarvesting = slaveHarvesting;
      this.lastSlaveCarrying = slaveCarrying;
      this.computedDirection = this.gameObject.direction;
      this.disguiseChanged = false;
      if (!isCrashing) {
        this.sequenceQueue = [];
        if (!firingChanged || isFiring || disguiseChanged) {
          let sequence = this.findSequenceBy(zone, stance, isMoving, isFiring, isPanicked);
          if (sequence !== undefined) {
            if (this.disguise && FIRE_SEQUENCES.includes(sequence)) sequence = SequenceType.Ready;
            this.setAnimParams(sequence, time, !isFiring);
          }
        }
      }
    }
    if (this.lastStance === undefined || this.lastStance !== stance) {
      this.sequenceQueue = [];
      shouldTriggerIdleAction = false;
      const transitionSequence = getStanceTransitionSequenceBy(this.lastStance, stance);
      this.lastStance = stance;
      if (transitionSequence && this.objectArt.sequences.has(transitionSequence)) this.sequenceQueue.push(transitionSequence);
      const sequence = this.findSequenceBy(zone, stance, isMoving, isFiring, isPanicked);
      if (sequence !== undefined) this.sequenceQueue.push(sequence);
      if (this.currentSequenceParams?.onlyFacing !== undefined) this.computedDirection = this.directionFromFacingNo(this.currentSequenceParams.onlyFacing);
      const nextSequence = this.sequenceQueue.shift();
      this.setAnimParams(nextSequence, time, !transitionSequence);
      if (nextSequence === SequenceType.Paradrop) {
        const anim = this.renderableManager!.createAnim(this.rules.audioVisual.parachute, undefined, true);
        this.paradropAnim = anim;
        anim.remapColor(owner.color);
        anim.create3DObject();
        anim.get3DObject().position.y = Coords.tileHeightToWorld(1);
        anim.get3DObject().updateMatrix();
        this.posWrap.add(anim.get3DObject());
      } else if (this.paradropAnim) {
        this.paradropAnim.endAnimationLoop();
        if (this.blobShadow) {
          this.posWrap.remove(this.blobShadow.get3DObject()!);
          this.blobShadow.dispose();
          this.blobShadow = undefined;
          this.shpRenderable?.setShadowVisible(true);
        }
      }
    }
    if (this.paradropAnim) {
      this.paradropAnim.update(time);
      if (this.paradropAnim.isAnimFinished()) {
        this.posWrap.remove(this.paradropAnim.get3DObject());
        this.paradropAnim = undefined;
      }
    }
    // Idle fidget must not interrupt YR slave dig (Shovel) or cargo walk setup.
    if (
      !this.sequenceQueue.length &&
      !isMoving &&
      !isFiring &&
      !slaveHarvesting &&
      (stance === StanceType.None || stance === StanceType.Guard) &&
      zone !== ZoneType.Air &&
      shouldTriggerIdleAction
    ) {
      if (Math.random() >= 0.5) {
        const idleSequence = this.findIdleSequence(zone, stance, this.objectArt);
        if (idleSequence !== undefined) this.setAnimParams(idleSequence, time, false);
      } else this.computedDirection = Math.floor(360 * Math.random());
    }
    if (this.animRunner) {
      if (this.animRunner.animation.getState() === AnimationState.STOPPED && this.currentSequenceParams) {
        if (IDLE_SEQUENCES.includes(this.currentSequenceParams.type) && this.currentSequenceParams.onlyFacing !== undefined) this.computedDirection = this.directionFromFacingNo(this.currentSequenceParams.onlyFacing);
        const nextSequence = this.sequenceQueue.length ? this.sequenceQueue.shift() : this.findSequenceBy(zone, stance, isMoving, isFiring, isPanicked);
        if (nextSequence !== undefined) this.setAnimParams(nextSequence, time, !isFiring);
      }
      this.animRunner.tick(time);
      this.updateShapeFrame(this.computeFacingNumber(this.computedDirection));
    }
  }
  findIdleSequence(zone: InfantryGameObject['zone'], stance: InfantryGameObject['stance'], art: InfantryObjectArt): InfantrySequence | undefined {
    let sequences = getIdleSequenceBy(zone, stance);
    if (sequences?.length) {
      sequences = sequences.filter((sequence) => art.sequences.has(sequence));
      if (!sequences.length && zone !== ZoneType.Ground) sequences = getIdleSequenceBy(ZoneType.Ground, stance)?.filter((sequence) => art.sequences.has(sequence));
    }
    return sequences?.[getRandomInt(0, sequences.length - 1)];
  }
  prepareDeadBodyAnim(): void {
    const name = this.rules.audioVisual.deadBodies[getRandomInt(0, this.rules.audioVisual.deadBodies.length - 1)];
    const animation = this.renderableManager!.createAnim(name, undefined, true);
    this.deadBodyAnimRenderable = animation;
    animation.create3DObject();
    this.posWrap.add(animation.get3DObject());
  }
  private isCarryingSlaveCargo(): boolean {
    const capacity = this.gameObject.rules.storage ?? 0;
    // InfantryClass::Do_Action (0x0051D739) remaps Walk only for a full managed slave.
    return !!this.gameObject.slaveOwner && capacity > 0 && (this.gameObject.slaveCargo ?? 0) >= capacity;
  }
  findSequenceBy(zone: InfantryGameObject['zone'], stance: InfantryGameObject['stance'], moving: boolean, firing: boolean, panicked: boolean): InfantrySequence | undefined {
    const available = [...this.objectArt.sequences.keys()];
    const shoveling = !!this.gameObject.slaveOwner && !!this.gameObject.slaveHarvesting;
    const carrying = this.isCarryingSlaveCargo();
    const sequence = findSequence(zone, stance, moving, firing, panicked, available, { shoveling, carrying });
    if (this.gameObject.name === 'SLAV') {
      this.gameObject.slaveAnimDebug = {
        selected: sequence !== undefined ? SequenceType[sequence] : undefined,
        shoveling,
        carrying,
        hasShovel: available.includes(SequenceType.Shovel),
        hasCarry: available.includes(SequenceType.Carry),
        startFrame: sequence !== undefined ? this.objectArt.sequences.get(sequence)?.startFrame : undefined,
      };
    }
    if (sequence !== undefined) return sequence;
    console.warn(`Couldn't find a sequence for infantry "${this.gameObject.name}" ` + `(moving=${moving}, firing=${firing})`);
  }
  setAnimParams(type: InfantrySequence | undefined, time: number, loop = true): void {
    if (this.animRunner) {
      const params = type === undefined ? undefined : this.objectArt.sequences.get(type);
      if (!params) {
        console.warn(`Infantry "${this.gameObject.name}" is missing sequence "${type === undefined ? undefined : SequenceType[type]}"`);
        return;
      }
      this.currentSequenceParams = params;
      const animationProps = this.animRunner.animation.props;
      animationProps.loopCount = loop ? -1 : 1;
      animationProps.loopEnd = params.frameCount - 1;
      animationProps.rate = DEPLOY_RATE_SEQUENCES.includes(type)
        ? type === SequenceType.Paradrop ? 2 * AnimProps.defaultRate : AnimProps.defaultRate
        : AnimProps.defaultRate / 2;
      if (WALK_SEQUENCES.includes(type)) animationProps.rate /= 1.33;
      this.animRunner.animation.start(time);
    }
  }
  updateShapeFrame(facing: number): void {
    if (!this.currentSequenceParams || !this.shpRenderable || !this.animRunner) return;
    const frame = this.currentSequenceParams.startFrame + this.currentSequenceParams.facingMult * facing + this.animRunner.animation.getCurrentFrame();
    if (frame < this.shpRenderable.frameCount) this.shpRenderable.setFrame(frame);
  }
  computeFacingNumber(direction: number): number {
    return Math.round((((direction - 45 + 360) % 360) / 360) * 8) % 8;
  }
  directionFromFacingNo(facing: number): number {
    return 45 + (360 * facing) / 8;
  }
  createObjects(target: InfantryRoot): void {
    if (this.debugFrame.value) {
      const frame = DebugUtils.createWireframe({ width: 0.5, height: 0.5 }, 1);
      frame.translateX(-Coords.getWorldTileSize() / 4);
      frame.translateZ(-Coords.getWorldTileSize() / 4);
      target.add(frame);
    }
    const wrapper = this.posWrap = new ThreeRuntime.Object3D();
    wrapper.matrixAutoUpdate = false;
    target.add(wrapper);
    wrapper.add(this.createMainObject(this.objectArt));
    if ((this.gameObject.rules.movementZone === MovementZone.Fly && !this.objectArt.isVoxel) || this.gameObject.stance === StanceType.Paradrop) return;
    const shadow = this.blobShadow = new BlobShadow(this.gameObject, 3, this.useMeshInstancing);
    shadow.create3DObject();
    wrapper.add(shadow.get3DObject()!);
  }
  createMainObject(art: InfantryObjectArt): ThreeObject3DLike {
    let image: InfantryImage | undefined;
    try {
      image = this.worldFrameResidency
        ? this.worldFrameResidency.getImageFinder().findByObjectArt(art)
        : this.imageFinder.findByObjectArt(art);
    } catch (error) {
      if (!(error instanceof ImageFinder.MissingImageError)) throw error;
      console.warn(`<${this.gameObject.name}>: ` + (error as Error).message);
    }
    if (!image) {
      const placeholder = this.placeholder = new DebugRenderable({ width: 0.25, height: 0.25 }, this.objectArt.height, this.palette, { centerFoundation: true });
      placeholder.setBatched(this.useSpriteBatching);
      if (this.useSpriteBatching) placeholder.setBatchPalettes(this.paletteRemaps);
      placeholder.create3DObject();
      return placeholder.get3DObject()!;
    }
    const renderable = this.shpRenderable = ShpRenderable.factory(image, this.palette, this.camera, art.getDrawOffset(), art.hasShadow);
    if (this.gameObject.berserkTrait?.isActive()) renderable.setColorAddWord(this.rules.audioVisual.berserkColorWord ?? 0);
    if (this.worldFrameResidency) renderable.setWorldFrameResidency(this.worldFrameResidency);
    renderable.setBatched(this.useSpriteBatching);
    if (this.useSpriteBatching) renderable.setBatchPalettes(this.paletteRemaps);
    renderable.create3DObject();
    const object = renderable.get3DObject()!;
    MathUtils.translateTowardsCamera(object, this.camera, 15 * Coords.ISO_WORLD_SCALE);
    object.updateMatrix();
    const props = new AnimProps(new IniSection('dummy'), image);
    const runner: InfantryAnimationRunner = Object.assign(new SimpleRunner(), {
      animation: new Animation(props, this.gameSpeed),
    });
    this.animRunner = runner;
    return object;
  }
  setDisguise(disguise: InfantryDisguise | undefined): void {
    if (this.gameObject.isDestroyed || this.gameObject.isCrashing) return;
    this.objectArt = disguise?.objectArt ?? this.gameObject.art;
    this.updateShpRenderableFromArt(this.objectArt);
    this.disguiseChanged = true;
    this.disguise = disguise;
  }
  updateShpRenderableFromArt(art: InfantryObjectArt): void {
    const object = (this.shpRenderable ?? this.placeholder)?.get3DObject();
    if (object) {
      this.posWrap.remove(object);
      (this.shpRenderable ?? this.placeholder)?.dispose();
    }
    this.posWrap.add(this.createMainObject(art));
  }
  onCreate(manager: InfantryRenderableManager): void {
    this.renderableManager = manager;
    this.plugins.forEach((plugin) => plugin.onCreate(manager));
    if (this.gameObject.rules.ambientSound) this.ambientSound = this.worldSound?.playEffect(this.gameObject.rules.ambientSound, this.gameObject);
  }
  onRemove(manager: InfantryRenderableManager): Promise<void> | undefined {
    this.renderableManager = undefined;
    this.plugins.forEach((plugin) => plugin.onRemove(manager));
    this.ambientSound?.stop();
    if (!this.gameObject.isDestroyed || this.gameObject.deathType === DeathType.Temporal || this.gameObject.deathType === DeathType.Crush || this.gameObject.stance === StanceType.Paradrop) return;
    const sequence = getDeathSequence(this.gameObject, this.gameObject.infDeathType);
    if (sequence) {
      this.sequenceQueue = [sequence.length > 1 ? sequence[getRandomInt(0, sequence.length - 1)] : sequence[0]];
      if (this.disguise) {
        this.objectArt = this.gameObject.art;
        this.updateShpRenderableFromArt(this.gameObject.art);
      }
    } else {
      if (!this.gameObject.rules.isHuman) return;
      const animationName = getDeathAnim(this.rules, this.gameObject.infDeathType);
      if (!animationName) return;
      const art = this.art.getAnimation(animationName);
      const animation = this.deathAnimRenderable = manager.createAnim(animationName, undefined, true);
      const mutationOwner = this.gameObject.mutationOwner;
      if (mutationOwner) animation.remapColor(mutationOwner.color);
      animation.create3DObject();
      this.create3DObject();
      this.posWrap.add(animation.get3DObject());
      if (art.isFlamingGuy) {
        const override = art.art.clone();
        override.set('Shadow', 'yes');
        override.set('LoopCount', '0');
        override.set('Start', String(8 * art.runningFrames));
        animation.whenReady(() => animation.getAnimProps().setArt(override));
      }
    }
    this.renderableManager = manager;
    return new Promise<void>((resolve) => {
      this.deathPromiseResolve = () => {
        this.renderableManager = undefined;
        resolve();
      };
    });
  }
  onViewportEnter(): void {
    this.plugins.forEach(plugin => plugin.onViewportEnter?.());
  }
  onViewportLeave(manager: InfantryRenderableManager): void {
    this.renderableManager = undefined;
    this.plugins.forEach(plugin => plugin.onViewportLeave ? plugin.onViewportLeave(manager) : plugin.onRemove?.(manager));
    this.ambientSound?.stop();
  }
  dispose(): void {
    (this.plugins.forEach((plugin) => plugin.dispose()),
      this.pipOverlay?.dispose(),
      this.shpRenderable?.dispose(),
      this.placeholder?.dispose(),
      this.deathAnimRenderable?.dispose(),
      this.deadBodyAnimRenderable?.dispose(),
      this.paradropAnim?.dispose(),
      this.blobShadow?.dispose());
  }
}
