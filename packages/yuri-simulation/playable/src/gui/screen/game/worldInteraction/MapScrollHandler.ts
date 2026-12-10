import { pointEquals } from '../../../../util/geometry';
import { clamp } from '../../../../util/math';
import { PointerType } from '../../../../engine/type/PointerType';
import type {
  CameraPanController,
  CameraPanPoint,
  CameraPanPointer,
  CameraPanRate,
  CameraPanWorldScene,
} from './CameraPanTypes';

interface MapScrollVector extends CameraPanPoint {
  angle(): number;
}

interface MapScrollThreeRuntime {
  Vector2: new (x: number, y: number) => MapScrollVector;
  Math: { radToDeg(angle: number): number };
}

interface MapScrollCanvas {
  width: number;
  height: number;
}

const ThreeRuntime = THREE as never as MapScrollThreeRuntime;

export class MapScrollHandler {
  private isActive = false;
  private paused = false;
  private forceScrollCancelRequested = false;
  private lastUpdate: number | undefined;
  private panDirection: MapScrollVector | undefined;
  private pointerFrameNo: number | undefined;
  private forceScrollDirection: CameraPanPoint | undefined;
  private onFrame: (time: number) => void;

  constructor(
    private canvas: MapScrollCanvas,
    private cameraPan: CameraPanController,
    private pointer: CameraPanPointer,
    private scrollRate: CameraPanRate,
    private worldScene: CameraPanWorldScene,
  ) {
    this.onFrame = (time) => {
      if (!this.paused && this.isActive && (!this.lastUpdate || time - this.lastUpdate >= 1000 / 60)) {
        this.lastUpdate = time;
        const currentPan = this.cameraPan.getPan();
        const limits = this.cameraPan.getPanLimits();
        let nextPan: CameraPanPoint | undefined;
        let edgeScrollMoved = false;

        if (this.panDirection?.x || this.panDirection?.y) {
          const speed = (this.scrollRate.value / 5) * 10;
          nextPan = {
            x: clamp(currentPan.x + this.panDirection.x * speed, limits.x, limits.x + limits.width),
            y: clamp(currentPan.y + this.panDirection.y * speed, limits.y, limits.y + limits.height),
          };
          const moved = !pointEquals(nextPan, currentPan);
          this.pointer.setPointerType(moved ? PointerType.Scroll : PointerType.NoScroll, this.pointerFrameNo);
          if (moved) edgeScrollMoved = true;
        }

        const forceScrollDirection = this.forceScrollDirection;
        let forceScrollMoved = false;
        if (forceScrollDirection) {
          nextPan = {
            x: clamp(currentPan.x + 30 * forceScrollDirection.x, limits.x, limits.x + limits.width),
            y: clamp(currentPan.y + 30 * forceScrollDirection.y, limits.y, limits.y + limits.height),
          };
          if (!pointEquals(nextPan, currentPan)) forceScrollMoved = true;
        }

        this.isActive = edgeScrollMoved || forceScrollMoved;
        if (nextPan) this.cameraPan.setPan(nextPan);
        if (!this.isActive) this.worldScene.onBeforeCameraUpdate.unsubscribe(this.onFrame);
        if (this.forceScrollCancelRequested) {
          this.forceScrollCancelRequested = false;
          this.forceScrollDirection = undefined;
        }
      }
    };
  }

  isScrolling(): boolean {
    return !!this.panDirection && !!(this.panDirection.x || this.panDirection.y);
  }

  requestForceScroll(direction: CameraPanPoint): void {
    this.forceScrollDirection = direction;
    this.forceScrollCancelRequested = false;
    if (!this.isActive) {
      this.isActive = true;
      this.worldScene.onBeforeCameraUpdate.subscribe(this.onFrame);
    }
  }

  cancelForceScroll(): void {
    this.forceScrollCancelRequested = true;
  }

  update(pointerPosition: CameraPanPoint): void {
    const { height, width } = this.canvas;
    let xDirection = pointerPosition.x < 3 ? -1 : pointerPosition.x > width - 1 - 3 ? 1 : 0;
    let yDirection = pointerPosition.y < 3 ? -1 : pointerPosition.y > height - 1 - 3 ? 1 : 0;

    if (xDirection) {
      if (pointerPosition.y < Math.min(300, height / 3)) yDirection = -1;
      else if (pointerPosition.y > Math.max(height - 300, (2 * height) / 3)) yDirection = 1;
    } else if (yDirection) {
      if (pointerPosition.x < Math.min(300, width / 3)) xDirection = -1;
      else if (pointerPosition.x > Math.max(width - 300, (2 * width) / 3)) xDirection = 1;
    }

    this.panDirection = new ThreeRuntime.Vector2(xDirection, yDirection);
    this.pointerFrameNo = ((ThreeRuntime.Math.radToDeg(this.panDirection.angle()) + 90) % 360) / 45;
    if (!this.isActive) {
      this.isActive = true;
      this.worldScene.onBeforeCameraUpdate.subscribe(this.onFrame);
    }
  }

  cancel(): void {
    this.cancelForceScroll();
    if (this.isActive) {
      this.worldScene.onBeforeCameraUpdate.unsubscribe(this.onFrame);
      this.isActive = false;
    }
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
  }

  dispose(): void {
    this.cancel();
  }
}
