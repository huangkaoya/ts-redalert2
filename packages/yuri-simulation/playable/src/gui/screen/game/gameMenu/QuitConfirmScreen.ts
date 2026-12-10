import { GameMenuScreen } from '../GameMenuScreen';
import type { SidebarButton } from '../../SidebarButton';
import type { GameMenuQuitConfirmParams } from './ScreenParamsMap';

interface QuitConfirmController {
  setSidebarButtons(buttons: SidebarButton[]): void;
  showSidebarButtons(): void;
  hideSidebarButtons(): void;
}

let __export_QuitConfirmScreen: typeof i;
class i extends GameMenuScreen<QuitConfirmController> {
  strings: StringLookup;

  constructor(strings: StringLookup) {
    (super(), (this.strings = strings));
  }

  onEnter(params: GameMenuQuitConfirmParams): void {
    this.initView(params);
  }

  initView(params: GameMenuQuitConfirmParams): void {
    const strings = this.strings;
    const buttons: SidebarButton[] = [
      {
        label: strings.get('GUI:Quit'),
        onClick: params.onQuit,
      },
      ...(params.observeAllowed
        ? [
            {
              label: strings.get('GUI:Observe'),
              onClick: params.onObserve!,
            },
          ]
        : []),
      {
        label: strings.get('GUI:ResumeMission'),
        isBottom: !0,
        onClick: params.onCancel,
      },
    ];

    (this.controller!.setSidebarButtons(buttons), this.controller!.showSidebarButtons());
  }

  async onLeave(): Promise<void> {
    this.controller!.hideSidebarButtons();
  }
}
__export_QuitConfirmScreen = i;
export { __export_QuitConfirmScreen as QuitConfirmScreen };
