import { FullScreen } from '../../../FullScreen';
import { getHumanReadableKey } from '../../options/component/getHumanReadableKey';
import { GameMenuScreen } from '../GameMenuScreen';
import { type GameMenuQuitConfirmParams } from './ScreenParamsMap';
import { ScreenType } from './ScreenType';

interface GameMenuHomeController {
  pushScreen(screenType: ScreenType, params?: unknown): Promise<void>;
  setSidebarButtons(buttons: GameMenuHomeSidebarButton[]): void;
  showSidebarButtons(): void;
  hideSidebarButtons(): void;
  toggleContentAreaVisibility(visible: boolean): void;
}

interface GameMenuHomeSidebarButton {
  label: string;
  tooltip?: string;
  disabled?: boolean;
  isBottom?: boolean;
  onClick(): void | Promise<void>;
}

let __export_GameMenuHomeScreen: typeof GameMenuHomeScreen;
class GameMenuHomeScreen extends GameMenuScreen<GameMenuHomeController> {
  strings: StringLookup;
  fullScreen: InstanceType<typeof FullScreen>;
  params!: GameMenuQuitConfirmParams;

  constructor(strings: StringLookup, fullScreen: InstanceType<typeof FullScreen>) {
    super();
    this.strings = strings;
    this.fullScreen = fullScreen;
  }

  onEnter(params: GameMenuQuitConfirmParams): void {
    ((this.params = params), this.controller!.toggleContentAreaVisibility(!0), this.initView(params));
  }

  initView(params: GameMenuQuitConfirmParams): void {
    const strings = this.strings;
    const buttons: GameMenuHomeSidebarButton[] = [
      {
        label: strings.get('GUI:Options'),
        onClick: () => {
          this.controller?.pushScreen(ScreenType.Options);
        },
      },
      {
        label: strings.get('GUI:Fullscreen', getHumanReadableKey(FullScreen.hotKey)),
        tooltip: strings.get('STT:Fullscreen'),
        disabled: !this.fullScreen.isAvailable(),
        onClick: () => this.fullScreen.toggle(),
      },
      {
        label: strings.get('GUI:AbortMission'),
        onClick: () => {
          this.controller?.pushScreen(ScreenType.QuitConfirm, this.params);
        },
      },
      {
        label: strings.get('GUI:ResumeMission'),
        isBottom: !0,
        onClick: params.onCancel,
      },
    ];
    (this.controller!.setSidebarButtons(buttons), this.controller!.showSidebarButtons());
  }

  async onLeave(): Promise<void> {
    (this.controller!.hideSidebarButtons(), this.controller!.toggleContentAreaVisibility(!1));
  }

  async onStack(): Promise<void> {
    this.controller!.hideSidebarButtons();
  }

  onUnstack(): void {
    this.initView(this.params);
  }
}
__export_GameMenuHomeScreen = GameMenuHomeScreen;
export { __export_GameMenuHomeScreen as GameMenuHomeScreen };
