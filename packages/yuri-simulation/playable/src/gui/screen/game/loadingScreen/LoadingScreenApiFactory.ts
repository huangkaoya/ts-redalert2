import { LoadInfoParser } from '../../../../network/gameopt/LoadInfoParser';
import * as MpLoadingScreenApiModule from './MpLoadingScreenApi';
import * as ReplayLoadingScreenApiModule from './ReplayLoadingScreenApi';
import * as SpLoadingScreenApiModule from './SpLoadingScreenApi';
import { CampaignLoadingScreenApi } from './CampaignLoadingScreenApi';
import type { LoadingScreenMapFile } from './LoadingScreenMapPreview';
import type { LoadingScreenRankService } from './LoadingScreenRanks';

export enum LoadingScreenType {
  SinglePlayer,
  MultiPlayer,
  Replay,
  Campaign,
}

export interface LoadingScreenApi {
  onDownloadStateChange(downloading: boolean): void;
  onLoadProgress(progress: number): void;
  start(players: unknown[], mapTitle: string, playerName?: string, mapName?: string, mapFile?: LoadingScreenMapFile): void | Promise<void>;
  dispose(): void;
  updateViewport(): void;
}

type LoadingScreenApiConstructor = new (
  rules: unknown,
  strings: unknown,
  uiScene: unknown,
  jsxRenderer: unknown,
  gameResConfig: unknown,
  rankService?: LoadingScreenRankService,
) => LoadingScreenApi;

type MultiplayerLoadingScreenApiConstructor = new (
  gservConnection: unknown,
  loadInfoParser: LoadInfoParser,
  rules: unknown,
  strings: unknown,
  uiScene: unknown,
  jsxRenderer: unknown,
  gameResConfig: unknown,
  rankService?: LoadingScreenRankService,
) => LoadingScreenApi;

const SpLoadingScreenApi = SpLoadingScreenApiModule.SpLoadingScreenApi as LoadingScreenApiConstructor;
const MpLoadingScreenApi = MpLoadingScreenApiModule.MpLoadingScreenApi as MultiplayerLoadingScreenApiConstructor;
const ReplayLoadingScreenApi = ReplayLoadingScreenApiModule.ReplayLoadingScreenApi as LoadingScreenApiConstructor;

let __export_LoadingScreenApiFactory: typeof i;
class i {
  rules: unknown;
  strings: unknown;
  uiScene: unknown;
  jsxRenderer: unknown;
  gameResConfig: unknown;
  gservCon: unknown;
  rankService?: LoadingScreenRankService;

  constructor(
    rules: unknown,
    strings: unknown,
    uiScene: unknown,
    jsxRenderer: unknown,
    gameResConfig: unknown,
    gservCon: unknown,
    rankService?: LoadingScreenRankService,
  ) {
    ((this.rules = rules),
      (this.strings = strings),
      (this.uiScene = uiScene),
      (this.jsxRenderer = jsxRenderer),
      (this.gameResConfig = gameResConfig),
      (this.gservCon = gservCon),
      (this.rankService = rankService));
  }

  create(type: LoadingScreenType): LoadingScreenApi {
    const { rules, strings, uiScene, jsxRenderer, gameResConfig, gservCon, rankService } = this;
    switch (type) {
      case LoadingScreenType.SinglePlayer:
        return new SpLoadingScreenApi(rules, strings, uiScene, jsxRenderer, gameResConfig, rankService);
      case LoadingScreenType.MultiPlayer:
        return new MpLoadingScreenApi(gservCon, new LoadInfoParser(), rules, strings, uiScene, jsxRenderer, gameResConfig, rankService);
      case LoadingScreenType.Replay:
        return new ReplayLoadingScreenApi(rules, strings, uiScene, jsxRenderer, gameResConfig, rankService);
      case LoadingScreenType.Campaign:
        return new CampaignLoadingScreenApi(rules, strings, uiScene, jsxRenderer, gameResConfig);
      default:
        throw new Error(`Unsupported loading screen type "${type}"`);
    }
  }
}
__export_LoadingScreenApiFactory = i;
export { __export_LoadingScreenApiFactory as LoadingScreenApiFactory };
