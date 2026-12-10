import { EventDispatcher, type EventLike } from '../../util/event';
import { clamp } from '../../util/math';
import type { ValueRef } from '../../util/ValueRef';

export type { ValueRef } from '../../util/ValueRef';

export const MIN_GAMEPLAY_ZOOM = 0.75;
export const MAX_GAMEPLAY_ZOOM = 2.5;
export const MIN_FREE_CAMERA_ZOOM = 0.1;

const zoomChangeDispatchers = new WeakMap<i, EventDispatcher<number, i>>();

function zoomChanges(instance: i): EventDispatcher<number, i> {
  let dispatcher = zoomChangeDispatchers.get(instance);
  if (!dispatcher) {
    dispatcher = new EventDispatcher<number, i>();
    zoomChangeDispatchers.set(instance, dispatcher);
  }
  return dispatcher;
}

let __export_CameraZoom: typeof i;
class i {
  freeCamera: ValueRef<boolean>;
  zoom: number;
  #presentationScale = 1;

  constructor(freeCamera: ValueRef<boolean>) {
    ((this.freeCamera = freeCamera), (this.zoom = 1));
  }

  get onChange(): EventLike<number, i> {
    return zoomChanges(this).asEvent();
  }

  getZoom(): number {
    return this.zoom;
  }

  getUserZoom(): number {
    return this.zoom / this.#presentationScale;
  }

  getPresentationScale(): number {
    return this.#presentationScale;
  }

  setPresentationScale(scale: number): void {
    if (!Number.isFinite(scale) || scale <= 0) throw new RangeError('Camera presentation scale must be positive and finite');
    if (scale === this.#presentationScale) return;
    const userZoom = this.getUserZoom();
    this.#presentationScale = scale;
    this.setZoom(userZoom * scale);
  }

  setZoom(zoom: number): number {
    const next = this.freeCamera.value
      ? Math.max(MIN_FREE_CAMERA_ZOOM * this.#presentationScale, zoom)
      : clamp(zoom, MIN_GAMEPLAY_ZOOM * this.#presentationScale, MAX_GAMEPLAY_ZOOM * this.#presentationScale);
    if (next === this.zoom) return this.zoom;
    this.zoom = next;
    zoomChanges(this).dispatch(this, next);
    return this.zoom;
  }

  applyFactor(factor: number): number {
    return this.setZoom(this.zoom * factor);
  }

  applyStep(step: number): void {
    this.freeCamera.value && this.setZoom(Math.max(MIN_FREE_CAMERA_ZOOM, this.getUserZoom() + step) * this.#presentationScale);
  }
}
__export_CameraZoom = i;
export { __export_CameraZoom as CameraZoom };
