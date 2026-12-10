import { ScreenType } from '../ScreenType';
import { FullScreen } from '../../../FullScreen';
import { MusicType } from '../../../../engine/sound/Music';
import { getHumanReadableKey } from '../../options/component/getHumanReadableKey';
import { MainMenuScreen } from '../MainMenuScreen';
import { MainMenuRoute } from '../MainMenuRoute';
import type { MainMenuStrings } from '../MainMenuScreenTypes';

interface HomeScreenFullScreen {
  isAvailable(): boolean;
  toggle(): void;
}

let __export_HomeScreen: typeof l;
class l extends MainMenuScreen {
  strings: MainMenuStrings;
  fullScreen: HomeScreenFullScreen;
  appVersion: unknown;
  storageEnabled: boolean;
  quickMatchEnabled: boolean;
  title: string;
  musicType: (typeof MusicType)[keyof typeof MusicType];

  constructor(e: MainMenuStrings, t: HomeScreenFullScreen, i: unknown, r: boolean, s: boolean) {
    super();
    this.strings = e;
    this.fullScreen = t;
    this.appVersion = i;
    this.storageEnabled = r;
    this.quickMatchEnabled = s;
    this.title = this.strings.get('GUI:MainMenu');
    this.musicType = MusicType.Intro;
  }
  renderSidebarButtons(): void {
    const e = this.strings;
    this.controller!.setSidebarButtons([
      {
        label: e.get('GUI:QuickMatch'),
        tooltip: e.get('STT:WOLWelcomeQuickMatch'),
        disabled: !this.quickMatchEnabled,
        onClick: () => {
          this.controller?.goToScreen(ScreenType.Login, {
            afterLogin: (e: unknown) =>
              new MainMenuRoute(ScreenType.QuickGame, {
                messages: e,
              }),
          });
        },
      },
      {
        label: e.get('GUI:CustomMatch'),
        tooltip: e.get('STT:WOLWelcomeCustomMatch'),
        onClick: () => {
          this.controller?.goToScreen(ScreenType.Login, {
            afterLogin: (e: unknown) =>
              new MainMenuRoute(ScreenType.CustomGame, {
                messages: e,
              }),
          });
        },
      },
      {
        label: e.get('GUI:Demo'),
        tooltip: e.get('STT:Demo'),
        onClick: () => {
          this.controller?.goToScreen(ScreenType.SinglePlayer);
        },
      },
      {
        label: e.get('GUI:Replays'),
        tooltip: e.get('STT:Replays'),
        onClick: () => {
          this.controller?.pushScreen(ScreenType.ReplaySelection);
        },
      },
      ...(this.storageEnabled
        ? [
            {
              label: e.get('GUI:Mods'),
              tooltip: e.get('STT:Mods'),
              onClick: () => {
                this.controller?.pushScreen(ScreenType.ModSelection);
              },
            },
          ]
        : []),
      {
        label: e.get('TS:InfoAndCredits'),
        tooltip: e.get('STT:InfoAndCredits'),
        onClick: () => {
          this.controller?.pushScreen(ScreenType.InfoAndCredits);
        },
      },
      {
        label: e.get('GUI:Options'),
        tooltip: e.get('STT:MainButtonOptions'),
        onClick: () => {
          this.controller?.pushScreen(ScreenType.Options);
        },
      },
      {
        label: e.get('GUI:Fullscreen', getHumanReadableKey(FullScreen.hotKey)),
        tooltip: e.get('STT:Fullscreen'),
        isBottom: !0,
        disabled: !this.fullScreen.isAvailable(),
        onClick: () => this.fullScreen.toggle(),
      },
    ]);
  }
  onEnter(): void {
    (this.renderSidebarButtons(),
      this.controller!.showSidebarButtons(),
      this.controller!.toggleMainVideo(true),
      this.controller!.showVersion(this.appVersion));
  }
  async onLeave(): Promise<void> {
    (this.controller!.hideVersion(), await this.controller!.hideSidebarButtons());
  }
  async onStack(): Promise<void> {
    await this.onLeave();
  }
  onUnstack(): void {
    this.onEnter();
  }
}
__export_HomeScreen = l;
export { __export_HomeScreen as HomeScreen };
