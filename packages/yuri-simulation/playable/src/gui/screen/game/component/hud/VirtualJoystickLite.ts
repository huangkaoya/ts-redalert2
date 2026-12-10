import * as r from '../../worldInteraction/keyboard/KeyCommandType';
import type { KeyCommandTypeValue } from '../../worldInteraction/keyboard/KeyCommandType';
import { clientPointerFrom, mapClientToCanvas } from '../../../../CanvasPointerMap';
import {
  normalizeMobileJoystickDisplayMode,
  readMobileJoystickDisplayMode,
  writeMobileJoystickDisplayMode,
  type MobileJoystickDisplayMode,
  type ClassicControlRegions,
} from './MobileHudLayout';
import { readLandscapeJoystickShortcuts, type LandscapeJoystickShortcutKey } from './LandscapeShortcuts';

interface ModifierKeys {
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
}

interface VirtualClickOptions {
  button: number;
  mods?: ModifierKeys;
}

interface VirtualJoystickPointerEvents {
  resetTouchState?(): void;
  virtualClick?(point: Point2, options: VirtualClickOptions): unknown;
}

interface VirtualJoystickBattleControlApi {
  onInteractionModeEnter(listener: () => void): () => void;
  applyKeyModifiers?(modifiers: ModifierKeys): void;
  cancelPan?(): void;
  executeKeyCommand?(command: KeyCommandTypeValue): void;
  requestPan?(x: number, y: number): void;
  virtualTap?(point: Point2, modifiers: Partial<ModifierKeys>, force: boolean): boolean | undefined;
}

interface CanvasMetrics {
  canvas?: HTMLCanvasElement;
  clientX?: number;
  clientY?: number;
  height: number;
  scaleX?: number;
  scaleY?: number;
  width: number;
  x: number;
  y: number;
}

interface LocalPreferences {
  getItem?(key: string): string | null | undefined;
  setItem?(key: string, value: string): void;
}

interface WorldViewport {
  height: number;
  width: number;
  x: number;
  y: number;
}

interface WorldInteractionLike {
  setMode(mode: undefined): void;
  worldScene?: {
    viewport?: WorldViewport;
  };
}

interface MobileHudPanel {
  height: number;
  width: number;
  x: number;
  y: number;
}

interface MobileHudGeometry {
  joystickPanel?: MobileHudPanel;
  quickPanel?: MobileHudPanel;
  shortcutBarMode?: 'bottom' | 'side';
}

type MobileHudLayout = MobileHudGeometry & (
  | { presentation: 'portrait'; joystickPanel: MobileHudPanel; joystickBounds: MobileHudPanel }
  | ({ presentation: 'classic'; joystickPanel: MobileHudPanel } & ClassicControlRegions)
);

interface PortraitPosition {
  x: number;
  y: number;
}

interface PortraitPositionDrag {
  offsetX: number;
  offsetY: number;
}

interface LandscapeAdjustment extends PortraitPosition {
  size: number;
}

interface LandscapePlacement {
  left: number;
  top: number;
  right: number;
  bottom: number;
  visible: MobileHudPanel;
  scale: number;
}

interface PortraitPositionRange {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

interface VirtualJoystickLiteOptions {
  battleControlApi?: VirtualJoystickBattleControlApi;
  canvasMetrics?: CanvasMetrics;
  getWorldInteraction?: () => WorldInteractionLike | undefined;
  localPrefs?: LocalPreferences;
  pointerEvents?: VirtualJoystickPointerEvents;
}

interface VirtualJoystickTouch {
  clientX: number;
  clientY: number;
  identifier: number;
  pageX: number;
  pageY: number;
}

interface VirtualJoystickTouchEvent extends Event {
  changedTouches?: ArrayLike<VirtualJoystickTouch>;
  target: Node | null;
}

interface VirtualJoystickMouseEvent extends Event {
  clientX: number;
  clientY: number;
  pageX?: number;
  pageY?: number;
  target: Node | null;
}

interface VirtualJoystickButtonDefinition {
  angle: number;
  command?: KeyCommandTypeValue;
  hold: boolean;
  key: LandscapeJoystickShortcutKey;
  label: string;
  radius: number;
  size?: number;
  xOffset?: number;
  yOffset?: number;
}

interface VirtualJoystickButton {
  el: HTMLDivElement;
  eventTarget?: EventTarget;
  hold: boolean;
  key: LandscapeJoystickShortcutKey;
  size: number;
}

type PortraitHoldKey = 'force_attack' | 'cancel' | 'attack_move';
type VirtualJoystickModeOwner = number | 'mouse' | 'portrait-mode';
const portraitHoldHeight = 44;
const portraitHoldGap = 48;
interface PortraitHoldGeometry {
  width: number;
  left: number;
  bottom: number;
  controlTop: number;
  controlBottom: number;
}
const portraitHoldLabels: Record<PortraitHoldKey, string> = {
  force_attack: '强制攻击', cancel: '取消', attack_move: '移动攻击',
};
interface PortraitModeGestureBase {
  button: VirtualJoystickButton;
  key: PortraitHoldKey;
  startX: number;
  startY: number;
  cancelled: boolean;
}
type PortraitModeGesture = PortraitModeGestureBase & (
  | { kind: 'touch'; identifier: number }
  | { kind: 'mouse' }
);
const portraitHoldRows: Record<PortraitHoldKey, number> = {
  force_attack: 2, cancel: 1, attack_move: 0,
};
function isPortraitHoldKey(key: string): key is PortraitHoldKey {
  return key === 'force_attack' || key === 'cancel' || key === 'attack_move';
}

interface DeadZonePoint extends Point2 {
  a0?: number;
  a1?: number;
  angle?: number;
  kind?: string;
  r0?: number;
  r1?: number;
  w?: number;
}

interface VirtualJoystickLiteInstance {
  readonly displayMode: MobileJoystickDisplayMode;
  dispose(): void;
  mount(host: HTMLElement | undefined): boolean;
  onViewportChange(): void;
  setDisplayMode(mode: MobileJoystickDisplayMode, persist?: boolean): void;
  setLandscapeShortcuts(keys: readonly LandscapeJoystickShortcutKey[]): void;
  beginLandscapeAdjustment(): boolean;
  getLandscapePositionEditing(): boolean;
  getLandscapeAdjustmentSize(): number;
  setLandscapeAdjustmentSize(size: number): void;
  resetLandscapeAdjustment(): void;
  finishLandscapeAdjustment(save: boolean): void;
  setEnabled(enabled: boolean, fromPreference?: boolean): void;
  setMenuOpen(open: boolean): void;
  setHudOverlayOpen(open: boolean): void;
  setPortraitTheme(theme: 'allied' | 'soviet'): void;
  setPortraitTargetMode(mode: 'attack_move' | 'force_attack' | 'cancel'): void;
  getPortraitTargetMode(): PortraitHoldKey | undefined;
  getPortraitPositionEditing(): boolean;
  setPortraitPositionEditing(editing: boolean): void;
  setMobileHudLayout(layout: MobileHudLayout | undefined): void;
}

interface VirtualJoystickLiteConstructor {
  new (options: VirtualJoystickLiteOptions): VirtualJoystickLiteInstance;
}

let __export_VJOY_ENABLED_PREF_KEY: string;
let __export_VirtualJoystickLite: VirtualJoystickLiteConstructor;
const PREF_KEY = 'ra2web.mobileJoystickLite.enabled';
export const VJOY_PORTRAIT_POSITION_PREF_KEY = 'ra2web.mobileJoystickLite.portraitPosition';
export const VJOY_LANDSCAPE_ADJUSTMENT_PREF_KEY = 'ra2web.landscapeJoystickAdjustment.v1';
function clamp(e: number, t: number, i: number): number {
  return Math.max(t, Math.min(i, e));
}
function consume(e: Event): void {
  if (e.cancelable) e.preventDefault();
  e.stopPropagation();
  e.stopImmediatePropagation();
}
function preventDefaultOnly(e: Event): void {
  if (e.cancelable) e.preventDefault();
}
function listen<E extends Event>(e: EventTarget, t: string, i: (event: E) => void, r?: boolean | AddEventListenerOptions): () => void {
  return (
    e.addEventListener(t, i as EventListener, r),
    () => {
      try {
        e.removeEventListener(t, i as EventListener, r);
      } catch (_error) {}
    }
  );
}
function pointInPolygon(e: Point2, t: Point2[]): boolean {
  let i = !1;
  for (let r = 0, s = t.length - 1; r < t.length; s = r++) {
    var a = t[r].x,
      n = t[r].y,
      o = t[s].x,
      l = t[s].y,
      c = n > e.y != l > e.y && e.x < ((o - a) * (e.y - n)) / (l - n || 1e-6) + a;
    c && (i = !i);
  }
  return i;
}
function isMobileLikeDevice(): boolean {
  try {
    return (
      !!window.matchMedia?.('(pointer: coarse)')?.matches ||
      (navigator.maxTouchPoints ?? 0) > 0 ||
      'ontouchstart' in window
    );
  } catch (_error) {
    return !1;
  }
}
__export_VirtualJoystickLite = class {
  declare battleControlApi: VirtualJoystickBattleControlApi | undefined;
  declare buttonBaseSize: number;
  declare buttonDefs: VirtualJoystickButtonDefinition[] | undefined;
  declare buttonHitInnerRatio: number;
  declare buttonHitOuterRatio: number;
  declare buttons: VirtualJoystickButton[];
  declare buttonsByKey: Map<string, VirtualJoystickButton> | undefined;
  declare canvasEl: HTMLCanvasElement | undefined;
  declare canvasMetrics: CanvasMetrics | undefined;
  declare clusterEl: HTMLDivElement | undefined;
  declare clusterSize: number;
  declare deadZone: number;
  declare deadZonePolygon: Point2[];
  declare defaultClusterInset: number;
  declare displayMode: MobileJoystickDisplayMode;
  declare disposers: Array<() => void>;
  declare enabled: boolean;
  declare getWorldInteraction: () => WorldInteractionLike | undefined;
  declare holdButtonSize: number;
  declare holdMode: string | undefined;
  declare holdTouchId: VirtualJoystickModeOwner | undefined;
  declare hostEl: HTMLElement | undefined;
  declare joystickMouseDown: boolean;
  declare joystickPadSize: number;
  declare joystickTouchId: number | undefined;
  declare joystickTouchPad: HTMLDivElement | undefined;
  declare knobEl: HTMLDivElement | undefined;
  declare localPrefs: LocalPreferences | undefined;
  declare maxPanRadius: number;
  declare menuOpen: boolean;
  hudOverlayOpen = false;
  private portraitPositionEditing = false;
  private portraitPositionLoaded = false;
  private portraitPosition: PortraitPosition | undefined;
  private portraitPositionDrag: PortraitPositionDrag | undefined;
  private portraitModeGesture: PortraitModeGesture | undefined;
  private portraitModeIndicator: HTMLDivElement | undefined;
  private landscapeShortcuts: readonly LandscapeJoystickShortcutKey[];
  private landscapeShortcutsLoaded = false;
  private landscapeAdjustment: LandscapeAdjustment = { x: 0, y: 1, size: 1 };
  private landscapeAdjustmentLoaded = false;
  private landscapeAdjustmentSnapshot: LandscapeAdjustment | undefined;
  private landscapePositionEditing = false;
  private landscapePositionDrag: PortraitPositionDrag | undefined;
  private landscapeDragSurface: HTMLDivElement | undefined;
  declare mobileHudLayout: MobileHudLayout | undefined;
  declare onCanvasMouseDownCapture: (event: VirtualJoystickMouseEvent) => void;
  declare onCanvasTouchStartCapture: (event: VirtualJoystickTouchEvent) => void;
  declare onHostTouchStartCapture: (event: VirtualJoystickTouchEvent) => void;
  declare onInputLifecycleCancel: () => void;
  declare onJoystickMouseDown: (event: VirtualJoystickMouseEvent) => void;
  declare onJoystickTouchStart: (event: VirtualJoystickTouchEvent) => void;
  declare onVisibilityChange: () => void;
  declare onWindowMouseMove: (event: VirtualJoystickMouseEvent) => void;
  declare onWindowMouseUp: (event: VirtualJoystickMouseEvent) => void;
  declare onWindowQuickMouseUp: (event: VirtualJoystickMouseEvent) => void;
  declare onWindowTouchEnd: (event: VirtualJoystickTouchEvent) => void;
  declare onWindowTouchCancel: (event: VirtualJoystickTouchEvent) => void;
  declare onWindowTouchMove: (event: VirtualJoystickTouchEvent) => void;
  declare pointerEvents: VirtualJoystickPointerEvents | undefined;
  declare previousCanvasTouchAction: string | undefined;
  declare quickMouseButton: VirtualJoystickButton | undefined;
  declare quickMouseDown: boolean;
  declare quickMouseKey: string | undefined;
  declare quickTouchButton: VirtualJoystickButton | undefined;
  declare quickTouchId: number | undefined;
  declare quickTouchKey: string | undefined;
  declare rootEl: HTMLDivElement | undefined;
  declare buttonInnerOrbit: number;
  declare buttonOuterOrbit: number;

  constructor({ pointerEvents: e, battleControlApi: t, canvasMetrics: i, getWorldInteraction: r, localPrefs: s }: VirtualJoystickLiteOptions) {
    ((this.pointerEvents = e),
      (this.battleControlApi = t),
      (this.canvasMetrics = i),
      (this.getWorldInteraction = 'function' == typeof r ? r : () => void 0),
      (this.localPrefs = s),
      (this.displayMode = readMobileJoystickDisplayMode(s)),
      (this.disposers = []),
      (this.deadZone = 0.12),
      (this.maxPanRadius = 32),
      (this.menuOpen = !1),
      (this.holdMode = void 0),
      (this.holdTouchId = void 0),
      (this.joystickTouchId = void 0),
      (this.joystickMouseDown = !1),
      (this.quickTouchId = void 0),
      (this.quickTouchKey = void 0),
      (this.quickTouchButton = void 0),
      (this.quickMouseDown = !1),
      (this.quickMouseKey = void 0),
      (this.quickMouseButton = void 0),
      (this.buttonHitInnerRatio = 0),
      (this.buttonHitOuterRatio = 1),
      (this.buttonBaseSize = 55),
      (this.holdButtonSize = 77),
      (this.clusterSize = 298),
      (this.joystickPadSize = 106),
      (this.buttonInnerOrbit = 84),
      (this.buttonOuterOrbit = 118),
      (this.defaultClusterInset = 67),
      (this.buttonDefs = this.buildButtonDefs()),
      (this.landscapeShortcuts = this.buttonDefs.map((definition) => definition.key)),
      (this.deadZonePolygon = []),
      (this.buttons = []),
      (this.buttonsByKey = new Map()),
      (this.enabled = this.readEnabledFlag()),
      (this.onCanvasTouchStartCapture = (e) => {
        if (this.inputBlocked) return;
        if (this.portraitPositionEditing || this.landscapePositionEditing) {
          consume(e);
          return;
        }
        let t = !1,
          i = !1;
        for (let s of Array.from(e.changedTouches || [])) {
          if (s.identifier === this.holdTouchId || s.identifier === this.joystickTouchId) continue;
          var r = this.pointFromTouch(s);
          if (this.holdMode) {
            if (this.mobileHudLayout?.presentation === 'portrait' && this.isPortraitRadarClientPoint(s.clientX, s.clientY)) continue;
            if (r) {
              this.applyHoldTap(r);
              t = true;
            }
          }
          else if (this.isDeadZoneClientPoint(s.clientX, s.clientY)) {
            var a = !!r && this.isHudPoint(r);
            a || (i = !0);
          }
        }
        (t || i) && (this.battleControlApi?.cancelPan?.(), this.pointerEvents?.resetTouchState?.(), consume(e));
      }),
      (this.onCanvasMouseDownCapture = (e) => {
        if (this.inputBlocked || this.rootEl?.contains(e.target)) return;
        if (this.portraitPositionEditing || this.landscapePositionEditing) {
          consume(e);
          return;
        }
        var t = this.pointFromMouseEvent(e);
        if (this.holdMode && t) {
          if (this.mobileHudLayout?.presentation === 'portrait' && this.isPortraitRadarClientPoint(e.clientX, e.clientY)) return;
          this.applyHoldTap(t);
          (this.battleControlApi?.cancelPan?.(), this.pointerEvents?.resetTouchState?.(), consume(e));
        }
        else if (!this.holdMode && this.isDeadZoneClientPoint(e.clientX, e.clientY) && t && !this.isHudPoint(t))
          (this.battleControlApi?.cancelPan?.(), this.pointerEvents?.resetTouchState?.(), consume(e));
      }),
      (this.onJoystickTouchStart = (e) => {
        if (this.inputBlocked) return;
        if (void 0 !== this.joystickTouchId || ((this.portraitPositionEditing || this.landscapePositionEditing) && this.joystickMouseDown)) {
          if (this.portraitPositionEditing || this.landscapePositionEditing) consume(e);
          return;
        }
        var t = e.changedTouches?.[0];
        if (!t) return;
        this.joystickTouchId = t.identifier;
        if (this.landscapePositionEditing) this.beginLandscapePositionDrag(t.clientX, t.clientY);
        else if (this.portraitPositionEditing) this.beginPortraitPositionDrag(t.clientX, t.clientY);
        else this.updatePanFromClientPoint(t.clientX, t.clientY);
        consume(e);
      }),
      (this.onWindowTouchMove = (e) => {
        const gesture = this.portraitModeGesture;
        if (gesture?.kind === 'touch') {
          const touches = Array.from(e.changedTouches || []);
          const touch = touches.find((entry) => entry.identifier === gesture.identifier);
          if (touch) {
            this.movePortraitModeGesture(touch.clientX, touch.clientY);
            touches.some((entry) => entry.identifier !== gesture.identifier) ? preventDefaultOnly(e) : consume(e);
          }
        }
        if (void 0 === this.joystickTouchId || this.inputBlocked) return;
        for (let t of Array.from(e.changedTouches || []))
          if (t.identifier === this.joystickTouchId) {
            if (this.landscapePositionEditing) this.moveLandscapePosition(t.clientX, t.clientY);
            else if (this.portraitPositionEditing) this.movePortraitPosition(t.clientX, t.clientY);
            else this.updatePanFromClientPoint(t.clientX, t.clientY);
            consume(e);
            break;
          }
      }),
      (this.onWindowTouchEnd = (e) => {
        const endedTouches = Array.from(e.changedTouches || []);
        const gesture = this.portraitModeGesture;
        const modeTouchId = gesture?.kind === 'touch' ? gesture.identifier : undefined;
        const ownedTouchIds = new Set(
          [this.joystickTouchId, this.holdTouchId, this.quickTouchId, modeTouchId].filter(
            (touchId): touchId is number => 'number' === typeof touchId,
          ),
        );
        const endedTouchIds = new Set(endedTouches.map((touch) => touch.identifier));
        const joystickEnded = void 0 !== this.joystickTouchId && endedTouchIds.has(this.joystickTouchId);
        const holdEnded = 'number' === typeof this.holdTouchId && endedTouchIds.has(this.holdTouchId);
        const quickEnded = void 0 !== this.quickTouchId && endedTouchIds.has(this.quickTouchId);
        const modeTouch = endedTouches.find((touch) => touch.identifier === modeTouchId);
        if (!joystickEnded && !holdEnded && !quickEnded && !modeTouch) return;
        if (modeTouch) this.finishPortraitModeGesture(modeTouch.clientX, modeTouch.clientY);
        if (joystickEnded) ((this.joystickTouchId = void 0), (this.landscapePositionDrag = undefined), this.finishPortraitPositionDrag(), this.stopPan());
        (quickEnded && this.finishQuickTouch(!0), holdEnded && this.finishHoldTouch());
        endedTouches.some((touch) => !ownedTouchIds.has(touch.identifier)) ? preventDefaultOnly(e) : consume(e);
      }),
      (this.onWindowTouchCancel = (e) => {
        const cancelledTouches = Array.from(e.changedTouches || []);
        const gesture = this.portraitModeGesture;
        const modeTouchId = gesture?.kind === 'touch' ? gesture.identifier : undefined;
        const ownedTouchIds = new Set(
          [this.joystickTouchId, this.holdTouchId, this.quickTouchId, modeTouchId].filter(
            (touchId): touchId is number => 'number' === typeof touchId,
          ),
        );
        if (!ownedTouchIds.size) return;
        const cancelAll = !cancelledTouches.length;
        const cancelledTouchIds = new Set(cancelledTouches.map((touch) => touch.identifier));
        const joystickCancelled =
          void 0 !== this.joystickTouchId && (cancelAll || cancelledTouchIds.has(this.joystickTouchId));
        const holdCancelled =
          'number' === typeof this.holdTouchId && (cancelAll || cancelledTouchIds.has(this.holdTouchId));
        const quickCancelled =
          void 0 !== this.quickTouchId && (cancelAll || cancelledTouchIds.has(this.quickTouchId));
        const modeCancelled = void 0 !== modeTouchId && (cancelAll || cancelledTouchIds.has(modeTouchId));
        if (!joystickCancelled && !holdCancelled && !quickCancelled && !modeCancelled) return;
        if (modeCancelled) this.cancelPortraitModeGesture();
        if (joystickCancelled) ((this.joystickTouchId = void 0), (this.landscapePositionDrag = undefined), this.finishPortraitPositionDrag(), this.stopPan());
        (quickCancelled && this.finishQuickTouch(!1), holdCancelled && this.finishHoldTouch());
        !cancelAll && cancelledTouches.some((touch) => !ownedTouchIds.has(touch.identifier))
          ? preventDefaultOnly(e)
          : consume(e);
      }),
      (this.onJoystickMouseDown = (e) => {
        if (this.inputBlocked) return;
        if ((this.portraitPositionEditing || this.landscapePositionEditing) && (void 0 !== this.joystickTouchId || this.joystickMouseDown)) {
          consume(e);
          return;
        }
        this.joystickMouseDown = true;
        if (this.landscapePositionEditing) this.beginLandscapePositionDrag(e.clientX, e.clientY);
        else if (this.portraitPositionEditing) this.beginPortraitPositionDrag(e.clientX, e.clientY);
        else this.updatePanFromClientPoint(e.clientX, e.clientY);
        consume(e);
      }),
      (this.onWindowMouseMove = (e) => {
        if (this.portraitModeGesture?.kind === 'mouse') {
          this.movePortraitModeGesture(e.clientX, e.clientY);
          consume(e);
        }
        if (!this.joystickMouseDown) return;
        if (this.landscapePositionEditing) {
          this.moveLandscapePosition(e.clientX, e.clientY);
          consume(e);
        } else if (this.portraitPositionEditing) {
          this.movePortraitPosition(e.clientX, e.clientY);
          consume(e);
        } else this.updatePanFromClientPoint(e.clientX, e.clientY);
      }),
      (this.onWindowMouseUp = (e) => {
        if (this.landscapePositionEditing && this.joystickMouseDown) consume(e);
        if (this.portraitModeGesture?.kind === 'mouse') {
          this.finishPortraitModeGesture(e.clientX, e.clientY);
          consume(e);
        }
        this.joystickMouseDown && ((this.joystickMouseDown = !1), (this.landscapePositionDrag = undefined), this.finishPortraitPositionDrag(), this.stopPan());
      }),
      (this.onWindowQuickMouseUp = (e) => {
        if (!this.quickMouseDown) return;
        var t = this.quickMouseButton || this.getButtonByKey(this.quickMouseKey),
          i = this.quickMouseKey;
        ((this.quickMouseDown = !1),
          (this.quickMouseKey = void 0),
          (this.quickMouseButton = void 0),
          i && this.triggerQuickCommand(i),
          t && this.setButtonPressedVisual(t, !1),
          consume(e));
      }),
      (this.onInputLifecycleCancel = () => {
        this.finishLandscapeAdjustment(false);
        this.setPortraitPositionEditing(false);
        this.cancelActiveInput();
      }),
      (this.onVisibilityChange = () => {
        if (document.hidden) {
          this.finishLandscapeAdjustment(false);
          this.setPortraitPositionEditing(false);
          this.cancelActiveInput();
        }
      }));
  }
  readEnabledFlag() {
    var e = this.localPrefs?.getItem?.(PREF_KEY);
    if ('0' === e) return !1;
    if ('1' === e) return !0;
    return isMobileLikeDevice();
  }
  mount(e: HTMLElement | undefined): boolean {
    if (!e || this.rootEl) return !1;
    if (((this.hostEl = e), (this.canvasEl = this.canvasMetrics?.canvas), this.canvasEl)) {
      this.previousCanvasTouchAction = this.canvasEl.style.touchAction;
      this.canvasEl.style.touchAction = 'none';
    }
    return (this.initDom(), this.bindEvents(), this.setEnabled(this.enabled, !1), !0);
  }
  initDom() {
    var e = document.createElement('div');
    ((e.className = 'ra2web-vjoy-lite'),
      (e.style.position = 'absolute'),
      (e.style.left = '0'),
      (e.style.top = '0'),
      (e.style.right = '0'),
      (e.style.bottom = '0'),
      (e.style.pointerEvents = 'none'),
      (e.style.userSelect = 'none'),
      (e.style.zIndex = '60'),
      (this.rootEl = e));
    var t = document.createElement('div');
    ((t.style.position = 'absolute'),
      (t.style.left = 'max(env(safe-area-inset-left), 67px)'),
      (t.style.bottom = 'max(env(safe-area-inset-bottom), 67px)'),
      (t.style.width = this.clusterSize + 'px'),
      (t.style.height = this.clusterSize + 'px'),
      (t.style.transformOrigin = '50% 50%'),
      (t.style.pointerEvents = 'none'),
      (t.dataset.vjoyRole = 'cluster'),
      (this.clusterEl = t),
      this.applyClusterPosition());
    var s = document.createElement('div');
    s.style.position = 'absolute';
    var a = (this.clusterSize - this.joystickPadSize) / 2;
    ((s.style.left = a + 'px'),
      (s.style.bottom = a + 'px'),
      (s.style.width = this.joystickPadSize + 'px'),
      (s.style.height = this.joystickPadSize + 'px'),
      (s.style.borderRadius = this.joystickPadSize / 2 + 'px'),
      (s.style.pointerEvents = 'auto'),
      (s.style.touchAction = 'none'),
      (s.style.zIndex = '2'),
      (s.dataset.vjoyRole = 'joystick'),
      (this.joystickTouchPad = s));
    var n = document.createElement('div'),
      o = Math.max(36, this.joystickPadSize - 24),
      l = Math.max(0, (this.joystickPadSize - o) / 2);
    ((n.style.position = 'absolute'),
      (n.style.left = l + 'px'),
      (n.style.top = l + 'px'),
      (n.style.width = o + 'px'),
      (n.style.height = o + 'px'),
      (n.style.borderRadius = o / 2 + 'px'),
      (n.style.background = 'rgba(176, 24, 24, 0.52)'),
      (n.style.border = '2px solid rgba(196, 40, 40, 0.78)'),
      (n.style.boxSizing = 'border-box'),
      (n.style.pointerEvents = 'none'),
      s.appendChild(n));
    var c = document.createElement('div');
    ((c.style.position = 'absolute'),
      (c.style.left = '50%'),
      (c.style.top = '50%'),
      (c.style.width = '24px'),
      (c.style.height = '24px'),
      (c.style.borderRadius = '12px'),
      (c.style.transform = 'translate(-50%, -50%)'),
      (c.style.background = 'rgba(212, 160, 32, 0.94)'),
      (c.style.border = '1px solid rgba(196, 148, 40, 0.90)'),
      (c.style.boxSizing = 'border-box'),
      (c.style.pointerEvents = 'none'),
      (this.knobEl = c),
      s.appendChild(c),
      t.appendChild(s),
      (this.buttons = []),
      this.buttonsByKey?.clear?.());
    (this.buttonDefs || []).forEach((e: VirtualJoystickButtonDefinition) => {
      var i = this.getButtonPosition(e),
        r = this.createButton(e.label, i.left, i.bottom, e.key, e.hold, e.size);
      (this.buttons.push(r), this.buttonsByKey?.set(e.key, r), t.appendChild(r.el));
    });
    const dragSurface = document.createElement('div');
    dragSurface.dataset.vjoyRole = 'landscape-adjustment';
    dragSurface.hidden = true;
    dragSurface.setAttribute('aria-label', '拖动整个摇杆操作区');
    Object.assign(dragSurface.style, {
      position: 'absolute', zIndex: '5', pointerEvents: 'auto', touchAction: 'none', cursor: 'move',
      border: '2px dashed #e4c47a', boxSizing: 'border-box', background: 'rgba(228,196,122,.08)',
    });
    this.landscapeDragSurface = dragSurface;
    t.appendChild(dragSurface);
    const indicator = document.createElement('div');
    indicator.dataset.vjoyRole = 'mode-indicator';
    indicator.hidden = true;
    indicator.setAttribute('role', 'status');
    indicator.setAttribute('aria-live', 'polite');
    indicator.setAttribute('aria-atomic', 'true');
    Object.assign(indicator.style, {
      position: 'absolute', transform: 'translateX(-50%)', pointerEvents: 'none',
      color: '#ffe040', background: 'rgba(0, 0, 0, 0.68)', border: '1px solid rgba(255, 224, 64, 0.65)',
      borderRadius: '5px', padding: '8px 12px', font: '700 22px/1.3 sans-serif',
      textShadow: '0 2px 3px #000', whiteSpace: 'nowrap', boxSizing: 'border-box', zIndex: '60',
    });
    this.portraitModeIndicator = indicator;
    // Keep the non-interactive prompt above radar while movable controls stay below the HUD.
    (e.appendChild(t), this.hostEl!.appendChild(e), this.hostEl!.appendChild(indicator), this.applyDisplayMode());
  }
  buildButtonDefs(): VirtualJoystickButtonDefinition[] {
    var e = Math.PI / 180,
      t = this.buttonInnerOrbit,
      i = this.buttonOuterOrbit,
      s = Math.max(-1, Math.min(1, Math.cos(67.5 * e) * (t / Math.max(1, i)))),
      a = Math.acos(s),
      n = Math.PI - a,
      o = 20 * e;
    return [
      { key: 'home', label: '家', hold: !1, angle: 67.5 * e, radius: t, command: r.KeyCommandType.CenterBase },
      { key: 'type', label: '同', hold: !1, angle: 112.5 * e, radius: t, command: r.KeyCommandType.TypeSelect },
      { key: 'combat', label: '战', hold: !1, angle: a, radius: i, yOffset: 24, command: r.KeyCommandType.CombatantSelect },
      {
        key: 'event',
        label: '事',
        hold: !1,
        angle: n,
        radius: i,
        yOffset: 24,
        command: r.KeyCommandType.CenterOnRadarEvent,
      },
      { key: 'scatter', label: '散', hold: !1, angle: -112.5 * e, radius: t, command: r.KeyCommandType.ScatterObject },
      { key: 'deploy', label: '署', hold: !1, angle: -67.5 * e, radius: t, command: r.KeyCommandType.DeployObject },
      { key: 'next', label: '下', hold: !1, angle: -n, radius: i, yOffset: -24, command: r.KeyCommandType.NextObject },
      { key: 'stop', label: '停', hold: !1, angle: -a, radius: i, yOffset: -24, command: r.KeyCommandType.StopObject },
      { key: 'attack_move', label: '攻', hold: !0, angle: 157.5 * e, radius: t },
      { key: 'force_attack', label: '强', hold: !0, angle: 202.5 * e, radius: t },
      { key: 'cancel', label: '消', hold: !0, angle: o, radius: i, size: this.holdButtonSize },
      { key: 'view', label: '视', hold: !1, angle: -o, radius: i, command: r.KeyCommandType.TogglePersistentTags },
    ];
  }
  createButton(e: string, t: number, i: number, r: LandscapeJoystickShortcutKey, s: boolean, a: number | undefined): VirtualJoystickButton {
    var n = 'number' == typeof a && a > 0 ? a : this.buttonBaseSize,
      o = document.createElement('div');
    return (
      (o.style.position = 'absolute'),
      (o.style.left = t + 'px'),
      (o.style.bottom = i + 'px'),
      (o.style.width = n + 'px'),
      (o.style.height = n + 'px'),
      (o.style.borderRadius = Math.round(n / 2) + 'px'),
      (o.style.pointerEvents = 'auto'),
      (o.style.touchAction = 'none'),
      (o.style.display = 'flex'),
      (o.style.alignItems = 'center'),
      (o.style.justifyContent = 'center'),
      (o.style.background = s ? 'rgba(40, 72, 196, 0.55)' : 'rgba(176, 24, 24, 0.52)'),
      (o.style.border = s ? '2px solid rgba(72, 112, 220, 0.80)' : '2px solid rgba(196, 40, 40, 0.78)'),
      (o.style.boxSizing = 'border-box'),
      (o.style.color = 'rgba(255, 232, 48, 1)'),
      (o.style.font = '700 22px/1 sans-serif'),
      (o.style.letterSpacing = '1px'),
      ((o.style as CSSStyleDeclaration & { webkitTapHighlightColor: string }).webkitTapHighlightColor = 'transparent'),
      (o.style.zIndex = '3'),
      (o.dataset.vjoyKey = r),
      (o.dataset.vjoyHold = s ? '1' : '0'),
      (o.dataset.vjoyRole = 'surrounding-button'),
      (o.textContent = e),
      { key: r, hold: s, size: n, el: o }
    );
  }
  getButtonPosition(e: VirtualJoystickButtonDefinition | undefined): { bottom: number; left: number } {
    var t = this.clusterSize / 2,
      i = 'number' == typeof e?.size ? e.size : this.buttonBaseSize,
      r = 'number' == typeof e?.radius ? e.radius : this.buttonInnerOrbit,
      s = Math.cos(e?.angle || 0),
      a = Math.sin(e?.angle || 0),
      n = 'number' == typeof e?.xOffset ? e.xOffset : 0,
      o = 'number' == typeof e?.yOffset ? e.yOffset : 0;
    return { left: t + s * r + n - i / 2, bottom: t + a * r + o - i / 2 };
  }
  getButtonByKey(e: string | undefined): VirtualJoystickButton | undefined {
    return this.buttonsByKey?.get(e as string);
  }
  getClusterChildBottomOverflow(): number {
    return Math.max(
      0,
      ...(this.buttonDefs || []).map((definition) =>
        Math.max(0, -this.getButtonPosition(definition).bottom),
      ),
    );
  }
  get effectiveDisplayMode(): MobileJoystickDisplayMode {
    return this.mobileHudLayout?.presentation === 'portrait' ? 'joystick-only' : this.displayMode;
  }
  get inputBlocked(): boolean {
    return this.menuOpen || this.hudOverlayOpen;
  }
  setMobileHudLayout(e: MobileHudLayout | undefined): void {
    if (e?.presentation !== 'classic') this.finishLandscapeAdjustment(false);
    if (e?.presentation !== 'portrait' && this.holdTouchId === 'portrait-mode') this.cancelActiveInput();
    if (e?.presentation !== 'portrait') this.setPortraitPositionEditing(false);
    if (e?.presentation === 'portrait' && !this.portraitPositionLoaded) {
      const value = this.localPrefs?.getItem?.(VJOY_PORTRAIT_POSITION_PREF_KEY);
      if (value != null) {
        const coordinates = value.split(',');
        const x = Number(coordinates[0]);
        const y = Number(coordinates[1]);
        if (coordinates.length !== 2 || coordinates.some((coordinate) => !coordinate.trim()) ||
          !Number.isFinite(x) || !Number.isFinite(y) || x < 0 || x > 1 || y < 0 || y > 1)
          throw new Error('Invalid saved portrait joystick position');
        this.portraitPosition = { x, y };
      }
      this.portraitPositionLoaded = true;
    }
    if (e?.presentation === 'classic' && !this.landscapeShortcutsLoaded) {
      this.landscapeShortcuts = readLandscapeJoystickShortcuts({ getItem: (key) => this.localPrefs?.getItem?.(key) ?? null });
      this.landscapeShortcutsLoaded = true;
    }
    if (e?.presentation === 'classic') this.loadLandscapeAdjustment();
    ((this.mobileHudLayout = e), this.applyDisplayMode(), this.applyClusterPosition());
  }
  setDisplayMode(e: MobileJoystickDisplayMode, persist = !0): void {
    const nextMode = normalizeMobileJoystickDisplayMode(e);
    if (nextMode === this.displayMode) {
      (persist && writeMobileJoystickDisplayMode(nextMode, this.localPrefs), this.applyDisplayMode());
      if (this.mobileHudLayout?.presentation === 'classic') this.applyClusterPosition();
      return;
    }
    if (this.mobileHudLayout?.presentation === 'classic') this.cancelActiveInput();
    ('joystick-only' === nextMode && this.clearSurroundingInput(),
      (this.displayMode = nextMode),
      persist && writeMobileJoystickDisplayMode(nextMode, this.localPrefs),
      this.applyDisplayMode());
    if (this.mobileHudLayout?.presentation === 'classic') this.applyClusterPosition();
  }
  setLandscapeShortcuts(keys: readonly LandscapeJoystickShortcutKey[]): void {
    if (keys.length > this.buttonDefs!.length || new Set(keys).size !== keys.length ||
      keys.some((key) => !this.buttonDefs!.some((definition) => definition.key === key)))
      throw new Error('Invalid landscape joystick shortcuts');
    this.landscapeShortcutsLoaded = true;
    if (keys.length === this.landscapeShortcuts.length && keys.every((key, index) => key === this.landscapeShortcuts[index])) return;
    if (this.mobileHudLayout?.presentation === 'classic') this.cancelActiveInput();
    this.landscapeShortcuts = [...keys];
    if (this.mobileHudLayout?.presentation === 'classic') {
      this.applyDisplayMode();
      this.applyClusterPosition();
    }
  }
  applyDisplayMode(): void {
    const portrait = this.mobileHudLayout?.presentation === 'portrait';
    // A moved joystick must stay below portrait build and radar controls.
    if (this.rootEl) this.rootEl.style.zIndex = portrait ? '54' : '60';
    const showSurroundings = 'full' === this.effectiveDisplayMode;
    if (this.clusterEl) {
      ((this.clusterEl.dataset.vjoyDisplayMode = this.effectiveDisplayMode),
        (this.clusterEl.dataset.vjoyRole = 'cluster'));
      // Composite the pad, knob, borders and mode buttons together so every
      // layer reveals the battlefield without changing their touch geometry.
      this.clusterEl.style.opacity = portrait ? '0.62' : '';
    }
    (this.buttons || []).forEach((button) => {
      const show = portrait ? isPortraitHoldKey(button.key) : showSurroundings &&
        (this.mobileHudLayout?.presentation !== 'classic' || this.landscapeShortcuts.includes(button.key));
      ((button.el.style.display = show ? 'flex' : 'none'),
        (button.el.style.pointerEvents = show ? 'auto' : 'none'));
      this.applyButtonPresentation(button);
    });
    this.updatePortraitModeIndicator();
  }
  applyButtonPresentation(button: VirtualJoystickButton): void {
    const definition = this.buttonDefs!.find((entry) => entry.key === button.key)!;
    const key = button.key;
    if (this.mobileHudLayout?.presentation === 'portrait' && isPortraitHoldKey(key)) {
      const geometry = this.getPortraitHoldGeometry();
      button.el.dataset.vjoyPortraitHold = '1';
      button.el.dataset.vjoyPortraitMode = '1';
      button.el.textContent = portraitHoldLabels[key];
      button.el.style.left = `${geometry.left}px`;
      button.el.style.bottom = `${geometry.bottom + portraitHoldRows[key] * portraitHoldGap}px`;
      button.el.style.width = `${geometry.width}px`;
      button.el.style.height = `${portraitHoldHeight}px`;
      button.el.style.borderRadius = '5px';
      button.el.style.font = `700 ${geometry.width < 60 ? 10 : 11}px/15px sans-serif`;
      button.el.style.letterSpacing = '0';
      button.el.style.whiteSpace = 'pre-line';
      button.el.style.textAlign = 'center';
      button.el.setAttribute('role', 'button');
      button.el.setAttribute('tabindex', '0');
      button.el.setAttribute('aria-label', `${portraitHoldLabels[key]}模式，点击切换`);
      this.setButtonPressedVisual(button, this.holdMode === button.key);
      return;
    }
    const slotIndex = this.mobileHudLayout?.presentation === 'classic' ? this.landscapeShortcuts.indexOf(key) : -1;
    const slot = slotIndex >= 0 ? this.buttonDefs![slotIndex] : definition;
    // A configured key takes both the position and size of its fixed slot.
    // In particular the 77px cancel key cannot overlap a 55px destination.
    const position = this.getButtonPosition(slot);
    const size = slot.size ?? this.buttonBaseSize;
    delete button.el.dataset.vjoyPortraitHold;
    delete button.el.dataset.vjoyPortraitMode;
    button.el.textContent = definition.label;
    button.el.style.left = `${position.left}px`;
    button.el.style.bottom = `${position.bottom}px`;
    button.el.style.width = `${size}px`;
    button.el.style.height = `${size}px`;
    button.el.style.borderRadius = `${Math.round(size / 2)}px`;
    button.el.style.font = '700 22px/1 sans-serif';
    button.el.style.letterSpacing = '1px';
    button.el.style.whiteSpace = '';
    button.el.style.textAlign = '';
    button.el.style.color = 'rgba(255, 232, 48, 1)';
    button.el.removeAttribute('role');
    button.el.removeAttribute('aria-label');
    button.el.removeAttribute('tabindex');
    this.setButtonPressedVisual(button, this.holdMode === button.key);
  }
  getHostCssScale(): Point2 {
    // The mobile stage scales its descendants. A zero-size UI container only
    // translates, so use its nearest sized ancestor to measure that scale.
    for (let host = this.hostEl; host; host = host.parentElement ?? undefined) {
      const rect = host.getBoundingClientRect?.();
      if (!rect || host.offsetWidth <= 0 || host.offsetHeight <= 0) continue;
      const x = rect.width / host.offsetWidth;
      const y = rect.height / host.offsetHeight;
      if (Number.isFinite(x) && Number.isFinite(y) && x > 0 && y > 0) return { x, y };
    }
    return { x: 1, y: 1 };
  }
  getCssScale(): Point2 {
    var e = this.canvasMetrics;
    const hostScale = this.getHostCssScale();
    // Canvas metrics are logical/client; styles need logical/host-local.
    return {
      x: (e?.scaleX || 1) * hostScale.x,
      y: (e?.scaleY || 1) * hostScale.y,
    };
  }
  getCanvasOffsetWithinHost(): Point2 {
    var e = this.hostEl?.getBoundingClientRect?.(),
      t = this.canvasEl?.getBoundingClientRect?.();
    if (!e || !t) return { x: 0, y: 0 };
    const hostScale = this.getHostCssScale();
    return {
      x: (t.left - e.left) / hostScale.x,
      y: (t.top - e.top) / hostScale.y,
    };
  }
  getPortraitPositionEditing(): boolean {
    return this.portraitPositionEditing;
  }
  setPortraitPositionEditing(editing: boolean): void {
    if (editing && (this.mobileHudLayout?.presentation !== 'portrait' || this.inputBlocked || !this.enabled)) return;
    if (editing === this.portraitPositionEditing) return;
    this.cancelActiveInput();
    this.portraitPositionEditing = editing;
    if (this.rootEl) this.rootEl.dataset.vjoyPositionEditing = String(editing);
    if (this.joystickTouchPad) {
      this.joystickTouchPad.style.cursor = editing ? 'move' : '';
      this.joystickTouchPad.style.outline = editing ? '2px dashed #e4c47a' : '';
      this.joystickTouchPad.style.outlineOffset = editing ? '3px' : '';
      this.joystickTouchPad.setAttribute('aria-label', editing ? '拖动摇杆区域以移动位置' : '移动战场视角');
    }
  }
  private getPortraitHoldGeometry(): PortraitHoldGeometry {
    if (!this.canvasMetrics) throw new Error('Portrait hold controls require canvas metrics');
    const cssWidth = this.canvasMetrics.width / this.getCssScale().x;
    const width = clamp(cssWidth - 278, 44, 70);
    const narrow = cssWidth < 390;
    const left = narrow ? (this.joystickPadSize - width) / 2 : 110;
    const bottom = narrow ? this.joystickPadSize + 4 : -10;
    return {
      width,
      left,
      bottom,
      controlTop: this.joystickPadSize - bottom -
        Math.max(...Object.values(portraitHoldRows)) * portraitHoldGap - portraitHoldHeight,
      controlBottom: this.joystickPadSize - bottom,
    };
  }
  private getPortraitPositionRange(): PortraitPositionRange {
    const bounds = this.mobileHudLayout?.joystickBounds;
    if (!bounds || !this.canvasMetrics) throw new Error('Portrait joystick requires movement bounds and canvas metrics');
    const scale = this.getCssScale();
    const geometry = this.getPortraitHoldGeometry();
    const range = {
      minX: bounds.x / scale.x,
      minY: bounds.y / scale.y - Math.min(0, geometry.controlTop),
      maxX: (bounds.x + bounds.width) / scale.x - Math.max(this.joystickPadSize, geometry.left + geometry.width),
      maxY: (bounds.y + bounds.height) / scale.y - Math.max(this.joystickPadSize, geometry.controlBottom),
    };
    if (Object.values(range).some((coordinate) => !Number.isFinite(coordinate)) ||
      range.maxX < range.minX || range.maxY < range.minY)
      throw new Error('Portrait battlefield cannot contain the joystick controls');
    return range;
  }
  private getPortraitPositionInCanvas(): Point2 {
    const range = this.getPortraitPositionRange();
    if (this.portraitPosition) {
      return {
        x: range.minX + this.portraitPosition.x * (range.maxX - range.minX),
        y: range.minY + this.portraitPosition.y * (range.maxY - range.minY),
      };
    }
    const panel = this.mobileHudLayout?.joystickPanel;
    if (!panel) throw new Error('Portrait joystick requires its initial panel position');
    const scale = this.getCssScale();
    return {
      x: clamp(panel.x / scale.x, range.minX, range.maxX),
      y: clamp(panel.y / scale.y, range.minY, range.maxY),
    };
  }
  private beginPortraitPositionDrag(clientX: number, clientY: number): void {
    if (!this.joystickTouchPad) throw new Error('Cannot move an unmounted portrait joystick');
    const rect = this.joystickTouchPad.getBoundingClientRect();
    const scale = this.getHostCssScale();
    this.portraitPositionDrag = { offsetX: (clientX - rect.left) / scale.x, offsetY: (clientY - rect.top) / scale.y };
  }
  private movePortraitPosition(clientX: number, clientY: number): void {
    if (!this.portraitPositionDrag) return;
    if (!this.canvasEl) throw new Error('Cannot move a portrait joystick without a canvas');
    const rect = this.canvasEl.getBoundingClientRect();
    const range = this.getPortraitPositionRange();
    const scale = this.getHostCssScale();
    const x = clamp((clientX - rect.left) / scale.x - this.portraitPositionDrag.offsetX, range.minX, range.maxX);
    const y = clamp((clientY - rect.top) / scale.y - this.portraitPositionDrag.offsetY, range.minY, range.maxY);
    this.portraitPosition = {
      x: range.maxX === range.minX ? 0 : (x - range.minX) / (range.maxX - range.minX),
      y: range.maxY === range.minY ? 0 : (y - range.minY) / (range.maxY - range.minY),
    };
    this.applyClusterPosition();
  }
  private finishPortraitPositionDrag(): void {
    if (!this.portraitPositionDrag) return;
    this.portraitPositionDrag = undefined;
    if (this.portraitPosition)
      this.localPrefs?.setItem?.(VJOY_PORTRAIT_POSITION_PREF_KEY, `${this.portraitPosition.x},${this.portraitPosition.y}`);
  }
  private updatePortraitModeIndicator(): void {
    const indicator = this.portraitModeIndicator;
    if (!indicator) return;
    const mode = this.holdMode;
    if (this.mobileHudLayout?.presentation === 'portrait' && this.holdTouchId === 'portrait-mode' &&
      mode !== undefined && isPortraitHoldKey(mode)) {
      indicator.textContent = `${portraitHoldLabels[mode]}模式`;
      indicator.hidden = false;
    } else {
      indicator.hidden = true;
      indicator.textContent = '';
    }
  }
  private movePortraitModeGesture(clientX: number, clientY: number): void {
    const gesture = this.portraitModeGesture;
    if (!gesture) return;
    if (Math.hypot(clientX - gesture.startX, clientY - gesture.startY) >= 8 ||
      !this.isPointInButtonRing(gesture.button, clientX, clientY)) gesture.cancelled = true;
    this.setButtonPressedVisual(gesture.button, !gesture.cancelled || this.holdMode === gesture.key);
  }
  private finishPortraitModeGesture(clientX: number, clientY: number): void {
    const gesture = this.portraitModeGesture;
    if (!gesture) return;
    this.movePortraitModeGesture(clientX, clientY);
    this.portraitModeGesture = undefined;
    if (!gesture.cancelled && !this.inputBlocked) this.setPortraitTargetMode(gesture.key);
    else this.setButtonPressedVisual(gesture.button, this.holdMode === gesture.key);
  }
  private cancelPortraitModeGesture(): void {
    const gesture = this.portraitModeGesture;
    this.portraitModeGesture = undefined;
    if (gesture) this.setButtonPressedVisual(gesture.button, this.holdMode === gesture.key);
  }
  private loadLandscapeAdjustment(): void {
    if (this.landscapeAdjustmentLoaded) return;
    this.landscapeAdjustmentLoaded = true;
    try {
      const saved = this.localPrefs?.getItem?.(VJOY_LANDSCAPE_ADJUSTMENT_PREF_KEY);
      if (!saved) return;
      const value = JSON.parse(saved) as LandscapeAdjustment;
      if ([value.x, value.y, value.size].every((entry) => typeof entry === 'number' && Number.isFinite(entry)) &&
        value.x >= 0 && value.x <= 1 && value.y >= 0 && value.y <= 1 && value.size >= 0.6 && value.size <= 1.5)
        this.landscapeAdjustment = { x: value.x, y: value.y, size: value.size };
    } catch (_error) {
      // A damaged local preference must not prevent entering a battle.
    }
  }
  beginLandscapeAdjustment(): boolean {
    if (this.landscapePositionEditing) return true;
    if (this.mobileHudLayout?.presentation !== 'classic' || this.inputBlocked || !this.enabled) return false;
    this.loadLandscapeAdjustment();
    this.cancelActiveInput();
    this.landscapeAdjustmentSnapshot = { ...this.landscapeAdjustment };
    this.landscapePositionEditing = true;
    this.applyClusterPosition();
    return true;
  }
  getLandscapePositionEditing(): boolean {
    return this.landscapePositionEditing;
  }
  getLandscapeAdjustmentSize(): number {
    this.loadLandscapeAdjustment();
    return this.landscapeAdjustment.size;
  }
  setLandscapeAdjustmentSize(size: number): void {
    if (!Number.isFinite(size) || size < 0.6 || size > 1.5)
      throw new Error('Landscape joystick size must be between 0.6 and 1.5');
    if (!this.landscapePositionEditing) return;
    this.cancelActiveInput();
    this.landscapeAdjustment = { ...this.landscapeAdjustment, size };
    this.applyClusterPosition();
  }
  resetLandscapeAdjustment(): void {
    if (!this.landscapePositionEditing) return;
    this.cancelActiveInput();
    this.landscapeAdjustment = { x: 0, y: 1, size: 1 };
    this.applyClusterPosition();
  }
  finishLandscapeAdjustment(save: boolean): void {
    if (!this.landscapePositionEditing) return;
    if (save) {
      try {
        this.localPrefs?.setItem?.(VJOY_LANDSCAPE_ADJUSTMENT_PREF_KEY, JSON.stringify(this.landscapeAdjustment));
      } catch (_error) {
        if (this.landscapeAdjustmentSnapshot) this.landscapeAdjustment = { ...this.landscapeAdjustmentSnapshot };
      }
    }
    else if (this.landscapeAdjustmentSnapshot) this.landscapeAdjustment = { ...this.landscapeAdjustmentSnapshot };
    this.landscapePositionEditing = false;
    this.landscapeAdjustmentSnapshot = undefined;
    this.cancelActiveInput();
    this.applyClusterPosition();
  }
  private beginLandscapePositionDrag(clientX: number, clientY: number): void {
    const rect = this.landscapeDragSurface?.getBoundingClientRect();
    if (!rect) return;
    const scale = this.getHostCssScale();
    this.landscapePositionDrag = { offsetX: (clientX - rect.left) / scale.x, offsetY: (clientY - rect.top) / scale.y };
  }
  private moveLandscapePosition(clientX: number, clientY: number): void {
    if (!this.landscapePositionDrag || this.mobileHudLayout?.presentation !== 'classic') return;
    const canvas = this.canvasEl?.getBoundingClientRect();
    if (!canvas) return;
    const placement = this.getClassicPlacement(this.mobileHudLayout);
    const width = placement.visible.width * placement.scale;
    const height = placement.visible.height * placement.scale;
    const rangeX = Math.max(0, placement.right - placement.left - width);
    const rangeY = Math.max(0, placement.bottom - placement.top - height);
    const scale = this.getHostCssScale();
    this.landscapeAdjustment = {
      ...this.landscapeAdjustment,
      x: rangeX ? clamp(((clientX - canvas.left) / scale.x - this.landscapePositionDrag.offsetX - placement.left) / rangeX, 0, 1) : 0,
      y: rangeY ? clamp(((clientY - canvas.top) / scale.y - this.landscapePositionDrag.offsetY - placement.top) / rangeY, 0, 1) : 1,
    };
    this.applyClusterPosition();
  }
  private getClassicVisibleBounds(includeSurroundings = this.effectiveDisplayMode === 'full'): MobileHudPanel {
    const padInset = (this.clusterSize - this.joystickPadSize) / 2;
    let left = padInset, top = padInset, right = padInset + this.joystickPadSize, bottom = right;
    if (includeSurroundings) {
      for (let index = 0; index < this.landscapeShortcuts.length; index++) {
        const slot = this.buttonDefs![index];
        const position = this.getButtonPosition(slot);
        const size = slot.size ?? this.buttonBaseSize;
        const slotTop = this.clusterSize - position.bottom - size;
        left = Math.min(left, position.left);
        top = Math.min(top, slotTop);
        right = Math.max(right, position.left + size);
        bottom = Math.max(bottom, slotTop + size);
      }
    }
    return { x: left, y: top, width: right - left, height: bottom - top };
  }
  private getClassicPlacement(layout: MobileHudLayout & { presentation: 'classic' }): LandscapePlacement {
    const scale = this.getCssScale();
    const region = layout.joystickBounds;
    // HUD controls dock to the screen layout. The world viewport can be shorter
    // or narrower on small maps and must not pull the controls away from the bar.
    const left = region.x / scale.x + 4;
    const top = region.y / scale.y + 4;
    const right = (region.x + region.width) / scale.x - 4;
    const bottom = layout.shortcutBarMode === 'bottom' && layout.quickPanel
      ? Math.min((region.y + region.height) / scale.y, layout.quickPanel.y / scale.y - 4)
      : (region.y + region.height) / scale.y;
    if (![left, top, right, bottom].every(Number.isFinite) || right <= left || bottom <= top)
      throw new Error('Classic joystick control region must have positive finite dimensions');
    const visible = this.getClassicVisibleBounds();
    const fitScale = Math.min(this.landscapeAdjustment.size, (right - left) / visible.width, (bottom - top) / visible.height);
    return { left, top, right, bottom, visible, scale: fitScale };
  }
  private applyClassicClusterPosition(layout: MobileHudLayout & { presentation: 'classic' }): void {
    const offset = this.getCanvasOffsetWithinHost();
    const { left, top, right, bottom, visible, scale: fitScale } = this.getClassicPlacement(layout);
    const center = this.clusterSize / 2;
    const childLeft = center + (visible.x - center) * fitScale;
    const childTop = center + (visible.y - center) * fitScale;
    const originLeft = left - childLeft + this.landscapeAdjustment.x * Math.max(0, right - left - visible.width * fitScale);
    const originTop = top - childTop + this.landscapeAdjustment.y * Math.max(0, bottom - top - visible.height * fitScale);
    this.clusterEl!.style.left = `${offset.x + originLeft}px`;
    this.clusterEl!.style.top = `${offset.y + originTop}px`;
    this.clusterEl!.style.bottom = '';
    this.clusterEl!.style.transform = fitScale !== 1 ? `scale(${fitScale})` : '';
    this.clusterEl!.dataset.vjoyScale = String(fitScale);
    if (this.rootEl) this.rootEl.dataset.vjoyLandscapeEditing = String(this.landscapePositionEditing);
    if (this.landscapeDragSurface) {
      this.landscapeDragSurface.hidden = !this.landscapePositionEditing;
      Object.assign(this.landscapeDragSurface.style, {
        left: `${visible.x}px`, top: `${visible.y}px`, width: `${visible.width}px`, height: `${visible.height}px`,
      });
    }
  }
  applyClusterPosition(): void {
    if (!this.clusterEl) return;
    const layout = this.mobileHudLayout;
    var e = layout?.joystickPanel || layout?.quickPanel,
      t = this.getCssScale(),
      i = this.getCanvasOffsetWithinHost(),
      r = this.defaultClusterInset,
      s = this.defaultClusterInset,
      clusterScale = 1;
    const portrait = layout?.presentation === 'portrait';
    if (this.landscapeDragSurface && portrait) this.landscapeDragSurface.hidden = true;
    if (this.rootEl) this.rootEl.dataset.portrait = String(portrait);
    const extent = portrait ? this.joystickPadSize : this.clusterSize;
    this.clusterEl.style.width = `${extent}px`;
    this.clusterEl.style.height = `${extent}px`;
    if (this.joystickTouchPad) {
      const inset = portrait ? 0 : (this.clusterSize - this.joystickPadSize) / 2;
      this.joystickTouchPad.style.left = `${inset}px`;
      this.joystickTouchPad.style.bottom = `${inset}px`;
    }
    if (portrait && e && this.canvasMetrics) {
      const position = this.getPortraitPositionInCanvas();
      this.clusterEl.style.left = `${i.x + position.x}px`;
      this.clusterEl.style.top = `${i.y + position.y}px`;
      this.clusterEl.style.bottom = '';
      this.clusterEl.style.transform = '';
      this.clusterEl.dataset.vjoyScale = '1';
      if (this.portraitModeIndicator) {
        const bounds = layout.joystickBounds;
        this.portraitModeIndicator.style.left = `${i.x + (bounds.x + bounds.width / 2) / t.x}px`;
        this.portraitModeIndicator.style.top = `${i.y + bounds.y / t.y + Math.min(96, bounds.height / t.y * 0.18)}px`;
      }
      return;
    }
    if (layout?.presentation === 'classic') {
      this.applyClassicClusterPosition(layout);
      return;
    }
    this.clusterEl.style.top = '';
    if (e) {
      var a = e.width / t.x,
        n = e.x / t.x,
        o = e.height / t.y,
        l = e.y / t.y,
        c = this.canvasMetrics?.height ? this.canvasMetrics.height / t.y : void 0;
      r = i.x + n + Math.max(8, Math.floor((a - this.clusterSize) / 2));
      const worldViewport = this.getWorldInteraction?.()?.worldScene?.viewport;
      if (worldViewport?.width) {
        const worldLeft = i.x + worldViewport.x / t.x;
        const worldWidth = worldViewport.width / t.x;
        const panelLeft = i.x + e.x / t.x;
        const panelWidth = e.width / t.x;
        const fitLeft = Math.max(worldLeft, panelLeft);
        const fitRight = Math.min(worldLeft + worldWidth, panelLeft + panelWidth);
        const fitWidth = Math.max(1, fitRight - fitLeft);
        const fitCenter = fitLeft + fitWidth / 2;
        clusterScale = clamp(fitWidth / this.clusterSize, 0.01, 1);
        if (clusterScale < 1) r = fitCenter - this.clusterSize / 2;
        else {
          r = clamp(r, fitLeft, fitRight - this.clusterSize);
          if ('side' === this.mobileHudLayout?.shortcutBarMode)
            r = Math.min(r, fitCenter - this.clusterSize / 2);
        }
      } else if ('side' === this.mobileHudLayout?.shortcutBarMode) {
        const canvasCssWidth = this.canvasMetrics?.width ? this.canvasMetrics.width / t.x : void 0;
        if (void 0 !== canvasCssWidth)
          r = Math.min(r, i.x + Math.max(1, canvasCssWidth / 2 - 1) - this.clusterSize / 2);
      }
      const bottomInset = this.mobileHudLayout?.shortcutBarMode
        ? Math.max(8, Math.ceil(this.getClusterChildBottomOverflow() * clusterScale) + 1)
        : 8;
      s =
        void 0 !== c
          ? Math.max(bottomInset, Math.floor(c - l - o + bottomInset + i.y))
          : bottomInset;
    }
    ((this.clusterEl.style.left =
        clusterScale < 1
          ? `${Math.round(r)}px`
          : `max(env(safe-area-inset-left), ${Math.max(0, Math.round(r))}px)`),
      (this.clusterEl.style.bottom = `max(env(safe-area-inset-bottom), ${Math.max(0, Math.round(s))}px)`),
      (this.clusterEl.style.transform = clusterScale < 1 ? `scale(${clusterScale})` : ''),
      (this.clusterEl.dataset.vjoyScale = String(clusterScale)));
  }
  getHoldButtons(): VirtualJoystickButton[] {
    return (this.buttons || []).filter((e) => e.hold);
  }
  bindEvents() {
    var e = this.canvasEl;
    if (this.battleControlApi) {
      this.disposers.push(this.battleControlApi.onInteractionModeEnter(() => {
        if (this.mobileHudLayout?.presentation === 'portrait') this.clearSurroundingInput();
      }));
    }
    this.onHostTouchStartCapture = (e) => {
      if (this.landscapePositionEditing) return;
      if (this.inputBlocked || 'joystick-only' === this.effectiveDisplayMode) return;
      var t = e.changedTouches?.[0];
      if (!t) return;
      const point = this.pointFromTouch(t);
      if (point && this.isBlockedClassicHudPoint(point)) return;
      var i = this.getHoldButtons().filter((e) => e.el.style.display !== 'none' && 'ring_track' !== e.el?.dataset?.vjoyKind);
      if (!i.length) return;
      var r = i.filter((e) => this.isPointInButtonRing(e, t!.clientX, t!.clientY));
      if (!r.length) return;
      var s = r.find((e) => 'force_attack' === e.key) || r[0],
        a = e.target,
        n = a === s.el || s.el.contains(a);
      n || (this.setHoldMode(s.key, t!.identifier), consume(e));
    };
    this.disposers.push(listen(this.hostEl!, 'touchstart', this.onHostTouchStartCapture, { capture: !0, passive: !1 }));
    e &&
      (this.disposers.push(listen(e, 'touchstart', this.onCanvasTouchStartCapture, { capture: !0, passive: !1 })),
      this.disposers.push(listen(e, 'mousedown', this.onCanvasMouseDownCapture, { capture: !0 })));
    (this.disposers.push(listen(this.joystickTouchPad!, 'touchstart', this.onJoystickTouchStart, { passive: !1 })),
      this.disposers.push(listen(window, 'touchmove', this.onWindowTouchMove, { capture: !0, passive: !1 })),
      this.disposers.push(listen(window, 'touchend', this.onWindowTouchEnd, { capture: !0, passive: !1 })),
      this.disposers.push(listen(window, 'touchcancel', this.onWindowTouchCancel, { capture: !0, passive: !1 })),
      this.disposers.push(listen(window, 'blur', this.onInputLifecycleCancel)),
      this.disposers.push(listen(window, 'pagehide', this.onInputLifecycleCancel)),
      this.disposers.push(listen(document, 'visibilitychange', this.onVisibilityChange)),
      this.disposers.push(listen(this.joystickTouchPad!, 'mousedown', this.onJoystickMouseDown)),
      this.landscapeDragSurface && this.disposers.push(listen(this.landscapeDragSurface, 'touchstart', this.onJoystickTouchStart, { passive: false })),
      this.landscapeDragSurface && this.disposers.push(listen(this.landscapeDragSurface, 'mousedown', this.onJoystickMouseDown)),
      this.disposers.push(listen(window, 'mousemove', this.onWindowMouseMove)),
      this.disposers.push(listen(window, 'mouseup', this.onWindowMouseUp, { capture: true })),
      this.disposers.push(listen(window, 'mouseup', this.onWindowQuickMouseUp)),
      this.disposers.push(listen<KeyboardEvent>(window, 'keydown', (event) => {
        if (!this.landscapePositionEditing) return;
        if (event.key === 'Escape') {
          this.finishLandscapeAdjustment(false);
          consume(event);
        } else if (event.target instanceof Element && event.target.closest('button,input,select,textarea')) {
          // Keep native slider/button keyboard defaults while preventing battle hotkeys.
          event.stopPropagation();
          event.stopImmediatePropagation();
        } else {
          consume(event);
        }
      }, { capture: true })),
      (this.buttons || []).forEach((e) => this.bindButtonEvents(e)));
  }
  bindButtonEvents(e: VirtualJoystickButton): void {
    var t = e.el.dataset.vjoyKey,
      i = '1' === e.el.dataset.vjoyHold,
      r = e?.eventTarget || e.el,
      s = (t: VirtualJoystickTouchEvent) => {
        if (this.inputBlocked) return;
        if (this.portraitPositionEditing || this.landscapePositionEditing) {
          this.onJoystickTouchStart(t);
          return;
        }
        var r = t.changedTouches?.[0];
        if (this.mobileHudLayout?.presentation === 'portrait' && isPortraitHoldKey(e.key)) {
          if (r && this.isPointInButtonRing(e, r.clientX, r.clientY)) {
            consume(t);
            if (this.portraitModeGesture) return;
            this.portraitModeGesture = { kind: 'touch', identifier: r.identifier, button: e, key: e.key,
              startX: r.clientX, startY: r.clientY, cancelled: false };
            this.setButtonPressedVisual(e, true);
          }
          return;
        }
        r &&
          this.isPointInButtonRing(e, r.clientX, r.clientY) &&
          (consume(t),
          this.setButtonPressedVisual(e, !0),
          i
            ? this.setHoldMode(e.key, r.identifier)
            : ((this.quickTouchId = r.identifier), (this.quickTouchKey = e.key), (this.quickTouchButton = e)));
      },
      a = (t: VirtualJoystickTouchEvent) => {
        var r = !1;
        for (let s of Array.from(t.changedTouches || []))
          if (i && s.identifier === this.holdTouchId) (this.clearHoldMode(), (r = !0));
          else if (!i && s.identifier === this.quickTouchId) r = !0;
        r && (i && this.setButtonPressedVisual(e, !1), consume(t));
      },
      n = (t: VirtualJoystickMouseEvent) => {
        if (this.portraitPositionEditing || this.landscapePositionEditing) {
          this.onJoystickMouseDown(t);
          return;
        }
        if (this.mobileHudLayout?.presentation === 'portrait' && isPortraitHoldKey(e.key)) {
          if (!this.inputBlocked && this.isPointInButtonRing(e, t.clientX, t.clientY)) {
            consume(t);
            if (this.portraitModeGesture) return;
            this.portraitModeGesture = { kind: 'mouse', button: e, key: e.key,
              startX: t.clientX, startY: t.clientY, cancelled: false };
            this.setButtonPressedVisual(e, true);
          }
          return;
        }
        this.inputBlocked ||
          !this.isPointInButtonRing(e, t.clientX, t.clientY) ||
          (consume(t),
          this.setButtonPressedVisual(e, !0),
          i
            ? this.setHoldMode(e.key, 'mouse')
            : ((this.quickMouseDown = !0), (this.quickMouseKey = e.key), (this.quickMouseButton = e)));
      },
      o = (t: VirtualJoystickMouseEvent) => {
        i && 'mouse' === this.holdTouchId && (this.clearHoldMode(), this.setButtonPressedVisual(e, !1), consume(t));
      };
    (this.disposers.push(listen(r, 'touchstart', s, { passive: !1 })),
      this.disposers.push(listen(r, 'touchend', a, { passive: !1 })),
      this.disposers.push(listen(r, 'touchcancel', a, { passive: !1 })),
      this.disposers.push(listen(r, 'mousedown', n)),
      i && this.disposers.push(listen(window, 'mouseup', o)));
    this.disposers.push(listen<MouseEvent>(r, 'click', (event) => {
      if (event.detail !== 0 || this.mobileHudLayout?.presentation !== 'portrait' || !isPortraitHoldKey(e.key)) return;
      consume(event);
      this.setPortraitTargetMode(e.key);
    }));
    this.disposers.push(listen<KeyboardEvent>(r, 'keydown', (event) => {
      if (event.repeat || (event.key !== 'Enter' && event.key !== ' ') ||
        this.mobileHudLayout?.presentation !== 'portrait' || !isPortraitHoldKey(e.key)) return;
      consume(event);
      this.setPortraitTargetMode(e.key);
    }));
  }
  setButtonPressedVisual(e: VirtualJoystickButton | undefined, t: boolean): void {
    if (!e?.el) return;
    if (e.el.dataset.vjoyPortraitHold === '1') {
      const soviet = this.rootEl?.dataset.side === 'soviet';
      e.el.style.background = soviet
        ? t ? 'linear-gradient(#754737, #3a211c)' : 'linear-gradient(#332b27, #171a1b)'
        : t ? 'linear-gradient(#38647b, #182f3f)' : 'linear-gradient(#293c49, #111c24)';
      e.el.style.borderColor = soviet ? t ? '#f0cb86' : '#a18c68' : t ? '#b9e7ff' : '#819ba9';
      e.el.style.color = soviet ? '#f4e1bc' : '#e2f1f8';
      e.el.style.transform = '';
      e.el.setAttribute('aria-pressed', String(t));
      return;
    }
    e.el.removeAttribute('aria-pressed');
    var i = '1' === e.el.dataset.vjoyHold;
    ((e.el.style.background = i
      ? t
        ? 'rgba(48, 80, 210, 0.75)'
        : 'rgba(40, 72, 196, 0.55)'
      : t
        ? 'rgba(196, 28, 28, 0.72)'
        : 'rgba(176, 24, 24, 0.52)'),
      (e.el.style.borderColor = i
        ? t
          ? 'rgba(100, 148, 236, 0.94)'
          : 'rgba(72, 112, 220, 0.80)'
        : t
          ? 'rgba(212, 56, 56, 0.90)'
          : 'rgba(196, 40, 40, 0.78)'),
      (e.el.style.transform = t ? 'scale(0.96)' : ''));
  }
  setHoldMode(e: string, t: VirtualJoystickModeOwner): void {
    if (this.portraitPositionEditing || this.landscapePositionEditing) return;
    (this.holdMode !== e && this.clearHoldMode(),
      (this.holdMode = e),
      (this.holdTouchId = t),
      this.getHoldButtons().forEach((t) => this.setButtonPressedVisual(t, t.key === e)),
      ('force' === e || 'force_attack' === e) &&
        this.battleControlApi?.applyKeyModifiers?.({ ctrlKey: !0, shiftKey: !1, altKey: !1, metaKey: !1 }),
      'attack_move' === e &&
        this.battleControlApi?.applyKeyModifiers?.({ ctrlKey: !0, shiftKey: !0, altKey: !1, metaKey: !1 }));
    this.updatePortraitModeIndicator();
  }
  finishHoldTouch(): void {
    ((('force' === this.holdMode || 'force_attack' === this.holdMode || 'attack_move' === this.holdMode) &&
      this.battleControlApi?.applyKeyModifiers?.({ ctrlKey: !1, shiftKey: !1, altKey: !1, metaKey: !1 })),
      (this.holdMode = void 0),
      (this.holdTouchId = void 0),
      this.getHoldButtons().forEach((e) => this.setButtonPressedVisual(e, !1)));
    this.updatePortraitModeIndicator();
  }
  finishQuickTouch(executeCommand: boolean): void {
    const quickButton = this.quickTouchButton || this.getButtonByKey(this.quickTouchKey);
    const quickKey = this.quickTouchKey;
    ((this.quickTouchId = void 0),
      (this.quickTouchKey = void 0),
      (this.quickTouchButton = void 0),
      executeCommand && quickKey && this.triggerQuickCommand(quickKey),
      quickButton && this.setButtonPressedVisual(quickButton, !1));
  }
  clearSurroundingInput(): void {
    this.cancelPortraitModeGesture();
    (this.finishHoldTouch(),
      this.finishQuickTouch(!1),
      (this.quickMouseDown = !1),
      (this.quickMouseKey = void 0),
      (this.quickMouseButton = void 0),
      (this.buttons || []).forEach((e) => this.setButtonPressedVisual(e, !1)));
  }
  clearHoldMode(): void {
    (this.clearSurroundingInput(),
      this.battleControlApi?.cancelPan?.(),
      this.pointerEvents?.resetTouchState?.());
  }
  cancelActiveInput(): void {
    this.landscapePositionDrag = undefined;
    this.finishPortraitPositionDrag();
    ((this.joystickTouchId = void 0),
      (this.joystickMouseDown = !1),
      this.stopPan(),
      this.clearHoldMode());
  }
  updatePanFromClientPoint(e: number, t: number): void {
    if (!this.joystickTouchPad || this.inputBlocked || this.portraitPositionEditing || this.landscapePositionEditing) return;
    var i = this.joystickTouchPad.getBoundingClientRect(),
      r = i.left + i.width / 2,
      s = i.top + i.height / 2,
      a = (e - r) / (i.width / this.joystickPadSize || 1),
      n = (t - s) / (i.height / this.joystickPadSize || 1),
      o = Math.sqrt(a * a + n * n) || 1,
      l = Math.min(this.maxPanRadius, o),
      c = (a / o) * l,
      h = (n / o) * l,
      u = c / this.maxPanRadius,
      d = h / this.maxPanRadius,
      g = Math.sqrt(u * u + d * d);
    (this.knobEl &&
      (this.knobEl.style.transform =
        'translate(calc(-50% + ' + c.toFixed(2) + 'px), calc(-50% + ' + h.toFixed(2) + 'px))'),
      g < this.deadZone ? this.battleControlApi?.cancelPan?.() : this.battleControlApi?.requestPan?.(u, d));
  }
  stopPan(): void {
    (this.battleControlApi?.cancelPan?.(), this.knobEl && (this.knobEl.style.transform = 'translate(-50%, -50%)'));
  }
  triggerQuickCommand(e: string): void {
    if (this.portraitPositionEditing || this.landscapePositionEditing) return;
    var t = (this.buttonDefs || []).find((t) => t.key === e);
    t?.command && this.battleControlApi?.executeKeyCommand?.(t.command);
  }
  pointFromTouch(e: VirtualJoystickTouch): Point2 | undefined {
    return this.pointFromClient(e);
  }
  pointFromMouseEvent(e: VirtualJoystickMouseEvent): Point2 | undefined {
    return this.pointFromClient(e);
  }
  pointFromClient(e: { clientX?: number; clientY?: number; pageX?: number; pageY?: number }): Point2 | undefined {
    var i = this.canvasMetrics;
    if (!i) return;
    return mapClientToCanvas(clientPointerFrom(e), i);
  }
  isDeadZoneClientPoint(e: number, t: number): boolean {
    var i = this.clusterEl?.getBoundingClientRect?.();
    if (!i || i.width < 8 || i.height < 8) return !1;
    var r = this.getCurrentDeadZonePolygon(i);
    if (!r?.length) return !1;
    var s = { x: e - i.left, y: t - i.top };
    return pointInPolygon(s, r);
  }
  getCurrentDeadZonePolygon(e: DOMRect): Point2[] {
    if ('joystick-only' === this.effectiveDisplayMode) return [];
    var t = (this.buttons || [])
      .filter((button) => button.el.style.display !== 'none')
      .map((t) => this.getButtonCenterInCluster(t, e))
      .filter((t): t is DeadZonePoint => !!t);
    if (this.mobileHudLayout?.presentation === 'classic') return t.length ? this.buildDeadZonePolygon(e, t) : [];
    if (t.length === (this.buttonDefs?.length || 0)) return this.buildDeadZonePolygon(e, t) || this.deadZonePolygon;
    if (!t.length) {
      var i = this.joystickTouchPad?.getBoundingClientRect?.();
      if (e && i) {
        var r = this.getJoystickCenterInCluster(e);
        if (r) {
          var s: Point2[] = [];
          for (var a = 0; a < 16; a++) {
            var n = 2 * Math.PI * (a / 16),
              o = i.width / 2 + this.buttonBaseSize / 2 + 2;
            s.push({ x: r.x + Math.cos(n) * o, y: r.y - Math.sin(n) * o });
          }
          return s;
        }
      }
    }
    return t.length ? t : this.deadZonePolygon;
  }
  getJoystickCenterInCluster(e: DOMRect): Point2 | undefined {
    var t = this.joystickTouchPad?.getBoundingClientRect?.();
    if (!t || !e) return;
    return { x: t.left + t.width / 2 - e.left, y: t.top + t.height / 2 - e.top };
  }
  buildDeadZonePolygon(e: DOMRect, t: DeadZonePoint[]): Point2[] {
    var i = this.getJoystickCenterInCluster(e),
      r = this.joystickTouchPad?.getBoundingClientRect?.(),
      s: DeadZonePoint[] = [];
    if (!i || !r) return [];
    for (var a = 0; a < 16; a++) {
      var n = 2 * Math.PI * (a / 16),
        o = r.width / 2 + this.buttonBaseSize / 2 + 4;
      s.push({ x: i.x + Math.cos(n) * o, y: i.y - Math.sin(n) * o });
    }
    for (var a = 0, l = t; a < l.length; a++) {
      var c = l[a]!,
        h = c.x - i.x,
        u = c.y - i.y,
        d = Math.hypot(h, u);
      if (!d) continue;
      if ('ring_track' === c.kind && Number.isFinite(c.r0) && Number.isFinite(c.r1)) {
        var g = Number.parseFloat(String(c.a0 || '-0.7853981633974483')),
          p = Number.parseFloat(String(c.a1 || '0.7853981633974483'));
        if (!Number.isFinite(g) || !Number.isFinite(p)) {
          g = (-45 * Math.PI) / 180;
          p = (45 * Math.PI) / 180;
        }
        var m = c.r0!,
          f = c.r1!;
        if (f < m) {
          var y = m;
          m = f;
          f = y;
        }
        var v = 18,
          b = p;
        if (b < g) b += 2 * Math.PI;
        for (var w = 0; w <= v; w++) {
          var S = g + (b - g) * (w / v);
          s.push({ x: i.x + Math.cos(S) * f, y: i.y - Math.sin(S) * f });
        }
        for (var w = v; w >= 0; w--) {
          var S = g + (b - g) * (w / v);
          s.push({ x: i.x + Math.cos(S) * m, y: i.y - Math.sin(S) * m });
        }
        continue;
      }
      var A = c.w || this.buttonBaseSize,
        g = A / 2 + 4,
        p = g / d;
      if (p >= 1) {
        var m = Math.max(0, d + g),
          f = Math.atan2(u, h);
        s.push({ x: i.x + Math.cos(f) * m, y: i.y - Math.sin(f) * m });
        continue;
      }
      var y = Math.asin(p),
        f = Math.atan2(u, h),
        v = Math.max(0, d + g);
      s.push(
        { x: i.x + Math.cos(f - y) * v, y: i.y - Math.sin(f - y) * v },
        { x: i.x + Math.cos(f + y) * v, y: i.y - Math.sin(f + y) * v },
        { x: i.x + Math.cos(f) * (d + g), y: i.y - Math.sin(f) * (d + g) },
      );
    }
    return s
      .filter((e) => Number.isFinite(e.x) && Number.isFinite(e.y))
      .map((e) => ((e.angle = Math.atan2(e.y - i!.y, e.x - i!.x)), e))
      .sort((e, t) => e.angle! - t.angle!)
      .map((e) => ({ x: e.x, y: e.y }));
  }
  getButtonCenterInCluster(e: VirtualJoystickButton | undefined, t: DOMRect): DeadZonePoint | undefined {
    var i = e?.el?.getBoundingClientRect?.();
    if (!i || i.width < 4 || i.height < 4) return;
    var r = e!.el?.dataset || {};
    return {
      x: i.left + i.width / 2 - t.left,
      y: i.top + i.height / 2 - t.top,
      w: Math.min(i.width, i.height),
      kind: r.vjoyKind || 'circle',
      a0: Number.parseFloat(r.vjoyArcStart || ''),
      a1: Number.parseFloat(r.vjoyArcEnd || ''),
      r0: Number.parseFloat(r.vjoyInnerRadius || ''),
      r1: Number.parseFloat(r.vjoyOuterRadius || ''),
    };
  }
  normalizeAngle(e: number): number {
    for (; e <= -Math.PI; ) e += 2 * Math.PI;
    for (; e > Math.PI; ) e -= 2 * Math.PI;
    return e;
  }
  isAngleInRange(e: number, t: number, i: number): boolean {
    var r = this.normalizeAngle(e),
      s = this.normalizeAngle(t),
      a = this.normalizeAngle(i);
    return s <= a ? r >= s && r <= a : r >= s || r <= a;
  }
  isPointInButtonRing(e: VirtualJoystickButton | undefined, t: number, i: number): boolean {
    var r = e?.el?.getBoundingClientRect?.();
    if (!r || r.width < 4 || r.height < 4) return !1;
    if (e!.el.dataset.vjoyPortraitHold === '1') return t >= r.left && t < r.right && i >= r.top && i < r.bottom;
    if ('ring_track' === e!.el.dataset.vjoyKind) {
      var s = r.left + r.width / 2,
        a = r.top + r.height / 2,
        n = t - s,
        o = i - a,
        l = Math.sqrt(n * n + o * o),
        c = Number.parseFloat(e!.el.dataset.vjoyInnerRadius || '0'),
        h = Number.parseFloat(e!.el.dataset.vjoyOuterRadius || '0');
      if (!Number.isFinite(c) || !Number.isFinite(h) || l < c || l > h) return !1;
      var u = this.normalizeAngle(Math.atan2(-o, n)),
        d = Number.parseFloat(e!.el.dataset.vjoyArcStart || '-0.7853981633974483'),
        g = Number.parseFloat(e!.el.dataset.vjoyArcEnd || '0.7853981633974483');
      return this.isAngleInRange(u, d, g);
    }
    var s = r.left + r.width / 2,
      a = r.top + r.height / 2,
      g = Math.min(r.width, r.height) / 2,
      p = g * this.buttonHitInnerRatio,
      m = g * this.buttonHitOuterRatio,
      n = t - s,
      o = i - a,
      l = Math.sqrt(n * n + o * o);
    return l >= p && l <= m;
  }
  isHudPoint(e: Point2): boolean {
    var t = this.getWorldInteraction?.()?.worldScene?.viewport;
    return this.isBlockedClassicHudPoint(e) || !(!t || (e.x >= t.x && e.x < t.x + t.width && e.y >= t.y && e.y < t.y + t.height));
  }
  private isBlockedClassicHudPoint(point: Point2): boolean {
    const layout = this.mobileHudLayout;
    return layout?.presentation === 'classic' && layout.blockedHudRects.some((rect) =>
      point.x >= rect.x && point.x < rect.x + rect.width && point.y >= rect.y && point.y < rect.y + rect.height);
  }
  isPortraitRadarClientPoint(clientX: number, clientY: number): boolean {
    const radar = document.querySelector<HTMLElement>('.ra2web-portrait-radar');
    if (!radar) return false;
    const rect = radar.getBoundingClientRect();
    return clientX >= rect.left && clientX < rect.right && clientY >= rect.top && clientY < rect.bottom;
  }
  applyHoldTap(e: Point2): void {
    if (!this.holdMode) return;
    var t = this.isHudPoint(e);
    if ('cancel' === this.holdMode)
      this.pointerEvents?.virtualClick
        ? this.pointerEvents.virtualClick(e, { button: 2 })
        : this.battleControlApi?.virtualTap?.(e, {}, !0);
    else if ('force' === this.holdMode || 'force_attack' === this.holdMode) {
      var r = { ctrlKey: !0, shiftKey: !1, altKey: !1, metaKey: !1 };
      t
        ? this.pointerEvents?.virtualClick?.(e, { button: 0, mods: r })
        : this.battleControlApi?.virtualTap?.(e, r, !1) ||
          this.pointerEvents?.virtualClick?.(e, { button: 0, mods: r });
    } else if ('attack_move' === this.holdMode) {
      var r = { ctrlKey: !0, shiftKey: !0, altKey: !1, metaKey: !1 };
      t
        ? this.pointerEvents?.virtualClick?.(e, { button: 0, mods: r })
        : this.battleControlApi?.virtualTap?.(e, r, !1) ||
          this.pointerEvents?.virtualClick?.(e, { button: 0, mods: r });
    }
  }
  setEnabled(e: boolean, t = !0): void {
    if (!e) this.finishLandscapeAdjustment(false);
    if (!e) this.setPortraitPositionEditing(false);
    ((this.enabled = !!e),
      t && this.localPrefs?.setItem?.(PREF_KEY, this.enabled ? '1' : '0'),
      this.enabled || this.cancelActiveInput(),
      this.clusterEl && (this.clusterEl.style.display = !this.enabled || this.inputBlocked ? 'none' : 'block'));
  }
  setMenuOpen(e: boolean): void {
    if (e) this.finishLandscapeAdjustment(false);
    if (e) this.setPortraitPositionEditing(false);
    ((this.menuOpen = !!e),
      this.clusterEl && (this.clusterEl.style.display = this.inputBlocked || !this.enabled ? 'none' : 'block'),
      this.menuOpen && this.cancelActiveInput());
  }
  setHudOverlayOpen(open: boolean): void {
    if (open) this.finishLandscapeAdjustment(false);
    if (open) this.setPortraitPositionEditing(false);
    this.hudOverlayOpen = open;
    if (this.clusterEl) this.clusterEl.style.display = this.inputBlocked || !this.enabled ? 'none' : 'block';
    if (open) this.cancelActiveInput();
  }
  setPortraitTheme(theme: 'allied' | 'soviet'): void {
    if (this.rootEl) this.rootEl.dataset.side = theme;
    if (this.mobileHudLayout?.presentation === 'portrait')
      this.getHoldButtons().forEach((button) => this.setButtonPressedVisual(button, this.holdMode === button.key));
  }
  getPortraitTargetMode(): PortraitHoldKey | undefined {
    return this.mobileHudLayout?.presentation === 'portrait' && this.holdTouchId === 'portrait-mode' &&
      this.holdMode !== undefined && isPortraitHoldKey(this.holdMode) ? this.holdMode : undefined;
  }
  setPortraitTargetMode(mode: 'attack_move' | 'force_attack' | 'cancel'): void {
    if (this.portraitPositionEditing || this.mobileHudLayout?.presentation !== 'portrait' || this.inputBlocked || !this.enabled) return;
    const turnOff = this.holdTouchId === 'portrait-mode' && this.holdMode === mode;
    this.cancelActiveInput();
    if (!turnOff) {
      // Cancellation targets the pending world mode; attack selection replaces it.
      if (mode !== 'cancel') this.getWorldInteraction()?.setMode(undefined);
      this.setHoldMode(mode, 'portrait-mode');
    }
  }
  onViewportChange(): void {
    this.setPortraitPositionEditing(false);
    (this.applyClusterPosition(), this.cancelActiveInput());
  }
  dispose(): void {
    this.finishLandscapeAdjustment(false);
    this.setPortraitPositionEditing(false);
    (this.cancelActiveInput(),
      this.disposers.forEach((e) => {
        try {
          e();
        } catch (_error) {}
      }),
      (this.disposers = []),
      this.rootEl?.remove(),
      (this.rootEl = void 0),
      (this.clusterEl = void 0),
      (this.hostEl = void 0),
      (this.joystickTouchPad = void 0),
      (this.landscapeDragSurface = void 0),
      (this.knobEl = void 0),
      this.portraitModeIndicator?.remove(),
      (this.portraitModeIndicator = void 0),
      (this.buttons = []),
      this.buttonsByKey?.clear?.(),
      (this.buttonsByKey = void 0),
      (this.buttonDefs = void 0),
      (this.holdMode = void 0),
      (this.holdTouchId = void 0),
      (this.joystickTouchId = void 0),
      (this.quickTouchId = void 0),
      (this.quickTouchKey = void 0),
      (this.joystickMouseDown = !1),
      (this.quickMouseDown = !1),
      (this.quickMouseKey = void 0));
    this.canvasEl && (this.canvasEl.style.touchAction = this.previousCanvasTouchAction ?? '');
    ((this.previousCanvasTouchAction = void 0), (this.canvasEl = void 0));
  }
};
__export_VJOY_ENABLED_PREF_KEY = PREF_KEY;
export {
  __export_VJOY_ENABLED_PREF_KEY as VJOY_ENABLED_PREF_KEY,
  __export_VirtualJoystickLite as VirtualJoystickLite,
};
