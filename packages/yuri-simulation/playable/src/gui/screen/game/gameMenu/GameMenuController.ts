import { Controller } from '../../Controller';
import type { SidebarButton } from '../../SidebarButton';

export type { SidebarButton as GameMenuSidebarButton } from '../../SidebarButton';

interface GameMenuHud {
  showSidebarMenu(buttons: SidebarButton[]): void;
  hideSidebarMenu(): void;
  setMenuContentComponent(component: unknown): void;
  toggleMenuContentVisibility(visible: boolean): void;
}

let __export_GameMenuController: typeof i;
class i extends Controller<unknown> {
  hud: GameMenuHud;
  contentAreaVisible: boolean;
  sidebarButtons: SidebarButton[] | undefined;
  mainContentComponent: unknown;

  constructor(hud: GameMenuHud) {
    (super(), (this.hud = hud), (this.contentAreaVisible = !1));
  }

  async goToScreenBlocking(screenKey: unknown, params?: unknown): Promise<void> {
    return super.goToScreenBlocking(screenKey, params);
  }

  goToScreen(screenKey: unknown, params?: unknown): void {
    super.goToScreen(screenKey, params);
  }

  async pushScreen(screenKey: unknown, params?: unknown): Promise<void> {
    if (this.isDestroyed) return;
    (this.setMainComponent(void 0), await super.pushScreen(screenKey, params));
  }

  async popScreen(params?: unknown): Promise<void> {
    if (this.isDestroyed) return;
    (this.setMainComponent(void 0), await super.popScreen(params));
  }

  async close(): Promise<void> {
    return this.queueNavigation(async () => {
      for (; !this.isDestroyed && this.screenStack.length; ) await this.popScreen();
    });
  }

  setHud(hud: GameMenuHud): void {
    this.hud = hud;
  }

  setSidebarButtons(buttons: SidebarButton[]): void {
    this.sidebarButtons = buttons;
  }

  showSidebarButtons(): void {
    if (void 0 === this.sidebarButtons) throw new Error('Sidebar buttons should be set first');
    this.hud.showSidebarMenu(this.sidebarButtons);
  }

  hideSidebarButtons(): void {
    ((this.sidebarButtons = void 0), this.hud.hideSidebarMenu());
  }

  setMainComponent(component: unknown): void {
    ((this.mainContentComponent = component), this.hud.setMenuContentComponent(this.mainContentComponent));
  }

  toggleContentAreaVisibility(visible: boolean): void {
    ((this.contentAreaVisible = visible), this.hud.toggleMenuContentVisibility(visible));
  }

  rerenderCurrentScreen(): void {
    (super.rerenderCurrentScreen(),
      this.sidebarButtons && this.hud.showSidebarMenu(this.sidebarButtons),
      this.hud.setMenuContentComponent(this.mainContentComponent),
      this.hud.toggleMenuContentVisibility(this.contentAreaVisible));
  }

  destroy(): void {
    (super.destroy(), this.setMainComponent(void 0));
  }
}
__export_GameMenuController = i;
export { __export_GameMenuController as GameMenuController };
