import { MusicType } from '../../../../engine/sound/Music';
import { MainMenuScreen } from '../MainMenuScreen';
import type { MainMenuSidebarButton, MainMenuStrings } from '../MainMenuScreenTypes';
import { ScreenType } from '../ScreenType';

export class SinglePlayerScreen extends MainMenuScreen {
  readonly title: string;
  readonly musicType = MusicType.Intro;

  constructor(
    private readonly strings: MainMenuStrings,
    private readonly yuri = false,
    private readonly openOriginal?: () => void,
  ) {
    super();
    this.title = strings.get('GUI:Demo');
  }

  onEnter(): void {
    const campaignTooltip = this.strings.get('STT:Campaign');
    const campaignButtons: MainMenuSidebarButton[] = [];
    if (this.openOriginal) {
      campaignButtons.push({
        label: this.strings.get('TS:Ra2Campaign'),
        tooltip: campaignTooltip,
        onClick: this.openOriginal,
      });
    }
    this.controller!.setSidebarButtons([
      ...campaignButtons,
      {
        label: this.strings.get(this.yuri ? 'TS:YuriCampaign' : 'GUI:Campaign'),
        tooltip: campaignTooltip,
        onClick: () => this.controller?.goToScreen(ScreenType.Campaign),
      },
      {
        label: this.strings.get('GUI:SkirmishGame'),
        tooltip: this.strings.get('STT:Demo'),
        onClick: () => this.controller?.goToScreen(ScreenType.Skirmish),
      },
      {
        label: this.strings.get('GUI:Back'),
        isBottom: true,
        onClick: () => this.controller?.goToScreen(ScreenType.Home),
      },
    ]);
    this.controller!.toggleMainVideo(true);
    this.controller!.showSidebarButtons();
  }

  async onLeave(): Promise<void> {
    await this.controller!.hideSidebarButtons();
  }
}

export class CampaignReturnScreen extends MainMenuScreen {
  constructor(private readonly returnToSinglePlayer: () => void) {
    super();
  }

  onEnter(): void {
    this.returnToSinglePlayer();
  }
}
