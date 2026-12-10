import { PointerType } from '../../../../engine/type/PointerType';
import { rectContainsPoint } from '../../../../util/geometry';
import { isMacFirefox } from '../../../../util/userAgent';
import { panForZoomAtCanvas } from '../../../../engine/util/WorldCameraProjection';
import type { EventLike } from '../../../../util/event';
import type { MapTilePosition } from '../../../../game/map/TileTypes';
import { ActionFilter } from './DefaultActionHandler';
import type { InteractionMode, InteractionModeHover } from './InteractionModeTypes';
import type { MinimapShroud } from './MinimapHandler';
import type { MapHoverGameObject } from './MapHoverHandler';
import type { CombatantUnitSelectionHandler, UnitSelectionObject } from './UnitSelectionTypes';

interface WorldInteractionPoint {
  x: number;
  y: number;
}

interface WorldInteractionPointerEvent {
  altKey: boolean;
  button: number;
  cancelled?: boolean;
  releasedOutsideWorld?: boolean;
  claimPointer?(): void;
  ctrlKey: boolean;
  isTouch: boolean;
  pointer: WorldInteractionPoint;
  shiftKey: boolean;
  timeStamp: number;
  touchId?: number;
  wheelDeltaY: number;
}

interface WorldInteractionKeyEvent extends WorldInteractionKeyboardModifiers {
  key: string;
  keyCode: number;
  repeat: boolean;
  type: string;
}

interface WorldInteractionModifiers {
  altKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
}

interface WorldInteractionKeyboardModifiers extends WorldInteractionModifiers {
  metaKey: boolean;
}

/** Hover bag for modes — gameObject stays unknown so Sell/Repair/Placement modes stay assignable. */
type WorldInteractionHover = InteractionModeHover;

interface WorldInteractionSceneChild {
  get3DObject?(): unknown;
  dispose?(): void;
}

interface WorldInteractionWorldScene {
  add(child: WorldInteractionSceneChild): void;
  remove(child: WorldInteractionSceneChild): void;
  viewport: ScreenRect;
  cameraPan?: {
    getPan(): WorldInteractionPoint;
    setPan(pan: WorldInteractionPoint): void;
  };
}

interface WorldInteractionPointer {
  getPosition(): WorldInteractionPoint;
  setPointerType(type: PointerType): void;
}

interface WorldInteractionPointerEvents {
  addEventListener(target: 'canvas', eventName: string, handler: (event: any) => void): void;
  hasCanvasEventListener(eventName: string, handler: (event: any) => void): boolean;
  intersectionsEnabled: boolean;
  removeEventListener(target: 'canvas', eventName: string, handler: (event: any) => void): void;
}

interface WorldInteractionCameraPanHandler {
  dispose(): void;
  finish(): void;
  setPaused(paused: boolean): void;
  start(point: WorldInteractionPoint): void;
  update(point: WorldInteractionPoint, isTouch: boolean): void;
}

interface WorldInteractionMapScrollHandler {
  cancel(): void;
  dispose(): void;
  isScrolling(): boolean;
  setPaused(paused: boolean): void;
  update(point: WorldInteractionPoint): boolean | undefined;
}

interface WorldInteractionMapHoverHandler {
  dispose(): void;
  finish(): void;
  getCurrentHover(): WorldInteractionHover | undefined;
  onHoverChange: EventLike<WorldInteractionHover | undefined>;
  setShroud(shroud: MinimapShroud<MapTilePosition> | undefined): void;
  update(point: WorldInteractionPoint, immediate?: boolean): void;
}

interface WorldInteractionTooltipHandler {
  dispose(): void;
  init(): void;
  reset(): void;
}

type WorldInteractionUnitSelectionHandler = CombatantUnitSelectionHandler<UnitSelectionObject> & {
  cancelBoxSelect(): void;
  deselectAll(): void;
  dispose(): void;
  finishBoxSelect(point: WorldInteractionPoint, retainSelection: boolean): boolean;
  getHash(): number;
  startBoxSelect(point: WorldInteractionPoint): void;
  updateBoxSelect(point: WorldInteractionPoint): void;
};

interface WorldInteractionDefaultActionHandler {
  onOrder: InstanceType<typeof import('./DefaultActionHandler').DefaultActionHandler>['onOrder'];
  execute(
    hover: WorldInteractionHover,
    selected: UnitSelectionObject[],
    filter: ActionFilter,
    forceMove: boolean,
    allowTypeSelect: boolean,
    keyboardModifiers: WorldInteractionModifiers | undefined,
    isMinimap?: boolean,
  ): boolean;
  getPointerType(isMinimap: boolean): PointerType;
  update(
    hover: WorldInteractionHover,
    selected: UnitSelectionObject[],
    rightClickMove: boolean,
    keyboardModifiers: WorldInteractionModifiers | undefined,
    isMinimap: boolean,
  ): void;
}

interface WorldInteractionKeyboardHandler {
  dispose(): void;
  handleKeyDown(event: WorldInteractionKeyEvent): void;
  handleKeyUp(event: WorldInteractionKeyEvent): void;
  registerCommand(command: unknown, handler: unknown): void;
  pause(): void;
  unpause(): void;
  unregisterCommand(command: unknown): void;
}

interface WorldInteractionCancelableHandler {
  cancel(): void;
}

interface WorldInteractionKeyScrollHandler extends WorldInteractionCancelableHandler {
  handleKeyDown(event: WorldInteractionKeyEvent): void;
  handleKeyUp(event: WorldInteractionKeyEvent): void;
  pause(): void;
  unpause(): void;
}

interface WorldInteractionChatTypingHandler {
  dispose(): void;
  endTyping(): void;
  handleKeyDown(event: WorldInteractionKeyEvent): void;
  handleKeyUp(event: WorldInteractionKeyEvent): void;
}

interface WorldInteractionMinimap {
  onClick: EventLike<WorldInteractionPoint>;
  onMouseMove: EventLike<WorldInteractionPoint | undefined>;
  onMouseOut: EventLike<unknown>;
  onMouseOver: EventLike<unknown>;
  onRightClick: EventLike<WorldInteractionPoint>;
}

interface WorldInteractionMinimapHandler {
  getHover(point: WorldInteractionPoint): WorldInteractionHover;
  minimap: WorldInteractionMinimap;
  panToTile(point: WorldInteractionPoint): void;
  setShroud(shroud: MinimapShroud<MapTilePosition> | undefined): void;
}

interface WorldInteractionPinchEvent {
  factor: number;
  pointer: WorldInteractionPoint;
  type: 'pinchstart' | 'pinchmove' | 'pinchend';
}

interface WorldInteractionZoom {
  applyStep(step: number): void;
  getZoom(): number;
  setZoom(zoom: number): number;
}

interface WorldInteractionDocument {
  addEventListener(eventName: string, listener: (event: WorldInteractionKeyEvent) => void): void;
  removeEventListener(eventName: string, listener: (event: WorldInteractionKeyEvent) => void): void;
}

interface WorldInteractionRenderer {
  onFrame: EventLike<number>;
}

interface WorldInteractionBattleControlApi {
  _notifyInteractionModeEnter(): void;
  _notifyToggle(enabled: boolean): void;
  _setWorldInteraction(interaction: r | undefined): void;
}

interface WorldInteractionBooleanValue {
  value: boolean;
}

interface WorldInteractionTargetLines {
  dispose(): void;
  forceShow(): void;
  get3DObject(): { visible: boolean } | undefined;
}

interface DefaultModeClickDetails {
  hoverObject: MapHoverGameObject | UnitSelectionObject | unknown;
  mouseUpEvent: WorldInteractionPointerEvent;
  selectionHash: string | number;
  time: number;
}

const b = { rectContainsPoint };
const S = { PointerType };
const l = { ActionFilter };
const i = { isMacFirefox };

class r {
      declare arrowScrollHandler: WorldInteractionKeyScrollHandler;
      declare battleControlApi: WorldInteractionBattleControlApi;
      declare cameraPanHandler: WorldInteractionCameraPanHandler;
      declare cameraZoom: WorldInteractionZoom;
      declare chatTypingHandler: WorldInteractionChatTypingHandler | undefined;
      declare clearModeOnSelectionChange: boolean;
      declare clickOrigin: WorldInteractionPoint;
      declare currentMode: InteractionMode<WorldInteractionHover> | undefined;
      declare customScrollHandler: WorldInteractionCancelableHandler;
      declare defaultActionHandler: WorldInteractionDefaultActionHandler;
      declare document: WorldInteractionDocument;
      declare enabled: boolean;
      declare hasDragged: boolean;
      declare hasFaultyCtrlLeftClick: boolean | undefined;
      declare initialized: boolean;
      declare isMinimapHover: boolean;
      declare keyboardHandler: WorldInteractionKeyboardHandler;
      declare lastDefaultActionUpdate: number | undefined;
      declare lastDefaultModeClickDetails: DefaultModeClickDetails | undefined;
      declare lastFrameTime: number | undefined;
      declare lastKeyboardEvent: WorldInteractionKeyEvent | undefined;
      declare lastKeyMods: WorldInteractionKeyboardModifiers | undefined;
      declare lastMouseDownEvent: WorldInteractionPointerEvent | undefined;
      declare lastSelectionHash: string | number | undefined;
      declare mapHoverHandler: WorldInteractionMapHoverHandler;
      declare mapScrollHandler: WorldInteractionMapScrollHandler;
      declare maybePan: boolean;
      declare minimapHandler: WorldInteractionMinimapHandler;
      declare minimapHoverTile: WorldInteractionPoint | undefined;
      declare mousePressed: number | undefined;
      declare mousePressedTouchId: number | undefined;
      declare pinchStartZoom: number | undefined;
      declare pointer: WorldInteractionPointer;
      declare pointerEvents: WorldInteractionPointerEvents;
      declare queuedMouseMoveEvent: WorldInteractionPointerEvent | undefined;
      declare renderer: WorldInteractionRenderer;
      declare rightClickMove: WorldInteractionBooleanValue;
      declare rightClickScroll: WorldInteractionBooleanValue;
      declare targetLines: WorldInteractionTargetLines;
      declare tooltipHandler: WorldInteractionTooltipHandler;
      declare unitSelectionHandler: WorldInteractionUnitSelectionHandler;
      declare worldScene: WorldInteractionWorldScene;
      declare readonly handleFrame: (time: number) => void;
      declare readonly handleKeyDown: (event: WorldInteractionKeyEvent) => void;
      declare readonly handleKeyModifierChange: (event: WorldInteractionKeyEvent) => void;
      declare readonly handleKeyUp: (event: WorldInteractionKeyEvent) => void;
      declare readonly handleMapHoverChange: (hover: WorldInteractionHover | undefined) => void;
      declare readonly handleMinimapClick: (point: WorldInteractionPoint) => void;
      declare readonly handleMinimapMouseMove: (point: WorldInteractionPoint) => void;
      declare readonly handleMinimapMouseOut: () => void;
      declare readonly handleMinimapMouseOver: () => void;
      declare readonly handleMinimapRightClick: (point: WorldInteractionPoint) => void;
      declare readonly handleMouseDown: (event: WorldInteractionPointerEvent) => void;
      declare readonly handleMouseMove: (event: WorldInteractionPointerEvent) => void;
      declare readonly handleMouseUp: (event: WorldInteractionPointerEvent) => void;
      declare readonly handlePinch: (event: WorldInteractionPinchEvent) => void;
      declare readonly handlePointerProbe: (event: WorldInteractionPointerEvent) => void;
      declare readonly handleSelectionChange: () => void;
      declare readonly handleWheel: (event: WorldInteractionPointerEvent) => void;

      constructor(e: WorldInteractionWorldScene, t: WorldInteractionPointer, i: WorldInteractionPointerEvents, r: WorldInteractionCameraPanHandler, s: WorldInteractionMapScrollHandler, a: WorldInteractionMapHoverHandler, n: WorldInteractionTooltipHandler, o: WorldInteractionUnitSelectionHandler, l: WorldInteractionDefaultActionHandler, c: WorldInteractionKeyboardHandler, h: WorldInteractionKeyScrollHandler, u: WorldInteractionCancelableHandler, d: WorldInteractionMinimapHandler, g: WorldInteractionZoom, p: WorldInteractionDocument, m: WorldInteractionRenderer, f: WorldInteractionTargetLines, y: WorldInteractionBooleanValue, T: WorldInteractionBooleanValue, v: WorldInteractionBattleControlApi) {
        ((this.worldScene = e),
          (this.pointer = t),
          (this.pointerEvents = i),
          (this.cameraPanHandler = r),
          (this.mapScrollHandler = s),
          (this.mapHoverHandler = a),
          (this.tooltipHandler = n),
          (this.unitSelectionHandler = o),
          (this.defaultActionHandler = l),
          (this.keyboardHandler = c),
          (this.arrowScrollHandler = h),
          (this.customScrollHandler = u),
          (this.minimapHandler = d),
          (this.cameraZoom = g),
          (this.document = p),
          (this.renderer = m),
          (this.targetLines = f),
          (this.rightClickMove = y),
          (this.rightClickScroll = T),
          (this.battleControlApi = v),
          (this.initialized = !1),
          (this.enabled = !0),
          (this.clickOrigin = {
            x: 0,
            y: 0,
          }),
          (this.maybePan = !1),
          (this.hasDragged = !1),
          (this.pinchStartZoom = void 0),
          (this.isMinimapHover = !1),
          (this.clearModeOnSelectionChange = !1),
          (this.handleSelectionChange = () => {
            this.clearModeOnSelectionChange && this.setMode(void 0);
          }),
          (this.handleKeyDown = (e) => {
            (this.handleKeyModifierChange(e),
              this.keyboardHandler.handleKeyDown(e),
              this.arrowScrollHandler.handleKeyDown(e),
              this.chatTypingHandler?.handleKeyDown(e));
          }),
          (this.handleKeyUp = (e) => {
            (this.handleKeyModifierChange(e),
              this.keyboardHandler.handleKeyUp(e),
              this.arrowScrollHandler.handleKeyUp(e),
              this.chatTypingHandler?.handleKeyUp(e),
              this.tooltipHandler.reset());
          }),
          (this.handleKeyModifierChange = (e) => {
            var t = this.lastKeyMods;
            ((this.lastKeyMods = e),
              (this.lastKeyboardEvent = e),
              this.currentMode ||
                (this.maybePan && this.hasDragged) ||
                this.mapScrollHandler.isScrolling() ||
                e.repeat ||
                (e.shiftKey === t?.shiftKey && e.ctrlKey === t?.ctrlKey && e.altKey === t?.altKey) ||
                this.updateDefaultAction(this.getCurrentHover(), this.unitSelectionHandler.getSelectedUnits(), e));
          }),
          (this.handleMapHoverChange = (e) => {
            if (this.isMinimapHover) return;
            if (this.currentMode) this.currentMode.hover(e, false);
            else this.updateDefaultAction(e, this.unitSelectionHandler.getSelectedUnits(), this.lastKeyMods);
          }),
          (this.handleMouseMove = (e) => {
            this.queuedMouseMoveEvent = e;
          }),
          (this.handleFrame = (e) => {
            this.lastFrameTime = e;
            let t = !1;
            const selectionHash = this.unitSelectionHandler.getHash();
            selectionHash === this.lastSelectionHash || this.currentMode || ((this.lastSelectionHash = selectionHash), (t = !0));
            const queuedMouseMoveEvent = this.queuedMouseMoveEvent;
            queuedMouseMoveEvent && ((this.queuedMouseMoveEvent = void 0), this.processMouseMove(queuedMouseMoveEvent));
            ((!this.lastDefaultActionUpdate || e - this.lastDefaultActionUpdate >= 1e3 / 15) &&
              ((this.lastDefaultActionUpdate = e),
              this.currentMode ||
                this.mapScrollHandler.isScrolling() ||
                (this.hasDragged && this.maybePan) ||
                (t = !0)),
              t &&
                this.updateDefaultAction(
                  this.getCurrentHover(),
                  this.unitSelectionHandler.getSelectedUnits(),
                  this.lastKeyMods,
                ));
          }),
          (this.handleMouseDown = (e) => {
            if (this.mousePressed !== undefined || !b.rectContainsPoint(this.worldScene.viewport, e.pointer)) return;
            e.claimPointer?.();
            if (this.hasFaultyCtrlLeftClick && e.ctrlKey && e.button === 2) e.button = 0;
            this.mapScrollHandler.cancel();
            this.pointerEvents.intersectionsEnabled = false;
            this.queuedMouseMoveEvent = undefined;
            this.clickOrigin = e.pointer;
            this.mousePressed = e.button;
            this.mousePressedTouchId = e.touchId;
            this.lastMouseDownEvent = e;
            this.hasDragged = false;
            if ((e.button === 2 && this.isRightClickPanAllowed()) || e.button === 1) {
              this.maybePan = true;
              this.cameraPanHandler.start(e.pointer);
            }
            if (e.button === 2) {
              if (!this.isRightClickPanAllowed() && !this.isRightClickMove()) this.unitSelectionHandler.deselectAll();
              this.chatTypingHandler?.endTyping();
            }
          }),
          (this.handleMouseUp = (i) => {
            this.hasFaultyCtrlLeftClick && i.ctrlKey && 2 === i.button && (i.button = 0);
            const matchesPressedPointer = this.mousePressed === i.button && this.mousePressedTouchId === i.touchId;
            if (i.cancelled) {
              matchesPressedPointer && this.cancelMouseUp();
              return;
            }
            if (matchesPressedPointer) {
              // The last move may still be queued when the button or finger goes up.
              if (this.queuedMouseMoveEvent) this.beginDragIfMoved(this.queuedMouseMoveEvent.pointer);
              this.queuedMouseMoveEvent = undefined;
              this.beginDragIfMoved(i.pointer);
              (i.isTouch &&
                this.lastKeyMods &&
                this.lastKeyMods !== this.lastKeyboardEvent &&
                ((i.ctrlKey = this.lastKeyMods.ctrlKey),
                (i.shiftKey = this.lastKeyMods.shiftKey),
                (i.altKey = this.lastKeyMods.altKey)),
                (this.pointerEvents.intersectionsEnabled = !0),
                (this.mousePressed = void 0),
                (this.mousePressedTouchId = void 0));
              const wasPanning = this.maybePan;
              this.maybePan = false;
              if (wasPanning) this.cameraPanHandler.finish();
              if (i.releasedOutsideWorld) {
                if (!this.currentMode && i.button === 0 && this.hasDragged) {
                  this.unitSelectionHandler.finishBoxSelect(i.pointer, !i.shiftKey);
                }
                return;
              }
              if (wasPanning && this.hasDragged)
                return (
                  this.mapHoverHandler.update(i.pointer, !0),
                  void this.currentMode?.hover(this.getCurrentHover(), this.isMinimapHover)
                );
              if (this.currentMode)
                0 === i.button
                  ? (this.mapHoverHandler.update(i.pointer, !0),
                    !1 !== this.currentMode.execute(this.getCurrentHover(), this.isMinimapHover) &&
                      (this.currentMode = void 0))
                  : 2 === i.button &&
                    this.isClickRange(i.pointer) &&
                    (this.currentMode.cancel?.(),
                    (this.currentMode = void 0),
                    this.pointer.setPointerType(S.PointerType.Default));
              else {
                let t = !1;
                if (
                  (0 === i.button &&
                    this.hasDragged &&
                    (t = this.unitSelectionHandler.finishBoxSelect(i.pointer, !i.shiftKey)),
                  0 === i.button || 2 === i.button)
                ) {
                  var s = this.isRightClickMove(),
                    a = i.button === (s ? 2 : 0),
                    n = this.isClickRange(i.pointer);
                  let e = !1;
                  var o = n && i.isTouch && 500 <= i.timeStamp - this.lastMouseDownEvent!.timeStamp;
                  // A desktop click can also finish before the queued hover
                  // update has run. Resolve the world target at release.
                  if (i.isTouch || !t) this.mapHoverHandler.update(i.pointer, true);
                  const hover = this.mapHoverHandler.getCurrentHover();
                  if (
                    (n &&
                      (() => {
                        const previousClick = this.lastDefaultModeClickDetails;
                        const click = {
                        mouseUpEvent: i,
                        hoverObject: hover?.gameObject,
                        selectionHash: this.unitSelectionHandler.getHash(),
                        time: Date.now(),
                        };
                        previousClick &&
                        (e =
                          click.mouseUpEvent.button === previousClick.mouseUpEvent.button &&
                          click.hoverObject === previousClick.hoverObject &&
                          click.selectionHash === previousClick.selectionHash &&
                          click.time - previousClick.time < 500);
                        this.lastDefaultModeClickDetails = e ? void 0 : click;
                      })(),
                    !a && (!s || !i.shiftKey || i.ctrlKey) && (!s || !e))
                  ) {
                    if (!n) return;
                    this.unitSelectionHandler.deselectAll();
                  }
                  (t || (!s && !a) || this.handleDefaultClickAction(s, a, e, o, i, hover),
                    this.lastDefaultModeClickDetails &&
                      (this.lastDefaultModeClickDetails.selectionHash = this.unitSelectionHandler.getHash()));
                }
              }
            }
          }),
          (this.handlePointerProbe = (e) => {
            b.rectContainsPoint(this.worldScene.viewport, e.pointer) && e.claimPointer?.();
          }),
          (this.handleWheel = (e) => {
            this.cameraZoom.applyStep(0 < e.wheelDeltaY ? -0.1 : 0.1);
          }),
          (this.handlePinch = (e) => {
            if ('pinchend' === e.type) {
              this.pinchStartZoom = void 0;
              return;
            }
            if ('pinchstart' === e.type) {
              this.cancelMouseUp();
              this.pinchStartZoom = this.cameraZoom.getZoom();
            }
            const cameraPan = this.worldScene.cameraPan;
            if (!cameraPan) return;
            const from = this.cameraZoom.getZoom();
            const start = this.pinchStartZoom ?? from;
            const to = this.cameraZoom.setZoom(start * e.factor);
            if (to === from) return;
            cameraPan.setPan(panForZoomAtCanvas(cameraPan.getPan(), e.pointer, this.worldScene.viewport, from, to));
          }),
          (this.handleMinimapClick = (e) => {
            this.executeMinimapClickCommand(e, !1);
          }),
          (this.handleMinimapRightClick = (e) => {
            this.executeMinimapClickCommand(e, !0);
          }),
          (this.handleMinimapMouseOver = () => {
            this.isMinimapHover = true;
            this.currentMode?.hover(undefined, true);
          }),
          (this.handleMinimapMouseMove = (e) => {
            this.minimapHoverTile = e;
            const t = e ? this.minimapHandler.getHover(e) : undefined;
            this.currentMode
              ? this.currentMode.hover(t, !0)
              : this.updateDefaultAction(t, this.unitSelectionHandler.getSelectedUnits(), this.lastKeyMods);
          }),
          (this.handleMinimapMouseOut = () => {
            (this.pointer.setPointerType(S.PointerType.Default),
              (this.isMinimapHover = !1),
              (this.minimapHoverTile = void 0));
          }));
      }
      init() {
        this.initialized ||
          (this.setupHandlers(),
          this.worldScene.add(this.targetLines),
          (this.initialized = !0),
          (this.hasFaultyCtrlLeftClick = i.isMacFirefox()),
          this.battleControlApi._setWorldInteraction(this),
          this.battleControlApi._notifyToggle(!0));
      }
      setShroud(e: MinimapShroud<MapTilePosition> | undefined): void {
        (this.mapHoverHandler.setShroud(e), this.minimapHandler.setShroud(e));
      }
      setupHandlers(): void {
        (this.pointerEvents.addEventListener('canvas', 'mousemove', this.handleMouseMove),
          this.pointerEvents.addEventListener('canvas', 'mousedown', this.handleMouseDown),
          this.pointerEvents.addEventListener('canvas', 'mouseup', this.handleMouseUp),
          this.pointerEvents.addEventListener('canvas', 'pointerprobe', this.handlePointerProbe),
          this.pointerEvents.addEventListener('canvas', 'wheel', this.handleWheel),
          this.pointerEvents.addEventListener('canvas', 'pinchstart', this.handlePinch),
          this.pointerEvents.addEventListener('canvas', 'pinchmove', this.handlePinch),
          this.pointerEvents.addEventListener('canvas', 'pinchend', this.handlePinch),
          this.document.addEventListener('keydown', this.handleKeyDown),
          this.document.addEventListener('keyup', this.handleKeyUp),
          this.mapHoverHandler.onHoverChange.subscribe(this.handleMapHoverChange),
          this.renderer.onFrame.subscribe(this.handleFrame),
          this.unitSelectionHandler.onUserSelectionChange.subscribe(this.handleSelectionChange),
          this.minimapHandler.minimap.onClick.subscribe(this.handleMinimapClick),
          this.minimapHandler.minimap.onRightClick.subscribe(this.handleMinimapRightClick),
          this.minimapHandler.minimap.onMouseOver.subscribe(this.handleMinimapMouseOver),
          this.minimapHandler.minimap.onMouseMove.subscribe(this.handleMinimapMouseMove),
          this.minimapHandler.minimap.onMouseOut.subscribe(this.handleMinimapMouseOut),
          this.tooltipHandler.init());
      }
      teardownHandlers(): void {
        (this.pointerEvents.removeEventListener('canvas', 'mousemove', this.handleMouseMove),
          this.pointerEvents.removeEventListener('canvas', 'mousedown', this.handleMouseDown),
          this.pointerEvents.removeEventListener('canvas', 'mouseup', this.handleMouseUp),
          this.pointerEvents.removeEventListener('canvas', 'pointerprobe', this.handlePointerProbe),
          this.pointerEvents.removeEventListener('canvas', 'wheel', this.handleWheel),
          this.pointerEvents.removeEventListener('canvas', 'pinchstart', this.handlePinch),
          this.pointerEvents.removeEventListener('canvas', 'pinchmove', this.handlePinch),
          this.pointerEvents.removeEventListener('canvas', 'pinchend', this.handlePinch),
          this.document.removeEventListener('keydown', this.handleKeyDown),
          this.document.removeEventListener('keyup', this.handleKeyUp),
          this.mapHoverHandler.onHoverChange.unsubscribe(this.handleMapHoverChange),
          this.renderer.onFrame.unsubscribe(this.handleFrame),
          this.unitSelectionHandler.onUserSelectionChange.unsubscribe(this.handleSelectionChange),
          this.unitSelectionHandler.cancelBoxSelect(),
          this.minimapHandler.minimap.onClick.unsubscribe(this.handleMinimapClick),
          this.minimapHandler.minimap.onRightClick.unsubscribe(this.handleMinimapRightClick),
          this.minimapHandler.minimap.onMouseOver.unsubscribe(this.handleMinimapMouseOver),
          this.minimapHandler.minimap.onMouseMove.unsubscribe(this.handleMinimapMouseMove),
          this.minimapHandler.minimap.onMouseOut.unsubscribe(this.handleMinimapMouseOut),
          this.tooltipHandler.dispose(),
          this.mapScrollHandler.cancel(),
          this.arrowScrollHandler.cancel(),
          this.customScrollHandler.cancel());
      }
      dispose(): void {
        (this.initialized &&
          this.enabled &&
          (this.teardownHandlers(),
          this.pointer.setPointerType(S.PointerType.Default),
          this.battleControlApi._setWorldInteraction(void 0),
          this.battleControlApi._notifyToggle(!1)),
          this.currentMode?.dispose(),
          this.mapScrollHandler.dispose(),
          this.cameraPanHandler.dispose(),
          this.mapHoverHandler.dispose(),
          this.unitSelectionHandler.dispose(),
          this.chatTypingHandler?.dispose(),
          this.keyboardHandler.dispose(),
          this.worldScene.remove(this.targetLines),
          this.targetLines.dispose(),
          this.tooltipHandler.dispose());
      }
      setEnabled(e: boolean): void {
        this.enabled !== e &&
          ((this.enabled = e)
            ? this.setupHandlers()
            : (this.teardownHandlers(),
              this.cancelMouseUp(),
              this.cancelKeyUp(),
              this.pointer.setPointerType(S.PointerType.Default),
              this.chatTypingHandler?.endTyping()),
          this.battleControlApi._setWorldInteraction(e ? this : void 0),
          this.battleControlApi._notifyToggle(e));
      }
      isEnabled(): boolean {
        return this.enabled;
      }
      hasCanvasCommandHandlers(): boolean {
        return this.pointerEvents.hasCanvasEventListener('mousedown', this.handleMouseDown) &&
          this.pointerEvents.hasCanvasEventListener('mouseup', this.handleMouseUp);
      }
      pausePanning(): void {
        (this.cameraPanHandler.setPaused(!0), this.mapScrollHandler.setPaused(!0));
      }
      unpausePanning(): void {
        (this.cameraPanHandler.setPaused(!1), this.mapScrollHandler.setPaused(!1));
      }
      setMode(e: InteractionMode<WorldInteractionHover> | undefined): void {
        // Release portrait targeting before the newly selected mode enters.
        if (e) this.battleControlApi._notifyInteractionModeEnter();
        var t;
        (this.currentMode !== e && (this.currentMode?.cancel?.(), this.pointer.setPointerType(S.PointerType.Default)),
          (this.currentMode = e),
          (this.clearModeOnSelectionChange = !1),
          e &&
            (this.unitSelectionHandler.cancelBoxSelect(),
            this.unitSelectionHandler.deselectAll(),
            (this.clearModeOnSelectionChange = !0),
            e.enter(),
            this.mapHoverHandler.update(this.pointer.getPosition(), !0),
            (t = this.getCurrentHover()) && e.hover(t, this.isMinimapHover)));
      }
      getMode(): InteractionMode<WorldInteractionHover> | undefined {
        return this.currentMode;
      }
      getLastKeyModifiers(): WorldInteractionKeyboardModifiers | undefined {
        return this.lastKeyMods;
      }
      virtualTap(e: WorldInteractionPoint | undefined, t: WorldInteractionKeyboardModifiers | undefined, i = !1): boolean {
        if (!e || !this.defaultActionHandler || !this.mapHoverHandler || !this.unitSelectionHandler) return !1;
        var r = this.worldScene?.viewport;
        if (!r || e.x < r.x || e.y < r.y || e.x >= r.x + r.width || e.y >= r.y + r.height) return !1;
        this.mapHoverHandler.update(e, !0);
        var s = this.mapHoverHandler.getCurrentHover();
        if (!s) return !1;
        var a = this.unitSelectionHandler.getSelectedUnits?.() ?? [],
          n = t ?? this.lastKeyMods;
        return !!this.defaultActionHandler.execute(s, a, l.ActionFilter.All, !1, !!i, n);
      }
      registerKeyCommand(e: unknown, t: unknown): this {
        return (this.keyboardHandler.registerCommand(e, t), this);
      }
      unregisterKeyCommand(e: unknown): this {
        return (this.keyboardHandler.unregisterCommand(e), this);
      }
      applyKeyModifiers(e: WorldInteractionKeyboardModifiers): void {
        ((this.lastKeyMods = e),
          this.currentMode ||
            (this.maybePan && this.hasDragged) ||
            this.mapScrollHandler.isScrolling() ||
            this.updateDefaultAction(this.getCurrentHover(), this.unitSelectionHandler.getSelectedUnits(), e));
      }
      updateDefaultAction(e: WorldInteractionHover | undefined, t: UnitSelectionObject[], i: WorldInteractionModifiers | undefined): void {
        var r = this.mapScrollHandler.isScrolling();
        (e
          ? (this.defaultActionHandler.update(e, t, this.isRightClickMove(), i, this.isMinimapHover),
            r || this.pointer.setPointerType(this.defaultActionHandler.getPointerType(this.isMinimapHover)))
          : r || this.pointer.setPointerType(this.isMinimapHover ? S.PointerType.Mini : S.PointerType.Default),
          (this.lastDefaultActionUpdate = this.lastFrameTime));
      }
      beginDragIfMoved(pointer: WorldInteractionPoint): void {
        if (this.hasDragged || this.isClickRange(pointer)) return;
        this.hasDragged = true;
        if (!this.currentMode && this.mousePressed === 0) {
          this.unitSelectionHandler.startBoxSelect(this.clickOrigin);
        }
      }
      processMouseMove(e: WorldInteractionPointerEvent): void {
        var t = this.mapScrollHandler.isScrolling();
        (void 0 === this.mousePressed
          ? e.isTouch || this.mapScrollHandler.update(e.pointer)
          : this.beginDragIfMoved(e.pointer),
          !this.currentMode ||
            this.mapScrollHandler.isScrolling() ||
            (this.maybePan && this.hasDragged) ||
            (!this.isMinimapHover && t && this.pointer.setPointerType(S.PointerType.Default),
            this.mapHoverHandler.update(e.pointer),
            this.currentMode.hover(this.getCurrentHover(), this.isMinimapHover)),
          void 0 === this.mousePressed
            ? this.mapScrollHandler.isScrolling() ||
              (this.mapHoverHandler.update(e.pointer),
              this.currentMode ||
                this.updateDefaultAction(this.getCurrentHover(), this.unitSelectionHandler.getSelectedUnits(), e))
            : (!this.hasDragged ||
              ((this.currentMode || (this.isRightClickMove() && 2 === this.mousePressed)) && !this.maybePan)
                ? this.mapHoverHandler.update(e.pointer)
                : this.mapHoverHandler.finish(),
              this.hasDragged &&
                (this.maybePan
                  ? this.cameraPanHandler.update(e.pointer, e.isTouch)
                  : this.currentMode ||
                    (this.isRightClickMove() && 2 === this.mousePressed) ||
                    (this.pointer.setPointerType(S.PointerType.Default),
                    this.unitSelectionHandler.updateBoxSelect(e.pointer)))));
      }
      handleDefaultClickAction(e: boolean, t: boolean, i: boolean, r: boolean, s: WorldInteractionPointerEvent, a: WorldInteractionHover | undefined): void {
        var n, o;
        a &&
          ((n = this.unitSelectionHandler.getSelectedUnits()),
          (o = e ? (t ? l.ActionFilter.NoSelect : l.ActionFilter.SelectOnly) : l.ActionFilter.All),
          this.defaultActionHandler.execute(
            a,
            n,
            o,
            e && !t,
            i,
            r
              ? {
                  ...s,
                  ctrlKey: !0,
                }
              : s,
          ));
      }
      cancelMouseUp(): void {
        void 0 !== this.mousePressed &&
          ((this.queuedMouseMoveEvent = void 0),
          (this.pointerEvents.intersectionsEnabled = !0),
          (this.mousePressed = void 0),
          (this.mousePressedTouchId = void 0),
          this.maybePan && ((this.maybePan = !1), this.cameraPanHandler.finish()),
          this.currentMode && (this.currentMode.cancel?.(), (this.currentMode = void 0)),
          this.unitSelectionHandler.cancelBoxSelect());
      }
      cancelKeyUp(): void {
        if (this.lastKeyboardEvent?.type === 'keydown') {
          const release = new KeyboardEvent('keyup', {
            key: this.lastKeyboardEvent.key,
            keyCode: this.lastKeyboardEvent.keyCode,
            ctrlKey: false,
            altKey: false,
            shiftKey: false,
            metaKey: false,
          });
          this.handleKeyUp(release);
        } else if (this.lastKeyMods?.ctrlKey || this.lastKeyMods?.altKey || this.lastKeyMods?.shiftKey || this.lastKeyMods?.metaKey) {
          // Virtual controls have no keydown event. Release their modifiers before the API detaches on disable.
          this.applyKeyModifiers({ ctrlKey: false, altKey: false, shiftKey: false, metaKey: false });
        }
      }
      isClickRange(e: WorldInteractionPoint): boolean {
        return Math.abs(e.x - this.clickOrigin.x) <= 7 && Math.abs(e.y - this.clickOrigin.y) <= 7;
      }
      isRightClickPanAllowed(): boolean {
        return this.rightClickScroll.value;
      }
      isRightClickMove(): boolean {
        return this.rightClickMove.value;
      }
      executeMinimapClickCommand(e: WorldInteractionPoint, t: boolean): void {
        let i = !1;
        var r, s;
        (t === this.isRightClickMove() &&
          ((r = this.minimapHandler.getHover(e)),
          this.currentMode
            ? !1 !== this.currentMode.execute(r, !0) && ((this.currentMode = void 0), (i = !0))
            : ((s = this.unitSelectionHandler.getSelectedUnits()),
              (i = this.defaultActionHandler.execute(r, s, l.ActionFilter.All, !1, !1, this.lastKeyMods, !0)))),
          i || this.minimapHandler.panToTile(e));
      }
      getCurrentHover(): WorldInteractionHover | undefined {
        return this.isMinimapHover
          ? this.minimapHoverTile
            ? this.minimapHandler.getHover(this.minimapHoverTile)
            : void 0
          : this.mapHoverHandler.getCurrentHover();
      }
    }
export { r as WorldInteraction };
