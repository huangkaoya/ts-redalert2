import { Controller } from '../Controller';
import { SoundKey } from '../../../engine/sound/SoundKey';
import { ChannelType } from '../../../engine/sound/ChannelType';
import { ScreenType } from './ScreenType';
import { noteWerhdPhase } from '../../../game/api/WerhdClient';
import { SinglePlayerAccessGuard, type AuthorizeSinglePlayer } from '../SinglePlayerAccessGuard';
import type { MainMenuSidebarButton } from './MainMenuScreenTypes';
import type {
  MainMenuControllerScreen,
  MainMenuMusic,
  MainMenuSound,
  MainMenuView,
} from './MainMenuControllerTypes';

let __export_MainMenuController: typeof MainMenuController;
class MainMenuController extends Controller<ScreenType, MainMenuControllerScreen> {
  private readonly singlePlayerAccess: SinglePlayerAccessGuard;
  private navigationEpoch = 0;
  private accessEpoch = 0;

  constructor(
    readonly mainMenu: MainMenuView,
    readonly sound: MainMenuSound,
    readonly music: MainMenuMusic | undefined,
    authorizeSinglePlayer?: AuthorizeSinglePlayer,
  ) {
    super();
    this.singlePlayerAccess = new SinglePlayerAccessGuard(authorizeSinglePlayer);
  }

  async goToScreenBlocking(screen: ScreenType, params: unknown): Promise<void> {
    if (!this.singlePlayerAccess.enabled) return super.goToScreenBlocking(screen, params);
    const epoch = ++this.navigationEpoch;
    ++this.accessEpoch;
    this.singlePlayerAccess.cancel();
    return this.queueNavigation(async () => {
      if (this.isDestroyed || epoch !== this.navigationEpoch) return;
      while (this.screenStack.length) {
        await this.leaveCurrentScreen();
        if (this.isDestroyed || epoch !== this.navigationEpoch) return;
      }
      await this.pushScreen(screen, params);
    });
  }

  goToScreen(screen: ScreenType, params: unknown): void {
    super.goToScreen(screen, params);
  }

  async pushScreen(screen: ScreenType, params: unknown): Promise<void> {
    if (this.isDestroyed) return;
    const epoch = ++this.accessEpoch;
    this.singlePlayerAccess.cancel();
    if (this.singlePlayerAccess.enabled && (screen === ScreenType.SinglePlayer || screen === ScreenType.Campaign || screen === ScreenType.Skirmish)) {
      const allowed = await this.singlePlayerAccess.check();
      if (this.isDestroyed || epoch !== this.accessEpoch || allowed === undefined) return;
      if (!allowed) {
        if (!this.screenStack.length) await this.pushScreen(ScreenType.Home, undefined);
        return;
      }
    }
    this.setMainComponent();
    this.mainMenu.setSidebarTitle('');
    await super.pushScreen(screen, params);
    if (this.isDestroyed) return;
    noteWerhdPhase(screen === ScreenType.Score ? 'score' : 'menu');
    const currentScreen = this.screens.get(screen)!;
    if (currentScreen.title) this.mainMenu.setSidebarTitle(currentScreen.title);
    if (currentScreen.musicType !== undefined) {
      this.music?.play(currentScreen.musicType).catch((error) => console.warn('Failed to play menu music', error));
    }
  }

  async popScreen(params?: unknown): Promise<void> {
    if (this.isDestroyed) return;
    ++this.accessEpoch;
    this.singlePlayerAccess.cancel();
    this.setMainComponent();
    this.mainMenu.setSidebarTitle('');
    await super.popScreen(params);
    if (this.isDestroyed) return;
    const currentScreen = this.getCurrentScreen();
    if (currentScreen?.title) this.mainMenu.setSidebarTitle(currentScreen.title);
  }

  setSidebarButtons(buttons: MainMenuSidebarButton[], multiplayer = false): void {
    this.mainMenu.setButtons(buttons, multiplayer);
  }

  showSidebarButtons(): void {
    if (this.mainMenu.isSidebarCollapsed()) {
      this.sound.play(SoundKey.GUIMoveInSound, ChannelType.Ui);
      this.mainMenu.showButtons();
    }
  }

  setSidebarMpContent(content: unknown): void {
    this.mainMenu.setSidebarMpContent(content);
  }

  hideSidebarButtons(): Promise<void> | undefined {
    if (!this.mainMenu.isSidebarCollapsed()) {
      this.sound.play(SoundKey.GUIMoveOutSound, ChannelType.Ui);
      return new Promise((resolve) => {
        const listener = () => {
          this.mainMenu.onSidebarToggle.unsubscribe(listener);
          resolve();
        };
        this.mainMenu.onSidebarToggle.subscribe(listener);
        this.mainMenu.hideButtons();
      });
    }
  }

  toggleSidebarPreview(visible: boolean): void {
    this.mainMenu.toggleSidebarPreview(visible);
  }

  setSidebarPreview(preview?: unknown): void {
    this.mainMenu.setSidebarPreview(preview);
  }

  getSidebarPreviewSize(): unknown {
    return this.mainMenu.getSidebarPreviewSize();
  }

  toggleMainVideo(visible: boolean): void {
    this.mainMenu.toggleVideo(visible);
  }

  showVersion(version: unknown): void {
    this.mainMenu.showVersion(version);
  }

  hideVersion(): void {
    this.mainMenu.hideVersion();
  }

  setMainComponent(component?: unknown): void {
    this.mainMenu.setContentComponent(component);
  }

  destroy(): void {
    ++this.accessEpoch;
    this.singlePlayerAccess.cancel();
    this.setMainComponent(undefined);
    super.destroy();
  }
}
__export_MainMenuController = MainMenuController;
export { __export_MainMenuController as MainMenuController };
