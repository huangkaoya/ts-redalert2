import { EventDispatcher } from '../../util/event';
import type { EventLike } from '../../util/event';

export interface ControllerScreen {
  preventUnload?: boolean;
  setController(controller: unknown | undefined): void;
  onEnter(params: unknown): void | Promise<void>;
  onLeave(): void | Promise<void>;
  onStack?(): void | Promise<void>;
  onUnstack?(params: unknown): void;
  onViewportChange?(): void;
}

let __export_Controller: typeof r;
class r<ScreenKey = unknown, Screen extends ControllerScreen = ControllerScreen> {
  screens: Map<ScreenKey, Screen>;
  screenStack: Screen[];
  _onScreenChange: EventDispatcher<ScreenKey | undefined, r<ScreenKey, Screen>>;
  private destroyed = false;
  private navigationTail: Promise<void> = Promise.resolve();

  constructor() {
    ((this.screens = new Map()), (this.screenStack = []), (this._onScreenChange = new EventDispatcher()));
  }

  get onScreenChange(): EventLike<ScreenKey | undefined, r<ScreenKey, Screen>> {
    return this._onScreenChange.asEvent();
  }

  get isDestroyed(): boolean {
    return this.destroyed;
  }

  addScreen(screenKey: ScreenKey, screen: Screen): void {
    if (this.destroyed) throw new Error('Cannot add a screen to a destroyed controller');
    (this.screens.set(screenKey, screen), screen.setController(this));
  }

  hasScreen(screenKey: ScreenKey): boolean {
    return this.screens.has(screenKey);
  }

  async leaveCurrentScreen(): Promise<void> {
    await this.popScreen();
  }

  async goToScreenBlocking(screenKey: ScreenKey, params: unknown): Promise<void> {
    const navigate = async (): Promise<void> => {
      if (this.destroyed) return;
      for (; this.screenStack.length; ) {
        await this.leaveCurrentScreen();
        if (this.destroyed) return;
      }
      await this.pushScreen(screenKey, params);
    };
    return this.queueNavigation(navigate);
  }

  protected queueNavigation(navigate: () => Promise<void>): Promise<void> {
    const pending = this.navigationTail.then(() => this.destroyed ? undefined : navigate());
    // A failed navigation is returned to its caller; it must not poison later
    // explicit navigation requests on this still-live controller.
    this.navigationTail = pending.then(() => undefined, () => undefined);
    return pending;
  }

  goToScreen(screenKey: ScreenKey, params: unknown): void {
    this.goToScreenBlocking(screenKey, params);
  }

  async pushScreen(screenKey: ScreenKey, params: unknown): Promise<void> {
    if (this.destroyed) return;
    const screen = this.screens.get(screenKey);
    if (!screen) {
      // The thrown message names only the requested key, which is not enough to tell
      // which of the several controllers was asked or what it had registered. Record
      // both so the caller that requests an unregistered screen can be identified.
      if (typeof window !== 'undefined')
        window.__ra2webClientIncidentReporter?.addBreadcrumb?.('screen_push', 'Unregistered screen requested', {
          requested: String(screenKey),
          registered: [...this.screens.keys()].map((key) => String(key)),
          stackDepth: this.screenStack.length,
        });
      throw new Error('Invalid screen type ' + screenKey);
    }
    if (this.screenStack.length) await this.screenStack[this.screenStack.length - 1].onStack?.();
    if (this.destroyed) return;
    this.screenStack.push(screen);
    this._onScreenChange.dispatch(this, screenKey);
    if (!this.destroyed) screen.onEnter(params);
  }

  async popScreen(params?: unknown): Promise<void> {
    if (this.destroyed) return;
    if (this.screenStack.length) {
      await this.screenStack.pop()!.onLeave();
      if (this.destroyed) return;
      this._onScreenChange.dispatch(this, void 0);
    }
    if (!this.destroyed && this.screenStack.length)
      this.screenStack[this.screenStack.length - 1].onUnstack?.(params);
  }

  rerenderCurrentScreen(): void {
    this.screenStack.length && this.screenStack[this.screenStack.length - 1].onViewportChange?.();
  }

  getCurrentScreen(): Screen | undefined {
    return this.screenStack.length ? this.screenStack[this.screenStack.length - 1] : void 0;
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    for (const screen of this.screens.values()) screen.setController(void 0);
    (this.screens.clear(), (this.screenStack.length = 0));
  }
}
__export_Controller = r;
export { __export_Controller as Controller };
