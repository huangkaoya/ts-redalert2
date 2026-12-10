import { PointerLock } from '../util/PointerLock';
import { clamp } from '../util/math';
import { CompositeDisposable } from '../util/disposable/CompositeDisposable';
import { clientPointerFrom, mapClientToCanvas } from './CanvasPointerMap';
import { PointerSprite } from './PointerSprite';
import { PointerEvents } from './PointerEvents';
import { LockedDomControls } from './LockedDomControls';
import { PointerType } from '../engine/type/PointerType';
import { SimpleRunner } from '../engine/animation/SimpleRunner';
import { Animation } from '../engine/Animation';
import { AnimProps } from '../engine/AnimProps';
import { IniSection } from '../data/IniSection';
import { BoxedVar } from '../util/BoxedVar';
import type { Palette } from '../data/Palette';
import type { ShpFileLike } from '../engine/gfx/ImageUtils';

type PointerLockLike = InstanceType<typeof PointerLock>;
type PointerEventsLike = InstanceType<typeof PointerEvents>;

interface CanvasMetricsLike {
  clientX?: number;
  clientY?: number;
  x: number;
  y: number;
  width: number;
  height: number;
  scaleX: number;
  scaleY: number;
  notifyViewportChange?(): void;
}

interface PointerRenderer {
  getCanvas(): HTMLCanvasElement;
  getScenes(): Array<{
    scene: ThreeObject3DLike;
    viewport: ScreenRect;
    camera: unknown;
    get3DObject?(): ThreeObject3DLike;
  }>;
}

let __export_Pointer: typeof m;
class m {
  static factory(
    file: ShpFileLike,
    palette: Palette,
    renderer: PointerRenderer,
    document: Document,
    canvasMetrics: CanvasMetricsLike,
    mouseAcceleration: BoxedVar<boolean>,
  ): m {
    const sprite = PointerSprite.fromShpFile(file, palette);
    sprite.setVisible(!1);
    const canvas = renderer.getCanvas();
    const pointerLock = new PointerLock(canvas, document);
    const pointer = new m(pointerLock, sprite, document, canvas, canvasMetrics, mouseAcceleration);
    return ((pointer.pointerEvents = new PointerEvents(renderer, pointer.getPosition(), document, canvasMetrics)),
    pointer.disposables.add(pointer.pointerEvents),
    pointer);
  }

  pointerLock: PointerLockLike;
  sprite: PointerSprite;
  document: Document;
  canvas: HTMLCanvasElement;
  canvasMetrics: CanvasMetricsLike;
  mouseAcceleration: BoxedVar<boolean>;
  userLockMode: boolean;
  private nativeControls = false;
  private showUnlockedCursor = false;
  private overCanvas = false;
  private previousCanvasCursor: string | undefined;
  userPointerVisible: boolean;
  userPermissionGranted: boolean;
  position: Point2;
  disposables: CompositeDisposable;
  pointerType: PointerType;
  pointerSubFrame: number;
  pointerEvents!: PointerEventsLike;
  onMouseMove: (event: MouseEvent) => void;

  constructor(
    pointerLock: PointerLockLike,
    sprite: PointerSprite,
    document: Document,
    canvas: HTMLCanvasElement,
    canvasMetrics: CanvasMetricsLike,
    mouseAcceleration: BoxedVar<boolean>,
  ) {
    ((this.pointerLock = pointerLock),
      (this.sprite = sprite),
      (this.document = document),
      (this.canvas = canvas),
      (this.canvasMetrics = canvasMetrics),
      (this.mouseAcceleration = mouseAcceleration),
      (this.userLockMode = !1),
      (this.userPointerVisible = !0),
      (this.userPermissionGranted = !1),
      (this.position = {
        x: 0,
        y: 0,
      }),
      (this.disposables = new CompositeDisposable()),
      (this.pointerType = PointerType.Default),
      (this.pointerSubFrame = 0),
      (this.onMouseMove = (event) => {
        const position = this.position;
        (this.pointerLock.isActive()
          ? ((position.x = position.x + event.movementX), (position.y = position.y + event.movementY))
          : Object.assign(position, mapClientToCanvas(clientPointerFrom(event), this.canvasMetrics)),
          (position.x = clamp(position.x, 0, this.canvasMetrics.width - 1)),
          (position.y = clamp(position.y, 0, this.canvasMetrics.height - 1)),
          this.updateSpritePosition());
        const overCanvas = event.target === this.canvas;
        if (this.overCanvas !== overCanvas) {
          this.overCanvas = overCanvas;
          this.updateSpriteVisibility();
        }
      }));
  }

  getPosition(): Point2 {
    return this.position;
  }

  getPointerLock(): PointerLockLike {
    return this.pointerLock;
  }

  init(): void {
    (this.listenForFirstCanvasClick(),
      this.pointerLock.onChange.subscribe((active) => {
        // Loading-time requests may finish after DOM controls mount or we exit.
        if (active && (this.nativeControls || !this.userLockMode)) {
          this.unlock();
          return;
        }
        this.updateSpriteVisibility();
        const request = () => {
          this.userLockMode &&
            this.pointerLock
              .request({
                unadjustedMovement: !this.mouseAcceleration.value,
              })
              .catch((error) => {
                (console.warn("Couldn't acquire pointer lock.", error),
                  this.canvas.addEventListener('click', request, {
                    once: !0,
                  }));
              });
        };
        active ||
          (this.canvas.addEventListener('click', request, {
            once: !0,
          }),
          this.disposables.add(() => this.canvas.removeEventListener('click', request)));
      }),
      this.document.addEventListener('mousemove', this.onMouseMove, !0),
      this.disposables.add(() => this.document.removeEventListener('mousemove', this.onMouseMove, !0)));
    const onCanvasLeave = () => {
      this.overCanvas = false;
      this.updateSpriteVisibility();
    };
    this.canvas.addEventListener('mouseleave', onCanvasLeave);
    this.disposables.add(() => this.canvas.removeEventListener('mouseleave', onCanvasLeave));
    const domControls = new LockedDomControls({
      document: this.document,
      canvas: this.canvas,
      metrics: this.canvasMetrics,
      getPosition: () => this.position,
    });
    domControls.init();
    this.disposables.add(domControls);
  }

  listenForFirstCanvasClick(): void {
    const request = async () => {
      if (this.nativeControls) {
        this.canvas.addEventListener('click', request, { once: true });
        return;
      }
      if (!this.userPermissionGranted)
        try {
          (await this.pointerLock.request({
            unadjustedMovement: !this.mouseAcceleration.value,
          }),
            this.userLockMode || (await this.pointerLock.exit()),
            (this.userPermissionGranted = !0));
        } catch (error) {
          (console.warn("Couldn't acquire initial pointer lock", error),
            this.canvas.addEventListener('click', request, {
              once: !0,
            }));
        }
    };
    (this.canvas.addEventListener('click', request, {
      once: !0,
    }),
      this.disposables.add(() => this.canvas.removeEventListener('click', request)));
  }

  lock(): void {
    if (this.nativeControls) return;
    ((this.userLockMode = !0),
      this.userPermissionGranted &&
        this.pointerLock
          .request({
            unadjustedMovement: !this.mouseAcceleration.value,
          })
          .catch((error) => {
            (console.warn("Couldn't reacquire pointer lock. Will attempt to require lock on next click", error),
              (this.userPermissionGranted = !1),
              this.listenForFirstCanvasClick());
          }));
  }

  unlock(): void {
    ((this.userLockMode = !1),
      this.pointerLock
        .exit()
        .catch((error) => console.error("Couldn't release pointer lock. This should never happen", error)));
  }

  /** DOM driving controls need the browser cursor instead of canvas capture. */
  setNativeControls(enabled: boolean): void {
    this.nativeControls = enabled;
    if (enabled) this.unlock();
    this.updateSpriteVisibility();
  }

  setVisible(visible: boolean): void {
    this.userPointerVisible = visible;
    this.updateSpriteVisibility();
  }

  getUserLockMode(): boolean {
    return this.userLockMode;
  }

  getSprite(): PointerSprite {
    return this.sprite;
  }

  hasPointerType(pointerType: PointerType): boolean {
    return (pointerType === PointerType.RepeatCapture ? PointerType.Occupy : pointerType) < this.sprite.getFrameCount();
  }

  setPointerType(pointerType: PointerType, subFrame = 0,
    showUnlockedCursor = pointerType === PointerType.AirStrike || pointerType === PointerType.RepeatCapture): void {
    if (this.pointerType !== pointerType || this.pointerSubFrame !== subFrame) {
      const repeatCapture = pointerType === PointerType.RepeatCapture;
      const frame = repeatCapture ? PointerType.Occupy : pointerType;
      const spriteElement = this.sprite.getHtmlContainer()?.getElement() as HTMLElement | undefined;
      if (spriteElement) spriteElement.style.filter = repeatCapture ? 'hue-rotate(130deg)' : '';
      if (
        ((this.pointerType = pointerType),
        (this.pointerSubFrame = subFrame),
        this.sprite.setAnimationRunner(void 0),
        [PointerType.Scroll, PointerType.NoScroll, PointerType.Pan].includes(pointerType))
      )
        this.sprite.setFrame(pointerType + subFrame);
      else {
        const endFrame =
          (Object.keys(PointerType)
            .map(Number)
            .find((candidate) => candidate > frame && candidate !== PointerType.RepeatCapture) ?? this.sprite.getFrameCount()) - 1;
        if ((this.sprite.setFrame(frame), frame < endFrame)) {
          const runner = new SimpleRunner();
          const props = new AnimProps(new IniSection('dummy'), this.sprite.getFrameCount());
          ((props.loopCount = -1), (props.start = frame), (props.loopStart = frame), (props.loopEnd = endFrame));
          const animation = new Animation(props, new BoxedVar(1.5));
          ((runner.animation = animation), this.sprite.setAnimationRunner(runner));
        }
      }
      this.updateSpritePosition();
    }
    if (this.showUnlockedCursor !== showUnlockedCursor) {
      this.showUnlockedCursor = showUnlockedCursor;
      this.updateSpriteVisibility();
    }
  }

  private updateSpriteVisibility(): void {
    const locked = this.pointerLock.isActive();
    const showUnlocked = this.userPointerVisible && !locked && !this.nativeControls &&
      this.showUnlockedCursor && this.overCanvas;
    if (showUnlocked && this.previousCanvasCursor === undefined) {
      this.previousCanvasCursor = this.canvas.style.cursor;
      this.canvas.style.cursor = 'none';
    } else if (!showUnlocked && this.previousCanvasCursor !== undefined) {
      this.canvas.style.cursor = this.previousCanvasCursor;
      this.previousCanvasCursor = undefined;
    }
    this.sprite.setVisible(this.userPointerVisible && (locked || showUnlocked));
  }

  updateSpritePosition(): void {
    let x = this.position.x;
    let y = this.position.y;
    const size = this.sprite.getSize();
    const halfWidth = Math.floor(size.width / 2);
    const halfHeight = Math.floor(size.height / 2);
    (this.pointerType > PointerType.Mini && ((x -= halfWidth), (y -= halfHeight)),
      [PointerType.Scroll, PointerType.NoScroll, PointerType.Pan].includes(this.pointerType) &&
        ((x = clamp(x, 0, this.canvasMetrics.width - 1 - size.width)),
        (y = clamp(y, 0, this.canvasMetrics.height - 1 - size.height))),
      this.sprite.setPosition(x, y));
  }

  dispose(): void {
    if (this.previousCanvasCursor !== undefined) this.setVisible(false);
    this.disposables.dispose();
  }
}
__export_Pointer = m;
export { __export_Pointer as Pointer };
