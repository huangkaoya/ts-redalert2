import { isMemoryCompressionEnabled } from '../../../../util/MemoryCompressionRuntime';
import { LoadingScreenResources } from './LoadingScreenResources';
import { NO_TEAM_ID, OBS_COUNTRY_ID } from '../../../../game/gameopts/constants';
import { CompositeDisposable } from '../../../../util/disposable/CompositeDisposable';
import { PlayerConnectionStatus } from '../../../../network/gamestate/PlayerConnectionStatus';
import { LoadingScreenWrapperJsx, loadingScreenJsx as jsx } from './LoadingScreenJsx';
import { getLoadingPlayerDisplayName } from './LoadingScreenPlayer';
import { LoadingScreenRanks, type LoadingScreenRankService } from './LoadingScreenRanks';
import { prepareLoadingScreenMapPreview, type LoadingScreenMapFile, type LoadingScreenMapPreviewGeometry } from './LoadingScreenMapPreview';
import type {
  SpLoadingScreenGameResConfig,
  SpLoadingScreenInfo,
  SpLoadingScreenInstance,
  SpLoadingScreenPlayer,
  SpLoadingScreenRenderer,
  SpLoadingScreenRules,
  SpLoadingScreenStrings,
  SpLoadingScreenUiScene,
} from './SpLoadingScreenApiTypes';

const LoadingScreenWrapper = LoadingScreenWrapperJsx;

let __export_ReplayLoadingScreenApi: typeof ReplayLoadingScreenApi;
class ReplayLoadingScreenApi {
  players: SpLoadingScreenPlayer[] | undefined;
  mapName!: string;
  mapPreviewSrc: string | undefined;
  mapPreviewGeometry: LoadingScreenMapPreviewGeometry | undefined;
  loadingScreen: SpLoadingScreenInstance | undefined;
  lastRenderTime: number | undefined;
  lastLoadPercent: number;
  readonly disposables: CompositeDisposable;
  private readonly backgroundResources = new LoadingScreenResources();
  readonly handleLoadInfoUpdate: (loadPercent: number) => void;
  private readonly ranks: LoadingScreenRanks;
  private resourcesDownloading = false;

  constructor(
    readonly rules: SpLoadingScreenRules,
    readonly strings: SpLoadingScreenStrings,
    readonly uiScene: SpLoadingScreenUiScene,
    readonly jsxRenderer: SpLoadingScreenRenderer,
    readonly gameResConfig: SpLoadingScreenGameResConfig,
    rankService?: LoadingScreenRankService,
  ) {
    this.ranks = new LoadingScreenRanks(rankService);
    this.lastLoadPercent = 0;
    this.disposables = new CompositeDisposable();
    this.handleLoadInfoUpdate = (loadPercent) => {
      if (this.loadingScreen) {
        const now = performance.now();
        if (!this.lastRenderTime || now - this.lastRenderTime > 1000 / 15) {
          this.lastRenderTime = now;
          this.loadingScreen.applyOptions((options) => {
            options.playerInfos = this.createExtendedLoadingInfos(loadPercent);
          });
        }
      } else {
        this.createLoadingScreen(loadPercent);
      }
    };
  }

  start(players: SpLoadingScreenPlayer[], mapName: string, _localPlayerName?: string, _mapFileName?: string, mapFile?: LoadingScreenMapFile): void | Promise<void> {
    this.players = players;
    this.mapName = mapName;
    const preview = prepareLoadingScreenMapPreview(mapFile);
    this.mapPreviewSrc = preview?.src;
    this.mapPreviewGeometry = preview;
    // A replay must not display a newly fetched rank as a historical fact.
    this.ranks.start(players, () => {}, false);
    if (isMemoryCompressionEnabled()) return this.startPrepared();
    this.handleLoadInfoUpdate(0);
  }

  private async startPrepared(): Promise<void> {
    await this.backgroundResources.prepare(undefined, this.createExtendedLoadingInfos(0), this.gameResConfig.isCdn());
    try { this.handleLoadInfoUpdate(0); }
    catch (error) { this.backgroundResources.dispose(); throw error; }
  }

  onLoadProgress(loadPercent: number): void {
    const roundedLoadPercent = Math.floor(loadPercent);
    if (roundedLoadPercent > this.lastLoadPercent) {
      this.lastLoadPercent = roundedLoadPercent;
      this.handleLoadInfoUpdate(roundedLoadPercent);
    }
  }

  onDownloadStateChange(downloading: boolean): void {
    if (this.resourcesDownloading === downloading) return;
    this.resourcesDownloading = downloading;
    this.loadingScreen?.applyOptions(options => { options.resourcesDownloading = downloading; });
  }

  createExtendedLoadingInfos(loadPercent: number): SpLoadingScreenInfo[] {
    const colors = [...this.rules.getMultiplayerColors().values()];
    const countries = this.rules.getMultiplayerCountries();
    const isTeamGame = this.players?.every(
      (player) => player.countryId === OBS_COUNTRY_ID || player.teamId !== NO_TEAM_ID,
    );
    return this.players!
      .filter((player) => player.countryId !== OBS_COUNTRY_ID)
      .map((player) => ({
        name: getLoadingPlayerDisplayName(player, this.strings),
        status: PlayerConnectionStatus.Connected,
        loadPercent: player.isAi ? 100 : loadPercent,
        country: countries[player.countryId],
        color: colors[player.colorId]!.asHexString(),
        team: player.teamId,
        startPos: player.startPos,
        ...this.ranks.getInfo(player),
      }))
      .sort((left, right) =>
        isTeamGame
          ? Boolean(left.country) === Boolean(right.country)
            ? left.team - right.team
            : Number(right.country !== undefined) - Number(left.country !== undefined)
          : 0,
      );
  }

  createLoadingScreen(loadPercent: number): void {
    try {
      const [element] = this.jsxRenderer.render(
        jsx(LoadingScreenWrapper, {
          ref: (loadingScreen) => (this.loadingScreen = loadingScreen),
          strings: this.strings,
          rules: this.rules,
          viewport: this.uiScene.menuViewport,
          playerName: undefined,
          mapName: this.mapName,
          mapPreviewSrc: this.mapPreviewSrc,
          mapPreviewGeometry: this.mapPreviewGeometry,
          playerInfos: this.createExtendedLoadingInfos(loadPercent),
          resourcesDownloading: this.resourcesDownloading,
          gameResConfig: this.gameResConfig,
          preparedBackground: this.backgroundResources.getPreparedBackground(),
        }),
      );
      this.uiScene.add(element);
      this.disposables.add(
        element,
        () => this.uiScene.remove(element),
        () => (this.loadingScreen = undefined),
      );
    } catch (error) {
      if (isMemoryCompressionEnabled()) {
        this.backgroundResources.dispose();
        this.loadingScreen = undefined;
      }
      throw error;
    }
  }

  dispose(): void {
    try {
      this.ranks.dispose();
      this.disposables.dispose();
    }
    finally {
      this.backgroundResources.dispose();
      this.loadingScreen = undefined;
      this.resourcesDownloading = false;
      this.mapPreviewSrc = undefined;
      this.mapPreviewGeometry = undefined;
    }
  }

  updateViewport(): void {
    this.loadingScreen?.updateViewport(this.uiScene.menuViewport);
  }
}
__export_ReplayLoadingScreenApi = ReplayLoadingScreenApi;
export { __export_ReplayLoadingScreenApi as ReplayLoadingScreenApi };
