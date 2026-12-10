import { WithPosition } from '../WithPosition';
import { ShpRenderable } from '../ShpRenderable';
import { MapSpriteTranslation } from '../MapSpriteTranslation';
import { Animation } from '../../Animation';
import { AnimProps } from '../../AnimProps';
import { SimpleRunner } from '../../animation/SimpleRunner';
import { Coords } from '../../../game/Coords';
import { ShadowRenderable } from '../ShadowRenderable';
import { ImageFinder } from '../../ImageFinder';
import { DebugRenderable } from '../DebugRenderable';
import type { Palette } from '../../../data/Palette';
import type {
  DebrisGameObject,
  DebrisGameSpeed,
  DebrisImageFinder,
  DebrisLighting,
  DebrisPlugin,
  DebrisPosition,
  DebrisRenderableManager,
  DebrisRoot,
  DebrisRules,
  DebrisRunner,
  DebrisShpRenderable,
  DebrisThreeRuntime,
  DebrisVxlBuilder,
  DebrisVxlFactory,
} from './DebrisTypes';
import type { MapLayerCamera } from './map/MapLayerTypes';

const ThreeRuntime = THREE as never as DebrisThreeRuntime;

export class Debris {
  private readonly objectArt;
  private readonly objectRules;
  private readonly label;
  private readonly plugins: DebrisPlugin[] = [];
  private baseShpExtraLight!: ThreeVector3Like;
  private baseVxlExtraLight!: ThreeVector3Like;
  private lastElevation: number | undefined;
  private shadowWrap: DebrisRoot | undefined;
  private shpAnimRunner: DebrisRunner | undefined;
  private shpExtraLight!: ThreeVector3Like;
  private shpRenderable: DebrisShpRenderable | undefined;
  private shpShadowRenderable: DebrisShpRenderable | undefined;
  private target: DebrisRoot | undefined;
  private vxlBuilder: DebrisVxlBuilder | undefined;
  private vxlExtraLight!: ThreeVector3Like;
  private vxlRotObj!: DebrisRoot;
  private withPosition!: DebrisPosition;

  constructor(
    private gameObject: DebrisGameObject,
    private rules: DebrisRules,
    private imageFinder: DebrisImageFinder,
    private voxels: ReadonlyMap<string, unknown>,
    _unused: unknown,
    private palette: Palette,
    private camera: MapLayerCamera,
    private lighting: DebrisLighting,
    private gameSpeed: DebrisGameSpeed,
    private vxlBuilderFactory: DebrisVxlFactory,
    private useSpriteBatching: boolean,
  ) {
    this.objectRules = gameObject.rules;
    this.objectArt = gameObject.art;
    this.label = 'debris_' + this.objectRules.name;
    this.init();
  }

  private init(): void {
    this.baseShpExtraLight = this.lighting.compute(this.objectArt.lightingType, this.gameObject.tile, this.gameObject.tileElevation).addScalar(-1);
    this.baseVxlExtraLight = new ThreeRuntime.Vector3().addScalar(this.lighting.computeNoAmbient(this.objectArt.lightingType, this.gameObject.tile, this.gameObject.tileElevation));
    this.vxlExtraLight = new ThreeRuntime.Vector3().copy(this.baseVxlExtraLight);
    this.shpExtraLight = new ThreeRuntime.Vector3().copy(this.baseShpExtraLight);
    this.withPosition = new WithPosition();
  }

  registerPlugin(plugin: import('./plugin/EntityPluginTypes').RenderableEntityPlugin): void { this.plugins.push(plugin as DebrisPlugin); }

  updateLighting(): void {
    this.plugins.forEach((plugin) => plugin.updateLighting?.());
    this.baseShpExtraLight = this.lighting.compute(this.objectArt.lightingType, this.gameObject.tile, this.gameObject.tileElevation).addScalar(-1);
    this.baseVxlExtraLight = new ThreeRuntime.Vector3().addScalar(this.lighting.computeNoAmbient(this.objectArt.lightingType, this.gameObject.tile, this.gameObject.tileElevation));
    this.vxlExtraLight.copy(this.baseVxlExtraLight);
    this.shpExtraLight.copy(this.baseShpExtraLight);
  }

  get3DObject(): DebrisRoot | undefined { return this.target; }

  create3DObject(): void {
    if (this.target) return;
    const target = this.target = new ThreeRuntime.Object3D();
    target.name = this.label;
    target.matrixAutoUpdate = false;
    this.withPosition.matrixUpdate = true;
    this.withPosition.applyTo(this);
    this.createObjects(target);
    this.vxlBuilder?.setExtraLight(this.vxlExtraLight);
    this.shpRenderable?.setExtraLight(this.shpExtraLight);
  }

  get onPositionUpdate() {
    return this.withPosition.onPositionUpdate;
  }
  setPosition(position: ThreeVector3Like): void { this.withPosition.setPosition(position.x, position.y, position.z); }
  getPosition(): ThreeVector3Like { return this.withPosition.getPosition(); }

  update(time: number, delta = 0): void {
    this.plugins.forEach((plugin) => plugin.update(time));
    const elevation = this.gameObject.tile.z + this.gameObject.tileElevation;
    if (this.lastElevation === undefined || this.lastElevation !== elevation) {
      this.lastElevation = elevation;
      this.baseVxlExtraLight = new ThreeRuntime.Vector3().addScalar(this.lighting.computeNoAmbient(this.objectArt.lightingType, this.gameObject.tile, this.gameObject.tileElevation));
      this.baseShpExtraLight = this.lighting.compute(this.objectArt.lightingType, this.gameObject.tile, this.gameObject.tileElevation).addScalar(-1);
      this.vxlExtraLight.copy(this.baseVxlExtraLight);
      this.shpExtraLight.copy(this.baseShpExtraLight);
      if (this.shadowWrap) {
        this.shadowWrap.position.y = -Coords.tileHeightToWorld(this.gameObject.tileElevation);
        this.shadowWrap.updateMatrix();
      }
    }
    if (delta > 0) {
      const offset = this.gameObject.velocity.clone().multiplyScalar(delta);
      this.setPosition(offset.add(this.gameObject.position.worldPosition));
    }
    if (this.vxlBuilder) {
      this.vxlRotObj.rotateOnAxis(this.gameObject.rotationAxis, ThreeRuntime.Math.degToRad(this.gameObject.angularVelocity));
      this.vxlRotObj.updateMatrix();
    } else {
      const runner = this.shpAnimRunner!;
      runner.tick(time);
      const frame = runner.animation!.getCurrentFrame();
      this.shpRenderable!.setFrame(frame);
      this.shpShadowRenderable!.setFrame(frame);
    }
  }

  private createObjects(target: DebrisRoot): void {
    const rotation = this.vxlRotObj = new ThreeRuntime.Object3D();
    rotation.matrixAutoUpdate = false;
    rotation.rotation.order = 'YXZ';
    rotation.add(this.createMainObject());
    target.add(rotation);
  }

  private computeSpriteAnchorOffset(offset: ThreeVector2Like): Point2 {
    const drawOffset = this.objectArt.getDrawOffset();
    return { x: offset.x + drawOffset.x, y: offset.y + drawOffset.y };
  }

  private createMainObject(): DebrisRoot {
    const target = new ThreeRuntime.Object3D();
    target.matrixAutoUpdate = false;
    if (this.rules.voxelAnimRules.has(this.gameObject.name)) {
      const fileName = this.getVxlFileName(this.objectRules, this.objectArt);
      const file = this.voxels.get(fileName);
      if (!file) {
        console.warn(`VXL missing for anim ${this.objectRules.name}. Vxl file ${fileName} not found. `);
        target.add(this.createMissingArtCube());
        return target;
      }
      const builder = this.vxlBuilderFactory.create(file, undefined, [this.palette], this.palette);
      this.vxlBuilder = builder;
      target.add(builder.build());
    } else {
      const translation = new MapSpriteTranslation(1, 1).compute();
      const offset = this.computeSpriteAnchorOffset(translation.spriteOffset);
      let file;
      try {
        file = this.imageFinder.findByObjectArt(this.objectArt);
      } catch (error) {
        if (!(error instanceof ImageFinder.MissingImageError)) throw error;
        console.warn(`<${this.objectRules.name}>: ` + error.message);
        target.add(this.createMissingArtCube());
        return target;
      }
      const main = this.shpRenderable = ShpRenderable.factory(file, this.palette, this.camera, offset, false);
      main.setBatched(this.useSpriteBatching);
      if (this.useSpriteBatching) main.setBatchPalettes([this.palette]);
      main.create3DObject();
      target.add(main.get3DObject()!);
      const shadowPalette = ShadowRenderable.getOrCreateShadowPalette();
      const shadow = this.shpShadowRenderable = ShpRenderable.factory(file, shadowPalette, this.camera, offset, false);
      shadow.setBatched(this.useSpriteBatching);
      if (this.useSpriteBatching) shadow.setBatchPalettes([shadowPalette]);
      shadow.setOpacity(0.5);
      shadow.create3DObject();
      const shadowWrap = this.shadowWrap = new ThreeRuntime.Object3D();
      shadowWrap.matrixAutoUpdate = false;
      shadowWrap.add(shadow.get3DObject()!);
      target.add(shadowWrap);
      target.position.x = translation.anchorPointWorld.x;
      target.position.z = translation.anchorPointWorld.y;
      target.updateMatrix();
      main.setFlat(this.objectArt.flat);
      const props = new AnimProps(this.objectArt.art, file);
      const animation = new Animation(props, this.gameSpeed);
      this.shpAnimRunner = new SimpleRunner();
      this.shpAnimRunner.animation = animation;
    }
    return target;
  }

  private createMissingArtCube(): ThreeObject3DLike {
    const placeholder = new DebugRenderable(
      { width: 0.35, height: 0.35 },
      1,
      this.palette,
      { centerFoundation: true },
    );
    placeholder.setBatched(this.useSpriteBatching);
    if (this.useSpriteBatching) placeholder.setBatchPalettes([this.palette]);
    placeholder.create3DObject();
    const object = placeholder.get3DObject();
    if (!object) throw new Error('Missing-art cube must create a 3D object');
    return object;
  }

  private getVxlFileName(rules: DebrisGameObject['rules'], art: DebrisGameObject['art']): string {
    let name = art.imageName;
    if (rules.shareSource) {
      name = rules.shareSource;
      if (rules.shareTurretData) name += 'tur';
      else if (rules.shareBarrelData) name += 'barl';
    }
    return name.toLowerCase() + '.vxl';
  }

  onCreate(manager: DebrisRenderableManager): void { this.plugins.forEach((plugin) => plugin.onCreate(manager)); }

  onRemove(manager: DebrisRenderableManager): void {
    this.plugins.forEach((plugin) => plugin.onRemove(manager));
    const animation = this.gameObject.explodeAnim;
    if (this.gameObject.isDestroyed && this.get3DObject() && animation)
      manager.createTransientAnim(animation, (anim) => anim.setPosition(this.withPosition.getPosition()));
  }

  onViewportEnter(): void { this.plugins.forEach(plugin => plugin.onViewportEnter?.()); }

  onViewportLeave(manager: DebrisRenderableManager): void {
    this.plugins.forEach(plugin => plugin.onViewportLeave ? plugin.onViewportLeave(manager) : plugin.onRemove?.(manager));
  }

  dispose(): void {
    this.plugins.forEach((plugin) => plugin.dispose());
    this.shpRenderable?.dispose();
    this.shpShadowRenderable?.dispose();
    this.vxlBuilder?.dispose();
  }
}
