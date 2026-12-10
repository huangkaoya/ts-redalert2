import { ShpBuilder } from '../engine/renderable/builder/ShpBuilder';
import { UiObject } from './UiObject';
import type { Palette } from '../data/Palette';
import type { ShpFileLike } from '../engine/gfx/ImageUtils';
import type { ShpSpriteSize, UiSpriteBuilder } from '../engine/renderable/builder/ShpBuilderTypes';

interface UiObjectSpriteAnimationRunner {
  tick(time: number): void;
  shouldUpdate(): boolean;
  getCurrentFrame(): number;
}

export class UiObjectSprite extends UiObject {
  private builder: UiSpriteBuilder;
  declare private animationRunner: UiObjectSpriteAnimationRunner | undefined;
  declare private initialTransparency: boolean | undefined;
  declare private initialOpacity: number | undefined;
  declare private initialLightMult: number | undefined;

  static fromShpFile<T extends typeof UiObjectSprite>(
    this: T,
    file: ShpFileLike,
    palette: Palette,
    camera: ThreeOrthographicCameraLike,
  ): InstanceType<T> {
    const builder = new ShpBuilder(file, palette, camera);
    builder.setBatched(true);
    builder.setBatchPalettes([palette]);
    builder.setOffset({
      x: Math.floor(file.width / 2),
      y: Math.floor(file.height / 2),
    });
    return new this(builder) as InstanceType<T>;
  }

  constructor(builder: UiSpriteBuilder) {
    super();
    this.builder = builder;
  }

  setAnimationRunner(animationRunner: UiObjectSpriteAnimationRunner | undefined): void {
    this.animationRunner = animationRunner;
  }

  getAnimationRunner(): UiObjectSpriteAnimationRunner | undefined {
    return this.animationRunner;
  }

  update(time: number): void {
    super.update(time);
    if (this.animationRunner) {
      this.animationRunner.tick(time);
      if (this.animationRunner.shouldUpdate()) this.setFrame(this.animationRunner.getCurrentFrame());
    }
  }

  getSize(): ShpSpriteSize {
    return this.builder.getSize();
  }

  setFrame(frame: number): void {
    this.builder.setFrame(frame);
  }

  getFrame(): number {
    return this.builder.getFrame();
  }

  getFrameCount(): number {
    return this.builder.frameCount;
  }

  setTransparent(transparent: boolean): void {
    if (this.get3DObject()) this.builder.setForceTransparent(transparent);
    else this.initialTransparency = transparent;
  }

  setOpacity(opacity: number): void {
    if (this.get3DObject()) this.builder.setOpacity(opacity);
    else this.initialOpacity = opacity;
  }

  setLightMult(lightMult: number): void {
    if (this.get3DObject()) this.builder.setExtraLight(new THREE.Vector3().addScalar(-1 + lightMult));
    else this.initialLightMult = lightMult;
  }

  create3DObject(): void {
    this.set3DObject(this.builder.build());
    super.create3DObject();
    if (this.initialTransparency !== undefined) this.builder.setForceTransparent(this.initialTransparency);
    if (this.initialOpacity !== undefined) this.builder.setOpacity(this.initialOpacity);
    if (this.initialLightMult !== undefined) this.builder.setExtraLight(new THREE.Vector3().addScalar(this.initialLightMult));
  }

  destroy(): void {
    super.destroy();
    this.builder.dispose();
  }
}
