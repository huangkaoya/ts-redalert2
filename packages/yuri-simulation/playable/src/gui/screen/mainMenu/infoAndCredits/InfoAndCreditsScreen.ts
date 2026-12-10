import * as React from 'react';
import { ReportBug } from '../main/ReportBug';
import { MainMenuScreen } from '../MainMenuScreen';
import { ScreenType } from '../ScreenType';
import type { MainMenuStrings } from '../MainMenuScreenTypes';

interface InfoAndCreditsConfig {
  discordUrl: string | undefined;
  donateUrl: string | undefined;
}

interface InfoAndCreditsMessageBoxApi {
  show(content: React.ReactElement, confirmLabel: string): void;
}

let __export_InfoAndCreditsScreen: typeof n;
class n extends MainMenuScreen {
  strings: MainMenuStrings;
  config: InfoAndCreditsConfig;
  messageBoxApi: InfoAndCreditsMessageBoxApi;
  title: string;

  constructor(e: MainMenuStrings, t: InfoAndCreditsConfig, i: InfoAndCreditsMessageBoxApi) {
    (super(),
      (this.strings = e),
      (this.config = t),
      (this.messageBoxApi = i),
      (this.title = this.strings.get('TS:InfoAndCredits')));
  }
  onEnter(): void {
    let e = this.strings;
    const t = this.config.discordUrl,
      i = this.config.donateUrl;
    (this.controller!.setSidebarButtons([
      ...(this.controller!.hasScreen(ScreenType.PatchNotes)
        ? [
            {
              label: e.get('TS:PatchNotes'),
              tooltip: e.get('STT:PatchNotes'),
              onClick: () => {
                this.controller?.pushScreen(ScreenType.PatchNotes);
              },
            },
          ]
        : []),
      ...(t
        ? [
            {
              label: e.get('TS:ReportBug'),
              tooltip: e.get('TS:ReportBugTT'),
              onClick: () => {
                this.messageBoxApi.show(
                  React.createElement(ReportBug, {
                    discordUrl: t,
                    strings: this.strings,
                  }),
                  this.strings.get('GUI:OK'),
                );
              },
            },
          ]
        : []),
      ...(i
        ? [
            {
              label: e.get('TS:Donate'),
              onClick: () => {
                (window.open(i, '_blank'), window.gtag?.('event', 'donate_click'));
              },
            },
          ]
        : []),
      {
        label: e.get('GUI:ViewCredits'),
        onClick: () => {
          this.controller?.pushScreen(ScreenType.Credits);
        },
      },
      {
        label: this.strings.get('GUI:Back'),
        isBottom: !0,
        onClick: () => {
          this.controller?.leaveCurrentScreen();
        },
      },
    ]),
      this.controller!.showSidebarButtons(),
      this.controller!.toggleMainVideo(!0),
      this.controller!.setMainComponent());
  }
  async onLeave(): Promise<void> {
    await this.controller!.hideSidebarButtons();
  }
  async onStack(): Promise<void> {
    await this.onLeave();
  }
  onUnstack(): void {
    this.onEnter();
  }
}
__export_InfoAndCreditsScreen = n;
export { __export_InfoAndCreditsScreen as InfoAndCreditsScreen };
