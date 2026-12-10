import { HtmlContainer } from './HtmlContainer';
import { UiObject } from './UiObject';
import { ImageUtils } from '../engine/gfx/ImageUtils';
import type { Palette } from '../data/Palette';
import type { ShpFileLike } from '../engine/gfx/ImageUtils';

interface PointerSpriteSize {
  width: number;
  height: number;
}

interface PointerSpriteAnimationRunner {
  tick(time: number): void;
  shouldUpdate(): boolean;
  getCurrentFrame(): number;
}

export class PointerSprite extends UiObject {
  static HTML_ZINDEX: number;

  private images: HTMLCanvasElement;
  private size: PointerSpriteSize;
  private frameCount: number;
  private currentFrame: number;
  declare private animationRunner: PointerSpriteAnimationRunner | undefined;
  declare private targetContext: CanvasRenderingContext2D | undefined;

  static fromShpFile<T extends typeof PointerSprite>(this: T, file: ShpFileLike, palette: Palette): InstanceType<T> {
    return new this(
      ImageUtils.convertShpToCanvas(file, palette),
      {
        width: file.width,
        height: file.height,
      },
      file.numImages,
    ) as InstanceType<T>;
  }

  constructor(images: HTMLCanvasElement, size: PointerSpriteSize, frameCount: number) {
    super(new THREE.Object3D(), new HtmlContainer());
    this.images = images;
    this.size = size;
    this.frameCount = frameCount;
    this.currentFrame = 0;
  }

  setAnimationRunner(animationRunner: PointerSpriteAnimationRunner | undefined): void {
    this.animationRunner = animationRunner;
  }

  getAnimationRunner(): PointerSpriteAnimationRunner | undefined {
    return this.animationRunner;
  }

  update(time: number): void {
    super.update(time);
    if (this.animationRunner) {
      this.animationRunner.tick(time);
      if (this.animationRunner.shouldUpdate()) this.setFrame(this.animationRunner.getCurrentFrame());
    }
  }

  getSize(): PointerSpriteSize {
    return this.size;
  }

  setFrame(frame: number): void {
    if (frame === this.currentFrame) return;
    if (frame < 0 || this.frameCount <= frame) {
      throw new RangeError(`Pointer frame index out of bounds (index=${frame}, length=${this.frameCount})`);
    }
    this.currentFrame = frame;
    this.drawFrame(frame);
  }

  drawFrame(frame: number): void {
    if (!this.targetContext) return;
    this.targetContext.clearRect(0, 0, this.size.width, this.size.height);
    this.targetContext.drawImage(
      this.images,
      frame * this.size.width,
      0,
      this.size.width,
      this.size.height,
      0,
      0,
      this.size.width,
      this.size.height,
    );
  }

  getFrame(): number {
    return this.currentFrame;
  }

  getFrameCount(): number {
    return this.frameCount;
  }

  create3DObject(): void {
    super.create3DObject();
    if (this.targetContext) return;
    const canvas = document.createElement('canvas');
    const htmlContainer = this.getHtmlContainer() as HtmlContainer;
    htmlContainer.setTranslateMode(true);
    const htmlElement = htmlContainer.getElement() as HTMLElement;
    htmlElement.style.pointerEvents = 'none';
    htmlElement.appendChild(canvas);
    htmlElement.style.zIndex = '' + PointerSprite.HTML_ZINDEX;
    const context = canvas.getContext('2d', {
      alpha: true,
    });
    if (!context) throw new Error("Couldn't create pointer canvas context");
    this.targetContext = context;
    this.drawFrame(this.currentFrame);
  }

  destroy(): void {
    super.destroy();
  }
}

PointerSprite.HTML_ZINDEX = 100;
