import { RenderableContainer } from '../engine/gfx/RenderableContainer';
import type { RenderableChild } from '../engine/gfx/RenderableContainer';
import { WithPosition } from '../engine/renderable/WithPosition';
import { WithVisibility } from '../engine/renderable/WithVisibility';
import { EventDispatcher } from '../util/event';
import type { EventLike } from '../util/event';
import type { HtmlContainer } from './HtmlContainer';

export type UiObjectEventName = string;
export type UiObjectEventHandler = (event: unknown) => unknown;

export interface UiObjectPointerEvents {
  addEventListener(
    target: UiObject3D,
    eventName: UiObjectEventName,
    handler: UiObjectEventHandler,
    useCapture?: boolean,
  ): () => void;
}

export type UiObject3D = ThreeObject3DLike;

export interface UiObjectChild extends RenderableChild {
  getHtmlContainer(): HtmlContainer | undefined;
  destroy?(): void;
}

interface UiObjectEventHandlerEntry {
  eventName: UiObjectEventName;
  handler: UiObjectEventHandler;
  disposer?: () => void;
}

export class UiObject implements UiObjectChild {
  private rendered = false;
  private target: UiObject3D | undefined;
  private htmlContainer: HtmlContainer | undefined;
  private tooltip: string | undefined;
  private pointerEvents: UiObjectPointerEvents | undefined;
  private eventHandlers: UiObjectEventHandlerEntry[] = [];
  private withPosition: InstanceType<typeof WithPosition>;
  private withVisibility: InstanceType<typeof WithVisibility>;
  private container: InstanceType<typeof RenderableContainer>;
  private _onFrame = new EventDispatcher<number, UiObject>();
  private _onDispose = new EventDispatcher<void>();

  constructor(object?: UiObject3D, htmlContainer?: HtmlContainer) {
    if (object) this.set3DObject(object);
    if (htmlContainer) this.setHtmlContainer(htmlContainer);
    this.withPosition = new WithPosition();
    this.withVisibility = new WithVisibility();
    this.container = new RenderableContainer();
  }

  get onFrame(): EventLike<number, UiObject> {
    return this._onFrame.asEvent();
  }

  get onDispose(): EventLike<void> {
    return this._onDispose.asEvent();
  }

  static zIndexToWorld(zIndex: number): number {
    return -zIndex;
  }

  get3DObject(): UiObject3D | undefined {
    return this.target;
  }

  set3DObject(object: UiObject3D): void {
    this.target = object;
    this.target.matrixAutoUpdate = false;
  }

  getRenderableContainer(): InstanceType<typeof RenderableContainer> {
    return this.container;
  }

  getHtmlContainer(): HtmlContainer | undefined {
    return this.htmlContainer;
  }

  setHtmlContainer(htmlContainer: HtmlContainer): void {
    this.htmlContainer = htmlContainer;
  }

  setPosition(x: number, y: number): void {
    const z = this.withPosition.getPosition().z || 0;
    this.withPosition.setPosition(x, y, z);
    this.htmlContainer?.setPosition(x, y);
  }

  getPosition(): Point2 {
    const { x, y } = this.withPosition.getPosition();
    return { x, y };
  }

  setZIndex(zIndex: number): void {
    const position = this.withPosition.getPosition();
    this.withPosition.setPosition(position.x, position.y, UiObject.zIndexToWorld(zIndex));
  }

  setVisible(visible: boolean): void {
    this.withVisibility.setVisible(visible);
    this.htmlContainer?.setVisible(visible);
  }

  isVisible(): boolean {
    return this.withVisibility.isVisible();
  }

  setTooltip(tooltip: string | undefined): void {
    this.tooltip = tooltip;
    this.updateTooltip();
  }

  updateTooltip(): void {
    const object = this.get3DObject();
    if (object) object.userData.tooltip = this.tooltip;
  }

  setPointerEvents(pointerEvents: UiObjectPointerEvents): void {
    if (this.pointerEvents) throw new Error('A PointerEvents instance is already set');
    this.pointerEvents = pointerEvents;
  }

  protected getPointerEvents(): UiObjectPointerEvents | undefined {
    return this.pointerEvents;
  }

  addEventListener(eventName: UiObjectEventName, handler: UiObjectEventHandler): () => void {
    this.eventHandlers.push({ eventName, handler });
    if (this.rendered) this.setupEventListener(eventName, handler);
    return () => this.removeEventListener(eventName, handler);
  }

  removeEventListener(eventName: UiObjectEventName, handler: UiObjectEventHandler): void {
    const index = this.eventHandlers.findIndex((entry) => eventName === entry.eventName && handler === entry.handler);
    if (-1 !== index) {
      this.eventHandlers[index].disposer?.();
      this.eventHandlers.splice(index, 1);
    }
  }

  setupEventListener(eventName: UiObjectEventName, handler: UiObjectEventHandler): void {
    if (!this.pointerEvents) {
      throw new Error('A PointerEvents object must be provided prior to setting up an event listener');
    }
    const disposer = this.pointerEvents.addEventListener(this.get3DObject() as UiObject3D, eventName, handler);
    const entry = this.eventHandlers.find((candidate) => eventName === candidate.eventName && handler === candidate.handler);
    if (entry) entry.disposer = disposer;
  }

  create3DObject(): void {
    if (!this.get3DObject()) throw new Error('Expecting a THREE.Object3D to have been set by now');
    if (this.rendered) return;
    this.rendered = true;
    this.withPosition.matrixUpdate = true;
    this.withPosition.applyTo(this);
    this.withVisibility.applyTo(this);
    this.htmlContainer?.render();
    this.htmlContainer?.setPosition(this.withPosition.getPosition().x, this.withPosition.getPosition().y);
    this.htmlContainer?.setVisible(this.withVisibility.isVisible());
    this.container.set3DObject(this.get3DObject() as UiObject3D);
    this.container.create3DObject();
    this.updateTooltip();
    this.eventHandlers.forEach((entry) => this.setupEventListener(entry.eventName, entry.handler));
  }

  update(time: number, delta?: number): void {
    this.container.update(time, delta as number);
    this._onFrame.dispatch(this, time);
  }

  add(...children: UiObjectChild[]): void {
    this.container.add(...children);
    children
      .map((child) => child.getHtmlContainer())
      .forEach((htmlContainer) => {
        if (htmlContainer) {
          if (!this.htmlContainer) {
            throw new Error("Can't add an UiObject that defines an HTMLContainer to a parent that doesn't provide an HTML container.");
          }
          this.htmlContainer.add(htmlContainer);
        }
      });
  }

  remove(...children: UiObjectChild[]): void {
    children.map((child) => child.getHtmlContainer()).forEach((htmlContainer) => htmlContainer && this.htmlContainer?.remove(htmlContainer));
    this.container.remove(...children);
  }

  removeAll(): void {
    this.container.removeAll();
  }

  destroy(): void {
    (this.container.getChildren() as UiObjectChild[]).forEach((child) => child.destroy?.());
    this.htmlContainer?.unrender();
    this.eventHandlers.forEach((entry) => entry.disposer?.());
    this.eventHandlers.length = 0;
    this._onFrame = new EventDispatcher<number, UiObject>();
    (this._onDispose.dispatch as () => void)();
    this._onDispose = new EventDispatcher<void>();
  }
}
