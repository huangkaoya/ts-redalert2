import { CancellationTokenSource, OperationCanceledError } from '@puzzl/core/lib/async/cancellation';
import { ErrorHandler } from '../../../../ErrorHandler';
import { VirtualFile } from '../../../../data/vfs/VirtualFile';
import { MapDigest } from '../../../../engine/MapDigest';
import { MusicType } from '../../../../engine/sound/Music';
import { NO_TEAM_ID } from '../../../../game/gameopts/constants';
import type { GameOptions } from '../../../../network/gameopt/Parser';
import { RootController } from '../../RootController';
import type { HtmlReactElement } from '../../../HtmlReactElement';
import { HtmlViewComponent } from '../../../jsx/HtmlView';
import { jsx } from '../../../jsx/jsx';
import { MainMenuRoute } from '../MainMenuRoute';
import { MainMenuScreen } from '../MainMenuScreen';
import type {
  MainMenuJsxRenderer,
  MainMenuScreenController,
  MainMenuScreenParams,
  MainMenuStrings,
} from '../MainMenuScreenTypes';
import { ScreenType } from '../ScreenType';
import { CampaignSelect } from './CampaignSelect';
import {
  CampaignResourceGate,
  type CampaignResourceGateProps,
  type CampaignResourceGateState,
} from './CampaignResourceGate';
import { CampaignMissionList } from './CampaignMissionList';
import type {
  CampaignResourceInspection,
  CampaignResourceManager,
} from '../../../../engine/campaignRes/CampaignResourceManager';
import {
  getCampaignMission,
  getCampaignMissions,
  getFirstCampaignMission,
  type CampaignDifficulty,
  type CampaignEdition,
  type CampaignMission,
  type CampaignSide,
} from '../../../../game/campaign/CampaignMission';
import { setCampaignAssetResolver } from '../../../../game/campaign/CampaignAssetResolver';
import {
  getCampaignCinemaMode,
  setCampaignCinemaMode,
  type CampaignCinemaMode,
} from '../../../../game/campaign/CampaignCinemaPreference';
import type { CampaignCinemaModeChoice } from './CampaignCinemaModeControl';

type CampaignMapLoader = { load(name: string): Promise<VirtualFile> };

export type CampaignScreenParams = MainMenuScreenParams & {
  startMissionId?: string;
  campaignDifficulty?: CampaignDifficulty;
  campaignCinemaMode?: CampaignCinemaMode;
};

export class CampaignScreen extends MainMenuScreen<MainMenuScreenController> {
  readonly title: string;
  readonly musicType = MusicType.Intro;
  private starting = false;
  private showingMissionList = false;
  private campaignDifficulty: CampaignDifficulty = 'easy';
  private cinemaMode: CampaignCinemaMode = 'fast';
  private resourceState: CampaignResourceGateState = 'checking';
  private resourcesReady = false;
  private resourceInspection?: CampaignResourceInspection;
  private resourceProgress = 0;
  private resourceDownloading = false;
  private resourceGateElement?: HtmlReactElement<CampaignResourceGateProps>;
  private resourceError?: string;
  private resourceCancellation?: CancellationTokenSource;
  private enterGeneration = 0;
  private pendingDirectMission?: CampaignMission;

  constructor(
    private readonly rootController: InstanceType<typeof RootController>,
    private readonly strings: MainMenuStrings,
    private readonly jsxRenderer: MainMenuJsxRenderer,
    private readonly mapFileLoader: CampaignMapLoader,
    private readonly errorHandler: InstanceType<typeof ErrorHandler>,
    private readonly campaignResources: CampaignResourceManager,
    private readonly edition: CampaignEdition = 'ra2',
    private readonly leaveCampaignRuntime?: (error?: unknown) => void,
    private readonly showMenuResourceFailure?: (error: unknown) => void,
  ) {
    super();
    this.title = edition === 'yuri'
      ? strings.get('TS:YuriCampaign')
      : this.getString('TS:Ra2Campaign', strings.get('GUI:Campaign'));
  }

  onEnter(params?: CampaignScreenParams): void {
    const generation = ++this.enterGeneration;
    this.starting = false;
    this.cinemaMode = params?.campaignCinemaMode ?? getCampaignCinemaMode();
    if (params?.campaignDifficulty && ['easy', 'medium', 'hard'].includes(params.campaignDifficulty)) {
      this.campaignDifficulty = params.campaignDifficulty;
    }
    this.controller!.setSidebarMpContent(undefined);
    this.showingMissionList = new URLSearchParams(globalThis.location?.search ?? '').has('campaignMissionList');
    this.resourceState = 'checking';
    this.resourcesReady = false;
    this.resourceInspection = undefined;
    this.resourceProgress = 0;
    this.resourceDownloading = false;
    this.resourceGateElement = undefined;
    this.resourceError = undefined;
    const directMission = getCampaignMission(
      params?.startMissionId ??
        new URLSearchParams(globalThis.location?.search ?? '').get('campaignMission') ??
        undefined,
    );
    this.pendingDirectMission = directMission?.edition === this.edition ? directMission : undefined;
    this.renderResourceGate();
    this.updateSidebarButtons();
    this.controller!.toggleMainVideo(false);
    this.controller!.showSidebarButtons();
    void this.checkCampaignResources(generation);
  }

  private async checkCampaignResources(generation = this.enterGeneration): Promise<void> {
    this.resourceCancellation?.cancel();
    const cancellation = new CancellationTokenSource();
    this.resourceCancellation = cancellation;
    try {
      const inspection = await this.campaignResources.inspect(cancellation.token);
      if (generation !== this.enterGeneration || cancellation.token.isCancelled()) return;
      this.resourceInspection = inspection;
      if (inspection.state === 'ready') this.showReadyCampaign();
      else {
        this.resourceState = 'prompt';
        this.renderResourceGate();
        this.updateSidebarButtons();
      }
    } catch (error) {
      if (error instanceof OperationCanceledError || generation !== this.enterGeneration) return;
      this.showResourceError(error);
    } finally {
      if (this.resourceCancellation === cancellation) this.resourceCancellation = undefined;
    }
  }

  private async installCampaignResources(): Promise<void> {
    if (this.resourceState === 'downloading') return;
    const generation = this.enterGeneration;
    this.resourceCancellation?.cancel();
    const cancellation = new CancellationTokenSource();
    this.resourceCancellation = cancellation;
    this.resourceState = 'downloading';
    this.resourceProgress = 0;
    this.resourceError = undefined;
    this.renderResourceGate();
    this.updateSidebarButtons();
    try {
      await this.campaignResources.install({
        cancelToken: cancellation.token,
        onDownloadStateChange: downloading => {
          if (generation !== this.enterGeneration || cancellation.token.isCancelled()) return;
          this.resourceDownloading = downloading;
          this.renderResourceGate();
        },
        onProgress: (_loaded, _total, percent) => {
          if (generation !== this.enterGeneration || cancellation.token.isCancelled() || this.resourceProgress === percent) return;
          this.resourceProgress = percent;
          this.renderResourceGate();
        },
      });
      if (generation !== this.enterGeneration || cancellation.token.isCancelled()) return;
      this.resourceInspection = await this.campaignResources.inspect(cancellation.token);
      if (generation !== this.enterGeneration || cancellation.token.isCancelled()) return;
      this.showReadyCampaign();
    } catch (error) {
      if (error instanceof OperationCanceledError || generation !== this.enterGeneration) return;
      this.showResourceError(error);
    } finally {
      if (this.resourceCancellation === cancellation) this.resourceCancellation = undefined;
    }
  }

  private cancelCampaignDownload(): void {
    this.resourceCancellation?.cancel();
    this.resourceCancellation = undefined;
    if (this.showMenuResourceFailure) {
      this.backToSinglePlayer();
      return;
    }
    this.resourceState = 'prompt';
    this.resourceProgress = 0;
    this.resourceDownloading = false;
    this.renderResourceGate();
    this.updateSidebarButtons();
  }

  private showResourceError(error: unknown): void {
    console.error('Unable to load campaign resource package', error);
    if (this.showMenuResourceFailure) {
      this.backToSinglePlayer(error);
      return;
    }
    this.resourceState = 'error';
    this.resourceDownloading = false;
    this.resourceError = error instanceof Error ? error.message : String(error);
    this.renderResourceGate();
    this.updateSidebarButtons();
  }

  private showReadyCampaign(): void {
    this.resourcesReady = true;
    this.resourceGateElement = undefined;
    setCampaignAssetResolver(this.campaignResources, this.edition);
    this.renderCurrentPage();
    this.updateSidebarButtons();
    const directMission = this.pendingDirectMission;
    this.pendingDirectMission = undefined;
    if (directMission) void this.startMission(directMission, this.campaignDifficulty);
  }

  private renderResourceGate(): void {
    const props: CampaignResourceGateProps = {
      state: this.resourceState,
      strings: this.strings,
      manifestSize: this.resourceInspection?.totalBytes,
      progress: this.resourceProgress,
      downloading: this.resourceDownloading,
      errorMessage: this.resourceError,
      cinemaModeChoice: this.getCinemaModeChoice(),
      onInstall: () => this.installCampaignResources(),
      onCancel: () => this.cancelCampaignDownload(),
      onRetry: () => {
        this.resourceState = 'checking';
        this.resourceError = undefined;
        this.renderResourceGate();
        void this.checkCampaignResources();
      },
      onBack: () => this.backToSinglePlayer(),
    };
    if (this.resourceGateElement) {
      this.resourceGateElement.applyOptions(options => { Object.assign(options, props); });
      return;
    }
    const [view] = this.jsxRenderer.render(
      jsx(HtmlViewComponent, {
        width: '100%',
        height: '100%',
        component: CampaignResourceGate,
        props,
        innerRef: (element: HtmlReactElement<CampaignResourceGateProps>) => { this.resourceGateElement = element; },
      }),
    );
    this.controller!.setMainComponent(view);
  }

  private renderCurrentPage(): void {
    const pageProps = {
      strings: this.strings,
      cinemaModeChoice: this.getCinemaModeChoice(),
      initialDifficulty: this.campaignDifficulty,
      onDifficultyChange: (difficulty: CampaignDifficulty) => {
        this.campaignDifficulty = difficulty;
      },
    };
    const [view] = this.jsxRenderer.render(
      jsx(HtmlViewComponent, {
        width: '100%',
        height: '100%',
        component: this.showingMissionList ? CampaignMissionList : CampaignSelect,
        props: this.showingMissionList
          ? {
              ...pageProps,
              missions: getCampaignMissions(this.edition),
              onStartMission: (mission: CampaignMission, difficulty: CampaignDifficulty) =>
                this.startMission(mission, difficulty),
            }
          : {
              ...pageProps,
              edition: this.edition,
              onStartSide: (side: CampaignSide, difficulty: CampaignDifficulty) =>
                this.startMission(getFirstCampaignMission(side, this.edition), difficulty),
            },
      }),
    );
    this.controller!.setMainComponent(view);
  }

  private getCinemaModeChoice(): CampaignCinemaModeChoice | undefined {
    if (this.edition !== 'yuri') return undefined;
    return {
      initialMode: this.cinemaMode,
      onChange: (mode) => {
        this.cinemaMode = mode;
        setCampaignCinemaMode(mode);
      },
    };
  }

  private updateSidebarButtons(): void {
    this.controller!.setSidebarButtons([
      ...(this.resourcesReady
        ? [{
            label: this.getString(
              this.showingMissionList ? 'GUI:CampaignSelector' : 'GUI:CampaignMissionList',
              this.showingMissionList ? '战役选择' : '全部关卡',
            ),
            onClick: () => {
              this.showingMissionList = !this.showingMissionList;
              this.renderCurrentPage();
              this.updateSidebarButtons();
            },
          }]
        : []),
      {
        label: this.strings.get('GUI:Back'),
        isBottom: true,
        onClick: () => this.backToSinglePlayer(),
      },
    ]);
  }

  async onLeave(): Promise<void> {
    this.enterGeneration++;
    this.resourceGateElement = undefined;
    this.resourceCancellation?.cancel();
    this.resourceCancellation = undefined;
    this.controller!.setSidebarMpContent(undefined);
    await Promise.all([
      this.controller!.hideSidebarButtons(),
      this.campaignResources.waitForPendingOperations(),
    ]);
  }

  private backToSinglePlayer(error?: unknown): void {
    if (this.leaveCampaignRuntime) {
      this.leaveCampaignRuntime(error);
      return;
    }
    this.controller?.goToScreen(ScreenType.SinglePlayer);
    if (error !== undefined) this.showMenuResourceFailure?.(error);
  }

  private async startMission(mission: CampaignMission, difficulty: CampaignDifficulty): Promise<void> {
    if (this.starting) return;
    if (!this.campaignResources.isReady) throw new Error('Campaign resources are not ready');
    this.starting = true;
    this.campaignDifficulty = difficulty;
    const campaignCinemaMode = this.edition === 'yuri' ? this.cinemaMode : undefined;
    try {
      const mapFile = await this.mapFileLoader.load(mission.mapName);
      const playerName = 'Player 1';
      const options: GameOptions = {
        campaignId: mission.id,
        campaignDifficulty: difficulty,
        ...(campaignCinemaMode && { campaignCinemaMode }),
        gameSpeed: 6,
        credits: 0,
        unitCount: 0,
        shortGame: false,
        superWeapons: true,
        buildOffAlly: true,
        mcvRepacks: false,
        cratesAppear: false,
        gameMode: 1,
        hostTeams: false,
        mapTitle: this.getString(mission.uiNameKey, mission.sourceName),
        maxSlots: 1,
        mapOfficial: true,
        mapSizeBytes: mapFile.getSize(),
        mapName: mission.mapName,
        mapDigest: MapDigest.compute(mapFile),
        destroyableBridges: true,
        multiEngineer: false,
        noDogEngiKills: false,
        instantCapture: true,
        delayedOils: false,
        humanPlayers: [{ name: playerName, countryId: 0, colorId: 0, startPos: 0, teamId: NO_TEAM_ID }],
        aiPlayers: [],
      };
      this.rootController.createGame(
        `campaign-${mission.id}`,
        Date.now(),
        undefined,
        playerName,
        options,
        true,
        false,
        false,
        false,
        new MainMenuRoute(ScreenType.Campaign),
      );
    } catch (error) {
      this.starting = false;
      this.errorHandler.handle(error, this.strings.get('TXT_DOWNLOAD_FAILED'));
    }
  }

  private getString(key: string, fallback: string): string {
    const value = this.strings.get(key);
    return value === key ? fallback : value;
  }
}
