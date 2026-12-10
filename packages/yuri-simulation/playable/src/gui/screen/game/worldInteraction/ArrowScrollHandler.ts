type ArrowKey = 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight';

interface MapScrollHandler {
  requestForceScroll(direction: ThreeVector2Like): void;
  cancelForceScroll(): void;
}

function isArrowKey(key: string): key is ArrowKey {
  return ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(key as ArrowKey);
}

let __export_ArrowScrollHandler: typeof i;
class i {
  mapScrollHandler: MapScrollHandler;
  isPaused: boolean;
  scrollDir: ThreeVector2Like;
  pressedKeys: Set<ArrowKey>;

  constructor(mapScrollHandler: MapScrollHandler) {
    ((this.mapScrollHandler = mapScrollHandler),
      (this.isPaused = !1),
      (this.scrollDir = new THREE.Vector2()),
      (this.pressedKeys = new Set()));
  }

  handleKeyDown(event: Pick<KeyboardEvent, 'key' | 'repeat' | 'preventDefault' | 'stopPropagation'>): void {
    !this.isPaused &&
      isArrowKey(event.key) &&
      (event.preventDefault(),
      event.stopPropagation(),
      event.repeat ||
        (this.pressedKeys.add(event.key),
        this.updateScrollDir(),
        this.mapScrollHandler.requestForceScroll(this.scrollDir)));
  }

  handleKeyUp(event: Pick<KeyboardEvent, 'key' | 'preventDefault' | 'stopPropagation'>): void {
    isArrowKey(event.key) &&
      (event.preventDefault(),
      event.stopPropagation(),
      this.pressedKeys.delete(event.key),
      this.updateScrollDir(),
      this.scrollDir.length() || this.mapScrollHandler.cancelForceScroll());
  }

  cancel(): void {
    (this.pressedKeys.clear(),
      this.updateScrollDir(),
      this.scrollDir.length() || this.mapScrollHandler.cancelForceScroll());
  }

  updateScrollDir(): void {
    this.scrollDir.set(0, 0);
    for (const key of this.pressedKeys)
      switch (key) {
        case 'ArrowUp':
          --this.scrollDir.y;
          break;
        case 'ArrowDown':
          this.scrollDir.y += 1;
          break;
        case 'ArrowLeft':
          --this.scrollDir.x;
          break;
        case 'ArrowRight':
          this.scrollDir.x += 1;
          break;
        default:
          throw new Error('Should never reach this line');
      }
  }

  pause(): void {
    this.isPaused = !0;
  }

  unpause(): void {
    this.isPaused = !1;
  }
}
__export_ArrowScrollHandler = i;
export { __export_ArrowScrollHandler as ArrowScrollHandler };
