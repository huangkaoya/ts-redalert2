interface Point { x: number; y: number }

export interface LockedDomControlsOptions {
  document: Document;
  canvas: HTMLCanvasElement;
  getPosition(): Point;
  metrics: {
    clientX?: number;
    clientY?: number;
    scaleX?: number;
    scaleY?: number;
    notifyViewportChange?(): void;
  };
}

const ROOTS = '.ra2web-portrait-battle-hud,.ra2web-landscape-battle-hud,.ra2web-vjoy-lite,.ra2web-skirmish-test-panel';
const VJOY = '[data-vjoy-role="joystick"],[data-vjoy-role="landscape-adjustment"],[data-vjoy-key]';
type Kind = 'background' | 'button' | 'range' | 'vjoy';
interface Hit {
  root: HTMLElement;
  target: HTMLElement;
  control?: HTMLElement;
  scroller?: HTMLElement;
}
interface Gesture extends Hit {
  kind: Kind;
  button: number;
  start: Point;
  last: Point;
  cancelled: boolean;
  scrollX: number;
  scrollY: number;
  vjoyDeferred: boolean;
  vjoyPressed: boolean;
}

/** Route the locked game cursor to the DOM HUD without releasing canvas capture. */
export class LockedDomControls {
  private readonly synthetic = new WeakSet<Event>();
  private gesture: Gesture | undefined;
  private readonly worldButtons = new Set<number>();
  private swallowClick = false;
  private initialized = false;

  constructor(private readonly options: LockedDomControlsOptions) {}

  init(): void {
    if (this.initialized) return;
    this.initialized = true;
    const doc = this.options.document;
    doc.addEventListener('mousedown', this.onDown, true);
    doc.addEventListener('mousemove', this.onMove, true);
    doc.addEventListener('mouseup', this.onUp, true);
    doc.addEventListener('click', this.onClick, true);
    doc.addEventListener('contextmenu', this.onContextMenu, true);
    doc.addEventListener('wheel', this.onWheel, { capture: true, passive: false });
    doc.addEventListener('pointerlockchange', this.onLockChange, true);
    // VJoy also listens to window mouseup capture. Register before it mounts,
    // replacing that one raw event with a correctly positioned synthetic one.
    doc.defaultView?.addEventListener('mouseup', this.onUp, true);
    doc.defaultView?.addEventListener('blur', this.onBlur, true);
  }

  cancel(): void {
    const gesture = this.gesture;
    if (!gesture) return;
    gesture.cancelled = true;
    this.releaseVjoy(gesture);
    // Retain ownership until up, so a cancelled HUD press cannot hit the world.
  }

  dispose(): void {
    this.cancel();
    this.gesture = undefined;
    this.worldButtons.clear();
    this.swallowClick = false;
    if (!this.initialized) return;
    this.initialized = false;
    const doc = this.options.document;
    doc.removeEventListener('mousedown', this.onDown, true);
    doc.removeEventListener('mousemove', this.onMove, true);
    doc.removeEventListener('mouseup', this.onUp, true);
    doc.removeEventListener('click', this.onClick, true);
    doc.removeEventListener('contextmenu', this.onContextMenu, true);
    doc.removeEventListener('wheel', this.onWheel, true);
    doc.removeEventListener('pointerlockchange', this.onLockChange, true);
    doc.defaultView?.removeEventListener('mouseup', this.onUp, true);
    doc.defaultView?.removeEventListener('blur', this.onBlur, true);
  }

  private active(event: Event): boolean {
    return !this.bypass(event) && event.target === this.options.canvas &&
      this.options.document.pointerLockElement === this.options.canvas;
  }

  private bypass(event: Event): boolean {
    const input = event as Event & { isTouch?: boolean; pointerType?: string;
      sourceCapabilities?: { firesTouchEvents?: boolean } | null };
    return this.synthetic.has(event) || !!input.isTouch || input.pointerType === 'touch' ||
      !!input.sourceCapabilities?.firesTouchEvents;
  }

  private point(): Point | undefined {
    const { metrics, canvas, getPosition } = this.options;
    metrics.notifyViewportChange?.();
    const position = getPosition();
    const rect = canvas.getBoundingClientRect();
    const scaleX = metrics.scaleX ?? 1;
    const scaleY = metrics.scaleY ?? 1;
    const x = (metrics.clientX ?? rect.left) + position.x / scaleX;
    const y = (metrics.clientY ?? rect.top) + position.y / scaleY;
    return Number.isFinite(x) && Number.isFinite(y) && scaleX > 0 && scaleY > 0 ? { x, y } : undefined;
  }

  private element(value: Element | null): HTMLElement | undefined {
    return value && typeof value.closest === 'function' ? value as HTMLElement : undefined;
  }

  private rendered(element: HTMLElement): boolean {
    if (!element.isConnected || element.closest('[hidden],[inert]')) return false;
    const view = this.options.document.defaultView;
    for (let current: HTMLElement | null = element; current; current = current.parentElement) {
      const style = view?.getComputedStyle(current);
      if (style?.display === 'none' || style?.visibility === 'hidden' || style?.visibility === 'collapse') return false;
    }
    return true;
  }

  private visible(element: HTMLElement, point: Point): boolean {
    if (!this.rendered(element)) return false;
    const rect = element.getBoundingClientRect();
    if (!(rect.width > 0 && rect.height > 0) || point.x < rect.left || point.x >= rect.right ||
        point.y < rect.top || point.y >= rect.bottom) return false;
    const view = this.options.document.defaultView;
    for (let current: HTMLElement | null = element; current; current = current.parentElement) {
      const style = view?.getComputedStyle(current);
      if (style?.display === 'none' || style?.visibility === 'hidden' || style?.visibility === 'collapse') return false;
      if (current === element) continue;
      const box = current.getBoundingClientRect();
      if (/(hidden|clip|auto|scroll)/.test(style?.overflowX ?? '') &&
          (point.x < box.left || point.x >= box.right)) return false;
      if (/(hidden|clip|auto|scroll)/.test(style?.overflowY ?? '') &&
          (point.y < box.top || point.y >= box.bottom)) return false;
    }
    return true;
  }

  private hit(point: Point): Hit | undefined {
    const target = this.element(this.options.document.elementFromPoint(point.x, point.y));
    const root = this.element(target?.closest(ROOTS) ?? null);
    if (!target || !root || !this.visible(target, point)) return;
    const control = this.element(target.closest('button,input[type="range"],' + VJOY));
    return { root, target, control: control && root.contains(control) ? control : undefined,
      scroller: this.scroller(target, root) };
  }

  private scroller(target: HTMLElement, root: HTMLElement): HTMLElement | undefined {
    const view = this.options.document.defaultView;
    for (let element: HTMLElement | null = target; element; element = element.parentElement) {
      const style = view?.getComputedStyle(element);
      if ((/(auto|scroll)/.test(style?.overflowX ?? '') && element.scrollWidth > element.clientWidth + 1) ||
          (/(auto|scroll)/.test(style?.overflowY ?? '') && element.scrollHeight > element.clientHeight + 1)) return element;
      if (element === root) break;
    }
    return undefined;
  }

  private enabled(control: HTMLElement): boolean {
    return !control.closest('[disabled],[inert],[aria-disabled="true"]');
  }

  private consume(event: Event): void {
    if (event.cancelable) event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
  }

  private readonly onDown = (event: MouseEvent): void => {
    if (this.bypass(event)) return;
    // An unmatched compatibility click must not swallow a later native press.
    this.swallowClick = false;
    if (!this.active(event)) return;
    if (this.gesture) { this.cancel(); this.consume(event); return; }
    const point = this.point();
    const hit = point && this.hit(point);
    // A world-origin drag retains its original down/up path even across the HUD.
    if (!point || !hit || this.worldButtons.size) { this.worldButtons.add(event.button); return; }
    const control = hit.control;
    const kind: Kind = event.button !== 0 || !control || !this.enabled(control) ? 'background'
      : control.matches(VJOY) ? 'vjoy' : control.tagName === 'BUTTON' ? 'button' : 'range';
    const vjoyDeferred = kind === 'vjoy' && control!.dataset.vjoyRole === 'surrounding-button' &&
      (control!.dataset.vjoyHold !== '1' || control!.dataset.vjoyPortraitHold === '1');
    const gesture: Gesture = this.gesture = { ...hit, kind, button: event.button, start: point, last: point,
      cancelled: false, scrollX: hit.scroller?.scrollLeft ?? 0, scrollY: hit.scroller?.scrollTop ?? 0,
      vjoyDeferred, vjoyPressed: false };
    this.consume(event);
    if (kind === 'range') this.range(gesture, point, false);
    if (kind === 'vjoy' && !vjoyDeferred) {
      gesture.vjoyPressed = true;
      this.mouse('mousedown', control!, point, event);
    }
  };

  private readonly onMove = (event: MouseEvent): void => {
    if (!this.active(event) || !this.gesture) return;
    const gesture = this.gesture;
    const point = this.point();
    this.consume(event);
    if (!point) { this.cancel(); return; }
    gesture.last = point;
    if (!this.rendered(gesture.target) || (gesture.control && !this.enabled(gesture.control))) this.cancel();
    if (gesture.kind === 'range' && !gesture.cancelled) { this.range(gesture, point, false); return; }
    if (gesture.kind === 'vjoy' && !gesture.vjoyDeferred && !gesture.cancelled) {
      this.mouse('mousemove', gesture.control!, point, event);
      return;
    }
    const moved = Math.hypot(point.x - gesture.start.x, point.y - gesture.start.y) > 8;
    if (moved) gesture.cancelled = true;
    if (moved && gesture.scroller) this.dragScroll(gesture, point);
    // Unpressed canvas movement deliberately keeps the original edge-scroll path.
  };

  private readonly onUp = (event: MouseEvent): void => {
    if (this.bypass(event)) return;
    const gesture = this.gesture;
    if (!gesture) { this.worldButtons.delete(event.button); return; }
    if (!this.active(event)) {
      this.cancel();
      this.gesture = undefined;
      this.swallowClick = true;
      this.consume(event);
      return;
    }
    this.consume(event);
    if (event.button !== gesture.button) { gesture.cancelled = true; return; }
    this.gesture = undefined;
    this.swallowClick = true;
    const point = this.point();
    const hit = point && this.hit(point);
    const connected = this.rendered(gesture.target) && gesture.root.isConnected &&
      (!gesture.control || this.enabled(gesture.control));
    const same = connected && hit?.root === gesture.root && hit.control === gesture.control;
    const moved = !point || Math.hypot(point.x - gesture.start.x, point.y - gesture.start.y) > 8;
    const scrolled = gesture.scroller && (gesture.scroller.scrollLeft !== gesture.scrollX || gesture.scroller.scrollTop !== gesture.scrollY);
    if (gesture.kind === 'vjoy' && gesture.vjoyPressed) {
      gesture.last = point ?? gesture.last;
      this.releaseVjoy(gesture, event);
    } else if (!gesture.cancelled && same && !moved && !scrolled && gesture.control && this.enabled(gesture.control)) {
      if (gesture.kind === 'button') gesture.control.click();
      else if (gesture.kind === 'vjoy' && gesture.vjoyDeferred) {
        this.mouse('mousedown', gesture.control, point!, event);
        this.mouse('mouseup', gesture.control, point!, event);
      }
    }
    if (gesture.kind === 'range' && !gesture.cancelled && connected && point) this.range(gesture, point, true);
  };

  private readonly onClick = (event: MouseEvent): void => {
    // HTMLElement.click and keyboard activation have detail=0. Only consume
    // the native compatibility click belonging to our already-owned press.
    if (this.bypass(event) || event.detail === 0 || !this.swallowClick) return;
    this.swallowClick = false;
    this.consume(event);
  };

  private readonly onContextMenu = (event: MouseEvent): void => {
    if (!this.active(event)) return;
    const point = this.point();
    if (this.gesture || (point && this.hit(point))) this.consume(event);
  };

  private readonly onWheel = (event: WheelEvent): void => {
    if (!this.active(event) || this.worldButtons.size) return;
    const point = this.point();
    const hit = point && this.hit(point);
    if (!hit) return;
    this.consume(event);
    if (!hit.scroller) return;
    const element = hit.scroller;
    const rect = element.getBoundingClientRect();
    const scaleX = rect.width / element.offsetWidth || 1;
    const scaleY = rect.height / element.offsetHeight || 1;
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? element.clientHeight : 1;
    if (element.scrollWidth > element.clientWidth + 1) element.scrollLeft += (event.deltaX || event.deltaY) * unit / scaleX;
    else element.scrollTop += event.deltaY * unit / scaleY;
    this.cancel();
  };

  private dragScroll(gesture: Gesture, point: Point): void {
    const element = gesture.scroller!;
    const rect = element.getBoundingClientRect();
    if (element.scrollWidth > element.clientWidth + 1) {
      element.scrollLeft = gesture.scrollX - (point.x - gesture.start.x) / (rect.width / element.offsetWidth || 1);
    }
    if (element.scrollHeight > element.clientHeight + 1) {
      element.scrollTop = gesture.scrollY - (point.y - gesture.start.y) / (rect.height / element.offsetHeight || 1);
    }
  }

  private range(gesture: Gesture, point: Point, change: boolean): void {
    const input = gesture.control as HTMLInputElement;
    if (!this.rendered(input) || !this.enabled(input)) return;
    const rect = input.getBoundingClientRect();
    if (!(rect.width > 0)) return;
    const min = Number(input.min || 0);
    const max = Number(input.max || 100);
    if (!(Number.isFinite(min) && Number.isFinite(max) && max > min)) return;
    let value = min + Math.max(0, Math.min(1, (point.x - rect.left) / rect.width)) * (max - min);
    const step = input.step === 'any' ? 0 : Number(input.step || 1);
    if (Number.isFinite(step) && step > 0) value = min + Math.round((value - min) / step) * step;
    const next = String(Number(Math.max(min, Math.min(max, value)).toFixed(10)));
    if (input.value !== next) { input.value = next; this.event('input', input); }
    if (change) this.event('change', input);
  }

  private mouse(type: string, target: HTMLElement, point: Point, original?: MouseEvent): void {
    const Mouse = this.options.document.defaultView?.MouseEvent ?? MouseEvent;
    const event = new Mouse(type, { bubbles: true, cancelable: true, view: this.options.document.defaultView,
      clientX: point.x, clientY: point.y, button: original?.button ?? 0,
      buttons: type === 'mouseup' ? 0 : original?.buttons ?? 1,
      ctrlKey: original?.ctrlKey, shiftKey: original?.shiftKey, altKey: original?.altKey, metaKey: original?.metaKey });
    this.synthetic.add(event);
    target.dispatchEvent(event);
  }

  private event(type: string, target: HTMLElement): void {
    const EventClass = this.options.document.defaultView?.Event ?? Event;
    const event = new EventClass(type, { bubbles: true });
    this.synthetic.add(event);
    target.dispatchEvent(event);
  }

  private releaseVjoy(gesture: Gesture, original?: MouseEvent): void {
    if (!gesture.vjoyPressed) return;
    gesture.vjoyPressed = false;
    if (gesture.control?.isConnected) this.mouse('mouseup', gesture.control, gesture.last, original);
  }

  private readonly onLockChange = (): void => {
    if (this.options.document.pointerLockElement !== this.options.canvas) {
      this.cancel();
      this.worldButtons.clear();
      this.swallowClick = false;
    }
  };

  private readonly onBlur = (): void => { this.cancel(); this.worldButtons.clear(); };
}
