import { CompositeDisposable } from '../util/disposable/CompositeDisposable';
import { equals } from '../util/array';
import { clientPointerFrom, mapClientToCanvas, resolveClientOrigin } from './CanvasPointerMap';
import { classifyTwoFingerMotion, pairMoveThreshold } from './TwoFingerGesture';

const PINCH_DISTANCE_PX = 12;
const PINCH_SCALE_EPSILON = 0.04;
const TWO_FINGER_TAP_MS = 280;

interface CanvasMetricsLike {
  clientX?: number;
  clientY?: number;
  x: number;
  y: number;
  width: number;
  height: number;
  scaleX: number | undefined;
  scaleY: number | undefined;
  notifyViewportChange?(): void;
}

type PointerObject = ThreeObject3DLike;

interface PointerScene {
  scene: PointerObject;
  viewport: ScreenRect;
  camera: unknown;
  /** UiScene provides this; Renderer scenes expose the root via `scene`. */
  get3DObject?(): PointerObject;
}

interface PointerRenderer {
  getCanvas(): HTMLCanvasElement;
  getScenes(): PointerScene[];
}

function getPointerSceneObject(scene: PointerScene): PointerObject {
  return scene.get3DObject?.() ?? scene.scene;
}

interface PointerIntersection {
  object: PointerObject;
}

interface PointerRaycaster {
  setFromCamera(pointer: Point2, camera: unknown): void;
  intersectObjects(objects: PointerObject[], recursive: boolean): PointerIntersection[];
}

interface PointerInputEvent {
  offsetX: number;
  offsetY: number;
  button: number;
  detail: number;
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  timeStamp: number;
  clientX?: number;
  clientY?: number;
  pageX?: number;
  pageY?: number;
  deltaY?: number;
  isTouch?: boolean;
  virtual?: boolean;
  touchId?: number;
  touchDuration?: number;
  cancelled?: boolean;
  releasedOutsideWorld?: boolean;
  canvasEligible?: boolean;
  claimed?: boolean;
  pointerPath?: PointerObject[];
  pointerIntersection?: PointerIntersection;
}

interface PointerEventDetails {
  type: string;
  target: PointerObject | undefined;
  pointer: Point2;
  intersection: PointerIntersection | undefined;
  button: number;
  isTouch: boolean;
  virtual: boolean;
  touchDuration: number | undefined;
  touchId: number | undefined;
  clicks: number;
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  timeStamp: number;
  wheelDeltaY: number;
  cancelled: boolean;
  releasedOutsideWorld: boolean;
  claimPointer(): void;
  stopPropagation(): void;
}

export interface PinchPointerEvent {
  factor: number;
  pointer: Point2;
  type: 'pinchstart' | 'pinchmove' | 'pinchend';
}

type PointerEventCallback = (event: PointerEventDetails) => unknown;
type PinchEventCallback = (event: PinchPointerEvent) => unknown;
type CanvasEventCallback = PointerEventCallback | PinchEventCallback;

interface PointerHandlerEntry {
  callback: CanvasEventCallback;
  useCapture: boolean;
}

interface PointerEventContext {
  handlers: Map<string, PointerHandlerEntry[]>;
}

interface TouchStartBuffer {
  cb(): void;
  timeoutId: ReturnType<typeof setTimeout>;
}

type PointerKey = string;

interface CanvasTouchState {
  activationTimeoutId?: ReturnType<typeof setTimeout>;
  button: number;
  startEvent: PointerInputEvent;
  lastEvent: PointerInputEvent;
  ownership: 'ui' | 'pending-world' | 'world' | 'secondary' | 'pinch';
  startTime: number;
  touchId: number;
}

type WorldPairAnchors = {
  primaryId: number;
  secondaryId: number;
  primaryAnchor: Point2;
  secondaryAnchor: Point2;
};

type WorldMultiTouchGesture =
  | { kind: 'idle' }
  | (WorldPairAnchors & {
      kind: 'twoCandidate';
      startDistance: number;
      startTime: number;
    })
  | (WorldPairAnchors & {
      kind: 'pinch';
      startDistance: number;
    })
  | (WorldPairAnchors & {
      kind: 'twoPan';
    });

type WorldTouchActivation = { status: 'activated' } | { status: 'rejected' };

interface VirtualClickOptions {
  button?: number;
  clicks?: number;
  mods?: {
    altKey?: boolean;
    ctrlKey?: boolean;
    metaKey?: boolean;
    shiftKey?: boolean;
  };
}

function isObjectVisibleInScene(object: PointerObject, scene: PointerObject): boolean {
  return !!object.visible && (object === scene || (!!object.parent && isObjectVisibleInScene(object.parent, scene)));
}

function getPointerRaycaster(): { Raycaster: new () => PointerRaycaster } {
  return THREE as never as { Raycaster: new () => PointerRaycaster };
}

let __export_PointerEvents: typeof r;
class r {
  renderer: PointerRenderer;
  lockModePointer: Point2;
  document: Document;
  canvasMetrics: CanvasMetricsLike;
  disposables: CompositeDisposable;
  canvasContext: PointerEventContext;
  objectContexts: Map<PointerObject, PointerEventContext>;
  intersectionsEnabled: boolean;
  clickPaths: Map<PointerKey, PointerObject[]>;
  activePointerEvents: Map<PointerKey, PointerInputEvent>;
  canvasPresses: Map<PointerKey, boolean>;
  activeTouchButton: number | undefined;
  activeTouchId: number | undefined;
  activeTouchStartTime: number | undefined;
  canvasTouchIds: Set<number>;
  canvasTouches: Map<number, CanvasTouchState>;
  primaryWorldTouchId: number | undefined;
  worldPairActivationTimeoutId: ReturnType<typeof setTimeout> | undefined;
  worldGesture: WorldMultiTouchGesture;
  touchFingers: number;
  currentHoverPath: PointerObject[] | undefined;
  initialTouchEvent: TouchEvent | undefined;
  touchStartBuffer: TouchStartBuffer | undefined;
  onDblClick: (event: PointerInputEvent) => void;
  onMouseMove: (event: PointerInputEvent) => void;
  onMouseDown: (event: PointerInputEvent) => void;
  onMouseUp: (event: PointerInputEvent) => void;
  onMouseWheel: (event: PointerInputEvent) => void;
  onTouchMove: (event: TouchEvent) => void;
  onTouchStart: (event: TouchEvent) => void;
  onTouchEnd: (event: TouchEvent) => void;
  onTouchCancel: (event: TouchEvent) => void;
  onInputLifecycleCancel: () => void;
  onVisibilityChange: () => void;

  constructor(renderer: PointerRenderer, lockModePointer: Point2, document: Document, canvasMetrics: CanvasMetricsLike) {
    ((this.renderer = renderer),
      (this.lockModePointer = lockModePointer),
      (this.document = document),
      (this.canvasMetrics = canvasMetrics),
      (this.disposables = new CompositeDisposable()),
      (this.canvasContext = {
        handlers: new Map(),
      }),
      (this.objectContexts = new Map()),
      (this.intersectionsEnabled = !0),
      (this.clickPaths = new Map()),
      (this.activePointerEvents = new Map()),
      (this.canvasPresses = new Map()),
      (this.canvasTouchIds = new Set()),
      (this.canvasTouches = new Map()),
      (this.worldPairActivationTimeoutId = void 0),
      (this.worldGesture = { kind: 'idle' }),
      (this.touchFingers = 0),
      (this.onDblClick = (event) => {
        0 === event.button && this.onMouseEvent('dblclick', event);
      }),
      (this.onMouseMove = (event) => {
        const pointer = this.getPointerPosition(event);
        if (this.intersectionsEnabled) {
          const previousPath = this.currentHoverPath ? [...this.currentHoverPath] : void 0;
          const previousHover = previousPath?.[0];
          const intersection = this.findObjectUnderPointer(pointer);
          const hover = intersection?.object;
          if (
            ((this.currentHoverPath = void 0),
            hover &&
              ((this.currentHoverPath = [hover]),
              hover.traverseAncestors((object) => {
                this.currentHoverPath!.push(object);
              })),
            !equals(this.currentHoverPath ?? [], previousPath ?? []))
          ) {
            if (previousPath)
              for (const object of previousPath)
                (this.currentHoverPath && this.currentHoverPath.includes(object)) ||
                  this.notify('mouseleave', object, pointer, event, void 0, !1);
            if (this.currentHoverPath)
              for (const object of this.currentHoverPath)
                (previousPath && previousPath.includes(object)) ||
                  this.notify('mouseenter', object, pointer, event, intersection, !1);
            (previousHover && this.notify('mouseout', previousHover, pointer, event),
              hover && this.notify('mouseover', hover, pointer, event, intersection));
          }
          hover
            ? this.notify('mousemove', hover, pointer, event, intersection)
            : this.renderer.getScenes().forEach((scene) => this.notify('mousemove', getPointerSceneObject(scene), pointer, event));
        }
        this.notify('mousemove', 'canvas', pointer, event);
      }),
      (this.onMouseDown = (event) => {
        this.onMouseEvent('mousedown', event);
      }),
      (this.onMouseUp = (event) => {
        this.onMouseEvent('mouseup', event);
      }),
      (this.onMouseWheel = (event) => {
        this.onMouseEvent('wheel', event);
      }),
      (this.onTouchMove = (event) => {
        if (event.cancelable) event.preventDefault();
        for (const touch of [...event.changedTouches]) {
          const state = this.canvasTouches.get(touch.identifier);
          if (!state) continue;
          const mouseEvent = this.fakeMouseEventFromTouch(touch, event, state.button);
          state.lastEvent = mouseEvent;
        }
        this.updateWorldPairGesture();
        if ('pinch' === this.worldGesture.kind) return;
        if ('twoPan' === this.worldGesture.kind) {
          this.moveTwoPanPrimary();
          return;
        }
        if ('twoCandidate' === this.worldGesture.kind) return;
        for (const touch of [...event.changedTouches]) {
          const state = this.canvasTouches.get(touch.identifier);
          if (!state || 'world' !== state.ownership || touch.identifier !== this.primaryWorldTouchId) continue;
          const mouseEvent = state.lastEvent;
          (this.activePointerEvents.set(this.getPointerKey(mouseEvent), mouseEvent), this.onMouseMove(mouseEvent));
        }
      }),
      (this.onTouchStart = (event) => {
        if (event.cancelable) event.preventDefault();
        this.canvasMetrics.notifyViewportChange?.();
        this.initialTouchEvent || (this.initialTouchEvent = event);
        for (const touch of [...event.changedTouches]) this.beginCanvasTouch(touch, event);
        this.syncLegacyTouchState();
      }),
      (this.onTouchEnd = (event) => {
        if (event.cancelable) event.preventDefault();
        this.resolveWorldPairGestureOnEnd(event, !1);
        for (const touch of [...event.changedTouches]) this.finishCanvasTouch(touch, event, !1);
        this.syncLegacyTouchState();
      }),
      (this.onTouchCancel = (event) => {
        if (event.cancelable) event.preventDefault();
        const cancelledTouches = [...event.changedTouches];
        if (cancelledTouches.length) {
          this.resolveWorldPairGestureOnEnd(event, !0);
          for (const touch of cancelledTouches) this.finishCanvasTouch(touch, event, !0);
          this.syncLegacyTouchState();
        } else this.resetTouchState();
      }),
      (this.onInputLifecycleCancel = () => {
        this.resetInputState();
      }),
      (this.onVisibilityChange = () => {
        this.document.hidden && this.resetInputState();
      }));
    const canvas = renderer.getCanvas();
    // Sibling DOM HUD controls stop bubbling. Continue only presses claimed by the world.
    const moveOutsideCanvas = (event: MouseEvent) => {
      if (event.composedPath().includes(canvas) || !event.buttons) return;
      const heldButtons = [1, 4, 2, 8, 16];
      if (heldButtons.some((mask, button) => (event.buttons & mask) && this.canvasPresses.get(`mouse:${button}`))) {
        this.notify('mousemove', 'canvas', this.getPointerPosition(event), event);
      }
    };
    const releaseOutsideCanvas = (event: MouseEvent) => {
      if (event.composedPath().includes(canvas)) return;
      const key = this.getPointerKey(event);
      if (this.canvasPresses.get(key)) {
        const release = Object.assign(event, { releasedOutsideWorld: true });
        this.clearPointer(key);
        this.notify('mouseup', 'canvas', this.getPointerPosition(release), release);
      } else if (this.activePointerEvents.has(key)) {
        this.cancelPointer(key, this.canvasPresses.has(key));
      }
    };
    (canvas.addEventListener('dblclick', this.onDblClick, !1),
      canvas.addEventListener('mousemove', this.onMouseMove, !1),
      canvas.addEventListener('mousedown', this.onMouseDown, !1),
      canvas.addEventListener('mouseup', this.onMouseUp, !1),
      canvas.addEventListener('touchmove', this.onTouchMove, { passive: !1 }),
      canvas.addEventListener('touchstart', this.onTouchStart, { passive: !1 }),
      canvas.addEventListener('touchend', this.onTouchEnd, { passive: !1 }),
      canvas.addEventListener('touchcancel', this.onTouchCancel, { passive: !1 }),
      canvas.addEventListener('wheel', this.onMouseWheel, {
        passive: !0,
      }),
      this.document.addEventListener?.('mousemove', moveOutsideCanvas, true),
      this.document.addEventListener?.('mouseup', releaseOutsideCanvas, true),
      this.document.addEventListener?.('visibilitychange', this.onVisibilityChange),
      this.document.defaultView?.addEventListener?.('blur', this.onInputLifecycleCancel),
      this.document.defaultView?.addEventListener?.('pagehide', this.onInputLifecycleCancel),
      this.disposables.add(() => {
        (canvas.removeEventListener('dblclick', this.onDblClick, !1),
          canvas.removeEventListener('mousemove', this.onMouseMove, !1),
          canvas.removeEventListener('mousedown', this.onMouseDown, !1),
          canvas.removeEventListener('mouseup', this.onMouseUp, !1),
          canvas.removeEventListener('touchmove', this.onTouchMove, !1),
          canvas.removeEventListener('touchstart', this.onTouchStart, !1),
          canvas.removeEventListener('touchend', this.onTouchEnd, !1),
          canvas.removeEventListener('touchcancel', this.onTouchCancel, !1),
          canvas.removeEventListener('wheel', this.onMouseWheel, !1),
          this.document.removeEventListener?.('mousemove', moveOutsideCanvas, true),
          this.document.removeEventListener?.('mouseup', releaseOutsideCanvas, true),
          this.document.removeEventListener?.('visibilitychange', this.onVisibilityChange),
          this.document.defaultView?.removeEventListener?.('blur', this.onInputLifecycleCancel),
          this.document.defaultView?.removeEventListener?.('pagehide', this.onInputLifecycleCancel));
      }));
  }

  addEventListener(
    target: PointerObject | 'canvas',
    eventName: string,
    callback: CanvasEventCallback,
    useCapture = !1,
  ): () => void {
    const context = 'canvas' === target ? this.canvasContext : this.getOrCreateObjectContext(target);
    let handlers = context.handlers.get(eventName);
    return (
      handlers || ((handlers = []), context.handlers.set(eventName, handlers)),
      handlers.push({
        callback,
        useCapture,
      }),
      () => this.removeEventListener(target, eventName, callback, useCapture)
    );
  }

  hasCanvasEventListener(eventName: string, callback: CanvasEventCallback): boolean {
    return this.canvasContext.handlers.get(eventName)?.some(handler => handler.callback === callback) ?? false;
  }

  removeEventListener(target: PointerObject | 'canvas', eventName: string, callback: CanvasEventCallback, useCapture = !1): void {
    const context = 'canvas' === target ? this.canvasContext : this.objectContexts.get(target);
    if (context && context.handlers.has(eventName)) {
      let handlers = context.handlers.get(eventName)!;
      ((handlers = handlers.filter((handler) => !(handler.callback === callback && handler.useCapture === useCapture))),
        handlers.length ? context.handlers.set(eventName, handlers) : context.handlers.delete(eventName),
        context.handlers.size || 'canvas' === target || this.objectContexts.delete(target));
    }
  }

  getOrCreateObjectContext(object: PointerObject): PointerEventContext {
    if (!object) throw new Error('Undefined Object3D instance.');
    let context = this.objectContexts.get(object);
    return (
      context ||
        ((context = {
          handlers: new Map(),
        }),
        this.objectContexts.set(object, context)),
      context
    );
  }

  fakeMouseEventFromTouch(touch: Touch, event: TouchEvent, button = 0): PointerInputEvent {
    const pointer = this.computeTouchPosition(touch);
    return {
      offsetX: pointer.x,
      offsetY: pointer.y,
      clientX: touch.clientX,
      clientY: touch.clientY,
      button,
      touchId: touch.identifier,
      isTouch: !0,
      virtual: !1,
      detail: 1,
      altKey: event.altKey,
      ctrlKey: event.ctrlKey,
      metaKey: event.metaKey,
      shiftKey: event.shiftKey,
      timeStamp: event.timeStamp,
    };
  }

  computeCanvasPosition(x: number, y: number): Point2 {
    return mapClientToCanvas({ clientX: x, clientY: y }, this.canvasMetrics);
  }

  computeTouchPosition(touch: Touch): Point2 {
    return mapClientToCanvas(clientPointerFrom(touch), this.canvasMetrics);
  }

  computeMousePosition(event: PointerInputEvent): Point2 {
    return mapClientToCanvas(clientPointerFrom(event), this.canvasMetrics);
  }

  onMouseEvent(eventName: string, event: PointerInputEvent, notifyCanvas = true): boolean {
    const pointerKey = this.getPointerKey(event);
    const isDown = eventName === 'mousedown';
    const isUp = eventName === 'mouseup';
    if (isDown) {
      event.claimed = false;
      this.activePointerEvents.set(pointerKey, event);
    }
    const pointer = this.getPointerPosition(event);
    const intersection = this.findObjectUnderPointer(pointer);
    let continuePropagation = true;
    if (intersection) {
      continuePropagation = this.notify(eventName, intersection.object, pointer, event, intersection);
    } else {
      for (const scene of this.renderer.getScenes()) {
        this.notify(eventName, getPointerSceneObject(scene), pointer, event);
      }
    }
    event.canvasEligible = continuePropagation;

    if (notifyCanvas) {
      const ownedRelease = isUp && this.canvasPresses.get(pointerKey);
      if (ownedRelease) {
        event.releasedOutsideWorld = !continuePropagation ||
          (!!this.document.pointerLockElement && !this.isCanvasHit(event)) ||
          !this.probeWorldPointer(event);
        this.notify(eventName, 'canvas', pointer, event);
      } else if (continuePropagation) {
        if (isDown) this.notifyCanvasPress(pointerKey, pointer, event);
        else this.notify(eventName, 'canvas', pointer, event);
      }
    }

    if (isDown || isUp) {
      const target = intersection?.object;
      const path: PointerObject[] = [];
      if (target) {
        path.push(target);
        target.traverseAncestors((object) => path.push(object));
      }
      event.pointerPath = path;
      event.pointerIntersection = intersection;
      if (isDown) {
        this.clickPaths.set(pointerKey, path);
      } else {
        const downPath = this.clickPaths.get(pointerKey);
        this.clearPointer(pointerKey);
        if (!event.cancelled && !event.releasedOutsideWorld) {
          this.notifyPointerClick(event, downPath, path, intersection, notifyCanvas);
        }
      }
    }
    return !!event.claimed;
  }

  notifyCanvasPress(pointerKey: PointerKey, pointer: Point2, event: PointerInputEvent): void {
    event.claimed = false;
    this.notify('mousedown', 'canvas', pointer, event);
    this.canvasPresses.set(pointerKey, !!event.claimed);
  }

  clearPointer(pointerKey: PointerKey): void {
    this.activePointerEvents.delete(pointerKey);
    this.canvasPresses.delete(pointerKey);
    this.clickPaths.delete(pointerKey);
  }

  isCanvasHit(event: PointerInputEvent): boolean {
    if (!this.document.elementFromPoint || event.virtual) return true;
    let { clientX, clientY } = clientPointerFrom(event);
    if (this.document.pointerLockElement && !event.isTouch) {
      const origin = resolveClientOrigin(this.canvasMetrics);
      clientX = origin.x + this.lockModePointer.x / (this.canvasMetrics.scaleX ?? 1);
      clientY = origin.y + this.lockModePointer.y / (this.canvasMetrics.scaleY ?? 1);
    }
    return this.document.elementFromPoint(clientX, clientY) === this.renderer.getCanvas();
  }

  getPointerKey(event: PointerInputEvent): PointerKey {
    return void 0 !== event.touchId
      ? `touch:${event.touchId}`
      : event.virtual
        ? `virtual:${event.button}`
        : `mouse:${event.button}`;
  }

  getPointerPosition(event: PointerInputEvent): Point2 {
    return this.document.pointerLockElement
      ? this.lockModePointer
      : event.isTouch
        ? {
            x: event.offsetX,
            y: event.offsetY,
          }
        : this.computeMousePosition(event);
  }

  findObjectUnderPointer(pointer: Point2): PointerIntersection | undefined {
    const scenes = this.renderer.getScenes();
    const objectsByScene = this.groupObjectsByScene();
    for (let sceneIndex = scenes.length - 1; 0 <= sceneIndex; sceneIndex--) {
      const raycaster = new (getPointerRaycaster().Raycaster)();
      let normalizedPointer = this.normalizePointer(pointer, scenes[sceneIndex].viewport);
      raycaster.setFromCamera(normalizedPointer, scenes[sceneIndex].camera);
      const objects = objectsByScene
        .get(scenes[sceneIndex].scene)!
        .filter((object) => isObjectVisibleInScene(object, getPointerSceneObject(scenes[sceneIndex])));
      const intersections = raycaster.intersectObjects(objects, !0);
      if (intersections.length) {
        if (1 === intersections.length) return intersections[0];
        const roots = new Set(intersections.map((intersection) => intersection.object));
        return (
          intersections.forEach((intersection) => {
            roots.has(intersection.object) &&
              intersection.object.traverseAncestors((object) => {
                roots.has(object) && roots.delete(object);
              });
          }),
          intersections.filter((intersection) => roots.has(intersection.object))[0]
        );
      }
    }
  }

  normalizePointer(pointer: Point2, viewport: ScreenRect): Point2 {
    return {
      x: ((pointer.x - viewport.x) / viewport.width) * 2 - 1,
      y: 2 * -((pointer.y - viewport.y) / viewport.height) + 1,
    };
  }

  groupObjectsByScene(): Map<PointerObject, PointerObject[]> {
    const objectsByScene = new Map<PointerObject, PointerObject[]>();
    return (
      this.renderer.getScenes().forEach((scene) => objectsByScene.set(getPointerSceneObject(scene), [])),
      [...this.objectContexts.keys()].forEach((object) => {
        if ('Scene' !== object.type) {
          let scene = object;
          for (; scene.parent; ) scene = scene.parent;
          'Scene' === scene.type && objectsByScene.get(scene)!.push(object);
        }
      }),
      objectsByScene
    );
  }

  notify(
    eventName: string,
    target: PointerObject | 'canvas',
    pointer: Point2,
    event: PointerInputEvent,
    intersection?: PointerIntersection,
    bubble = !0,
  ): boolean {
    const context = 'canvas' === target ? this.canvasContext : this.objectContexts.get(target);
    const handlers = context?.handlers.get(eventName);
    let continuePropagation = !0;
    ((handlers && handlers.length) || ('canvas' !== target && target.parent && bubble && this.notify(eventName, target.parent, pointer, event, intersection)),
      handlers?.forEach((handler) => {
        let continueHandlerPropagation = !0;
        ((handler.callback as PointerEventCallback)({
          type: eventName,
          target: 'canvas' !== target ? target : void 0,
          pointer: {
            ...pointer,
          },
          intersection,
          button: event.button,
          isTouch: !!event.isTouch,
          virtual: !!event.virtual,
          touchDuration: event.touchDuration,
          touchId: event.touchId,
          clicks: event.detail,
          altKey: event.altKey,
          ctrlKey: event.ctrlKey,
          metaKey: event.metaKey,
          shiftKey: event.shiftKey,
          timeStamp: event.timeStamp,
          wheelDeltaY: event.deltaY ?? 0,
          cancelled: !!event.cancelled,
          releasedOutsideWorld: !!event.releasedOutsideWorld,
          claimPointer: () => {
            event.claimed = !0;
          },
          stopPropagation: () => {
            ((continueHandlerPropagation = !1), (continuePropagation = !1));
          },
        }),
          continueHandlerPropagation &&
            'canvas' !== target &&
            !handler.useCapture &&
            target.parent &&
            bubble &&
            this.notify(eventName, target.parent, pointer, event, intersection));
      }));
    return continuePropagation;
  }

  virtualClick(position: Point2, { button = 0, clicks = 1, mods }: VirtualClickOptions = {}): void {
    const event: PointerInputEvent = {
      offsetX: position.x,
      offsetY: position.y,
      button,
      isTouch: !0,
      virtual: !0,
      detail: clicks,
      altKey: !!mods?.altKey,
      ctrlKey: !!mods?.ctrlKey,
      metaKey: !!mods?.metaKey,
      shiftKey: !!mods?.shiftKey,
      timeStamp: Date.now(),
    };
    (this.onMouseEvent('mousedown', event), this.onMouseEvent('mouseup', event));
  }

  beginCanvasTouch(touch: Touch, sourceEvent: TouchEvent): void {
    if (this.canvasTouches.has(touch.identifier)) return;
    this.canvasTouchIds.add(touch.identifier);
    const mouseEvent = this.fakeMouseEventFromTouch(touch, sourceEvent);
    const state: CanvasTouchState = {
      button: 0,
      startEvent: mouseEvent,
      lastEvent: mouseEvent,
      ownership: 'ui',
      startTime: sourceEvent.timeStamp,
      touchId: touch.identifier,
    };
    this.canvasTouches.set(touch.identifier, state);

    this.onMouseEvent('mousedown', mouseEvent, !1);
    const isWorldPoint = !!mouseEvent.canvasEligible && this.probeWorldPointer(mouseEvent);
    if (!isWorldPoint) return;

    const primaryWorldTouch =
      void 0 === this.primaryWorldTouchId ? void 0 : this.canvasTouches.get(this.primaryWorldTouchId);
    if (!primaryWorldTouch) {
      ((state.ownership = 'pending-world'), (this.primaryWorldTouchId = state.touchId));
      state.activationTimeoutId = setTimeout(() => {
        if ('idle' !== this.worldGesture.kind) return;
        if ('pending-world' !== state.ownership || !this.canvasTouches.has(state.touchId)) return;
        state.activationTimeoutId = void 0;
        if (this.activateWorldTouch(state).status === 'rejected') this.forgetCanvasTouch(state);
        this.syncLegacyTouchState();
      }, 50);
      return;
    }

    if ('idle' !== this.worldGesture.kind) return;
    this.beginWorldPairGesture(primaryWorldTouch, state, sourceEvent);
  }

  canvasPointOf(state: CanvasTouchState): Point2 {
    return { x: state.lastEvent.offsetX, y: state.lastEvent.offsetY };
  }

  touchDistance(left: CanvasTouchState, right: CanvasTouchState): number {
    const a = this.canvasPointOf(left);
    const b = this.canvasPointOf(right);
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  touchCentroid(left: CanvasTouchState, right: CanvasTouchState): Point2 {
    const a = this.canvasPointOf(left);
    const b = this.canvasPointOf(right);
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  }

  beginWorldPairGesture(primary: CanvasTouchState, secondary: CanvasTouchState, sourceEvent: TouchEvent): void {
    (primary.activationTimeoutId && clearTimeout(primary.activationTimeoutId), (primary.activationTimeoutId = void 0));
    if ('world' === primary.ownership) this.cancelPointer(this.getPointerKey(primary.lastEvent), !0);
    (this.cancelPointer(this.getPointerKey(secondary.lastEvent), !1), (secondary.ownership = 'secondary'));
    this.worldGesture = {
      kind: 'twoCandidate',
      primaryId: primary.touchId,
      secondaryId: secondary.touchId,
      startDistance: Math.max(1, this.touchDistance(primary, secondary)),
      startTime: sourceEvent.timeStamp,
      primaryAnchor: this.canvasPointOf(primary),
      secondaryAnchor: this.canvasPointOf(secondary),
    };
    this.worldPairActivationTimeoutId = setTimeout(() => {
      this.worldPairActivationTimeoutId = void 0;
      if ('twoCandidate' !== this.worldGesture.kind) return;
      const currentPrimary = this.canvasTouches.get(this.worldGesture.primaryId);
      const currentSecondary = this.canvasTouches.get(this.worldGesture.secondaryId);
      if (currentPrimary && currentSecondary) {
        this.convertWorldTouchesToRightClick(currentPrimary, currentSecondary);
        this.syncLegacyTouchState();
      }
    }, 40);
  }

  updateWorldPairGesture(): void {
    const gesture = this.worldGesture;
    if ('idle' === gesture.kind) return;
    const primary = this.canvasTouches.get(gesture.primaryId);
    const secondary = this.canvasTouches.get(gesture.secondaryId);
    if (!primary || !secondary) return;
    if ('pinch' === gesture.kind) {
      this.emitPinch(
        'pinchmove',
        this.touchCentroid(primary, secondary),
        this.touchDistance(primary, secondary) / gesture.startDistance,
      );
      return;
    }
    if ('twoPan' === gesture.kind) return;
    const motion = classifyTwoFingerMotion(
      gesture.primaryAnchor,
      this.canvasPointOf(primary),
      gesture.secondaryAnchor,
      this.canvasPointOf(secondary),
      pairMoveThreshold(this.canvasMetrics.scaleX, this.canvasMetrics.scaleY),
    );
    if ('pinch' === motion) this.startPinch(primary, secondary);
    else if ('pan' === motion) this.startTwoPan(primary, secondary);
  }

  pairAnchors(primary: CanvasTouchState, secondary: CanvasTouchState): WorldPairAnchors {
    return {
      primaryId: primary.touchId,
      secondaryId: secondary.touchId,
      primaryAnchor: this.canvasPointOf(primary),
      secondaryAnchor: this.canvasPointOf(secondary),
    };
  }

  moveTwoPanPrimary(): void {
    const gesture = this.worldGesture;
    if ('twoPan' !== gesture.kind) return;
    const primary = this.canvasTouches.get(gesture.primaryId);
    if (!primary) return;
    const mouseEvent = primary.lastEvent;
    (this.activePointerEvents.set(this.getPointerKey(mouseEvent), mouseEvent), this.onMouseMove(mouseEvent));
  }

  startPinch(primary: CanvasTouchState, secondary: CanvasTouchState): void {
    this.worldPairActivationTimeoutId && clearTimeout(this.worldPairActivationTimeoutId);
    this.worldPairActivationTimeoutId = void 0;
    (this.cancelPointer(this.getPointerKey(primary.lastEvent), 'world' === primary.ownership),
      this.cancelPointer(this.getPointerKey(secondary.lastEvent), !1));
    ((primary.ownership = 'pinch'),
      (secondary.ownership = 'pinch'),
      (this.primaryWorldTouchId = void 0),
      (this.worldGesture = {
        kind: 'pinch',
        startDistance: Math.max(1, this.touchDistance(primary, secondary)),
        ...this.pairAnchors(primary, secondary),
      }));
    this.emitPinch('pinchstart', this.touchCentroid(primary, secondary), 1);
  }

  startTwoPan(primary: CanvasTouchState, secondary: CanvasTouchState): void {
    this.worldPairActivationTimeoutId && clearTimeout(this.worldPairActivationTimeoutId);
    this.worldPairActivationTimeoutId = void 0;
    if (!('world' === primary.ownership && primary.button === 2)) {
      this.convertWorldTouchesToRightClick(primary, secondary);
    }
    this.worldGesture = {
      kind: 'twoPan',
      ...this.pairAnchors(primary, secondary),
    };
  }

  resolveWorldPairGestureOnEnd(event: TouchEvent, cancelled: boolean): void {
    const gesture = this.worldGesture;
    if ('idle' === gesture.kind) return;
    this.worldPairActivationTimeoutId && clearTimeout(this.worldPairActivationTimeoutId);
    this.worldPairActivationTimeoutId = void 0;
    const endedIds = new Set([...event.changedTouches].map((touch) => touch.identifier));
    if (!endedIds.has(gesture.primaryId) && !endedIds.has(gesture.secondaryId)) return;
    const primary = this.canvasTouches.get(gesture.primaryId);
    const secondary = this.canvasTouches.get(gesture.secondaryId);
    if ('pinch' === gesture.kind) {
      const centroid =
        primary && secondary
          ? this.touchCentroid(primary, secondary)
          : primary
            ? this.canvasPointOf(primary)
            : secondary
              ? this.canvasPointOf(secondary)
              : { x: 0, y: 0 };
      const factor =
        primary && secondary ? this.touchDistance(primary, secondary) / gesture.startDistance : 1;
      this.emitPinch('pinchend', centroid, factor);
      this.worldGesture = { kind: 'idle' };
      return;
    }
    if ('twoPan' === gesture.kind) {
      this.worldGesture = { kind: 'idle' };
      return;
    }
    if (cancelled || !primary || !secondary) {
      this.worldGesture = { kind: 'idle' };
      return;
    }
    const duration = event.timeStamp - gesture.startTime;
    const distance = this.touchDistance(primary, secondary);
    const isTap =
      duration <= TWO_FINGER_TAP_MS &&
      Math.abs(distance - gesture.startDistance) < PINCH_DISTANCE_PX &&
      Math.abs(distance / gesture.startDistance - 1) < PINCH_SCALE_EPSILON;
    this.worldGesture = { kind: 'idle' };
    if (isTap) this.convertWorldTouchesToRightClick(primary, secondary);
    else if ('pending-world' === primary.ownership && !endedIds.has(primary.touchId)) {
      this.activateWorldTouch(primary);
    }
  }

  emitPinch(type: PinchPointerEvent['type'], pointer: Point2, factor: number): void {
    const handlers = this.canvasContext.handlers.get(type);
    handlers?.forEach((handler) => {
      (handler.callback as PinchEventCallback)({
        type,
        pointer: { ...pointer },
        factor,
      });
    });
  }

  activateWorldTouch(state: CanvasTouchState): WorldTouchActivation {
    if ('idle' !== this.worldGesture.kind) return { status: 'rejected' };
    state.activationTimeoutId && clearTimeout(state.activationTimeoutId);
    state.activationTimeoutId = void 0;
    const event = state.startEvent;
    const pointerKey = this.getPointerKey(event);
    this.notifyCanvasPress(pointerKey, this.getPointerPosition(event), event);
    if (event.claimed || !this.canvasContext.handlers.get('pointerprobe')?.length) {
      ((state.ownership = 'world'),
        (this.primaryWorldTouchId = state.touchId),
        (this.activeTouchButton = state.button),
        (this.activeTouchStartTime = state.startTime));
      return { status: 'activated' };
    }
    this.cancelPointer(pointerKey, !1);
    if (state.touchId === this.primaryWorldTouchId) this.primaryWorldTouchId = void 0;
    return { status: 'rejected' };
  }

  convertWorldTouchesToRightClick(primary: CanvasTouchState, secondary: CanvasTouchState): void {
    if ('world' === primary.ownership && primary.button === 2 && 'secondary' === secondary.ownership && secondary.button === 2) {
      this.primaryWorldTouchId = primary.touchId;
      this.activeTouchButton = 2;
      return;
    }
    (primary.activationTimeoutId && clearTimeout(primary.activationTimeoutId),
      (primary.activationTimeoutId = void 0),
      this.cancelPointer(this.getPointerKey(primary.lastEvent), 'world' === primary.ownership),
      this.cancelPointer(this.getPointerKey(secondary.lastEvent), !1));
    const rightClickEvent: PointerInputEvent = {
      ...primary.lastEvent,
      button: 2,
      cancelled: !1,
      claimed: !1,
    };
    ((primary.button = 2),
      (primary.lastEvent = rightClickEvent),
      (primary.ownership = 'world'),
      (secondary.button = 2),
      (secondary.ownership = 'secondary'),
      (this.primaryWorldTouchId = primary.touchId),
      (this.activeTouchButton = 2),
      this.onMouseEvent('mousedown', rightClickEvent));
  }

  probeWorldPointer(event: PointerInputEvent): boolean {
    if (!this.canvasContext.handlers.get('pointerprobe')?.length) return !0;
    event.claimed = !1;
    this.notify('pointerprobe', 'canvas', this.getPointerPosition(event), event);
    return !!event.claimed;
  }

  finishCanvasTouch(touch: Touch, sourceEvent: TouchEvent, cancelled: boolean): void {
    const state = this.canvasTouches.get(touch.identifier);
    if (!state) return;
    if ('pinch' === state.ownership) {
      this.forgetCanvasTouch(state);
      return;
    }
    const event = this.fakeMouseEventFromTouch(touch, sourceEvent, state.button);
    ((event.touchDuration = sourceEvent.timeStamp - state.startTime), (state.lastEvent = event));
    const pointerKey = this.getPointerKey(event);
    if ('pending-world' === state.ownership) {
      if (cancelled) {
        this.cancelPointer(pointerKey, !1);
        if (state.touchId === this.primaryWorldTouchId) this.primaryWorldTouchId = void 0;
      } else if (this.activateWorldTouch(state).status === 'activated') {
        this.releaseWorldTouch(state, event, pointerKey, !1);
      }
    } else if ('world' === state.ownership) {
      this.releaseWorldTouch(state, event, pointerKey, cancelled);
    } else if ('ui' === state.ownership) {
      ((event.cancelled = cancelled || !this.isCanvasHit(event)), this.onMouseEvent('mouseup', event, !1));
    }
    this.forgetCanvasTouch(state);
  }

  releaseWorldTouch(state: CanvasTouchState, event: PointerInputEvent, pointerKey: PointerKey, cancelled: boolean): void {
    if (cancelled) this.cancelPointer(pointerKey, !0);
    else {
      const downPath = this.clickPaths.get(pointerKey);
      event.cancelled = !0;
      this.onMouseEvent('mouseup', event, !1);
      const validWorldRelease = !!event.canvasEligible && this.isCanvasHit(event) && this.probeWorldPointer(event);
      event.cancelled = false;
      event.releasedOutsideWorld = !validWorldRelease;
      this.notify('mouseup', 'canvas', this.getPointerPosition(event), event);
      validWorldRelease && this.notifyPointerClick(event, downPath, event.pointerPath ?? [], event.pointerIntersection);
    }
    if (state.touchId === this.primaryWorldTouchId) this.primaryWorldTouchId = void 0;
  }

  forgetCanvasTouch(state: CanvasTouchState): void {
    (this.canvasTouches.delete(state.touchId), this.canvasTouchIds.delete(state.touchId));
  }

  cancelPointer(pointerKey: PointerKey, notifyCanvas: boolean): void {
    const activeEvent = this.activePointerEvents.get(pointerKey);
    if (!activeEvent) return;
    const event: PointerInputEvent = {
      ...activeEvent,
      cancelled: !0,
      detail: 0,
      timeStamp: Date.now(),
    };
    const pointer = this.getPointerPosition(event);
    const downPath = this.clickPaths.get(pointerKey);
    const originalTarget = downPath?.[0];
    originalTarget && this.notify('mouseup', originalTarget, pointer, event, { object: originalTarget });
    notifyCanvas &&
      this.canvasPresses.has(pointerKey) &&
      this.notify('mouseup', 'canvas', pointer, event);
    this.clearPointer(pointerKey);
  }

  notifyPointerClick(
    event: PointerInputEvent,
    downPath: PointerObject[] | undefined,
    releasePath: PointerObject[],
    intersection: PointerIntersection | undefined,
    notifyCanvas = true,
  ): void {
    const pointer = this.getPointerPosition(event);
    let clicked = !1;
    let continueClickPropagation = !0;
    for (const object of releasePath)
      if (downPath?.includes(object)) {
        ((continueClickPropagation = !1 !== this.notify('click', object, pointer, event, intersection)), (clicked = !0));
        break;
      }
    if (notifyCanvas) {
      if (!clicked) {
        for (const scene of this.renderer.getScenes()) {
          this.notify('click', getPointerSceneObject(scene), pointer, event);
        }
      }
      if (continueClickPropagation) this.notify('click', 'canvas', pointer, event);
    }
  }

  syncLegacyTouchState(): void {
    const primaryWorld =
      void 0 === this.primaryWorldTouchId ? void 0 : this.canvasTouches.get(this.primaryWorldTouchId);
    const fallbackUi = [...this.canvasTouches.values()].find((state) => 'ui' === state.ownership);
    const state = primaryWorld ?? fallbackUi;
    ((this.activeTouchId = state?.touchId),
      (this.activeTouchButton = primaryWorld?.button),
      (this.activeTouchStartTime = state?.startTime),
      (this.touchFingers =
        primaryWorld && 'world' === primaryWorld.ownership ? (2 === primaryWorld.button ? 2 : 1) : fallbackUi ? 1 : 0),
      state || (this.initialTouchEvent = void 0));
  }

  flushTouchStartBuffer(): void {
    const buffer = this.touchStartBuffer;
    buffer && (clearTimeout(buffer.timeoutId), (this.touchStartBuffer = void 0), buffer.cb());
    for (const state of [...this.canvasTouches.values()]) {
      if ('pending-world' !== state.ownership) continue;
      if ('idle' !== this.worldGesture.kind) continue;
      if (this.activateWorldTouch(state).status === 'rejected') this.forgetCanvasTouch(state);
    }
    this.syncLegacyTouchState();
  }

  clearTouchTracking(): void {
    (this.touchStartBuffer && clearTimeout(this.touchStartBuffer.timeoutId),
      this.canvasTouches.forEach((state) => state.activationTimeoutId && clearTimeout(state.activationTimeoutId)),
      this.worldPairActivationTimeoutId && clearTimeout(this.worldPairActivationTimeoutId),
      (this.touchStartBuffer = void 0),
      (this.worldPairActivationTimeoutId = void 0),
      (this.touchFingers = 0),
      (this.activeTouchButton = void 0),
      (this.activeTouchId = void 0),
      (this.activeTouchStartTime = void 0),
      (this.initialTouchEvent = void 0),
      (this.primaryWorldTouchId = void 0),
      (this.worldGesture = { kind: 'idle' }),
      this.canvasTouchIds.clear(),
      this.canvasTouches.clear());
  }

  cancelActivePointers(predicate: (pointerKey: PointerKey) => boolean = () => !0): void {
    const activePointers = [...this.activePointerEvents.entries()];
    for (const [pointerKey] of activePointers)
      if (predicate(pointerKey))
        this.cancelPointer(pointerKey, this.canvasPresses.has(pointerKey));
  }

  resetTouchState(): void {
    (this.cancelActivePointers((pointerKey) => pointerKey.startsWith('touch:')), this.clearTouchTracking());
    for (const pointerKey of this.clickPaths.keys())
      pointerKey.startsWith('touch:') && this.clickPaths.delete(pointerKey);
  }

  resetInputState(): void {
    (this.cancelActivePointers(), this.clearTouchTracking(), this.clickPaths.clear());
  }

  dispose(): void {
    (this.resetInputState(), this.disposables.dispose());
  }
}
__export_PointerEvents = r;
export { __export_PointerEvents as PointerEvents };
