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
import type {
  MpLoadInfoParser,
  MpLoadingScreenConnection,
  MpLoadingScreenLoadInfo,
} from './MpLoadingScreenApiTypes';

const LoadingScreenWrapper = LoadingScreenWrapperJsx;

let __export_MpLoadingScreenApi: typeof MpLoadingScreenApi;
class MpLoadingScreenApi {
  players: SpLoadingScreenPlayer[] | undefined;
  localPlayerName: string | undefined;
  mapName: string | undefined;
  mapPreviewSrc: string | undefined;
  mapPreviewGeometry: LoadingScreenMapPreviewGeometry | undefined;
  loadingScreen: SpLoadingScreenInstance | undefined;
  lastLoadPercent: number;
  readonly disposables: CompositeDisposable;
  private readonly backgroundResources = new LoadingScreenResources();
  readonly handleLoadInfoUpdate: (loadInfo: unknown) => void;
  private readonly ranks: LoadingScreenRanks;
  private lastLoadInfo: MpLoadingScreenLoadInfo[] = [];
  private resourcesDownloading = false;

  constructor(
    readonly gservCon: MpLoadingScreenConnection,
    readonly loadInfoParser: MpLoadInfoParser,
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
    this.handleLoadInfoUpdate = (loadInfo) => {
      const parsed = this.loadInfoParser.parse(loadInfo);
      this.lastLoadInfo = parsed;
      if (this.loadingScreen) {
        this.loadingScreen.applyOptions((options) => {
          options.playerInfos = this.createExtendedLoadingInfos(parsed);
        });
      } else {
        this.createLoadingScreen(parsed);
      }
    };
  }

  start(players: SpLoadingScreenPlayer[], mapName: string, localPlayerName: string, _mapFileName?: string, mapFile?: LoadingScreenMapFile): void | Promise<void> {
    if (this.gservCon.isOpen()) {
      this.players = players;
      this.localPlayerName = localPlayerName;
      this.mapName = mapName;
      const preview = prepareLoadingScreenMapPreview(mapFile);
      this.mapPreviewSrc = preview?.src;
      this.mapPreviewGeometry = preview;
      this.ranks.start(players, () => {
        this.loadingScreen?.applyOptions(options => { options.playerInfos = this.createExtendedLoadingInfos(this.lastLoadInfo); });
      });
      if (isMemoryCompressionEnabled()) return this.startPrepared(players, localPlayerName);
      this.subscribeLoadInfo();
    } else if (isMemoryCompressionEnabled()) this.backgroundResources.cancel();
  }

  private async startPrepared(players: SpLoadingScreenPlayer[], localPlayerName: string): Promise<void> {
    const countries = this.rules.getMultiplayerCountries();
    await this.backgroundResources.prepare(localPlayerName,
      players.map(player => ({ name: player.name, country: countries[player.countryId] })), this.gameResConfig.isCdn());
    if (!this.gservCon.isOpen()) this.backgroundResources.cancel();
    try { this.subscribeLoadInfo(); }
    catch (error) { this.dispose(); throw error; }
  }

  private subscribeLoadInfo(): void {
    this.gservCon.onLoadInfo.subscribe(this.handleLoadInfoUpdate);
    this.disposables.add(() => this.gservCon.onLoadInfo.unsubscribe(this.handleLoadInfoUpdate));
    this.gservCon.requestLoadInfo();
    const interval = setInterval(() => {
      if (this.gservCon.isOpen()) this.gservCon.requestLoadInfo();
      else this.dispose();
    }, 10000);
    this.disposables.add(() => clearInterval(interval));
  }

  onLoadProgress(loadPercent: number): void {
    const roundedLoadPercent = Math.floor(loadPercent);
    if (roundedLoadPercent > this.lastLoadPercent) {
      this.lastLoadPercent = roundedLoadPercent;
      if (this.gservCon.isOpen()) this.gservCon.sendLoadedPercent(roundedLoadPercent);
    }
  }

  onDownloadStateChange(downloading: boolean): void {
    if (this.resourcesDownloading === downloading) return;
    this.resourcesDownloading = downloading;
    this.loadingScreen?.applyOptions(options => { options.resourcesDownloading = downloading; });
  }

  createExtendedLoadingInfos(loadInfo: MpLoadingScreenLoadInfo[]): SpLoadingScreenInfo[] {
    const colors = [...this.rules.getMultiplayerColors().values()];
    const countries = this.rules.getMultiplayerCountries();
    const isTeamGame = this.players?.every(
      (player) => player.countryId === OBS_COUNTRY_ID || player.teamId !== NO_TEAM_ID,
    );
    const players = this.players ?? [];
    const humanInfos = loadInfo.flatMap((entry) => {
      const player = players.find((candidate) => !candidate.isAi && candidate.name === entry.name);
      if (!player) return [];
      return {
        name: entry.name,
        status: entry.status,
        loadPercent: entry.loadPercent,
        country: countries[player.countryId],
        color: player.countryId === OBS_COUNTRY_ID ? '#fff' : colors[player.colorId]!.asHexString(),
        team: player.teamId,
        startPos: player.countryId === OBS_COUNTRY_ID ? undefined : player.startPos,
        ...this.ranks.getInfo(player),
      };
    });
    const aiInfos = players
      .filter((player) => player.isAi && player.countryId !== OBS_COUNTRY_ID)
      .map((player) => ({
        name: getLoadingPlayerDisplayName(player, this.strings),
        status: PlayerConnectionStatus.Connected,
        loadPercent: 100,
        country: countries[player.countryId],
        color: colors[player.colorId]!.asHexString(),
        team: player.teamId,
        startPos: player.startPos,
      }));
    return [...humanInfos, ...aiInfos]
      .sort((left, right) =>
        isTeamGame
          ? Boolean(left.country) === Boolean(right.country)
            ? left.team - right.team
            : Number(right.country !== undefined) - Number(left.country !== undefined)
          : 0,
      );
  }

  createLoadingScreen(loadInfo: MpLoadingScreenLoadInfo[]): void {
    try {
      const [element] = this.jsxRenderer.render(
        jsx(LoadingScreenWrapper, {
          ref: (loadingScreen) => (this.loadingScreen = loadingScreen),
          strings: this.strings,
          rules: this.rules,
          viewport: this.uiScene.menuViewport,
          playerName: this.localPlayerName,
          mapName: this.mapName!,
          mapPreviewSrc: this.mapPreviewSrc,
          mapPreviewGeometry: this.mapPreviewGeometry,
          playerInfos: this.createExtendedLoadingInfos(loadInfo),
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
      this.lastLoadInfo = [];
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
__export_MpLoadingScreenApi = MpLoadingScreenApi;
export { __export_MpLoadingScreenApi as MpLoadingScreenApi };
