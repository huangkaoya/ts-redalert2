import { WithPosition } from '../WithPosition';
import { AnimProps } from '../../AnimProps';
import { Animation, AnimationState } from '../../Animation';
import { ShpRenderable } from '../ShpRenderable';
import { ImageFinder } from '../../ImageFinder';
import { DebugUtils } from '../../gfx/DebugUtils';
import { MapSpriteTranslation } from '../MapSpriteTranslation';
import { SimpleRunner } from '../../animation/SimpleRunner';
import { MathUtils } from '../../gfx/MathUtils';
import { Coords } from '../../../game/Coords';
import type { Palette } from '../../../data/Palette';
import type { Color } from '../../../util/Color';
import type { AnimationSpeed } from '../../Animation';
import type { ShpRenderSource } from '../../../data/ShpFrameSource';
import type {
  AnimAnimation,
  AnimArt,
  AnimImageFinder,
  AnimMain,
  AnimPosition,
  AnimRoot,
  AnimRunner,
  AnimTheater,
  AnimThreeRuntime,
  AnimWorldSound,
  AnimResourcePreparation,
} from './AnimTypes';
import type { MapLayerCamera } from './map/MapLayerTypes';
import type { ValueRef } from '../../../util/ValueRef';

const ThreeRuntime = THREE as never as AnimThreeRuntime;

export class Anim {
  zAdjust?: number;
  protected readonly objectArt: AnimArt;
  private readonly withPosition: AnimPosition;
  private animation: AnimAnimation | undefined;
  private animationRunner: AnimRunner | undefined;
  private extraLight: ThreeVector3Like;
  private mainObj: AnimMain | undefined;
  private palette: Palette | undefined;
  private pendingRemapColor: Color | undefined;
  private renderOrder = 0;
  private shpFile: ShpRenderSource | undefined;
  private soundHandle: import('./AnimTypes').AnimSoundHandle | undefined;
  private target: AnimRoot | undefined;
  protected readonly worldSound?: AnimWorldSound;
  private animationProps: InstanceType<typeof AnimProps> | undefined;
  private preparation: AbortController | undefined;
  private resourceLease: import('../../ViewportEntityResidency').ViewportResourceLease | undefined;
  private readonly readyCallbacks: Array<() => void> = [];
  private disposed = false;
  private endLoopRequested = false;
  private failed = false;
  private overrideFrame: { frame: number; opacity: number } | undefined;

  constructor(
    private name: string,
    objectArt: AnimArt,
    private extraOffset: Pick<ThreeVector2Like, 'x' | 'y'>,
    private imageFinder: AnimImageFinder,
    private theater: AnimTheater,
    private camera: MapLayerCamera,
    private debugFrame: ValueRef<boolean>,
    private gameSpeed: AnimationSpeed,
    private useSpriteBatching: boolean,
    extraLight = new ThreeRuntime.Vector3(0, 0, 0),
    worldSound?: AnimWorldSound,
    palette?: Palette,
    private readonly resources?: AnimResourcePreparation,
  ) {
    this.worldSound = worldSound;
    this.objectArt = objectArt;
    this.extraLight = extraLight;
    this.palette = palette ?? (resources ? undefined : this.theater.getPalette(this.objectArt.paletteType, this.objectArt.customPaletteName));
    this.withPosition = new WithPosition();
  }

  get3DObject(): AnimRoot | undefined { return this.target; }

  create3DObject(): void {
    if (this.disposed) throw new Error(`Cannot create disposed animation ${this.name}`);
    if (this.target) return;
    const target = this.target = new ThreeRuntime.Object3D();
    target.name = 'anim_' + this.name;
    target.matrixAutoUpdate = false;
    this.withPosition.matrixUpdate = true;
    this.withPosition.applyTo(this);
    if (this.resources) this.prepareObjects();
    else {
      this.createObjects(target);
      for (const configure of this.readyCallbacks.splice(0)) configure();
    }
  }

  whenReady(configure: () => void): void {
    if (this.disposed) return;
    if (this.mainObj) configure();
    else this.readyCallbacks.push(configure);
  }

  protected isViewportVisible(): boolean {
    return this.resources?.isVisible?.(this.withPosition.getPosition()) ?? true;
  }

  private prepareObjects(): void {
    if (!this.resources || this.preparation || this.mainObj || this.disposed || this.failed || !this.isViewportVisible()) return;
    const preparation = this.preparation = new AbortController();
    void this.resources.prepare(preparation.signal, this.renderOrder === 0 && this.resources.worldFrameResidency ? 'world-paged' : 'all-frames').then(lease => {
      if (this.disposed || preparation.signal.aborted || !this.isViewportVisible()) { lease.release(); return; }
      this.resourceLease = lease;
      try {
        if (!this.target) throw new Error(`Animation ${this.name} lost its loading group`);
        this.createObjects(this.target);
        for (const configure of this.readyCallbacks.splice(0)) configure();
        if (this.endLoopRequested) this.animation?.endLoopAndPlayToEnd();
        lease.finishMount();
      } catch (error) {
        this.failed = true;
        this.releaseObjects();
        this.resources!.onError(error);
      }
    }, error => {
      if (!preparation.signal.aborted) { this.failed = true; this.resources!.onError(error); }
    }).finally(() => {
      if (this.preparation === preparation) this.preparation = undefined;
    });
  }

  setPosition(position: Pick<ThreeVector3Like, 'x' | 'y' | 'z'>): void { this.withPosition.setPosition(position.x, position.y, position.z); }
  getPosition(): ThreeVector3Like { return this.withPosition.getPosition(); }

  setFrameOverride(frame: number, opacity: number): void {
    this.overrideFrame = { frame, opacity };
  }

  update(time: number): void {
    if (this.resources) {
      if (!this.isViewportVisible()) { this.releaseObjects(); return; }
      this.prepareObjects();
    }
    if (!this.animationRunner || !this.animation || !this.mainObj) return;
    if (this.overrideFrame) {
      this.mainObj.setFrame(Math.min(this.overrideFrame.frame, this.animation.props.end));
      this.mainObj.setOpacity(this.overrideFrame.opacity);
      return;
    }
    const sound = this.objectArt.startSound ?? this.objectArt.report;
    if (sound && !this.soundHandle && this.animation.getState() === AnimationState.NOT_STARTED)
      this.soundHandle = this.worldSound?.playEffect(sound, this.withPosition.getPosition(), undefined, 1, 0.25);
    this.animationRunner.tick(time);
    const object3D = this.mainObj.get3DObject()!;
    object3D.visible = this.animation.getState() !== AnimationState.DELAYED;
    this.mainObj.setFrame(this.animationRunner.getCurrentFrame());
    const translucent = this.objectArt.translucent;
    const translucency = this.objectArt.translucency;
    if (translucent || translucency > 0) {
      const opacity = translucent
        ? 1 - this.animationRunner.getCurrentFrame() / (this.animation.props.end - this.animation.props.start)
        : 1 - translucency;
      this.mainObj.setOpacity(opacity);
    }
  }

  private createObjects(target: AnimRoot): void {
    const palette = this.resolvePalette();
    const size = { width: 1, height: 1 };
    if (this.debugFrame.value) target.add(DebugUtils.createWireframe(size, 0));
    const translation = new MapSpriteTranslation(size.width, size.height);
    const { spriteOffset, anchorPointWorld } = translation.compute();
    const offset = this.computeSpriteAnchorOffset(spriteOffset);
    const wrapper = new ThreeRuntime.Object3D();
    wrapper.matrixAutoUpdate = false;
    this.mainObj = this.createMainObject(offset);
    if (!this.mainObj) return;
    this.mainObj.setExtraLight(this.extraLight);
    const batched = this.useSpriteBatching && !this.renderOrder;
    this.mainObj.setBatched(batched);
    if (batched) this.mainObj.setBatchPalettes([palette]);
    if (this.objectArt.translucent || this.objectArt.translucency > 0 || (this.overrideFrame?.opacity ?? 1) < 1) {
      this.mainObj.setForceTransparent(true);
    }
    // Only ordinary world draws use deferred frame pages. High render-order
    // helpers retain their existing direct material depth/transparent settings.
    if (this.renderOrder === 0 && this.resources?.worldFrameResidency)
      this.mainObj.setWorldFrameResidency(this.resources.worldFrameResidency);
    this.mainObj.create3DObject();
    if (this.renderOrder) {
      if (batched) throw new Error('Render order not supported with batching');
      const shapeMesh = this.mainObj.getShapeMesh()!;
      shapeMesh.renderOrder = this.renderOrder;
      shapeMesh.material.depthTest = !this.renderOrder;
      shapeMesh.material.transparent = !!this.renderOrder;
    }
    wrapper.add(this.mainObj.get3DObject()!);
    wrapper.position.x = anchorPointWorld.x;
    wrapper.position.z = anchorPointWorld.y;
    const zAdjust = this.zAdjust ?? this.objectArt.zAdjust;
    if (zAdjust)
      MathUtils.translateTowardsCamera(wrapper, this.camera, -zAdjust * Coords.ISO_WORLD_SCALE);
    wrapper.updateMatrix();
    target.add(wrapper);
  }

  setExtraLight(extraLight: ThreeVector3Like): void {
    this.extraLight = extraLight;
    this.mainObj?.setExtraLight(this.extraLight);
  }

  setRenderOrder(renderOrder: number): void {
    if (this.mainObj) throw new Error('Render order must be set before 3DObject is created');
    this.renderOrder = renderOrder;
  }

  private computeSpriteAnchorOffset(spriteOffset: ThreeVector2Like): Point2 {
    const drawOffset = this.objectArt.getDrawOffset();
    return {
      x: spriteOffset.x + drawOffset.x + this.extraOffset.x,
      y: spriteOffset.y + drawOffset.y + this.extraOffset.y,
    };
  }

  private createMainObject(offset: Point2): AnimMain | undefined {
    let file: ShpRenderSource;
    try {
      file = this.shpFile = this.renderOrder === 0 && this.resources?.worldFrameResidency
        ? this.resources.worldFrameResidency.getImageFinder().findByObjectArt(this.objectArt)
        : this.imageFinder.findByObjectArt(this.objectArt);
    } catch (error) {
      if (error instanceof ImageFinder.MissingImageError) {
        console.warn((error as Error).message);
        return undefined;
      }
      throw error;
    }
    const mainObj = ShpRenderable.factory(file, this.resolvePalette(), this.camera, offset);
    mainObj.setFlat(this.objectArt.flat);
    const props = this.animationProps ??= new AnimProps(this.objectArt.art, file);
    this.animation = new Animation(props, this.gameSpeed);
    this.animationRunner = new SimpleRunner();
    this.animationRunner.animation = this.animation;
    return mainObj;
  }

  getAnimProps(): InstanceType<typeof AnimProps> {
    if (!this.animationProps) throw new Error(`Animation ${this.name} properties require whenReady`);
    return this.animationProps;
  }
  getShpFile(): ShpRenderSource {
    if (!this.shpFile) throw new Error(`Animation ${this.name} image requires whenReady`);
    return this.shpFile;
  }

  remapColor(color: Color): void {
    if (this.mainObj) throw new Error('Palette can only be remapped before creating 3DObject');
    if (!this.palette) { this.pendingRemapColor = color; return; }
    const palette = this.palette.clone();
    palette.remap(color);
    this.palette = palette;
  }

  private resolvePalette(): Palette {
    let palette = this.palette ?? this.theater.getPalette(this.objectArt.paletteType, this.objectArt.customPaletteName);
    if (this.pendingRemapColor) {
      palette = palette.clone();
      palette.remap(this.pendingRemapColor);
      this.pendingRemapColor = undefined;
    }
    this.palette = palette;
    return palette;
  }

  isAnimFinished(): boolean { return this.animation?.getState() === AnimationState.STOPPED; }
  isAnimNotStarted(): boolean { return this.animation?.getState() === AnimationState.NOT_STARTED; }
  endAnimationLoop(): void { this.endLoopRequested = true; this.animation?.endLoopAndPlayToEnd(); }
  reset(): void { this.animation?.reset(); }
  dispose(): void {
    if (!this.resources) {
      this.mainObj?.dispose();
      if (this.soundHandle?.isLoop) this.soundHandle.stop();
      return;
    }
    if (this.disposed) return;
    this.disposed = true;
    this.readyCallbacks.length = 0;
    this.releaseObjects();
  }

  private releaseObjects(): void {
    this.preparation?.abort();
    this.preparation = undefined;
    this.mainObj?.dispose();
    this.mainObj = undefined;
    this.animation = undefined;
    this.animationRunner = undefined;
    this.shpFile = undefined;
    if (this.target) for (const child of [...this.target.children]) this.target.remove(child);
    if (this.soundHandle?.isLoop) this.soundHandle.stop();
    this.soundHandle = undefined;
    this.resourceLease?.release();
    this.resourceLease = undefined;
  }
}
