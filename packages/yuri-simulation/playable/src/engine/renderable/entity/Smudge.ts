import { ShpBuilder as SpriteBuilder } from '../builder/ShpBuilder';
import { WithPosition } from '../WithPosition';
import { ImageFinder } from '../../ImageFinder';
import { DebugUtils } from '../../gfx/DebugUtils';
import { MapSpriteTranslation } from '../MapSpriteTranslation';
import { Coords } from '../../../game/Coords';
import type { Palette } from '../../../data/Palette';
import type { ShpFileLike } from '../../gfx/ImageUtils';
import type { ShpSpriteBuilder } from '../builder/ShpBuilderTypes';
import type { ValueRef } from '../../../util/ValueRef';
import type { SmudgeBatchLayer, SmudgeGameObject, SmudgeLighting } from './SmudgeTypes';

interface SmudgeObject3D extends ThreeObject3DLike { name: string; }
interface SmudgeImageFinder {
  findByObjectArt(art: SmudgeGameObject['art']): ShpFileLike;
}
interface SmudgeThreeRuntime {
  Object3D: new () => SmudgeObject3D;
  Vector3: new () => ThreeVector3Like;
}

const ThreeRuntime = THREE as never as SmudgeThreeRuntime;

export class Smudge<Tile = unknown> {
  private readonly objectArt;
  private readonly label: string;
  private readonly withPosition: InstanceType<typeof WithPosition>;
  private readonly extraLight: ThreeVector3Like;
  private target: SmudgeObject3D | undefined;
  private builder: ShpSpriteBuilder | undefined;

  constructor(
    private gameObject: SmudgeGameObject<Tile>,
    private imageFinder: SmudgeImageFinder,
    private palette: Palette,
    private camera: ThreeOrthographicCameraLike,
    private lighting: SmudgeLighting<Tile>,
    private debugFrame: ValueRef<boolean>,
    private mapSmudgeLayer: SmudgeBatchLayer<SmudgeGameObject<Tile>> | undefined,
  ) {
    this.objectArt = gameObject.art;
    this.label = 'smudge_' + gameObject.name;
    this.withPosition = new WithPosition();
    this.extraLight = new ThreeRuntime.Vector3();
    this.updateLighting();
  }

  private updateLighting(): void {
    this.extraLight.copy(this.lighting.compute(this.objectArt.lightingType, this.gameObject.tile)).addScalar(-1);
  }

  get3DObject(): SmudgeObject3D | undefined { return this.target; }

  create3DObject(): void {
    let target = this.get3DObject();
    if (target) return;
    target = new ThreeRuntime.Object3D();
    target.name = this.label;
    this.target = target;
    target.matrixAutoUpdate = false;
    this.withPosition.matrixUpdate = true;
    this.withPosition.applyTo(this);
    this.createObjects(target);
  }

  update(_time: number): void {}

  get onPositionUpdate() {
    return this.withPosition.onPositionUpdate;
  }

  setPosition(position: ThreeVector3Like): void {
    this.withPosition.setPosition(position.x, position.y, position.z);
  }

  getPosition(): ThreeVector3Like { return this.withPosition.getPosition(); }

  private createObjects(target: SmudgeObject3D): void {
    const foundation = { width: 1, height: 1 };
    const wrapper = new ThreeRuntime.Object3D();
    wrapper.matrixAutoUpdate = false;
    if (this.debugFrame.value) target.add(DebugUtils.createWireframe(foundation, 0));
    if (this.mapSmudgeLayer?.shouldBeBatched(this.gameObject)) {
      this.mapSmudgeLayer.addObject(this.gameObject);
      return;
    }
    let image: ShpFileLike;
    try {
      image = this.imageFinder.findByObjectArt(this.objectArt);
    } catch (error) {
      if (error instanceof ImageFinder.MissingImageError) {
        console.warn(error.message);
        return;
      }
      throw error;
    }
    const translation = new MapSpriteTranslation(foundation.width, foundation.height);
    const { spriteOffset, anchorPointWorld } = translation.compute();
    const offset = spriteOffset.clone().add(this.objectArt.getDrawOffset());
    const builder = this.builder = new SpriteBuilder(image, this.palette, this.camera, Coords.ISO_WORLD_SCALE);
    builder.setOffset(offset);
    builder.flat = this.objectArt.flat;
    builder.setExtraLight(this.extraLight);
    wrapper.add(builder.build());
    wrapper.position.x = anchorPointWorld.x;
    wrapper.position.z = anchorPointWorld.y;
    wrapper.updateMatrix();
    target.add(wrapper);
  }

  onRemove(): void {
    if (this.mapSmudgeLayer?.hasObject(this.gameObject)) this.mapSmudgeLayer.removeObject(this.gameObject);
  }

  onViewportLeave(): void { this.onRemove(); }

  dispose(): void { this.builder?.dispose(); }
}
