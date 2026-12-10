import { CompositeDisposable } from '../../../../util/disposable/CompositeDisposable';
import type { EventLike } from '../../../../util/event';
import { Tooltip } from './Tooltip';
import type { MapHoverHandler, MapHoverRenderable } from './MapHoverHandler';

interface TooltipObject extends ThreeObject3DLike {
  parent?: TooltipObject;
  userData: Record<string, unknown> & { tooltip?: string };
}

interface TooltipPointerEvent {
  intersection?: { object: TooltipObject };
  isTouch: boolean;
}

interface TooltipPointerEvents {
  addEventListener(target: TooltipObject | 'canvas', eventName: string, handler: (event: TooltipPointerEvent) => void): () => void;
}

interface TooltipPointer {
  getPosition(): Point2;
  pointerEvents: TooltipPointerEvents;
}

interface TooltipScene {
  viewport: ScreenRect;
  get3DObject(): TooltipObject;
  add(tooltip: Tooltip): void;
  remove(tooltip: Tooltip): void;
}

interface TooltipRenderer { onFrame: EventLike<number>; }
interface TooltipStrings extends StringLookup { has(key: string): boolean; }

class HoverTarget {
  entity: MapHoverRenderable | undefined;
  uiObject: TooltipObject | undefined;

  equals(other: HoverTarget): boolean {
    return (this.entity ?? this.uiObject) === (other.entity ?? other.uiObject);
  }

  copy(other: HoverTarget): void {
    this.entity = other.entity;
    this.uiObject = other.uiObject;
  }
}

export class TooltipHandler {
  static ZINDEX = 100;

  private readonly disposables = new CompositeDisposable();
  private readonly currentHover = new HoverTarget();
  private readonly lastHover = new HoverTarget();
  private tooltip: Tooltip | undefined;
  private isTouch = false;
  private needsHoverTimeReset = false;
  private paused = false;
  private hoverStartTime: number | undefined;
  private lastUpdate: number | undefined;
  private handleUiMouseMove: (event: TooltipPointerEvent) => void;
  private handleMouseDown: (event: TooltipPointerEvent) => void;
  private handleMouseUp: (event: TooltipPointerEvent) => void;
  private handleMouseWheel: (event: TooltipPointerEvent) => void;
  private onFrame: (time: number) => void;

  constructor(
    private mapHoverHandler: MapHoverHandler,
    private textColor: string,
    private pointer: TooltipPointer,
    private uiScene: TooltipScene,
    private renderer: TooltipRenderer,
    private strings: TooltipStrings,
    private debugText: { value: boolean },
  ) {
    this.handleUiMouseMove = (event) => {
      const target = event.intersection?.object;
      let tooltipTarget = target;
      while (tooltipTarget?.userData.tooltip === undefined && tooltipTarget?.parent) tooltipTarget = tooltipTarget.parent;
      this.currentHover.uiObject = tooltipTarget ?? target;
      if (this.hoverStartTime) this.needsHoverTimeReset = true;
      this.isTouch = event.isTouch;
    };
    this.handleMouseDown = () => { this.paused = true; this.reset(); };
    this.handleMouseUp = (event) => { this.paused = false; this.isTouch = event.isTouch; };
    this.handleMouseWheel = () => { this.reset(); };
    this.onFrame = (time) => {
      if (!this.lastUpdate || time - this.lastUpdate >= 1000 / 15) {
        this.lastUpdate = time;
        this.currentHover.entity = this.mapHoverHandler.getCurrentHover()?.entity;
        if (!this.paused) {
          if (this.currentHover.equals(this.lastHover)) {
            if (this.needsHoverTimeReset) { this.needsHoverTimeReset = false; this.hoverStartTime = time; }
            const hoverDelay = this.currentHover.entity ? 800 : 400;
            if (this.hoverStartTime && time - this.hoverStartTime > hoverDelay) {
              const tooltipText = this.getTooltipText(this.currentHover);
              if (tooltipText && !this.tooltip && !this.isTouch) {
                this.tooltip = new Tooltip(tooltipText, this.textColor, this.pointer, this.uiScene.viewport);
                this.tooltip.setZIndex(TooltipHandler.ZINDEX);
                this.uiScene.add(this.tooltip);
              }
            }
          } else {
            this.lastHover.copy(this.currentHover);
            this.hoverStartTime = undefined;
            this.destroyTooltip();
            if (this.getTooltipText(this.currentHover) !== undefined) this.hoverStartTime = time;
          }
        }
      }
    };
  }

  init(): void {
    this.disposables.add(this.pointer.pointerEvents.addEventListener(this.uiScene.get3DObject(), 'mousemove', this.handleUiMouseMove));
    this.disposables.add(
      this.pointer.pointerEvents.addEventListener('canvas', 'mousedown', this.handleMouseDown),
      this.pointer.pointerEvents.addEventListener('canvas', 'wheel', this.handleMouseWheel),
      this.pointer.pointerEvents.addEventListener('canvas', 'mouseup', this.handleMouseUp),
    );
    this.renderer.onFrame.subscribe(this.onFrame);
    this.disposables.add(() => this.renderer.onFrame.unsubscribe(this.onFrame));
  }

  reset(): void {
    this.destroyTooltip();
    if (this.hoverStartTime) this.needsHoverTimeReset = true;
  }

  private getTooltipText(target: HoverTarget): string | undefined {
    let text: string | undefined;
    if (target.entity) {
      const name = target.entity.getUiName?.();
      if (name !== undefined && name !== '') {
        if (name.includes('{')) text = name.replace(/\{([^}]+)\}/g, (_match, key) => this.strings.get(key));
        else if (this.strings.has(name) || name.match(/^NOSTR:/i)) text = this.strings.get(name);
      }
      if (this.debugText.value) text += ` (ID: ${target.entity.gameObject.id})`;
    } else if (target.uiObject) {
      text = target.uiObject.userData.tooltip;
    }
    return text;
  }

  private destroyTooltip(): void {
    if (this.tooltip) {
      this.uiScene.remove(this.tooltip);
      this.tooltip.destroy();
      this.tooltip = undefined;
    }
  }

  dispose(): void {
    this.disposables.dispose();
    this.destroyTooltip();
  }
}
