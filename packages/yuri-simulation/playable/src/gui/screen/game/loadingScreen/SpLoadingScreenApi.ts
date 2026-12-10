import { isMemoryCompressionEnabled } from '../../../../util/MemoryCompressionRuntime';
import { LoadingScreenResources } from './LoadingScreenResources';
import { OBS_COUNTRY_ID } from '../../../../game/gameopts/constants';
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

let __export_SpLoadingScreenApi: typeof SpLoadingScreenApi;
class SpLoadingScreenApi {
  players!: SpLoadingScreenPlayer[];
  localPlayerName!: string;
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
        this.createLoadingScreen();
      }
    };
  }

  start(players: SpLoadingScreenPlayer[], mapName: string, localPlayerName: string, _mapFileName?: string, mapFile?: LoadingScreenMapFile): void | Promise<void> {
    this.players = players;
    this.localPlayerName = localPlayerName;
    this.mapName = mapName;
    const preview = prepareLoadingScreenMapPreview(mapFile);
    this.mapPreviewSrc = preview?.src;
    this.mapPreviewGeometry = preview;
    this.ranks.start(players.filter(player => player.name === localPlayerName && !player.isAi), () => {
      this.loadingScreen?.applyOptions(options => { options.playerInfos = this.createExtendedLoadingInfos(this.lastLoadPercent); });
    }, localPlayerName !== 'Player 1');
    if (isMemoryCompressionEnabled()) return this.startPrepared();
    this.handleLoadInfoUpdate(0);
  }

  private async startPrepared(): Promise<void> {
    await this.backgroundResources.prepare(this.localPlayerName, this.createExtendedLoadingInfos(0), this.gameResConfig.isCdn());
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
    return this.players
      .filter((player) => player.isAi || player.skirmishManualSlot !== undefined || player.name === this.localPlayerName)
      .map((player) => ({
        name: getLoadingPlayerDisplayName(player, this.strings),
        status: PlayerConnectionStatus.Connected,
        loadPercent: player.isAi ? 100 : loadPercent,
        country: countries[player.countryId],
        color: player.countryId === OBS_COUNTRY_ID ? '#fff' : colors[player.colorId]!.asHexString(),
        team: player.teamId,
        startPos: player.countryId === OBS_COUNTRY_ID ? undefined : player.startPos,
        ...this.ranks.getInfo(player),
      }));
  }

  createLoadingScreen(): void {
    try {
      const [element] = this.jsxRenderer.render(
        jsx(LoadingScreenWrapper, {
          ref: (loadingScreen) => (this.loadingScreen = loadingScreen),
          strings: this.strings,
          rules: this.rules,
          viewport: this.uiScene.menuViewport,
          playerName: this.localPlayerName,
          mapName: this.mapName,
          mapPreviewSrc: this.mapPreviewSrc,
          mapPreviewGeometry: this.mapPreviewGeometry,
          playerInfos: this.createExtendedLoadingInfos(0),
          resourcesDownloading: this.resourcesDownloading,
          gameResConfig: this.gameResConfig,
          preparedBackground: this.backgroundResources.getPreparedBackground(),
        }),
      );
      this.uiScene.add(element);
      this.disposables.add(element, () => this.uiScene.remove(element));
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
__export_SpLoadingScreenApi = SpLoadingScreenApi;
export { __export_SpLoadingScreenApi as SpLoadingScreenApi };
