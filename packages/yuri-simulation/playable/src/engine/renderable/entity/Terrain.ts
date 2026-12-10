import { IniSection } from '../../../data/IniSection';
import { TiberiumTreeTrait, SpawnStatus } from '../../../game/gameobject/trait/TiberiumTreeTrait';
import { Animation, AnimationState } from '../../Animation';
import { AnimProps } from '../../AnimProps';
import { SimpleRunner } from '../../animation/SimpleRunner';
import { DebugUtils } from '../../gfx/DebugUtils';
import { ImageFinder } from '../../ImageFinder';
import { AlphaRenderable } from '../AlphaRenderable';
import { MapSpriteTranslation } from '../MapSpriteTranslation';
import { ShpRenderable } from '../ShpRenderable';
import { WithPosition, type RenderablePositionTrait } from '../WithPosition';
import type { Palette } from '../../../data/Palette';
import type { AnimationSpeed } from '../../Animation';
import type { ShpFileLike } from '../../gfx/ImageUtils';
import type {
  TerrainBatchLayer,
  TerrainDependencies,
  TerrainLighting,
  TerrainObject,
  TerrainObject3D,
  TerrainRenderable,
  TerrainThreeRuntime,
  TerrainTreeTrait,
} from './TerrainTypes';

const ThreeRuntime = THREE as never as TerrainThreeRuntime;

export class Terrain {
  private readonly objectArt;
  private readonly label;
  private withPosition!: RenderablePositionTrait;
  private extraLight!: ThreeVector3Like;
  private target: TerrainObject3D | undefined;
  private mainObj: TerrainRenderable | undefined;
  private tiberiumTreeTrait: TerrainTreeTrait | undefined;
  private lastTiberiumSpawnStatus: unknown;
  private animationRunner: InstanceType<typeof SimpleRunner> | undefined;
  private alphaRenderable: AlphaRenderable | undefined;
  private viewportManaged = false;

  constructor(
    private gameObject: TerrainObject,
    private terrainLayer: TerrainBatchLayer | undefined,
    private imageFinder: TerrainDependencies['imageFinder'],
    private palette: Palette,
    private camera: TerrainDependencies['camera'],
    private lighting: TerrainLighting,
    private debugFrame: TerrainDependencies['debugFrame'],
    private gameSpeed: AnimationSpeed,
    private useSpriteBatching: boolean,
  ) {
    this.objectArt = gameObject.art;
    this.label = 'terrain_' + gameObject.rules.name;
    this.init();
  }

  private init(): void {
    this.tiberiumTreeTrait = this.gameObject.traits.find<TerrainTreeTrait>(TiberiumTreeTrait);
    this.withPosition = new WithPosition();
    this.extraLight = new ThreeRuntime.Vector3();
    this.updateLighting();
  }

  updateLighting(): void {
    this.extraLight.copy(this.lighting.compute(this.objectArt.lightingType, this.gameObject.tile)).addScalar(-1);
  }

  get3DObject(): TerrainObject3D | undefined {
    return this.target;
  }

  get onPositionUpdate() {
    return this.withPosition.onPositionUpdate;
  }

  setPosition(position: ThreeVector3Like): void {
    this.withPosition.setPosition(position.x, position.y, position.z);
  }

  getPosition(): ThreeVector3Like {
    return this.withPosition.getPosition();
  }

  create3DObject(): void {
    if (this.target) return;
    const target = (this.target = new ThreeRuntime.Object3D());
    target.name = this.label;
    target.matrixAutoUpdate = false;
    this.withPosition.matrixUpdate = true;
    this.withPosition.applyTo(this);
    this.createObjects(target);
  }

  update(time: number): void {
    if (this.tiberiumTreeTrait) {
      const status = this.tiberiumTreeTrait.status;
      if (status !== this.lastTiberiumSpawnStatus && (this.lastTiberiumSpawnStatus = status) === SpawnStatus.Spawning) {
        this.animationRunner?.animation.reset();
      }
      if (this.animationRunner) {
        this.animationRunner.tick(time);
        this.mainObj!.setFrame(
          this.animationRunner.animation.getState() !== AnimationState.STOPPED
            ? this.animationRunner.getCurrentFrame()
            : 0,
        );
      }
    }
  }

  private createObjects(target: TerrainObject3D): void {
    const size = { width: 1, height: 1 };
    if (this.debugFrame.value) target.add(DebugUtils.createWireframe(size, 2));
    let file: ShpFileLike;
    try {
      file = this.imageFinder.findByObjectArt(this.objectArt);
    } catch (error) {
      if (error instanceof ImageFinder.MissingImageError) {
        console.warn(error.message);
        return;
      }
      throw error;
    }
    const alphaImage = this.gameObject.rules.alphaImage;
    if (alphaImage) {
      const image = this.imageFinder.tryFind(alphaImage, false);
      if (image) {
        const alpha = new AlphaRenderable(image, this.camera, this.objectArt.getDrawOffset());
        this.alphaRenderable = alpha;
        alpha.create3DObject();
        target.add(alpha.get3DObject());
      } else console.warn(`<${this.gameObject.name}>: Alpha image "${alphaImage}" not found`);
    }
    if (this.terrainLayer?.shouldBeBatched(this.gameObject)) this.terrainLayer.addObject(this.gameObject);
    else {
      const wrapper = new ThreeRuntime.Object3D();
      wrapper.matrixAutoUpdate = false;
      const computed = new MapSpriteTranslation(size.width, size.height).compute();
      wrapper.position.x = computed.anchorPointWorld.x;
      wrapper.position.z = computed.anchorPointWorld.y;
      wrapper.updateMatrix();
      const offset = computed.spriteOffset.clone().add(this.objectArt.getDrawOffset());
      const main = ShpRenderable.factory(file, this.palette, this.camera, offset, this.objectArt.hasShadow);
      main.setBatched(this.useSpriteBatching);
      if (this.useSpriteBatching) main.setBatchPalettes([this.palette]);
      main.setFrame(0);
      main.setExtraLight(this.extraLight);
      main.create3DObject();
      wrapper.add(main.get3DObject());
      this.mainObj = main;
      if (this.tiberiumTreeTrait) {
        const ini = new IniSection('dummy');
        if (this.gameObject.rules.animationRate) {
          ini.set('Rate', '' + 60 * this.gameObject.rules.animationRate);
          ini.set('Shadow', 'yes');
        }
        const props = new AnimProps(ini, file);
        const animation = new Animation(props, this.gameSpeed);
        this.animationRunner = new SimpleRunner();
        this.animationRunner.animation = animation;
        animation.stop();
      }
      target.add(wrapper);
    }
  }

  onRemove(): void {
    if (this.terrainLayer?.hasObject(this.gameObject)) this.terrainLayer.removeObject(this.gameObject);
  }

  onViewportLeave(): void { this.onRemove(); }
  onViewportEnter(): void { this.viewportManaged = true; }

  dispose(): void {
    if (this.viewportManaged) { this.alphaRenderable?.dispose(); this.alphaRenderable = undefined; }
    this.mainObj?.dispose();
  }
}
