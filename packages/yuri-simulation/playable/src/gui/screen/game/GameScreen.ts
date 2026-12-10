import { createElement, Fragment } from 'react';
import type { AggregatedShp } from '../../../engine/renderable/builder/ShpAggregator';
import type { ShpRenderSource } from '../../../data/ShpFrameSource';
import { setPwaUpdateBlocked } from '../../../pwa/registerServiceWorker';
import { getMultiplayerCompatibilityHash } from '../../../network/gamestate/multiplayerCompatibility';
import { MemoryBudgetExceededError } from '../../../util/MemoryResourceBudget';
import { resolveDiagnosticBuildVersion } from '../../../util/diagnosticBuildVersion';
import { getBattleErrorCaptureContext, reportBattleError } from '../../../util/BattleErrorReporter';
import { DownloadInProgress } from '../../component/DownloadInProgress';
import * as __dep0 from '../../../data/DataStream';
import * as __dep1 from '../../../network/GservError';
import * as __dep2 from '../ScreenType';
import * as __dep3 from '../mainMenu/ScreenType';
import * as __dep4 from '@puzzl/core/lib/async/sleep';
import * as __dep5 from '../../../game/Game';
import * as __dep6 from '../../../engine/Engine';
import * as __dep7 from './component/hud/viewmodel/SidebarModel';
import * as __dep8 from '../../../network/gamestate/LockstepManager';
import * as __dep9 from '../../../network/gamestate/ActionSerializer';
import * as __dep10 from '../../../game/action/ActionFactory';
import * as __dep11 from '../../../game/action/ActionQueue';
import * as __dep12 from '../../../tools/DevToolsApi';
import * as __dep13 from '../../../engine/GameAnimationLoop';
import * as __dep14 from './component/GameResultPopup';
import * as __dep15 from '../../jsx/jsx';
import * as __dep16 from '../../../util/disposable/CompositeDisposable';
import * as __dep17 from '../../../network/gamestate/SoloPlayTurnManager';
import * as __dep18 from './SoundHandler';
import * as __dep19 from '../../../LocalPrefs';
import * as __dep20 from './worldInteraction/WorldInteractionFactory';
import * as __dep21 from './CombatantUi';
import * as __dep22 from './ObserverUi';
import * as __dep23 from './GameMenu';
import * as __dep24 from './WorldView';
import * as __dep25 from '../../../engine/sound/Eva';
import * as __dep26 from '../../../engine/sound/EvaSpecs';
import * as __dep27 from './NetStats';
import * as __dep28 from './HudFactory';
import * as __dep29 from './component/Minimap';
import * as __dep30 from '../../../game/SideType';
import * as __dep31 from '../../../network/gamestate/Replay';
import * as __dep32 from '../../../network/gamestate/ReplayRecorder';
import * as __dep33 from './component/hud/viewmodel/CombatantSidebarModel';
import * as __dep34 from '../../../game/action/ActionFactoryReg';
import * as __dep35 from './component/hud/viewmodel/MessageList';
import * as __dep36 from '../../../engine/sound/SoundKey';
import * as __dep37 from '../../../engine/sound/ChannelType';
import * as __dep38 from './ChatNetHandler';
import * as __dep39 from './ChatTypingHandler';
import * as __dep40 from '@puzzl/core/lib/async/Task';
import * as __dep41 from '../../../network/IrcConnection';
import * as __dep42 from '@puzzl/core/lib/async/cancellation';
import * as __dep43 from '../../../network/gservConfig';
import * as __dep44 from '../../../engine/sound/Music';
import * as __dep45 from './TauntHandler';
import * as __dep46 from './TauntPlayback';
import * as __dep47 from '../../../game/action/ActionType';
import * as __dep48 from '../../../game/event/EventType';
import * as __dep49 from './gameMenu/ConnectionInfoScreen';
import * as __dep50 from './component/hud/commandBar/CommandBarButtonList';
import * as __dep51 from './component/hud/commandBar/CommandBarButtonType';
import * as __dep52 from '../../../engine/ResourceLoader';
import * as __dep53 from '../../../data/vfs/StorageQuotaError';
import * as __dep54 from '../../../data/vfs/FileNotFoundError';
import * as __dep55 from '../../../util/userAgent';
import * as __dep56 from '../../../data/vfs/IOError';
import * as __dep57 from '../RootScreen';
import * as __dep58 from './loadingScreen/LoadingScreenApiFactory';
import * as __dep59 from '../../replay/ReplayStorageError';
import * as __dep60 from '../../../data/MapFile';
import * as __dep61 from '../../../data/vfs/VirtualFile';
import * as __dep62 from '../../../util/string';
import * as __dep63 from '../../../engine/MapDigest';
import * as __dep64 from '../../../engine/MapSupport';
import { describeMapFile, describeMapSource, reportMapIncident } from '../../../engine/MapIncident';
import { userMapSupportMessage } from '../../../data/OfficialMapRedirect';
import * as __dep65 from '../../../network/gameres/GameRes';
import * as __dep66 from '../../../game/gameopts/constants';
import * as __dep67 from '../mainMenu/MainMenuRoute';
import * as __dep68 from '../RootRoute';
import * as __dep69 from '../../chat/ChatHistory';
import * as __dep70 from '../../chat/ChatMessageFormat';
import * as __dep71 from './MedianPing';
import * as __dep72 from './PingMonitor';
import { attachPlayerConsole, type PlayerConsoleApi } from '../../../game/api/PlayerConsoleApi';
import { LocalSkirmishActionQueue } from '../../../game/action/LocalSkirmishActionQueue';
import { getSkirmishTestMode } from '../../../game/gameopts/SkirmishTestMode';
import { SetTestFullMapAction } from '../../../game/action/SetTestFullMapAction';
import type { GameAction } from '../../../game/action/GameAction';
import { getCountryUiText } from '../../component/countryUiText';
import { SkirmishTestPanel } from './component/hud/SkirmishTestPanel';
import {
  beginWerhdBattle,
  getWerhdClient,
  noteWerhdGameEnd,
  noteWerhdMessage,
  noteWerhdPhase,
} from '../../../game/api/WerhdClient';
import { getCampaignMission, getCampaignMissionByMapName } from '../../../game/campaign/CampaignMission';
import { loadMovieSubtitles, radarMovieSubtitleDuration } from '../../../game/campaign/MovieSubtitles';
import { CampaignMoviePlayer } from './campaign/CampaignMoviePlayer';
import { readCampaignMovieCatalog, shouldPlayCampaignMovies } from './campaign/CampaignMovieCatalog';
import { readSpecialMissionLayout, resolveSpecialMissionBriefing } from '../../../game/scenario/SpecialMission';
import { createPlayerConsoleCamera } from './PlayerConsoleCamera';
import { PortraitBattleRendering } from './PortraitBattleRendering';
import { reportProtocolIncident } from '../../../network/ProtocolIncidentReporter';
import { requestOnlineClientUpdate } from '../../../pwa/generationGuard';
import { getAuthoritativeGameResult } from './AuthoritativeGameReport';
import { WolGameReportResult } from '../../../network/WolGameReport';
import { MapPanningHelper } from '../../../engine/util/MapPanningHelper';
import type { ScenarioCampaignUi } from '../../../game/ScenarioTeamRuntime';
import { MoveTask } from '../../../game/gameobject/task/move/MoveTask';
import { GatherOreTask } from '../../../game/gameobject/task/harvester/GatherOreTask';
import { ReturnOreTask } from '../../../game/gameobject/task/harvester/ReturnOreTask';
import { DeployIntoTask } from '../../../game/gameobject/task/morph/DeployIntoTask';
import { PlantC4Task } from '../../../game/gameobject/task/PlantC4Task';
import { AttackTask } from '../../../game/gameobject/task/AttackTask';
import { MoveToDockTask } from '../../../game/gameobject/task/MoveToDockTask';
import { ObjectType } from '../../../engine/type/ObjectType';
import { OrderType } from '../../../game/order/OrderType';
import { AttackOrder } from '../../../game/order/AttackOrder';
import { OccupyOrder } from '../../../game/order/OccupyOrder';
import { PowerupType } from '../../../game/type/PowerupType';
import { QueueStatus } from '../../../game/player/production/ProductionQueue';
import { SuperWeaponStatus } from '../../../game/SuperWeapon';
import {
  countWatchdogBotMix,
  countWatchdogPlayers,
  mainThreadWatchdog,
  resolveWatchdogSessionKind,
} from '../../../util/MainThreadWatchdog';
import type { BattleInputBlocker, BattleInputSnapshot } from '../../../util/ClientIncidentReporter';
import { isSoloSpecialMissionSession } from '../../../game/scenario/SpecialMission';
import { isRaceGameModeId } from '../../../game/race/RaceMode';
import { formatDisplayNickname } from '../../../util/nicknameCodec';
import { classifyResourceRecovery, getStorageFailureMessageKey } from '../../../engine/gameRes/GameResRecovery';
import { GameResSource } from '../../../engine/gameRes/GameResSource';
import { requestForcedGameResPrompt } from '../../../engine/gameRes/forceGameResPrompt';
import { isPortraitHudViewport } from './component/hud/MobileHudLayout';
import { HudPointerMode } from './HudPointerMode';
import type { RaceWorldView } from './race/RaceWorldView';
import type { RaceTextures } from './race/RaceTextures';
import type { RaceResourceScope } from './race/RaceResourceScope';
let __export_GameScreen;
var h: typeof __dep0,
  s: typeof __dep1,
  n: typeof __dep2,
  o: typeof __dep3,
  u: typeof __dep4,
  y: typeof __dep5,
  A: typeof __dep6,
  T: typeof __dep7,
  d: typeof __dep8,
  v: typeof __dep9,
  b: typeof __dep10,
  S: typeof __dep11,
  w: typeof __dep12,
  c: typeof __dep13,
  l: typeof __dep14,
  g: typeof __dep15,
  W: typeof __dep16,
  E: typeof __dep17,
  M: typeof __dep18,
  C: typeof __dep19,
  R: typeof __dep20,
  P: typeof __dep21,
  I: typeof __dep22,
  k: typeof __dep23,
  x: typeof __dep24,
  p: typeof __dep25,
  m: typeof __dep26,
  a: typeof __dep27,
  O: typeof __dep28,
  B: typeof __dep29,
  f: typeof __dep30,
  N: typeof __dep31,
  j: typeof __dep32,
  L: typeof __dep33,
  D: typeof __dep34,
  F: typeof __dep35,
  _: typeof __dep36,
  U: typeof __dep37,
  H: typeof __dep38,
  G: typeof __dep39,
  V: typeof __dep40,
  z: typeof __dep41,
  K: typeof __dep42,
  q: typeof __dep43,
  $: typeof __dep44,
  Q: typeof __dep45,
  Y: typeof __dep46,
  Z: typeof __dep47,
  X: typeof __dep48,
  J: typeof __dep49,
  ee: typeof __dep50,
  te: typeof __dep51,
  ie: typeof __dep52,
  i: typeof __dep53,
  r: typeof __dep54,
  re: typeof __dep55,
  se: typeof __dep56,
  ae: typeof __dep57,
  ne: typeof __dep58,
  oe: typeof __dep59,
  le: typeof __dep60,
  ce: typeof __dep61,
  he: typeof __dep62,
  ue: typeof __dep63,
  de: typeof __dep64,
  ge: typeof __dep65,
  pe: typeof __dep66,
  me: typeof __dep67,
  fe: typeof __dep68,
  ye: typeof __dep69,
  Te: typeof __dep70,
  ve: typeof __dep71,
  be: typeof __dep72;
let Se;
type GameScreenController = InstanceType<typeof import('../RootController').RootController>;
type GameScreenWorkerHost = typeof import('../../../worker/workerHost').workerHostApi;
type GameScreenGservConnection = InstanceType<typeof import('../../../network/GservConnection').GservConnection>;
type GameScreenGameResService = InstanceType<typeof import('../../../network/WGameResService').WGameResService>;
type GameScreenWolService = InstanceType<typeof import('../../../network/WolService').WolService>;
type GameScreenMapTransferService = InstanceType<typeof import('../../../network/MapTransferService').MapTransferService>;
type GameScreenErrorHandler = InstanceType<typeof import('../../../ErrorHandler').ErrorHandler>;
type GameScreenLoadingScreenApiFactory = InstanceType<typeof import('./loadingScreen/LoadingScreenApiFactory').LoadingScreenApiFactory>;
type GameScreenRenderer = InstanceType<typeof import('../../../engine/gfx/Renderer').Renderer>;
type GameScreenUiScene = InstanceType<typeof import('../../UiScene').UiScene>;
type GameScreenRuntimeVars = InstanceType<typeof import('../../../ConsoleVars').ConsoleVars>;
type GameScreenMessageBoxApi = InstanceType<typeof import('../../component/MessageBoxApi').MessageBoxApi>;
type GameScreenToastApi = InstanceType<typeof import('../../component/ToastApi').ToastApi>;
type GameScreenUiAnimationLoop = InstanceType<typeof import('../../../engine/UiAnimationLoop').UiAnimationLoop>;
type GameScreenJsxRenderer = InstanceType<typeof import('../../jsx/JsxRenderer').JsxRenderer>;
type GameScreenPointer = InstanceType<typeof import('../../Pointer').Pointer>;
type GameScreenSound = InstanceType<typeof import('../../../engine/sound/Sound').Sound>;
type GameScreenMusic = InstanceType<typeof import('../../../engine/sound/Music').Music>;
type GameScreenMixer = InstanceType<typeof import('../../../engine/sound/Mixer').Mixer>;
type GameScreenKeyBinds = InstanceType<typeof import('./worldInteraction/keyboard/KeyBinds').KeyBinds>;
type GameScreenGeneralOptions = InstanceType<typeof import('../options/GeneralOptions').GeneralOptions>;
type GameScreenLocalPrefs = InstanceType<typeof import('../../../LocalPrefs').LocalPrefs>;
type GameScreenReplayManager = InstanceType<typeof import('../../ReplayManager').ReplayManager>;
type GameScreenFullScreen = InstanceType<typeof import('../../FullScreen').FullScreen>;
type GameScreenMapFileLoader = InstanceType<typeof import('./MapFileLoader').MapFileLoader>;
type GameScreenMapDirectory = Awaited<ReturnType<typeof import('../../../engine/Engine').Engine.getMapDir>>;
type GameScreenMapList = InstanceType<typeof import('../../../engine/MapList').MapList>;
type GameScreenGameLoader = InstanceType<typeof import('./GameLoader').GameLoader>;
type GameScreenVxlGeometryPool = InstanceType<typeof import('../../../engine/renderable/builder/vxlGeometry/VxlGeometryPool').VxlGeometryPool>;
type GameScreenBattleControlApi = InstanceType<typeof import('../../../ClientApi').ClientApi>['battleControl'];
type GameScreenParams = import('../ScreenParamsMap').RootGameScreenParams;
type GameScreenCredentials = NonNullable<ReturnType<GameScreenWolService['getCredentials']>>;
type GameScreenLogger = ReturnType<typeof import('../../../util/Logger').AppLogger.get>;
type GameScreenGame = InstanceType<typeof import('../../../game/Game').Game>;
type GameScreenMapSourceFile = InstanceType<typeof import('../../../data/vfs/VirtualFile').VirtualFile>;
type GameScreenMapFile = InstanceType<typeof import('../../../data/MapFile').MapFile>;
type GameScreenLoadingScreenApi = import('./loadingScreen/LoadingScreenApiFactory').LoadingScreenApi;
type GameScreenReplay = InstanceType<typeof import('../../../network/gamestate/Replay').Replay>;
type GameScreenAction = import('../../../game/action/GameAction').GameAction & import('./CombatantUiContracts').CombatantUiAction;
type GameScreenActionQueue =
  | InstanceType<typeof import('../../../game/action/ActionQueue').ActionQueue<GameScreenAction>>
  | LocalSkirmishActionQueue<GameScreenAction>;
type GameScreenActionFactory = InstanceType<typeof import('../../../game/action/ActionFactory').ActionFactory<GameScreenAction>>;
type GameScreenReplayRecorder = InstanceType<typeof import('../../../network/gamestate/ReplayRecorder').ReplayRecorder>;
type GameScreenLockstepManager = InstanceType<typeof import('../../../network/gamestate/LockstepManager').LockstepManager>;
type GameScreenSoloPlayTurnManager = InstanceType<typeof import('../../../network/gamestate/SoloPlayTurnManager').SoloPlayTurnManager>;
type GameScreenTurnManager = GameScreenLockstepManager | GameScreenSoloPlayTurnManager;
type GameScreenGameAnimationLoop = InstanceType<typeof import('../../../engine/GameAnimationLoop').GameAnimationLoop>;
type GameScreenEva = InstanceType<typeof import('../../../engine/sound/Eva').Eva>;
type GameScreenHudFactory = InstanceType<typeof import('./HudFactory').HudFactory>;
type GameScreenHud = ReturnType<GameScreenHudFactory['create']>;
type GameScreenMinimap = InstanceType<typeof import('./component/Minimap').Minimap>;
type GameScreenWorldView = InstanceType<typeof import('./WorldView').WorldView>;
type GameScreenPlayerUi =
  | InstanceType<typeof import('./CombatantUi').CombatantUi>
  | InstanceType<typeof import('./ObserverUi').ObserverUi>;
type GameScreenGameMenu = InstanceType<typeof import('./GameMenu').GameMenu>;
type GameScreenChatNetHandler = InstanceType<typeof import('./ChatNetHandler').ChatNetHandler>;
type GameScreenChatTypingHandler = InstanceType<typeof import('./ChatTypingHandler').ChatTypingHandler>;
type GameScreenGameMenuSubScreens = Map<
  import('./gameMenu/ScreenType').ScreenType,
  import('../Controller').ControllerScreen
>;
type GameScreenLocalPlayer = ReturnType<GameScreenGame['getPlayerByName']>;
type GameScreenTheater = Awaited<ReturnType<GameScreenGameLoader['load']>>['theater'];
type GameScreenWorldViewInitResult = ReturnType<GameScreenWorldView['init']>;
type GameScreenLoadUiResult = {
  worldViewInitResult: GameScreenWorldViewInitResult;
  raceWorldView?: RaceWorldView;
  messageList: InstanceType<typeof import('./component/hud/viewmodel/MessageList').MessageList>;
  chatHistory: InstanceType<typeof import('../../chat/ChatHistory').ChatHistory>;
  minimap: GameScreenMinimap;
};
type GameScreenResultStatus = {
  disconnect: boolean;
  desync: boolean;
  quit: boolean;
  finished: boolean;
};
type GameScreenDebugInfo = {
  gameId?: string;
  replay?: GameScreenReplay;
  map?: GameScreenMapSourceFile;
  official?: boolean;
  loadFailure?: boolean;
};
type GameScreenDebugData = {
  stateDump?: Uint8Array;
  debugLog?: Uint8Array;
};
(function (e) {
  h = e;
})(__dep0);
(function (e) {
  s = e;
})(__dep1);
(function (e) {
  n = e;
})(__dep2);
(function (e) {
  o = e;
})(__dep3);
(function (e) {
  u = e;
})(__dep4);
(function (e) {
  y = e;
})(__dep5);
(function (e) {
  A = e;
})(__dep6);
(function (e) {
  T = e;
})(__dep7);
(function (e) {
  d = e;
})(__dep8);
(function (e) {
  v = e;
})(__dep9);
(function (e) {
  b = e;
})(__dep10);
(function (e) {
  S = e;
})(__dep11);
(function (e) {
  w = e;
})(__dep12);
(function (e) {
  c = e;
})(__dep13);
(function (e) {
  l = e;
})(__dep14);
(function (e) {
  g = e;
})(__dep15);
(function (e) {
  W = e;
})(__dep16);
(function (e) {
  E = e;
})(__dep17);
(function (e) {
  M = e;
})(__dep18);
(function (e) {
  C = e;
})(__dep19);
(function (e) {
  R = e;
})(__dep20);
(function (e) {
  P = e;
})(__dep21);
(function (e) {
  I = e;
})(__dep22);
(function (e) {
  k = e;
})(__dep23);
(function (e) {
  x = e;
})(__dep24);
(function (e) {
  p = e;
})(__dep25);
(function (e) {
  m = e;
})(__dep26);
(function (e) {
  a = e;
})(__dep27);
(function (e) {
  O = e;
})(__dep28);
(function (e) {
  B = e;
})(__dep29);
(function (e) {
  f = e;
})(__dep30);
(function (e) {
  N = e;
})(__dep31);
(function (e) {
  j = e;
})(__dep32);
(function (e) {
  L = e;
})(__dep33);
(function (e) {
  D = e;
})(__dep34);
(function (e) {
  F = e;
})(__dep35);
(function (e) {
  _ = e;
})(__dep36);
(function (e) {
  U = e;
})(__dep37);
(function (e) {
  H = e;
})(__dep38);
(function (e) {
  G = e;
})(__dep39);
(function (e) {
  V = e;
})(__dep40);
(function (e) {
  z = e;
})(__dep41);
(function (e) {
  K = e;
})(__dep42);
(function (e) {
  q = e;
})(__dep43);
(function (e) {
  $ = e;
})(__dep44);
(function (e) {
  Q = e;
})(__dep45);
(function (e) {
  Y = e;
})(__dep46);
(function (e) {
  Z = e;
})(__dep47);
(function (e) {
  X = e;
})(__dep48);
(function (e) {
  J = e;
})(__dep49);
(function (e) {
  ee = e;
})(__dep50);
(function (e) {
  te = e;
})(__dep51);
(function (e) {
  ie = e;
})(__dep52);
(function (e) {
  i = e;
})(__dep53);
(function (e) {
  r = e;
})(__dep54);
(function (e) {
  re = e;
})(__dep55);
(function (e) {
  se = e;
})(__dep56);
(function (e) {
  ae = e;
})(__dep57);
(function (e) {
  ne = e;
})(__dep58);
(function (e) {
  oe = e;
})(__dep59);
(function (e) {
  le = e;
})(__dep60);
(function (e) {
  ce = e;
})(__dep61);
(function (e) {
  he = e;
})(__dep62);
(function (e) {
  ue = e;
})(__dep63);
(function (e) {
  de = e;
})(__dep64);
(function (e) {
  ge = e;
})(__dep65);
(function (e) {
  pe = e;
})(__dep66);
(function (e) {
  me = e;
})(__dep67);
(function (e) {
  fe = e;
})(__dep68);
(function (e) {
  ye = e;
})(__dep69);
(function (e) {
  Te = e;
})(__dep70);
(function (e) {
  ve = e;
})(__dep71);
(function (e) {
  be = e;
})(__dep72);
interface BattleInputState {
  game: GameScreenGame;
  localPlayer: GameScreenLocalPlayer;
  singlePlayer: boolean;
  menuOpen: boolean;
  moviePaused: boolean;
  leaving: boolean;
}

((Se = class extends ae.RootScreen<GameScreenController> {
  declare workerHostApi: GameScreenWorkerHost;
  declare gservCon: GameScreenGservConnection;
  declare wgameresService: GameScreenGameResService;
  declare wolService: GameScreenWolService;
  declare mapTransferService: GameScreenMapTransferService;
  declare engineVersion: string;
  declare engineModHash: number;
  declare errorHandler: GameScreenErrorHandler;
  declare gameMenuSubScreens: GameScreenGameMenuSubScreens;
  declare loadingScreenApiFactory: GameScreenLoadingScreenApiFactory;
  private testPanel?: SkirmishTestPanel;
  private testTurnManager?: GameScreenSoloPlayTurnManager;
  private activeTestHouse?: GameScreenLocalPlayer;
  private battlePlayerConsole?: PlayerConsoleApi;
  declare gameOptsParser: InstanceType<typeof import('../../../network/gameopt/Parser').Parser>;
  declare gameOptsSerializer: InstanceType<typeof import('../../../network/gameopt/Serializer').Serializer>;
  declare config: import('../../../Config').Config;
  declare strings: import('../../../data/Strings').Strings;
  declare renderer: GameScreenRenderer;
  private portraitBattleRendering: PortraitBattleRendering | undefined;
  private campaignMovies?: CampaignMoviePlayer;
  private campaignOpeningMovies: string[] = [];
  private battleInput?: BattleInputState;
  private ignoringStallClose = false;
  private stallReconnectInFlight = false;
  private gservStallRoute:
    | {
        target: Parameters<GameScreenGservConnection['connect']>[0];
        gameId: string;
        user: string;
        pass: string;
      }
    | undefined;
  declare uiScene: GameScreenUiScene;
  declare runtimeVars: GameScreenRuntimeVars;
  declare messageBoxApi: GameScreenMessageBoxApi;
  declare toastApi: GameScreenToastApi;
  declare uiAnimationLoop: GameScreenUiAnimationLoop;
  declare viewport: import('../../../util/BoxedVar').BoxedVar<ScreenRect>;
  declare jsxRenderer: GameScreenJsxRenderer;
  declare pointer: GameScreenPointer;
  declare sound: GameScreenSound;
  declare music: GameScreenMusic | undefined;
  declare mixer: GameScreenMixer;
  declare keyBinds: GameScreenKeyBinds;
  declare generalOptions: GameScreenGeneralOptions;
  declare localPrefs: GameScreenLocalPrefs;
  declare actionLogger: GameScreenLogger;
  declare lockstepLogger: GameScreenLogger;
  declare replayManager: GameScreenReplayManager;
  declare fullScreen: GameScreenFullScreen;
  declare mapFileLoader: GameScreenMapFileLoader;
  declare mapDir: GameScreenMapDirectory;
  declare mapList: GameScreenMapList;
  declare gameLoader: GameScreenGameLoader;
  declare vxlGeometryPool: GameScreenVxlGeometryPool;
  declare buildingImageDataCache: Map<string, AggregatedShp<ShpRenderSource>>;
  declare mutedPlayers: Set<string>;
  declare tauntsEnabled: import('../../../util/BoxedVar').BoxedVar<boolean>;
  declare speedCheat: import('../../../util/BoxedVar').BoxedVar<boolean>;
  declare sentry: import('../../../util/Sentry').Sentry | undefined;
  declare battleControlApi: GameScreenBattleControlApi;
  declare avgPing: InstanceType<typeof import('./MedianPing').MedianPing>;
  declare disposables: InstanceType<typeof import('../../../util/disposable/CompositeDisposable').CompositeDisposable>;
  declare onGservClose: (event: unknown) => void;
  declare gameCancellationSource: import('@puzzl/core/lib/async/cancellation').CancellationTokenSource | undefined;
  declare returnTo: GameScreenParams['returnTo'];
  declare isTournament: GameScreenParams['tournament'];
  declare playerName: GameScreenParams['playerName'];
  declare isSinglePlayer: boolean;
  declare debugMapFile: GameScreenMapSourceFile | undefined;
  declare loadingScreenApi: GameScreenLoadingScreenApi | undefined;
  declare werhdMissionBriefing: string | undefined;
  declare game: GameScreenGame | undefined;
  declare replay: GameScreenReplay | undefined;
  declare gameTurnMgr: GameScreenTurnManager | undefined;
  declare lockstepManager: GameScreenLockstepManager | undefined;
  declare lagState: boolean | undefined;
  declare gameAnimationLoop: GameScreenGameAnimationLoop | undefined;
  declare hudFactory: GameScreenHudFactory | undefined;
  declare hud: GameScreenHud | undefined;
  private hudPointerMode: HudPointerMode | undefined;
  declare minimap: GameScreenMinimap | undefined;
  declare worldView: GameScreenWorldView | undefined;
  declare raceWorldView: RaceWorldView | undefined;
  declare raceUi: typeof import('./race/RaceUi') | undefined;
  declare playerUi: GameScreenPlayerUi | undefined;
  declare menu: GameScreenGameMenu | undefined;
  declare sidebarModel: InstanceType<typeof import('./component/hud/viewmodel/SidebarModel').SidebarModel> | undefined;
  declare chatNetHandler: GameScreenChatNetHandler | undefined;
  declare chatTypingHandler: GameScreenChatTypingHandler | undefined;
  declare authoritativeGameResult: WolGameReportResult | undefined;
  constructor(
    e: GameScreenWorkerHost,
    t: GameScreenGservConnection,
    i: GameScreenGameResService,
    r: GameScreenWolService,
    s: GameScreenMapTransferService,
    a: string,
    n: number,
    o: GameScreenErrorHandler,
    l: GameScreenGameMenuSubScreens,
    c: GameScreenLoadingScreenApiFactory,
    h: InstanceType<typeof import('../../../network/gameopt/Parser').Parser>,
    u: InstanceType<typeof import('../../../network/gameopt/Serializer').Serializer>,
    d: import('../../../Config').Config,
    g: import('../../../data/Strings').Strings,
    p: GameScreenRenderer,
    m: GameScreenUiScene,
    f: GameScreenRuntimeVars,
    y: GameScreenMessageBoxApi,
    T: GameScreenToastApi,
    v: GameScreenUiAnimationLoop,
    b: import('../../../util/BoxedVar').BoxedVar<ScreenRect>,
    S: GameScreenJsxRenderer,
    w: GameScreenPointer,
    E: GameScreenSound,
    C: GameScreenMusic | undefined,
    x: GameScreenMixer,
    O: GameScreenKeyBinds,
    A: GameScreenGeneralOptions,
    M: GameScreenLocalPrefs,
    R: GameScreenLogger,
    P: GameScreenLogger,
    I: GameScreenReplayManager,
    k: GameScreenFullScreen,
    B: GameScreenMapFileLoader,
    N: GameScreenMapDirectory,
    j: GameScreenMapList,
    L: GameScreenGameLoader,
    D: GameScreenVxlGeometryPool,
    F: Map<string, AggregatedShp<ShpRenderSource>>,
    _: Set<string>,
    U: import('../../../util/BoxedVar').BoxedVar<boolean>,
    H: import('../../../util/BoxedVar').BoxedVar<boolean>,
    G: import('../../../util/Sentry').Sentry | undefined,
    V: GameScreenBattleControlApi,
    private readonly toyGeometryRecovery?: import('../../../diagnostics/ToyGeometryRecovery').ToyGeometryRecovery,
  ) {
    super();
    ((this.workerHostApi = e),
      (this.gservCon = t),
      (this.wgameresService = i),
      (this.wolService = r),
      (this.mapTransferService = s),
      (this.engineVersion = a),
      (this.engineModHash = n),
      (this.errorHandler = o),
      (this.gameMenuSubScreens = l),
      (this.loadingScreenApiFactory = c),
      (this.gameOptsParser = h),
      (this.gameOptsSerializer = u),
      (this.config = d),
      (this.strings = g),
      (this.renderer = p),
      (this.uiScene = m),
      (this.runtimeVars = f),
      (this.messageBoxApi = y),
      (this.toastApi = T),
      (this.uiAnimationLoop = v),
      (this.viewport = b),
      (this.jsxRenderer = S),
      (this.pointer = w),
      (this.sound = E),
      (this.music = C),
      (this.mixer = x),
      (this.keyBinds = O),
      (this.generalOptions = A),
      (this.localPrefs = M),
      (this.actionLogger = R),
      (this.lockstepLogger = P),
      (this.replayManager = I),
      (this.fullScreen = k),
      (this.mapFileLoader = B),
      (this.mapDir = N),
      (this.mapList = j),
      (this.gameLoader = L),
      (this.vxlGeometryPool = D),
      (this.buildingImageDataCache = F),
      (this.mutedPlayers = _),
      (this.tauntsEnabled = U),
      (this.speedCheat = H),
      (this.sentry = G),
      (this.battleControlApi = V),
      (this.preventUnload = !0),
      (this.avgPing = new ve.MedianPing()),
      (this.disposables = new W.CompositeDisposable()),
      (this.onGservClose = (e) => {
        this.handleFatalGservClose(e);
      }));
  }
  async onEnter(d: GameScreenParams): Promise<void> {
    this.toyGeometryRecovery?.beginBattle();
    noteWerhdPhase('loading');
    getRuntimeDiagnostic()?.setPhase('加载战场资源');
    setPwaUpdateBlocked(true);
    const hudPointerMode = new HudPointerMode(this.pointer);
    this.hudPointerMode = hudPointerMode;
    this.disposables.add(hudPointerMode, () => {
      if (this.hudPointerMode === hudPointerMode) this.hudPointerMode = undefined;
    });
    (this.pointer.lock(),
      this.pointer.setVisible(!1),
      this.music?.play($.MusicType.Loading).catch((e) => console.warn('Failed to play loading music', e)));
    this.authoritativeGameResult = void 0;
    this.gameCancellationSource?.cancel();
    const cancellationSource = new K.CancellationTokenSource();
    this.gameCancellationSource = cancellationSource;
    this.disposables.add(() => {
      cancellationSource.cancel();
      if (this.gameCancellationSource === cancellationSource) this.gameCancellationSource = undefined;
    });
    const cancellationToken = cancellationSource.token;
    ((this.returnTo = d.returnTo), (this.isTournament = d.tournament));
    const playerName = (this.playerName = d.playerName);
    const isSinglePlayer = (this.isSinglePlayer = d.create && d.singlePlayer);
    this.sentry?.setGameContext({
      gameId: d.gameId,
      gameTimestamp: d.timestamp,
      gameChannel: this.wolService.getConnection().getCurrentGameChannel?.(),
      playerName: d.playerName,
      create: d.create,
      isSinglePlayer,
      tournament: d.tournament,
      mapTransfer: d.mapTransfer,
      gservUrl: d.gservUrl,
      gservTransportKinds: d.gservTransports?.map((e) => e.kind),
    });
    let gameOpts: import('../../../network/gameopt/Parser').GameOptions;
    if (isSinglePlayer) gameOpts = d.gameOpts;
    else {
      const credentials = this.wolService.getCredentials();
      if (!credentials || credentials.user !== playerName)
        return (
          this.localPrefs.removeItem(C.StorageKey.LastConnection),
          void this.controller?.goToScreen(n.ScreenType.MainMenuRoot, {
            route: new me.MainMenuRoute<typeof o.ScreenType.Login, import('../mainMenu/login/LoginScreen').LoginScreenParams>(o.ScreenType.Login, {
              forceUser: playerName,
              afterLogin: (_messages) => new fe.RootRoute<typeof n.ScreenType.Game, GameScreenParams>(n.ScreenType.Game, d),
            }),
          })
        );
      let closeHandled = false;
      const onGservClose = (event: unknown): void => {
        if (this.ignoringStallClose || cancellationToken.isCancelled() || closeHandled) return;
        closeHandled = true;
        this.gservCon.onClose.unsubscribe(onGservClose);
        this.handleFatalGservClose(event);
      };
      this.onGservClose = onGservClose;
      this.disposables.add(() => this.gservCon.onClose.unsubscribe(onGservClose));
      (this.wolService.setAutoReconnect(!0), this.gservCon.onClose.subscribe(onGservClose));
      try {
        gameOpts = await this.connectToServerInstance(d, credentials, cancellationToken);
      } catch (error) {
        if (!cancellationToken.isCancelled() && !closeHandled) this.handleGservConError(error, d);
        return;
      }
      if (cancellationToken.isCancelled() || closeHandled) return;
      const { returnTo: _returnTo, ...storedConnection } = d;
      this.localPrefs.setItem(C.StorageKey.LastConnection, JSON.stringify({
        ...storedConnection,
        compatibilityHash: getMultiplayerCompatibilityHash(this.engineModHash),
      }));
    }
    const testRestartParams = isSinglePlayer && d.create && getSkirmishTestMode(d.gameId, gameOpts)
      ? { ...d, gameOpts: structuredClone(gameOpts) }
      : undefined;
    this.config.devMode
      ? (this.runtimeVars.cheatsEnabled.value = this.isSinglePlayer)
      : this.isSinglePlayer || (this.runtimeVars.cheatsEnabled.value = !1);
    let mapFile: GameScreenMapFile;
    let raceMapSource: GameScreenMapSourceFile | undefined;
    try {
      const mapSource = await this.transferAndLoadMapFile(d, gameOpts.mapName, gameOpts.mapDigest, cancellationToken);
      if (isRaceGameModeId(gameOpts.gameMode)) raceMapSource = mapSource;
      (gameOpts.mapOfficial ||
        ((this.debugMapFile = mapSource), this.disposables.add(() => (this.debugMapFile = void 0))),
        (mapFile = new le.MapFile(mapSource)));
      const campaign = this.isSinglePlayer && getCampaignMission(gameOpts.campaignId)?.mapName === gameOpts.mapName;
      const rejection = de.MapSupport.checkDetailed(mapFile, this.strings, campaign);
      if (rejection) {
        reportMapIncident({
          reason: rejection.code,
          details: {
            ...describeMapSource({
              engine: A.Engine.getActiveEngine(),
              mapName: gameOpts.mapName,
              mod: A.Engine.getActiveMod(),
            }),
            ...describeMapFile(mapFile),
            detail: rejection.detail,
            official: gameOpts.mapOfficial,
            stage: 'game-start',
          },
        });
        const userMessage = userMapSupportMessage(gameOpts.mapName, A.Engine.getActiveMod(), rejection.message);
        return void this.handleError(userMessage, userMessage);
      }
    } catch (error) {
      return void this.handleMapLoadError(error, gameOpts.mapName);
    }
    this.werhdMissionBriefing = this.readWerhdBriefing(gameOpts, mapFile);
    this.campaignOpeningMovies = shouldPlayCampaignMovies(isSinglePlayer, gameOpts)
      ? ['Intro', 'Brief'].map(key => mapFile.getSection('Basic')?.getString(key) ?? '') : [];
    noteWerhdPhase(gameOpts.campaignId ? 'briefing' : 'loading');
    const loadingScreen = this.loadingScreenApiFactory.create(
      gameOpts.campaignId
        ? ne.LoadingScreenType.Campaign
        : isSinglePlayer
          ? ne.LoadingScreenType.SinglePlayer
          : ne.LoadingScreenType.MultiPlayer,
    );
    if (
      ((this.loadingScreenApi = loadingScreen),
      this.disposables.add(loadingScreen, () => (this.loadingScreenApi = void 0)),
      this.disposables.add(() => { if (!this.generalOptions.memoryCompression.value) this.gameLoader.clearStaticCaches(); }),
      !cancellationToken.isCancelled())
    ) {
      let gameLoadResult: Awaited<ReturnType<GameScreenGameLoader['load']>>;
      try {
        gameLoadResult = await this.gameLoader.load(
          d.gameId,
          d.timestamp,
          gameOpts,
          mapFile,
          playerName,
          this.isSinglePlayer,
          loadingScreen,
          cancellationToken,
          raceMapSource,
        );
        const loadedResources = this.gameLoader.battleResources;
        if (loadedResources) this.disposables.add(() => {
          // A failure before WorldView is installed must still release HUD pins.
          // Once installed, its normal disposal runs before the final resource owner.
          if (!this.worldView) loadedResources.dispose();
        });
      } catch (error) {
        return void this.handleGameLoadError(error, d, gameOpts);
      }
      if (!cancellationToken.isCancelled()) {
        const { game, theater, hudSide, cameoFilenames } = gameLoadResult;
        ((this.game = game),
          this.disposables.add(
            game,
            () => (this.game = void 0),
            () => A.Engine.unloadTheater(theater.type),
          ));
        const localPlayer = game.getPlayerByName(playerName);
        if (!isSinglePlayer && this.isTournament) {
          const wolConnection = this.wolService.getConnection();
          const onAuthoritativeGameReport = (
            report: import('../../../network/WolGameReport').WolGameReport,
          ): void => {
            if (game.status !== y.GameStatus.Started) return;
            const result = getAuthoritativeGameResult(report, game.id, playerName);
            if (result === void 0) return;
            this.authoritativeGameResult = result;
            game.end();
          };
          wolConnection.onGameReport.subscribe(onAuthoritativeGameReport);
          this.disposables.add(() => wolConnection.onGameReport.unsubscribe(onAuthoritativeGameReport));
        }
        this.sentry?.setGameContext({
          gameId: d.gameId,
          gameTimestamp: d.timestamp,
          gameChannel: this.wolService.getConnection().getCurrentGameChannel?.(),
          playerName: d.playerName,
          create: d.create,
          isSinglePlayer,
          isObserver: localPlayer.isObserver,
          tournament: d.tournament,
          mapTransfer: d.mapTransfer,
          gservUrl: d.gservUrl,
          gservTransportKinds: d.gservTransports?.map((e) => e.kind),
        });
        let ui: ReturnType<typeof this.loadUi>;
        let raceResources: RaceResourceScope | undefined;
        try {
          let raceTextures: RaceTextures | undefined;
          if (isRaceGameModeId(game.gameOpts.gameMode)) {
            const raceUi = await import('./race/RaceUi');
            if (cancellationToken.isCancelled()) return;
            raceTextures = await raceUi.RaceTextures.load();
            if (cancellationToken.isCancelled()) {
              raceTextures.dispose();
              return;
            }
            this.raceUi = raceUi;
            this.disposables.add(() => (this.raceUi = undefined));
            this.disposables.add(raceTextures);
            if (this.gameLoader.battleResources) {
              const session = game.raceTrait?.session;
              if (!session || !A.Engine.vfs) throw new Error('Race resource preparation requires an initialized session and VFS');
              raceResources = await raceUi.RaceResourceScope.prepare({
                cars: session.cars, art: game.art, vfs: A.Engine.vfs,
                throwIfCancelled: () => cancellationToken.throwIfCancelled(),
              });
              cancellationToken.throwIfCancelled();
            } else if (A.Engine.vfs && [...A.Engine.vfs.allArchives.values()].some(archive => archive.requiresAsyncRead)) {
              throw new Error('Async race archives require a loaded compressed resource scope');
            }
          }
          getRuntimeDiagnostic()?.setPhase('创建战场画面与操作界面');
          ui = this.loadUi(game, theater, localPlayer, hudSide, cameoFilenames, raceTextures, raceResources);
          if (raceResources) {
            if (!ui.raceWorldView) throw new Error('Prepared race resources have no scene owner');
            ui.raceWorldView.adoptResourceScope(raceResources);
            raceResources = undefined;
          }
        } catch (error) {
          try { raceResources?.dispose(); }
          catch (cleanup) { error = new AggregateError([error, cleanup], 'Race UI preparation and cleanup failed', { cause: error }); }
          raceResources = undefined;
          if (cancellationToken.isCancelled()) return;
          const errorMessage = error instanceof Error ? error.message : undefined;
          const gameErrorMessage = errorMessage?.match(/memory|allocation/i)
            ? this.strings.get('TS:GameInitOom')
            : this.strings.get('TS:GameInitError') +
              (game.gameOpts.mapOfficial ? '' : '\n\n' + this.strings.get('TS:CustomMapCrash'));
          return void this.handleGameError(error, gameErrorMessage, game);
        }
        const actionFactory: GameScreenActionFactory = new b.ActionFactory<GameScreenAction>();
        new D.ActionFactoryReg().register(actionFactory, game, playerName);
        const actionQueue: GameScreenActionQueue = testRestartParams
          ? new LocalSkirmishActionQueue<GameScreenAction>(localPlayer)
          : new S.ActionQueue<GameScreenAction>();
        const replay = (this.replay = new N.Replay());
        (this.disposables.add(() => (this.replay = void 0)),
          replay.init(game.id, game.startTimestamp, gameOpts, this.engineVersion, this.engineModHash));
        const replayRecorder = new j.ReplayRecorder(
          replay,
          game.getPlayerNumber(localPlayer),
          game.gameOpts.humanPlayers,
          new v.ActionSerializer(),
        );
        let gameTurnMgr: GameScreenTurnManager;
        if (this.isSinglePlayer)
          gameTurnMgr = new E.SoloPlayTurnManager(game, localPlayer, actionQueue, this.actionLogger, replayRecorder);
        else {
          this.lagState = !1;
          const lockstepManager = this.initLockstep(game, localPlayer, actionFactory, actionQueue, replayRecorder);
          this.lockstepManager = lockstepManager;
          if (localPlayer.isObserver)
            try {
              lockstepManager.setPassiveMode(!0);
            } catch (error) {
              if (error instanceof z.IrcConnection.SocketError) return;
              throw error;
            }
          else
            this.disposables.add(
              game.events.subscribe(X.EventType.PlayerDefeated, (event: import('../../../game/event/PlayerDefeatedEvent').PlayerDefeatedEventPayload<typeof localPlayer>) => {
                event.target === localPlayer && localPlayer.isObserver && lockstepManager.setPassiveMode(!0);
              }),
            );
          gameTurnMgr = lockstepManager;
        }
        this.gameTurnMgr = gameTurnMgr;
        this.gameTurnMgr.init();
        const startGame = (): void => {
          if (game.status !== y.GameStatus.Started)
            try {
              this.onGameStart(localPlayer, game, ui, actionQueue, actionFactory, replay, replayRecorder, testRestartParams);
              this.exposeCampaignE2e(game, localPlayer, ui);
              this.exposeVerifyE2e(game, localPlayer, ui);
            } catch (error) {
              const errorMessage = error instanceof Error ? error.message : undefined;
              const gameErrorMessage = errorMessage?.match(/memory|allocation/i)
                ? this.strings.get('TS:GameInitOom')
                : this.strings.get('TS:GameInitError') +
                  (game.gameOpts.mapOfficial ? '' : '\n\n' + this.strings.get('TS:CustomMapCrash'));
              this.handleGameError(error, gameErrorMessage, game);
            }
        };
        if (isSinglePlayer)
          (startGame(),
            w.DevToolsApi.registerCommand('reset', async () => {
              (await this.onLeave(), await this.onEnter(d));
            }),
            w.DevToolsApi.registerVar('speed', game.desiredSpeed),
            this.disposables.add(
              () => w.DevToolsApi.unregisterCommand('reset'),
              () => w.DevToolsApi.unregisterVar('speed'),
            ),
            w.DevToolsApi.registerVar('cheats', this.runtimeVars.cheatsEnabled),
            this.disposables.add(() => w.DevToolsApi.unregisterVar('cheats')));
        else if (this.gservCon.isOpen()) {
          const lockstepManager = gameTurnMgr as GameScreenLockstepManager;
          const onRateChange = (rate: Parameters<GameScreenLockstepManager['setRate']>[0]) => lockstepManager.setRate(rate);
          (this.gservCon.onRateChange.subscribe(onRateChange),
            this.disposables.add(() => this.gservCon.onRateChange.unsubscribe(onRateChange)),
            this.gservCon.onGameStart.subscribe(startGame),
            this.disposables.add(() => this.gservCon.onGameStart.unsubscribe(startGame)),
            this.gservCon.sendLoadedPercent(100));
        }
      }
    }
  }
  /**
   * Skirmish visual verification hook when URL has `?verify=…`.
   * Spawns near the local player's first building for screenshot evidence.
   */
  exposeVerifyE2e(game: GameScreenGame, localPlayer: GameScreenLocalPlayer, ui: GameScreenLoadUiResult): void {
    if (!new URLSearchParams(globalThis.location?.search ?? '').has('verify')) return;
    const cameraPan = ui.worldViewInitResult.worldScene.cameraPan;
    const renderableManager = ui.worldViewInitResult.renderableManager;
    const findAnchorTile = () => {
      const owned = localPlayer.getOwnedObjects?.() ?? [];
      const building = owned.find((obj: { isBuilding?: () => boolean }) => obj.isBuilding?.());
      return (building as { tile?: { rx: number; ry: number } } | undefined)?.tile
        ?? owned[0]?.tile
        ?? game.map.tiles.getAll().find((tile: { rampType: number }) => tile.rampType === 0);
    };
    const neighborTile = (tile: { rx: number; ry: number }, dx: number, dy: number) =>
      game.map.tiles.getByMapCoords(tile.rx + dx, tile.ry + dy) ?? tile;
    const hook = {
      getLocalPower: () => localPlayer.powerTrait?.power,
      getLocalDrain: () => localPlayer.powerTrait?.drain,
      centerOn: (name: string): boolean => {
        const obj = (localPlayer.getOwnedObjects?.() ?? []).find(
          (candidate: { name?: string }) => candidate.name === name,
        );
        if (!obj?.tile) return false;
        try {
          const helper = new MapPanningHelper(game.map);
          cameraPan.setPan(helper.computeCameraPanFromTile(obj.tile.rx, obj.tile.ry));
        } catch {
          return false;
        }
        return true;
      },
      panTo: (rx: number, ry: number): boolean => {
        try {
          const helper = new MapPanningHelper(game.map);
          cameraPan.setPan(helper.computeCameraPanFromTile(rx, ry));
          return true;
        } catch {
          return false;
        }
      },
      spawnBuilding: (name: string, dx = 4, dy = 0): boolean => {
        const anchor = findAnchorTile();
        if (!anchor || !game.rules.hasObject(name, ObjectType.Building)) return false;
        const tile = neighborTile(anchor, dx, dy);
        const building = game.createObject(ObjectType.Building, name);
        game.changeObjectOwner(building, localPlayer);
        // Ready before spawnObject so the renderable skips BUILDUP (main body
        // hidden / ActiveAnimTwo gated off). Post-spawn setInitialBuildStatus
        // does not notify the renderable, so walls/pips/arms stay wrong.
        if (typeof (building as { setInitialBuildStatus?: (s: number) => void }).setInitialBuildStatus === 'function') {
          (building as { setInitialBuildStatus(s: number): void }).setInitialBuildStatus(1);
        }
        game.spawnObject(building, tile);
        return true;
      },
      spawnUnit: (name: string, dx = 2, dy = 0): boolean => {
        const anchor = findAnchorTile();
        if (!anchor) return false;
        const type = [ObjectType.Infantry, ObjectType.Vehicle, ObjectType.Aircraft].find((candidate) =>
          game.rules.hasObject(name, candidate),
        );
        if (type === undefined) return false;
        const tile = neighborTile(anchor, dx, dy);
        const unit = game.createUnitForPlayer(game.rules.getObject(name, type), localPlayer);
        game.spawnObject(unit, tile);
        return true;
      },
      probeBunker: (): Record<string, unknown> | undefined => {
        const bunker = (localPlayer.getOwnedObjects?.() ?? []).find(
          (o: { name?: string; tankBunkerTrait?: { isOccupied(): boolean; bunkerWeaponRangeBonus: number } }) =>
            o.name === 'NATBNK',
        ) as
          | {
              tankBunkerTrait?: { isOccupied(): boolean; bunkerWeaponRangeBonus: number };
              dockTrait?: {
                getDockedUnits(): Array<{ primaryWeapon?: { range: number; rules: { range: number } } }>;
              };
            }
          | undefined;
        if (!bunker?.tankBunkerTrait) return undefined;
        const tank = bunker.dockTrait?.getDockedUnits()?.[0];
        return {
          occupied: bunker.tankBunkerTrait.isOccupied(),
          bonus: bunker.tankBunkerTrait.bunkerWeaponRangeBonus,
          baseRange: tank?.primaryWeapon?.rules.range,
          effectiveRange: tank?.primaryWeapon?.range,
        };
      },
      /** Runtime sandwich depths: floor / walls / docked tank vs camera. */
      probeBunkerLayers: (): Record<string, unknown> | undefined => {
        const bunkerObj = (localPlayer.getOwnedObjects?.() ?? []).find(
          (o: { name?: string; isDestroyed?: boolean }) => o.name === 'NATBNK' && !o.isDestroyed,
        );
        if (!bunkerObj) return undefined;
        const bunkerRend = renderableManager.getRenderableByGameObject(bunkerObj as never) as
          | {
              bunkerWallPhase?: string;
              mainObj?: {
                getFlat?: () => boolean;
                get3DObject?: () => {
                  visible?: boolean;
                  position?: { x: number; y: number; z: number };
                  updateMatrixWorld?: (f?: boolean) => void;
                  getWorldPosition?: (v: { x: number; y: number; z: number }) => { x: number; y: number; z: number };
                  traverse?: (fn: (n: { isMesh?: boolean; material?: { depthWrite?: boolean } | Array<{ depthWrite?: boolean }> }) => void) => void;
                } | undefined;
              };
              animObjects?: Map<
                number,
                Array<{
                  get3DObject(): {
                    visible?: boolean;
                    position?: { x: number; y: number; z: number };
                    updateMatrixWorld?: (f?: boolean) => void;
                    getWorldPosition?: (v: { set: (x: number, y: number, z: number) => unknown; x: number; y: number; z: number }) => unknown;
                  } | undefined;
                }>
              >;
            }
          | undefined;
        if (!bunkerRend) return { err: 'no bunker renderable' };
        const cam = (this as { worldScene?: { camera?: { position: { x: number; y: number; z: number } } } }).worldScene?.camera
          ?? (renderableManager as { camera?: { position: { x: number; y: number; z: number } } }).camera;
        const distToCam = (p: { x: number; y: number; z: number } | undefined) => {
          if (!p || !cam?.position) return null;
          const dx = p.x - cam.position.x;
          const dy = p.y - cam.position.y;
          const dz = p.z - cam.position.z;
          return Math.sqrt(dx * dx + dy * dy + dz * dz);
        };
        const layerOf = (obj: { visible?: boolean; position?: { x: number; y: number; z: number }; updateMatrixWorld?: (f?: boolean) => void; getWorldPosition?: (v: { set: (x: number, y: number, z: number) => unknown; x: number; y: number; z: number }) => unknown } | undefined) => {
          if (!obj) return null;
          obj.updateMatrixWorld?.(true);
          const wp = { x: 0, y: 0, z: 0, set(x: number, y: number, z: number) { this.x = x; this.y = y; this.z = z; return this; } };
          if (obj.getWorldPosition) obj.getWorldPosition(wp);
          else if (obj.position) { wp.x = obj.position.x; wp.y = obj.position.y; wp.z = obj.position.z; }
          return {
            visible: !!obj.visible,
            local: obj.position ? { x: obj.position.x, y: obj.position.y, z: obj.position.z } : null,
            world: { x: wp.x, y: wp.y, z: wp.z },
            camDist: distToCam(wp),
          };
        };
        const floorObj = bunkerRend.mainObj?.get3DObject?.();
        let floorDepthWrite: boolean | null = null;
        floorObj?.traverse?.((n) => {
          if (!n.isMesh || floorDepthWrite !== null) return;
          const mat = Array.isArray(n.material) ? n.material[0] : n.material;
          if (mat && typeof mat.depthWrite === 'boolean') floorDepthWrite = mat.depthWrite;
        });
        const special = bunkerRend.animObjects?.get?.(3 /* AnimationType.SPECIAL */) ?? [];
        const specialLayers = special.map((r, i) => ({ i, ...layerOf(r.get3DObject()) }));
        const docked = (bunkerObj as { dockTrait?: { getDockedUnits(): unknown[] } }).dockTrait?.getDockedUnits?.()?.[0];
        let tankLayer: Record<string, unknown> | null = null;
        if (docked) {
          const tankRend = renderableManager.getRenderableByGameObject(docked as never) as
            | { get3DObject?: () => ReturnType<typeof layerOf> extends infer _ ? Parameters<typeof layerOf>[0] : never }
            | undefined;
          tankLayer = layerOf(tankRend?.get3DObject?.() as never);
        }
        const result = {
          wallPhase: bunkerRend.bunkerWallPhase,
          mainFlat: bunkerRend.mainObj?.getFlat?.(),
          floorDepthWrite,
          floor: layerOf(floorObj as never),
          specialLayers,
          tank: tankLayer,
          occupied: !!(bunkerObj as { tankBunkerTrait?: { isOccupied(): boolean } }).tankBunkerTrait?.isOccupied?.(),
        };
        return result;
      },
      dockTankToBunker: (): boolean => {
        const bunkers = (localPlayer.getOwnedObjects?.() ?? []).filter(
          (o: { name?: string }) => o.name === 'NATBNK',
        ) as Array<{
          tile?: { rx: number; ry: number };
          dockTrait?: {
            dockUnitAt(unit: unknown, n: number): void;
            getDockTile?(n: number): { rx: number; ry: number };
            getDockedUnits?(): unknown[];
          };
          tankBunkerTrait?: { isOccupied(): boolean };
        }>;
        // Prefer an empty bunker so re-verify can spawn a fresh NATBNK after HMR.
        const bunker =
          bunkers.find((b) => !b.tankBunkerTrait?.isOccupied?.()) ?? bunkers[0];
        if (!bunker?.dockTrait) return false;
        if (bunker.tankBunkerTrait?.isOccupied?.() || (bunker.dockTrait.getDockedUnits?.()?.length ?? 0) > 0) {
          return true;
        }
        // Prefer the bunkerable vehicle closest to this bunker (fresh verify
        // spawns sit nearby; starting Lashers must not steal the dock slot).
        const bunkerTile = bunker.tile;
        const candidates = (localPlayer.getOwnedObjects?.() ?? []).filter(
          (o: {
            name?: string;
            isVehicle?: () => boolean;
            isDestroyed?: boolean;
            tile?: { rx: number; ry: number };
            moveTrait?: {
              teleportUnitToTile(
                tile: unknown,
                bridge: undefined,
                chronoshift: boolean,
                preserve: boolean,
                g: unknown,
              ): void;
            };
          }) =>
            !o.isDestroyed &&
            (o.name === 'LTNK' || o.name === 'HTNK' || o.name === 'APOC') &&
            o.isVehicle?.(),
        );
        const tank = [...candidates].sort((a, b) => {
          const da =
            Math.abs((a.tile?.rx ?? 0) - (bunkerTile?.rx ?? 0)) +
            Math.abs((a.tile?.ry ?? 0) - (bunkerTile?.ry ?? 0));
          const db =
            Math.abs((b.tile?.rx ?? 0) - (bunkerTile?.rx ?? 0)) +
            Math.abs((b.tile?.ry ?? 0) - (bunkerTile?.ry ?? 0));
          return da - db;
        })[0];
        if (!tank) return false;
        // dockUnitAt is logical only — teleport onto the dock tile so walls sandwich the hull.
        const dockTile =
          bunker.dockTrait.getDockTile?.(0) ??
          bunker.tile ??
          tank.tile;
        if (dockTile && tank.moveTrait?.teleportUnitToTile) {
          tank.moveTrait.teleportUnitToTile(dockTile, undefined, false, false, game);
        }
        bunker.dockTrait.dockUnitAt(tank, 0);
        return !!bunker.tankBunkerTrait?.isOccupied?.();
      },
      probeBioReactor: (): Record<string, unknown> | undefined => {
        const reactor = (localPlayer.getOwnedObjects?.() ?? []).find(
          (o: { name?: string }) => o.name === 'YAPOWR',
        ) as {
          transportTrait?: { units: unknown[] };
          rules?: {
            extraPower: number;
            power: number;
            passengers?: number;
            infantryAbsorb?: boolean;
          };
        } | undefined;
        if (!reactor) return undefined;
        return {
          passengers: reactor.transportTrait?.units.length ?? 0,
          passengerSlots: reactor.rules?.passengers,
          infantryAbsorb: reactor.rules?.infantryAbsorb,
          hasTransportTrait: !!reactor.transportTrait,
          extraPower: reactor.rules?.extraPower,
          powerRule: reactor.rules?.power,
          playerPower: localPlayer.powerTrait?.power,
        };
      },
      forceEnterBioReactor: (): boolean => {
        const reactor = (localPlayer.getOwnedObjects?.() ?? []).find(
          (o: { name?: string; transportTrait?: { units: unknown[] } }) => o.name === 'YAPOWR',
        ) as
          | {
              transportTrait?: { units: unknown[] };
              rules?: { power?: number; extraPower?: number };
              owner?: { powerTrait?: { updateFrom(o: unknown, op: string, g: unknown): void } };
              warpedOutTrait?: { isActive(): boolean };
            }
          | undefined;
        const infantry = (localPlayer.getOwnedObjects?.() ?? []).find(
          (o: { isInfantry?: () => boolean; name?: string }) => o.isInfantry?.() && o.name === 'INIT',
        );
        if (!reactor?.transportTrait || !infantry) return false;
        if (!reactor.transportTrait.units.includes(infantry)) {
          game.limboObject(infantry, { selected: false, controlGroup: undefined, inTransport: true });
          reactor.transportTrait.units.push(infantry);
          if ((reactor.rules?.extraPower || reactor.rules?.power) && !reactor.warpedOutTrait?.isActive()) {
            reactor.owner?.powerTrait?.updateFrom(reactor, 'update', game);
          }
        }
        return true;
      },
      probeSlaveMiner: (): Record<string, unknown> | undefined => {
        const refineries = (localPlayer.getOwnedObjects?.() ?? []).filter(
          (o: { name?: string }) => o.name === 'YAREFN',
        ) as Array<{
          tile?: { rx: number; ry: number };
          getFoundation?: () => { width: number; height: number };
          slaveMinerTrait?: {
            slaves: Array<{
              isDestroyed: boolean;
              slaveCargo?: number;
              slaveHarvesting?: boolean;
              tile?: { rx: number; ry: number };
            }>;
          };
          rules?: { slavesNumber: number };
        }>;
        if (!refineries.length) return undefined;
        // Prefer the refinery whose slaves have cargo / are most staffed.
        const scored = refineries.map((refinery) => {
          const slaves = refinery.slaveMinerTrait?.slaves.filter((s) => !s.isDestroyed) ?? [];
          const foundation = refinery.getFoundation?.() ?? { width: 2, height: 2 };
          const mx = refinery.tile?.rx ?? 0;
          const my = refinery.tile?.ry ?? 0;
          const adjacentDeposit = slaves.filter((s) => {
            if (!s.tile || !refinery.tile) return false;
            const minRx = mx - 1;
            const minRy = my - 1;
            const maxRx = mx + foundation.width;
            const maxRy = my + foundation.height;
            const onRing =
              s.tile.rx >= minRx &&
              s.tile.rx <= maxRx &&
              s.tile.ry >= minRy &&
              s.tile.ry <= maxRy &&
              !(
                s.tile.rx >= mx &&
                s.tile.rx < mx + foundation.width &&
                s.tile.ry >= my &&
                s.tile.ry < my + foundation.height
              );
            return onRing;
          }).length;
          return {
            tile: refinery.tile ? `${refinery.tile.rx},${refinery.tile.ry}` : '?',
            slavesNumber: refinery.rules?.slavesNumber,
            alive: slaves.length,
            withCargo: slaves.filter((s) => (s.slaveCargo ?? 0) > 0).length,
            shoveling: slaves.filter((s) => !!s.slaveHarvesting).length,
            adjacentDeposit,
            tiles: slaves.map((s) => (s.tile ? `${s.tile.rx},${s.tile.ry}` : '?')),
            cargo: slaves.map((s) => s.slaveCargo ?? 0),
            storage: slaves.map((s) => (s as { rules?: { storage?: number; harvestRate?: number } }).rules?.storage),
            harvestRate: slaves.map(
              (s) => (s as { rules?: { harvestRate?: number } }).rules?.harvestRate,
            ),
            busy: slaves.map(
              (s) => !!(s as { unitOrderTrait?: { hasTasks(): boolean } }).unitOrderTrait?.hasTasks?.(),
            ),
          };
        });
        scored.sort((a, b) => b.withCargo - a.withCargo || b.alive - a.alive);
        return { count: scored.length, ...scored[0]!, all: scored };
      },
      /** Place a fresh YAREFN within slave-scan range of Tiberium for mining screenshots. */
      spawnSlaveMinerNearOre: (): boolean => {
        const ore = game.map.tiles.getAll().find(
          (tile: { landType: number; rx: number; ry: number }) => tile.landType === 9,
        );
        if (!ore) return false;
        const tile =
          game.map.tiles.getByMapCoords(ore.rx - 3, ore.ry) ??
          game.map.tiles.getByMapCoords(ore.rx + 3, ore.ry) ??
          ore;
        if (!game.rules.hasObject('YAREFN', ObjectType.Building)) return false;
        const building = game.createObject(ObjectType.Building, 'YAREFN');
        game.changeObjectOwner(building, localPlayer);
        game.spawnObject(building, tile);
        if (typeof (building as { setInitialBuildStatus?: (s: number) => void }).setInitialBuildStatus === 'function') {
          (building as { setInitialBuildStatus(s: number): void }).setInitialBuildStatus(1);
        }
        try {
          const helper = new MapPanningHelper(game.map);
          cameraPan.setPan(helper.computeCameraPanFromTile(tile.rx, tile.ry));
        } catch {
          /* ignore camera */
        }
        return true;
      },
      probeGarrison: (): Record<string, unknown> | undefined => {
        const building = (localPlayer.getOwnedObjects?.() ?? []).find(
          (o: { garrisonTrait?: { isOccupied(): boolean; occupyWeaponRange?: number } }) =>
            o.garrisonTrait?.isOccupied?.(),
        ) as
          | {
              name?: string;
              garrisonTrait?: { occupyWeaponRange?: number; canYuriOccupyFire?(): boolean };
              primaryWeapon?: { range: number };
            }
          | undefined;
        if (!building?.garrisonTrait) return undefined;
        return {
          name: building.name,
          occupyWeaponRange: building.garrisonTrait.occupyWeaponRange,
          canFire: building.garrisonTrait.canYuriOccupyFire?.(),
          rulesOccupyRange: game.rules.combatDamage.occupyWeaponRange,
        };
      },
      /** Visual probes for screenshot verification overlays. */
      probeVisuals: (): Record<string, unknown> => {
        const owned = localPlayer.getOwnedObjects?.() ?? [];
        const bunker = owned.find((o: { name?: string }) => o.name === 'NATBNK') as
          | {
              tankBunkerTrait?: { isOccupied(): boolean };
              dockTrait?: { getDockedUnits(): Array<{ name?: string }> };
            }
          | undefined;
        const reactor = owned.find((o: { name?: string }) => o.name === 'YAPOWR') as
          | { transportTrait?: { units: unknown[] }; rules?: { extraPower?: number; infantryAbsorb?: boolean } }
          | undefined;
        const slaves = owned.filter(
          (o: { name?: string; slaveHarvesting?: boolean; slaveCargo?: number }) => o.name === 'SLAV',
        ) as Array<{
          slaveHarvesting?: boolean;
          slaveCargo?: number;
          tile?: { rx: number; ry: number };
          slaveAnimDebug?: {
            selected?: string;
            shoveling: boolean;
            carrying: boolean;
            hasShovel: boolean;
            hasCarry: boolean;
            startFrame?: number;
          };
        }>;
        return {
          bunker: {
            occupied: !!bunker?.tankBunkerTrait?.isOccupied?.(),
            docked: bunker?.dockTrait?.getDockedUnits?.()?.map((u) => u.name) ?? [],
            sandwichExpected:
              'back SpecialAnimTwo(ZAdjust→into scene) < tank@dock < front SpecialAnim(YSort→camera)',
          },
          bio: {
            infantryAbsorb: !!reactor?.rules?.infantryAbsorb,
            passengers: reactor?.transportTrait?.units.length ?? 0,
            emptyMeans: 'ActiveAnim + IdleAnim only',
            occupiedMeans: 'ActiveAnim + ActiveAnimTwo (powered-up) + IdleAnim',
            activeAnimTwoWhenOccupied: (reactor?.transportTrait?.units.length ?? 0) > 0,
            extraPowerEach: reactor?.rules?.extraPower,
          },
          slaves: {
            count: slaves.length,
            shoveling: slaves.filter((s) => s.slaveHarvesting).length,
            carrying: slaves.filter((s) => (s.slaveCargo ?? 0) > 0).length,
            tiles: slaves.map((s) => (s.tile ? `${s.tile.rx},${s.tile.ry}` : '?')),
            anim: slaves.map((s) => s.slaveAnimDebug).filter(Boolean),
          },
        };
      },
      forceOccupy: (): boolean => {
        const bunker = (localPlayer.getOwnedObjects?.() ?? []).find(
          (o: { name?: string; garrisonTrait?: { units: unknown[]; syncCombatDamage(c: unknown): void } }) =>
            o.name === 'NABNKR',
        ) as
          | {
              garrisonTrait?: {
                units: unknown[];
                syncCombatDamage(c: unknown): void;
              };
            }
          | undefined;
        const e1 = (localPlayer.getOwnedObjects?.() ?? []).find(
          (o: { name?: string; isInfantry?: () => boolean }) => o.name === 'E1' && o.isInfantry?.(),
        );
        if (!bunker?.garrisonTrait || !e1) return false;
        if (!bunker.garrisonTrait.units.includes(e1)) {
          game.limboObject(e1, { selected: false, controlGroup: undefined, inTransport: true });
          bunker.garrisonTrait.units.push(e1);
          bunker.garrisonTrait.syncCombatDamage({
            occupyWeaponRange: game.rules.combatDamage.occupyWeaponRange,
            occupyDamageMultiplier: game.rules.combatDamage.occupyDamageMultiplier,
            occupyRofMultiplier: game.rules.combatDamage.occupyRofMultiplier,
          });
        }
        return true;
      },
      /** Inspect pip overlay + building anim visibility for a named owned object. */
      probeRenders: (name: string): Record<string, unknown> | undefined => {
        const obj = (localPlayer.getOwnedObjects?.() ?? []).find(
          (o: { name?: string; isDestroyed?: boolean }) => o.name === name && !o.isDestroyed,
        );
        if (!obj) return undefined;
        const renderable = renderableManager.getRenderableByGameObject(obj as never) as
          | {
              pipOverlay?: {
                pipsSprite?: {
                  visible?: boolean;
                  name?: string;
                  children?: Array<{ visible?: boolean; position?: { y: number } }>;
                };
                rootObj?: { visible?: boolean; children?: unknown[] };
                get3DObject?: () => { visible?: boolean; children?: Array<{ name?: string; visible?: boolean; children?: unknown[] }> } | undefined;
              };
              animObjects?: Map<number, Array<{ get3DObject(): { visible?: boolean } | undefined }>>;
              currentAnimType?: number;
              objectRules?: { infantryAbsorb?: boolean; bunker?: boolean };
              mainObj?: { getFlat?: () => boolean; get3DObject?: () => { visible?: boolean } | undefined };
            }
          | undefined;
        if (!renderable) return { err: 'no renderable' };
        const pipRoot = renderable.pipOverlay?.get3DObject?.();
        const pips = renderable.pipOverlay?.pipsSprite;
          const activeAnims = renderable.animObjects?.get?.(2 /* AnimationType.ACTIVE */);
        return {
          currentAnimType: renderable.currentAnimType,
          mainFlat: renderable.mainObj?.getFlat?.(),
          pipRootVisible: pipRoot?.visible,
          pipRootChildren: pipRoot?.children?.length,
          pipsSprite: pips
            ? {
                visible: pips.visible,
                name: pips.name,
                childCount: pips.children?.length,
                childYs: pips.children?.map((c) => c.position?.y),
              }
            : null,
          activeAnimVis: activeAnims?.map((a) => !!a.get3DObject()?.visible),
        };
      },
      /** Select first owned object by type so PipOverlay (passenger slots) becomes visible. */
      selectOwned: (name: string): boolean => {
        const obj = (localPlayer.getOwnedObjects?.() ?? []).find(
          (o: { name?: string; isDestroyed?: boolean }) => o.name === name && !o.isDestroyed,
        );
        const handler = this.playerUi?.worldInteraction?.unitSelectionHandler;
        if (!obj || !handler) return false;
        handler.selectSingleUnit(obj as never);
        return true;
      },
      /** Compare bunkered tank map pos vs bunker foundation center (should match). */
      probeBunkerDockPose: (): Record<string, unknown> | undefined => {
        const bunker = (localPlayer.getOwnedObjects?.() ?? []).find(
          (o: { name?: string }) => o.name === 'NATBNK',
        ) as
          | {
              position?: { getMapPosition(): { x: number; y: number } | undefined };
              dockTrait?: { getDockedUnits?(): Array<{ name?: string; position?: { getMapPosition(): { x: number; y: number } | undefined }; tile?: { rx: number; ry: number } }> };
              tile?: { rx: number; ry: number };
            }
          | undefined;
        const tank = bunker?.dockTrait?.getDockedUnits?.()?.[0];
        if (!bunker || !tank) return undefined;
        const center = bunker.position?.getMapPosition?.();
        const tankPos = tank.position?.getMapPosition?.();
        return {
          bunkerTile: bunker.tile,
          tankTile: tank.tile,
          center,
          tankPos,
          dx: center && tankPos ? tankPos.x - center.x : undefined,
          dy: center && tankPos ? tankPos.y - center.y : undefined,
        };
      },
    };
    const target = globalThis as typeof globalThis & { __ra2webVerifyE2e?: typeof hook };
    target.__ra2webVerifyE2e = hook;
    this.disposables.add(() => {
      if (target.__ra2webVerifyE2e === hook) delete target.__ra2webVerifyE2e;
    });
  }

  exposeCampaignE2e(game: GameScreenGame, localPlayer: GameScreenLocalPlayer, ui: GameScreenLoadUiResult): void {
    if (!game.gameOpts.campaignId || !new URLSearchParams(globalThis.location?.search).has('campaignE2e')) return;
    const target = globalThis as typeof globalThis & {
      __ra2webCampaignResult?: { frame: number; kind: string };
      __ra2webCampaignTargetFlashEvents?: Array<Record<string, unknown>>;
      __ra2webCampaignE2e?: {
        centerAtObject(name: string, owner?: string): boolean;
        centerAtObjectId(id: number): boolean;
        centerAtWaypoint(waypoint: number): boolean;
        changeOwnerFirst(name: string, fromOwner: string | undefined, toOwner: string): boolean;
        completeProduction(owner: string, name: string): boolean;
        getBuildingPlacementProbe(owner: string, name: string, radius?: number): Record<string, unknown> | undefined;
        completeMission(): void;
        createScenarioTeam(teamId: string): boolean;
        damageFirst(name: string, owner?: string, damage?: number): Record<string, unknown> | undefined;
        failMission(): void;
        deployFirst(name: string, owner?: string): boolean;
        destroyFirst(name: string, owner?: string): boolean;
        destroyObjectById(id: number): boolean;
        destroyHouseBuildings(owner: string): number;
        destroyHouseUnits(owner: string): number;
        forceTrigger(id: string): void;
        grantMoneyCrateToFirst(name: string, owner: string | undefined, amount?: number): Record<string, unknown> | undefined;
        getDestructionLog(names?: string[]): Record<string, unknown>[];
        getBridgeAtWaypoint(waypoint: number): Record<string, unknown>;
        getBridgeCrossingProbe(unitName?: string): Record<string, unknown> | undefined;
        getBridgeRepairProbe(): Record<string, unknown>[];
        getLaserEffects(): Record<string, unknown>[];
        getLightningEvents(): Record<string, unknown>[];
        getRadiationAtWaypoint(waypoint: number): number | undefined;
        getObjects(names?: string[]): Record<string, unknown>[];
        getPlayers(): Record<string, unknown>[];
        getState(): Record<string, unknown>;
        getTargetLineUnitIds(): number[];
        getTriggerState(ids?: string[]): Record<string, unknown>[];
        getLocalVariables(ids?: string[]): Record<string, unknown>[];
        getWaypointCoords(waypoint: number): { rx: number; ry: number } | undefined;
        getWaypointMinimapProbe(waypoint: number): Record<string, unknown> | undefined;
        getWaypointPan(waypoint: number): { x: number; y: number } | undefined;
        isWaypointShrouded(waypoint: number): boolean | undefined;
        makeUnitInvulnerable(id: number, durationTicks?: number): boolean;
        moveFirstToWaypoint(name: string, owner: string | undefined, waypoint: number, fromWaypoint?: number): boolean;
        moveFirstToMapCell(name: string, owner: string | undefined, rx: number, ry: number, fromRx?: number, fromRy?: number): boolean;
        prepareUnitScoutingPath(id: number, waypoint: number, minimumDistance?: number): {
          originRx: number; originRy: number; targetOffsetRx: number; targetOffsetRy: number; pathLength: number;
        } | undefined;
        prepareUnitNearObject(id: number, targetId: number, minimumDistance?: number, maximumDistance?: number): {
          originRx: number; originRy: number; targetRx: number; targetRy: number; distance: number;
        } | undefined;
        moveUnitToNearbyDeployTile(id: number, minimumRadius?: number, maximumRadius?: number): {
          destinationRx: number; destinationRy: number; pathLength: number;
        } | undefined;
        revealAroundWaypoint(waypoint: number): boolean;
        revealLocalMap(): boolean;
        resetLocalShroud(): boolean;
        reinforceScenarioTeam(teamId: string, waypoint?: number, chrono?: boolean): boolean;
        getOccupyProbe(sourceName: string, sourceOwner: string | undefined, targetName: string, targetOwner?: string): Record<string, unknown> | undefined;
        getAttackProbe(sourceId: number, targetName: string, targetOwner?: string, targetId?: number): Record<string, unknown> | undefined;
        selectAndAttackFirst(
          sourceName: string,
          sourceOwner: string | undefined,
          targetName: string,
          targetOwner?: string,
          sourceId?: number,
          targetId?: number,
        ): boolean;
        selectAndCaptureFirst(
          sourceName: string,
          sourceOwner: string | undefined,
          targetName: string,
          targetOwner?: string,
          sourceId?: number,
        ): boolean;
        selectAndEnterFirst(sourceName: string, sourceOwner: string | undefined, targetName: string, targetOwner?: string): boolean;
        selectAndMoveFirstToWaypoint(name: string, owner: string | undefined, waypoint: number): boolean;
        selectAndMoveUnitToWaypoint(id: number, waypoint: number, offsetRx?: number, offsetRy?: number): boolean;
        selectByType(name: string, owner?: string): Record<string, unknown>[];
        setGameSpeedMultiplier(multiplier: number): void;
        setScenarioSuperWeaponCharge(owner: string, type: number, chargeTicks: number): boolean;
        startScenarioProduction(owner: string): boolean;
        setScenarioAiTriggers(owner: string, enabled: boolean): boolean;
        openBriefing(): void;
        openGameMenu(): void;
        setCountdownSeconds(seconds: number): void;
        spawnBuildingAtWaypoint(name: string, owner: string, waypoint: number): boolean;
        spawnUnitAtWaypoint(name: string, owner: string, waypoint: number, offsetRx?: number, offsetRy?: number): boolean;
      };
    };
    delete target.__ra2webCampaignResult;
    const cameraPan = ui.worldViewInitResult.worldScene.cameraPan;
    const panning = new MapPanningHelper(game.map);
    const laserEffects: Record<string, unknown>[] = [];
    const lightningEvents: Record<string, unknown>[] = [];
    const triggerAnimEvents: Record<string, unknown>[] = [];
    this.disposables.add(game.events.subscribe(X.EventType.TriggerAnim, (event: {
      name?: string;
      tile?: { rx?: number; ry?: number };
    }) => {
      triggerAnimEvents.push({
        tick: game.currentTick,
        name: event.name,
        rx: event.tile?.rx,
        ry: event.tile?.ry,
      });
      if (triggerAnimEvents.length > 64) triggerAnimEvents.shift();
    }));
    const renderableManager = ui.worldViewInitResult.renderableManager;
    const originalAddEffect = renderableManager.addEffect;
    const observedAddEffect = function(
      this: typeof renderableManager,
      effect: Parameters<typeof renderableManager.addEffect>[0],
    ): void {
      const candidate = effect as unknown as {
        sourcePos?: { x: number; y: number; z: number };
        targetPos?: { x: number; y: number; z: number };
        width?: number;
        amplitude?: number;
      };
      if (candidate.sourcePos && candidate.targetPos && typeof candidate.width === 'number' && candidate.amplitude === undefined) {
        laserEffects.push({
          tick: game.currentTick,
          source: { ...candidate.sourcePos },
          target: { ...candidate.targetPos },
          width: candidate.width,
        });
        if (laserEffects.length > 200) laserEffects.shift();
      }
      originalAddEffect.call(this, effect);
    };
    renderableManager.addEffect = observedAddEffect;
    this.disposables.add(() => {
      if (renderableManager.addEffect === observedAddEffect) renderableManager.addEffect = originalAddEffect;
    });
    type E2eScenarioObject = {
      id?: number;
      name?: string;
      tag?: { id?: string | number };
      deathType?: number;
      c4?: boolean;
      isDestroyed?: boolean;
      isSpawned?: boolean;
      scenarioRevealsToAllies?: boolean;
      isBuilding?(): boolean;
      isBridge?(): boolean;
      veteranLevel?: number;
      getFoundationCenterOffset?(): { x: number; y: number };
      isInfantry?(): boolean;
      isUnit?(): boolean;
      limboData?: { inTransport?: boolean };
      owner?: {
        scenarioHouseName?: string;
        country?: { name?: string };
        credits?: number;
        isControlledBy(controller: GameScreenLocalPlayer | undefined): boolean;
      };
      art?: { primaryFirePixelOffset?: number[] };
      position?: { worldPosition?: { x: number; y: number; z: number } };
      tileElevation?: number;
      onBridge?: boolean;
      zone?: number;
      rules?: {
        index?: number;
        civilian?: boolean;
        deploysInto?: string;
        canC4?: boolean;
        engineer?: boolean;
        infiltrate?: boolean;
        power?: number;
        powered?: boolean;
        spyable?: boolean;
        gate?: boolean;
        insignificant?: boolean;
        threatPosed?: number;
        dontScore?: boolean;
      };
      gateTrait?: {
        stage: number;
        debugGetState(): { state?: string };
        isPassable(): boolean;
      };
      garrisonTrait?: { units: unknown[] };
      stance?: number;
      tile?: { rx?: number; ry?: number };
      harvesterTrait?: {
        status?: number;
        ore?: number;
        gems?: number;
        lastOreSite?: { rx?: number; ry?: number };
      };
      deployerTrait?: { isDeployed(): boolean; toggleDeployed(): void };
      moveTrait?: {
        isDisabled(): boolean;
        lastMoveResult?: number;
        moveState?: number;
        teleportUnitToTile(tile: unknown, bridge: undefined, chronoshift: boolean, preserveMovement: boolean, game: GameScreenGame): void;
      };
      transportTrait?: { units?: Array<{ name?: string }> };
      unitOrderTrait?: {
        addTask(task: unknown): void;
        cancelAllTasks(): void;
        getTasks?(): Array<{
          status?: number;
          isRunning?(): boolean;
          isCancelling?(): boolean;
          children?: Array<{
            status?: number;
            isRunning?(): boolean;
            isCancelling?(): boolean;
            constructor?: { name?: string };
          }>;
          constructor?: { name?: string };
        }>;
      };
      guardMode?: boolean;
      healthTrait?: {
        health: number;
        maxHitPoints: number;
        inflictDamage(damage: number, attacker: unknown, game: GameScreenGame): void;
      };
      invulnerableTrait?: { isActive(): boolean; setActiveFor(duration: number, currentTick: number): void };
      attackTrait?: { currentTarget?: { obj?: { id?: number; name?: string } } };
      ammoTrait?: { ammo: number; maxAmmo: number };
      dockTrait?: {
        numberOfDocks?: number;
        getAllDockTiles?(): Array<{ rx?: number; ry?: number }>;
        getAvailableDockCount(): number;
        getFirstAvailableDockNumber(): number | undefined;
      };
      poweredTrait?: {
        turnedOn?: boolean;
        isCharged?(): boolean;
        isPoweredOn(ignorePower?: boolean): boolean;
      };
      c4ChargeTrait?: unknown;
      cabHutTrait?: {
        canRepairBridge(): boolean;
      };
      overpoweredTrait?: {
        chargers?: Set<{ id?: number; name?: string }>;
        getWeapon?(): { name?: string } | undefined;
        hasChargersToPowerOn(): boolean;
        isOverpowered(): boolean;
      };
    };
    const destructionLog: Record<string, unknown>[] = [];
    this.disposables.add(
      game.events.subscribe(X.EventType.LightningStormManifest, (event: {
        target?: { rx?: number; ry?: number };
      }) => {
        lightningEvents.push({
          kind: 'manifest',
          tick: game.currentTick,
          rx: event.target?.rx,
          ry: event.target?.ry,
        });
      }),
      game.events.subscribe(X.EventType.WarheadDetonate, (event: {
        isLightningStrike?: boolean;
        position?: { x?: number; y?: number; z?: number };
      }) => {
        if (!event.isLightningStrike) return;
        lightningEvents.push({
          kind: 'strike',
          tick: game.currentTick,
          x: event.position?.x,
          y: event.position?.y,
          z: event.position?.z,
        });
        if (lightningEvents.length > 400) lightningEvents.shift();
      }),
    );
    this.disposables.add(game.events.subscribe(X.EventType.ObjectDestroy, (event: {
      target?: E2eScenarioObject;
      attackerInfo?: {
        player?: { scenarioHouseName?: string; country?: { name?: string } };
        obj?: E2eScenarioObject;
      };
      incidental?: boolean;
    }) => {
      const object = event.target;
      if (!object) return;
      destructionLog.push({
        tick: game.currentTick,
        id: object.id,
        name: object.name,
        owner: object.owner?.scenarioHouseName ?? object.owner?.country?.name,
        rx: object.tile?.rx,
        ry: object.tile?.ry,
        deathType: object.deathType,
        incidental: event.incidental === true,
        attackerId: event.attackerInfo?.obj?.id,
        attackerName: event.attackerInfo?.obj?.name,
        attackerOwner: event.attackerInfo?.player?.scenarioHouseName ?? event.attackerInfo?.player?.country?.name,
      });
      if (destructionLog.length > 200) destructionLog.shift();
    }));
    const getScenarioObjects = (): E2eScenarioObject[] => {
      const seen = new Set<object>();
      const objects: E2eScenarioObject[] = [];
      for (const player of game.getAllPlayers()) {
        for (const object of player.getOwnedObjects(true) as E2eScenarioObject[]) {
          if (seen.has(object)) continue;
          seen.add(object);
          objects.push(object);
        }
      }
      return objects;
    };
    const hook = {
      centerAtObject: (name: string, owner?: string): boolean => {
        const object = getScenarioObjects().find((candidate) =>
          candidate.name?.toUpperCase() === name.toUpperCase() &&
          (!owner || candidate.owner?.scenarioHouseName === owner || candidate.owner?.country?.name === owner) &&
          candidate.isSpawned && !candidate.isDestroyed && candidate.tile);
        if (object?.tile?.rx === undefined || object.tile.ry === undefined) return false;
        cameraPan.setPan(panning.computeCameraPanFromTile(object.tile.rx, object.tile.ry));
        return true;
      },
      centerAtObjectId: (id: number): boolean => {
        const object = getScenarioObjects().find((candidate) =>
          candidate.id === id && candidate.isSpawned && !candidate.isDestroyed && candidate.tile);
        if (object?.tile?.rx === undefined || object.tile.ry === undefined) return false;
        cameraPan.setPan(panning.computeCameraPanFromTile(object.tile.rx, object.tile.ry));
        return true;
      },
      centerAtWaypoint: (waypoint: number): boolean => {
        const tile = game.map.getTileAtWaypoint(waypoint);
        if (!tile) return false;
        cameraPan.setPan(panning.computeCameraPanFromTile(tile.rx, tile.ry));
        return true;
      },
      changeOwnerFirst: (name: string, fromOwner: string | undefined, toOwner: string): boolean => {
        const object = getScenarioObjects().find((candidate) =>
          candidate.name?.toUpperCase() === name.toUpperCase() &&
          (!fromOwner || candidate.owner?.scenarioHouseName === fromOwner || candidate.owner?.country?.name === fromOwner) &&
          candidate.isSpawned && !candidate.isDestroyed);
        const player = game.getAllPlayers().find((candidate) =>
          candidate.scenarioHouseName === toOwner || candidate.country?.name === toOwner || candidate.scenarioAliases.includes(toOwner));
        if (!object || !player) return false;
        game.changeObjectOwner(object as Parameters<GameScreenGame['changeObjectOwner']>[0], player);
        return true;
      },
      completeProduction: (owner: string, name: string): boolean => {
        const player = game.getAllPlayers().find((candidate) =>
          candidate.scenarioHouseName === owner || candidate.country?.name === owner || candidate.scenarioAliases.includes(owner));
        const queue = player?.production?.getAllQueues().find((candidate) =>
          candidate.getFirst()?.rules.name.toUpperCase() === name.toUpperCase());
        const item = queue?.getFirst();
        if (!player || !queue || !item) return false;
        const remaining = Math.max(0, item.creditsEach - item.creditsSpent);
        if (remaining > player.credits) return false;
        if (remaining) player.spendCreditsOnProduction(remaining);
        item.creditsSpent = item.creditsEach;
        item.progress = 1;
        queue.status = QueueStatus.Ready;
        queue.notifyUpdated();
        return true;
      },
      getBuildingPlacementProbe: (
        owner: string,
        name: string,
        radius = 20,
      ): Record<string, unknown> | undefined => {
        const player = game.getAllPlayers().find((candidate) =>
          candidate.scenarioHouseName === owner || candidate.country?.name === owner || candidate.scenarioAliases.includes(owner));
        if (!player || !game.rules.hasObject(name, ObjectType.Building)) return undefined;
        const worker = game.getConstructionWorker(player);
        const rules = game.rules.getBuilding(name);
        const art = game.art.getObject(name, ObjectType.Building);
        const shroud = game.mapShroudTrait.getPlayerShroud(player);
        const ignoredObjects = getScenarioObjects() as never[];
        const anchors = [...player.buildings]
          .filter((building) => building.isSpawned && !building.isDestroyed && !!building.tile &&
            (building.rules.constructionYard || building.rules.baseNormal))
          .sort((left, right) => left.id - right.id);
        const counts = {
          candidates: 0,
          originWithinBounds: 0,
          footprintWithinBounds: 0,
          footprintUnshrouded: 0,
          footprintFlat: 0,
          footprintLandBuildable: 0,
          footprintTerrainAndVisionOk: 0,
          normal: 0,
          ignoreAdjacent: 0,
          ignoreObjects: 0,
          ignoreBoth: 0,
          shrouded: 0,
        };
        const samples: Record<string, unknown>[] = [];
        for (const anchor of anchors.filter((building) => building.rules.constructionYard)) {
          for (let dx = -radius; dx <= radius; dx++) for (let dy = -radius; dy <= radius; dy++) {
            const distance = Math.max(Math.abs(dx), Math.abs(dy));
            if (distance < 1 || distance > radius) continue;
            const tile = game.map.tiles.getByMapCoords(anchor.tile.rx + dx, anchor.tile.ry + dy);
            if (!tile) continue;
            counts.candidates++;
            const footprint = [];
            for (let x = 0; x < art.foundation.width; x++) for (let y = 0; y < art.foundation.height; y++) {
              const member = game.map.tiles.getByMapCoords(tile.rx + x, tile.ry + y);
              if (member) footprint.push(member);
            }
            const completeFootprint = footprint.length === art.foundation.width * art.foundation.height;
            const originWithinBounds = game.map.isWithinBounds(tile);
            const footprintWithinBounds = completeFootprint && footprint.every((member) => game.map.isWithinBounds(member));
            const footprintUnshrouded = completeFootprint && footprint.every((member) => !shroud?.isShrouded(member));
            const footprintFlat = completeFootprint && footprint.every((member) => member.rampType === 0);
            const footprintLandBuildable = completeFootprint && footprint.every(
              (member) => game.rules.getLandRules(member.landType).buildable,
            );
            if (originWithinBounds) counts.originWithinBounds++;
            if (footprintWithinBounds) counts.footprintWithinBounds++;
            if (footprintUnshrouded) counts.footprintUnshrouded++;
            if (footprintFlat) counts.footprintFlat++;
            if (footprintLandBuildable) counts.footprintLandBuildable++;
            if (footprintWithinBounds && footprintUnshrouded && footprintFlat && footprintLandBuildable) {
              counts.footprintTerrainAndVisionOk++;
            }
            const normal = worker.canPlaceAt(name, tile, { normalizedTile: true });
            const ignoreAdjacent = worker.canPlaceAt(name, tile, { normalizedTile: true, ignoreAdjacent: true });
            const ignoreObjects = worker.canPlaceAt(name, tile, { normalizedTile: true, ignoreObjects: ignoredObjects });
            const ignoreBoth = worker.canPlaceAt(name, tile, {
              normalizedTile: true,
              ignoreAdjacent: true,
              ignoreObjects: ignoredObjects,
            });
            if (normal) counts.normal++;
            if (ignoreAdjacent) counts.ignoreAdjacent++;
            if (ignoreObjects) counts.ignoreObjects++;
            if (ignoreBoth) counts.ignoreBoth++;
            if (shroud?.isShrouded(tile)) counts.shrouded++;
            if (samples.length < 32 && (normal || ignoreAdjacent || ignoreObjects || ignoreBoth || originWithinBounds)) {
              samples.push({ rx: tile.rx, ry: tile.ry, distance, normal, ignoreAdjacent, ignoreObjects, ignoreBoth,
                originWithinBounds, footprintWithinBounds, footprintUnshrouded, footprintFlat, footprintLandBuildable,
                shrouded: shroud?.isShrouded(tile), rampType: tile.rampType, landType: tile.landType,
                groundObjects: game.map.getGroundObjectsOnTile(tile).map((object) => ({ id: object.id, name: object.name })) });
            }
          }
        }
        return {
          owner: player.scenarioHouseName ?? player.country?.name,
          building: name,
          radius,
          rules: { adjacent: rules.adjacent, waterBound: rules.waterBound },
          art: { foundation: art.foundation, foundationCenter: art.foundationCenter },
          anchors: anchors.map((building) => ({
            id: building.id,
            name: building.name,
            rx: building.tile.rx,
            ry: building.tile.ry,
            foundation: building.art.foundation,
            constructionYard: building.rules.constructionYard,
            baseNormal: building.rules.baseNormal,
            withinBounds: game.map.isWithinBounds(building.tile),
            mapBoundsWithinBounds: game.map.mapBounds.isWithinBounds(building.tile),
          })),
          counts,
          samples,
        };
      },
      completeMission: (): void => game.endScenario(true),
      createScenarioTeam: (teamId: string): boolean =>
        game.scenarioTeamRuntime?.createTeam(teamId, []) === true,
      createScenarioTeamFromIds: (teamId: string, ids: number[]): boolean => {
        const requested = new Set(ids);
        const targets = getScenarioObjects().filter((object) => requested.has(object.id));
        return targets.length === requested.size &&
          game.scenarioTeamRuntime?.createTeam(teamId, targets) === true;
      },
      damageFirst: (name: string, owner?: string, damage = 1): Record<string, unknown> | undefined => {
        const object = getScenarioObjects().find((candidate) =>
          candidate.name?.toUpperCase() === name.toUpperCase() &&
          (!owner || candidate.owner?.scenarioHouseName === owner || candidate.owner?.country?.name === owner) &&
          candidate.isSpawned && !candidate.isDestroyed && candidate.healthTrait);
        if (!object?.healthTrait) return undefined;
        const healthBefore = object.healthTrait.health;
        object.healthTrait.inflictDamage(
          Math.max(1, Math.floor(damage)),
          { player: localPlayer },
          game,
        );
        return {
          id: object.id,
          name: object.name,
          owner: object.owner?.scenarioHouseName ?? object.owner?.country?.name,
          healthBefore,
          healthAfter: object.healthTrait.health,
        };
      },
      failMission: (): void => game.endScenario(false),
      deployFirst: (name: string, owner?: string): boolean => {
        const object = getScenarioObjects().find((candidate) =>
          candidate.name?.toUpperCase() === name.toUpperCase() &&
          (!owner || candidate.owner?.scenarioHouseName === owner || candidate.owner?.country?.name === owner) &&
          candidate.isSpawned && !candidate.isDestroyed &&
          ((candidate.rules?.deploysInto && candidate.unitOrderTrait) ||
            (candidate.deployerTrait && !candidate.deployerTrait.isDeployed())));
        if (!object) return false;
        object.unitOrderTrait?.cancelAllTasks();
        if (object.rules?.deploysInto && object.unitOrderTrait) object.unitOrderTrait.addTask(new DeployIntoTask(game));
        else object.deployerTrait?.toggleDeployed();
        return true;
      },
      destroyFirst: (name: string, owner?: string): boolean => {
        const object = getScenarioObjects().find((candidate) =>
          candidate.name?.toUpperCase() === name.toUpperCase() &&
          (!owner || candidate.owner?.scenarioHouseName === owner || candidate.owner?.country?.name === owner) &&
          candidate.isSpawned && !candidate.isDestroyed);
        if (!object) return false;
        game.destroyObject(
          object as Parameters<GameScreenGame['destroyObject']>[0],
          { player: localPlayer },
          true,
        );
        return true;
      },
      destroyObjectById: (id: number): boolean => {
        const object = getScenarioObjects().find((candidate) =>
          candidate.id === id && candidate.isSpawned && !candidate.isDestroyed);
        if (!object) return false;
        game.destroyObject(
          object as Parameters<GameScreenGame['destroyObject']>[0],
          { player: localPlayer },
          true,
        );
        return true;
      },
      destroyHouseBuildings: (owner: string): number => {
        const buildings = getScenarioObjects().filter((candidate) =>
          (candidate.owner?.scenarioHouseName === owner || candidate.owner?.country?.name === owner) &&
          candidate.isBuilding?.() === true && candidate.isSpawned && !candidate.isDestroyed);
        for (const building of buildings) {
          game.destroyObject(
            building as Parameters<GameScreenGame['destroyObject']>[0],
            { player: localPlayer },
            true,
          );
        }
        return buildings.length;
      },
      destroyHouseUnits: (owner: string): number => {
        const units = getScenarioObjects().filter((candidate) =>
          (candidate.owner?.scenarioHouseName === owner || candidate.owner?.country?.name === owner) &&
          candidate.isUnit?.() === true && candidate.isSpawned && !candidate.isDestroyed);
        for (const unit of units) {
          game.destroyObject(
            unit as Parameters<GameScreenGame['destroyObject']>[0],
            { player: localPlayer },
            true,
          );
        }
        return units.length;
      },
      forceTrigger: (id: string): void => game.triggers.forceTrigger(id, game),
      forceScenarioAiTrigger: (id: string, owner: string): boolean =>
        game.scenarioTeamRuntime?.forceAiTrigger(id, owner) === true,
      getDestructionLog: (names: string[] = []): Record<string, unknown>[] => {
        const requested = new Set(names.map((name) => name.toUpperCase()));
        return destructionLog.filter((entry) => !requested.size || requested.has(String(entry.name).toUpperCase()));
      },
      getBridgeAtWaypoint: (waypoint: number): Record<string, unknown> => {
        const tile = game.map.getTileAtWaypoint(waypoint);
        const bridge = tile && game.map.tileOccupation.getBridgeOnTile(tile) as E2eScenarioObject | undefined;
        return {
          waypoint,
          rx: tile?.rx,
          ry: tile?.ry,
          present: !!bridge && bridge.isSpawned === true && bridge.isDestroyed !== true,
          id: bridge?.id,
          name: bridge?.name,
          health: bridge?.healthTrait?.health,
          destroyed: bridge?.isDestroyed === true,
        };
      },
      getBridgeCrossingProbe: (unitName = 'E1'): Record<string, unknown> | undefined => {
        type ProbeTile = NonNullable<ReturnType<GameScreenGame['map']['tiles']['getByMapCoords']>>;
        type ProbeBridgeSpec = {
          end: ProbeTile;
          isHigh: boolean;
          isXBridge: boolean;
          start: ProbeTile;
        };
        const hut = getScenarioObjects().find((object) =>
          object.cabHutTrait && object.tile?.rx !== undefined && object.tile.ry !== undefined);
        const bridgeManager = game.map.bridges as unknown as {
          findClosestBridgeSpec(tile: ProbeTile): ProbeBridgeSpec | undefined;
        };
        const spec = hut?.tile ? bridgeManager.findClosestBridgeSpec(hut.tile as ProbeTile) : undefined;
        if (!spec || !game.rules.hasObject(unitName, ObjectType.Infantry)) return undefined;
        const rules = game.rules.getObject(unitName, ObjectType.Infantry);
        const first = game.map.tiles.getByMapCoords(
          spec.start.rx - Number(spec.isXBridge),
          spec.start.ry - Number(!spec.isXBridge),
        );
        const second = game.map.tiles.getByMapCoords(
          spec.end.rx + Number(spec.isXBridge),
          spec.end.ry + Number(!spec.isXBridge),
        );
        if (!first || !second) return undefined;
        const terrain = game.map.terrain;
        const generationBeforePath = terrain.getPassabilityGeneration();
        const islands = terrain.getIslandIdMap(rules.speedType, true);
        const firstIsland = islands.get(first, false);
        const secondIsland = islands.get(second, false);
        const path = terrain.computePath(
          rules.speedType,
          true,
          first,
          false,
          second,
          false,
          { bestEffort: false, maxExpandedNodes: 5000 },
        );
        const missing = spec.isXBridge
          ? game.map.tiles.getByMapCoords(
            Math.round((spec.start.rx + spec.end.rx) / 2),
            spec.start.ry,
          )
          : game.map.tiles.getByMapCoords(
            spec.start.rx,
            Math.round((spec.start.ry + spec.end.ry) / 2),
          );
        const describe = (tile: ProbeTile) => {
          const bridge = game.map.tileOccupation.getBridgeOnTile(tile);
          return {
            rx: tile.rx,
            ry: tile.ry,
            bridgeId: bridge?.id,
            bridgeName: bridge?.name,
            onBridgeZone: game.map.getTileZone(tile, true),
            groundZone: game.map.getTileZone(tile, false),
            footGroundSpeed: terrain.getPassableSpeed(tile, rules.speedType, true, false),
            footBridgeSpeed: terrain.getPassableSpeed(tile, rules.speedType, true, true),
          };
        };
        return {
          unitName,
          passabilityGenerationBeforePath: generationBeforePath,
          passabilityGenerationAfterPath: terrain.getPassabilityGeneration(),
          first: { ...describe(first), island: firstIsland },
          second: { ...describe(second), island: secondIsland },
          missing: missing ? describe(missing) : undefined,
          pathLength: path.length,
          path: path.map((node) => ({
            rx: node.tile.rx,
            ry: node.tile.ry,
            onBridge: !!node.onBridge,
            bridgeId: node.onBridge?.id,
            zone: game.map.getTileZone(node.tile, !!node.onBridge),
          })),
        };
      },
      getBridgeRepairProbe: (): Record<string, unknown>[] => {
        type ProbeBridgeTile = { rx: number; ry: number };
        type ProbeBridgeObject = E2eScenarioObject & {
          isHighBridge?(): boolean;
          isLowBridge?(): boolean;
          overlayId?: number;
          value?: number;
        };
        type ProbeBridgeSpec = {
          end: ProbeBridgeTile;
          isHigh: boolean;
          isXBridge: boolean;
          start: ProbeBridgeTile;
        };
        const bridges = game.map.bridges as unknown as {
          findBridgePieces(spec: ProbeBridgeSpec): Array<{ obj: ProbeBridgeObject }>;
          findClosestBridgeSpec(tile: ProbeBridgeTile): ProbeBridgeSpec | undefined;
          findDestroyedPieceTiles(spec: ProbeBridgeSpec): ProbeBridgeTile[];
        };
        return getScenarioObjects()
          .filter((object) => object.cabHutTrait && object.tile?.rx !== undefined && object.tile.ry !== undefined)
          .map((hut) => {
            const spec = bridges.findClosestBridgeSpec(hut.tile as ProbeBridgeTile);
            const pieces = spec ? bridges.findBridgePieces(spec) : [];
            const destroyedTiles = spec ? bridges.findDestroyedPieceTiles(spec) : [];
            return {
              hut: {
                id: hut.id,
                name: hut.name,
                owner: hut.owner?.scenarioHouseName ?? hut.owner?.country?.name,
                rx: hut.tile?.rx,
                ry: hut.tile?.ry,
                canRepair: hut.cabHutTrait?.canRepairBridge(),
              },
              spec: spec ? {
                start: { rx: spec.start.rx, ry: spec.start.ry },
                end: { rx: spec.end.rx, ry: spec.end.ry },
                isHigh: spec.isHigh,
                isXBridge: spec.isXBridge,
              } : undefined,
              destroyedTiles: destroyedTiles.map(({ rx, ry }) => ({ rx, ry })),
              pieces: pieces.map(({ obj }) => ({
                id: obj.id,
                name: obj.name,
                rx: obj.tile?.rx,
                ry: obj.tile?.ry,
                overlayId: obj.overlayId,
                value: obj.value,
                health: obj.healthTrait?.health,
                destroyed: obj.isDestroyed === true,
                high: obj.isHighBridge?.() === true,
                low: obj.isLowBridge?.() === true,
              })),
            };
          });
      },
      getLaserEffects: (): Record<string, unknown>[] => laserEffects,
      getLightningEvents: (): Record<string, unknown>[] => lightningEvents,
      grantMoneyCrateToFirst: (name: string, owner: string | undefined, amount = 1000): Record<string, unknown> | undefined => {
        const unit = getScenarioObjects().find((candidate) =>
          candidate.name?.toUpperCase() === name.toUpperCase() &&
          (!owner || candidate.owner?.scenarioHouseName === owner || candidate.owner?.country?.name === owner) &&
          candidate.isSpawned && !candidate.isDestroyed);
        const powerup = game.rules.powerups.powerups.find((candidate) => candidate.type === PowerupType.Money);
        if (!unit?.owner || !unit.tile || !powerup) return undefined;
        const pickerCreditsBefore = unit.owner.credits;
        const localCreditsBefore = localPlayer.credits;
        const result = game.crateGeneratorTrait.grantPowerup(
          unit as never,
          { ...powerup, data: String(amount) },
          unit.tile as never,
          game,
        );
        return {
          result,
          pickerHouse: unit.owner.scenarioHouseName ?? unit.owner.country?.name,
          pickerCreditsBefore,
          pickerCreditsAfter: unit.owner.credits,
          localCreditsBefore,
          localCreditsAfter: localPlayer.credits,
        };
      },
      getObjects: (names: string[] = []): Record<string, unknown>[] => {
        const requested = new Set(names.map((name) => name.toUpperCase()));
        const localShroud = game.mapShroudTrait.getPlayerShroud(localPlayer);
        return getScenarioObjects()
          .filter((object) => !requested.size || requested.has(object.name?.toUpperCase() ?? ''))
          .map((object) => ({
            id: object.id,
            name: object.name,
            tagId: object.tag?.id,
            rulesIndex: object.rules?.index,
            owner: object.owner?.scenarioHouseName ?? object.owner?.country?.name,
            locallyControlled: object.owner?.isControlledBy(localPlayer) === true,
            destroyed: object.isDestroyed === true,
            spawned: object.isSpawned === true,
            scenarioRevealsToAllies: object.scenarioRevealsToAllies === true,
            building: object.isBuilding?.() === true,
            infantry: object.isInfantry?.() === true,
            unit: object.isUnit?.() === true,
            inTransport: object.limboData?.inTransport === true,
            stance: object.stance,
            rx: object.tile?.rx,
            ry: object.tile?.ry,
            worldX: object.position?.worldPosition?.x,
            worldY: object.position?.worldPosition?.y,
            worldZ: object.position?.worldPosition?.z,
            tileElevation: object.tileElevation,
            onBridge: object.onBridge === true,
            shroudedAtLogicalTile: object.tile ? localShroud?.isShrouded(object.tile as never, 0) : undefined,
            shroudedAtObjectElevation: object.tile
              ? localShroud?.isShrouded(object.tile as never, object.tileElevation)
              : undefined,
            foundationCenterX: object.isBuilding?.() ? object.getFoundationCenterOffset?.().x : undefined,
            foundationCenterY: object.isBuilding?.() ? object.getFoundationCenterOffset?.().y : undefined,
            primaryFirePixelOffset: object.art?.primaryFirePixelOffset,
            zone: object.zone ?? (object.tile ? game.map.getTileZone(object.tile as never) : undefined),
            moveResult: object.moveTrait?.lastMoveResult,
            moveState: object.moveTrait?.moveState,
            moveDisabled: object.moveTrait?.isDisabled(),
            deployed: object.deployerTrait?.isDeployed(),
            guardMode: object.guardMode === true,
            health: object.healthTrait?.health,
            maxHealth: object.healthTrait?.maxHitPoints,
            veteranLevel: object.veteranLevel,
            invulnerable: object.invulnerableTrait?.isActive(),
            attackTargetId: object.attackTrait?.currentTarget?.obj?.id,
            attackTargetName: object.attackTrait?.currentTarget?.obj?.name,
            ammo: object.ammoTrait?.ammo,
            maxAmmo: object.ammoTrait?.maxAmmo,
            availableDocks: object.dockTrait?.getAvailableDockCount(),
            firstAvailableDock: object.dockTrait?.getFirstAvailableDockNumber(),
            dockCount: object.dockTrait?.numberOfDocks,
            dockTiles: object.dockTrait?.getAllDockTiles?.().map((tile) => ({ rx: tile.rx, ry: tile.ry })),
            power: object.rules?.power,
            poweredRule: object.rules?.powered,
            turnedOn: object.poweredTrait?.turnedOn,
            poweredOn: object.poweredTrait?.isPoweredOn(),
            poweredOnWithoutChargers: object.poweredTrait?.isPoweredOn(true),
            gate: object.rules?.gate === true,
            gateStage: object.gateTrait?.stage,
            gateState: object.gateTrait?.debugGetState?.().state,
            gatePassable: object.gateTrait?.isPassable?.(),
            garrisonUnitCount: object.garrisonTrait?.units.length,
            civilian: object.rules?.civilian === true,
            insignificant: object.rules?.insignificant === true,
            threatPosed: object.rules?.threatPosed,
            dontScore: object.rules?.dontScore === true,
            c4: object.c4,
            canC4: object.rules?.canC4,
            hasC4ChargeTrait: !!object.c4ChargeTrait,
            charged: object.poweredTrait?.isCharged?.(),
            chargerCount: object.overpoweredTrait?.chargers?.size,
            chargerIds: [...(object.overpoweredTrait?.chargers ?? [])].map((charger) => charger.id),
            overpowered: object.overpoweredTrait?.isOverpowered(),
            activeWeapon: object.overpoweredTrait?.getWeapon?.()?.name,
            harvesterStatus: object.harvesterTrait?.status,
            harvesterOre: object.harvesterTrait?.ore,
            harvesterGems: object.harvesterTrait?.gems,
            lastOreSiteRx: object.harvesterTrait?.lastOreSite?.rx,
            lastOreSiteRy: object.harvesterTrait?.lastOreSite?.ry,
            tasks: object.unitOrderTrait?.getTasks?.().map((task) =>
              task instanceof GatherOreTask
                ? 'GatherOreTask'
                : task instanceof ReturnOreTask
                  ? 'ReturnOreTask'
                  : task instanceof PlantC4Task
                    ? 'PlantC4Task'
                    : task instanceof AttackTask
                      ? 'AttackTask'
                      : task instanceof MoveToDockTask
                      ? 'MoveToDockTask'
                  : (task as { constructor?: { name?: string } }).constructor?.name),
            taskStates: object.unitOrderTrait?.getTasks?.().map((task) => ({
              name: task instanceof GatherOreTask
                ? 'GatherOreTask'
                : task instanceof ReturnOreTask
                  ? 'ReturnOreTask'
                  : task instanceof PlantC4Task
                    ? 'PlantC4Task'
                    : task instanceof AttackTask
                      ? 'AttackTask'
                      : task instanceof MoveToDockTask
                        ? 'MoveToDockTask'
                        : task.constructor?.name,
              status: task.status,
              running: task.isRunning?.(),
              cancelling: task.isCancelling?.(),
              children: task.children?.map((child) => ({
                name: child.constructor?.name,
                status: child.status,
                running: child.isRunning?.(),
                cancelling: child.isCancelling?.(),
              })) ?? [],
            })),
            passengers: object.transportTrait?.units?.map((passenger) => passenger.name) ?? [],
          }));
      },
      getPlayers: (): Record<string, unknown>[] => game.getAllPlayers().map((player) => ({
        house: player.scenarioHouseName,
        country: player.country?.name,
        countryId: player.country?.id,
        scenarioHouseId: player.scenarioHouseId,
        scenarioIq: player.scenarioIq,
        local: player === localPlayer,
        controlled: player.isControlledBy(game.localPlayer),
        alliedWithLocal: game.localPlayer ? game.alliances.areAllied(game.localPlayer, player) : false,
        sharedIntelWithLocal: game.localPlayer ? game.alliances.haveSharedIntel(game.localPlayer, player) : false,
        sharedVisionWithLocal: game.localPlayer ? game.alliances.haveSharedVision(game.localPlayer, player) : false,
        credits: player.credits,
        powerGenerated: (player.powerTrait as unknown as { power?: number } | undefined)?.power,
        powerDrained: (player.powerTrait as unknown as { drain?: number } | undefined)?.drain,
        powerBlackoutTicks: player.powerTrait?.getBlackoutDuration(),
        sidebarPowerGenerated: player === localPlayer
          ? (this.sidebarModel as unknown as { powerGenerated?: number } | undefined)?.powerGenerated
          : undefined,
        sidebarPowerDrained: player === localPlayer
          ? (this.sidebarModel as unknown as { powerDrained?: number } | undefined)?.powerDrained
          : undefined,
        freeRadar: player.freeRadar,
        radarDisabled: player.radarTrait?.isDisabled(),
        maxTechLevel: player.production?.maxTechLevel,
        availableObjects: player.production?.getAvailableObjects().map((rules) => rules.name) ?? [],
        queues: player.production?.getAllQueues().map((queue) => ({
          type: queue.type,
          status: queue.status,
          items: queue.getAll().map((item) => ({
            name: item.rules.name,
            quantity: item.quantity,
            progress: item.progress,
            scriptedBaseNode: item.scriptedBaseNode === true,
          })),
        })) ?? [],
        superWeapons: player.superWeaponsTrait?.getAll().map((superWeapon) => ({
          chargeTicks: superWeapon.chargeTicks,
          name: superWeapon.name,
          rechargeTicks: superWeapon.rechargeTicks,
          status: superWeapon.status,
          type: superWeapon.rules.type,
        })) ?? [],
      })),
      getTargetLineUnitIds: (): number[] => {
        const worldInteraction = this.playerUi?.worldInteraction as unknown as {
          targetLines?: { unitLines?: Map<E2eScenarioObject, unknown> };
        } | undefined;
        const targetLines = worldInteraction?.targetLines;
        return [...(targetLines?.unitLines?.keys() ?? [])]
          .map((unit) => unit.id)
          .filter((id): id is number => typeof id === 'number');
      },
      getWaypointCoords: (waypoint: number): { rx: number; ry: number } | undefined => {
        const tile = game.map.getTileAtWaypoint(waypoint);
        return tile ? { rx: tile.rx, ry: tile.ry } : undefined;
      },
      getWaypointMinimapProbe: (waypoint: number): Record<string, unknown> | undefined => {
        const tile = game.map.getTileAtWaypoint(waypoint);
        const shroud = game.mapShroudTrait.getPlayerShroud(localPlayer);
        const minimap = this.minimap as unknown as {
          minimapModel?: { getTileColor(value: typeof tile): string | undefined };
          minimapRenderer?: { dxyToCanvas(x: number, y: number): { x: number; y: number } };
          size?: { width: number; height: number };
          texture?: { image?: HTMLCanvasElement };
        } | undefined;
        if (!tile || !shroud) return undefined;
        const coords = shroud.rxyzToSxy(tile.rx, tile.ry, tile.z);
        const resolvedTiles = shroud.findTilesAtShroudCoords(coords, game.map.tiles);
        const canvas = minimap?.texture?.image;
        const context = canvas?.getContext('2d', { willReadFrequently: true });
        const layoutSize = minimap?.size;
        const point = minimap?.minimapRenderer?.dxyToCanvas(tile.dx, tile.dy);
        let pixelSample: Record<string, unknown> | undefined;
        let canvasStats: Record<string, unknown> | undefined;
        if (canvas && context) {
          const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
          let blackPixels = 0;
          let nonBlackPixels = 0;
          for (let index = 0; index < pixels.length; index += 4) {
            if (pixels[index] === 0 && pixels[index + 1] === 0 && pixels[index + 2] === 0) blackPixels++;
            else nonBlackPixels++;
          }
          canvasStats = { width: canvas.width, height: canvas.height, blackPixels, nonBlackPixels };
          if (point && layoutSize?.width && layoutSize.height) {
            const scaleX = canvas.width / layoutSize.width;
            const scaleY = canvas.height / layoutSize.height;
            const centerX = Math.round(point.x * scaleX);
            const centerY = Math.round(point.y * scaleY);
            const radius = 6;
            const left = Math.max(0, centerX - radius);
            const top = Math.max(0, centerY - radius);
            const width = Math.max(0, Math.min(canvas.width - left, 2 * radius + 1));
            const height = Math.max(0, Math.min(canvas.height - top, 2 * radius + 1));
            const sample = width && height ? context.getImageData(left, top, width, height).data : undefined;
            let blackPixels = 0;
            let nonBlackPixels = 0;
            for (let index = 0; sample && index < sample.length; index += 4) {
              if (sample[index] === 0 && sample[index + 1] === 0 && sample[index + 2] === 0) blackPixels++;
              else nonBlackPixels++;
            }
            pixelSample = { centerX, centerY, left, top, width, height, blackPixels, nonBlackPixels };
          }
        }
        return {
          waypoint,
          rx: tile.rx,
          ry: tile.ry,
          z: tile.z,
          shroudCoords: coords,
          shrouded: shroud.isShrouded(tile),
          shroudType: shroud.getShroudType(tile),
          resolvedTileIds: resolvedTiles.map((candidate) => candidate.id),
          resolvedWaypointTile: resolvedTiles.includes(tile),
          modelColor: minimap?.minimapModel?.getTileColor(tile),
          canvasStats,
          pixelSample,
        };
      },
      getWaypointPan: (waypoint: number): { x: number; y: number } | undefined => {
        const tile = game.map.getTileAtWaypoint(waypoint);
        return tile ? panning.computeCameraPanFromTile(tile.rx, tile.ry) : undefined;
      },
      getRadiationAtWaypoint: (waypoint: number): number | undefined => {
        const tile = game.map.getTileAtWaypoint(waypoint);
        return tile ? game.mapRadiationTrait.getRadLevel(tile) : undefined;
      },
      isWaypointShrouded: (waypoint: number): boolean | undefined => {
        const tile = game.map.getTileAtWaypoint(waypoint);
        return tile
          ? game.mapShroudTrait.getPlayerShroud(localPlayer)?.isShrouded(tile as never, 0)
          : undefined;
      },
      revealAroundWaypoint: (waypoint: number): boolean => {
        const tile = game.map.getTileAtWaypoint(waypoint);
        const shroud = game.mapShroudTrait.getPlayerShroud(localPlayer);
        if (!tile || !shroud) return false;
        // Drive discovery through the real shroud predicate instead of
        // bypassing it with TriggerManager.forceTrigger.  This E2E-only hook
        // models a scout reaching the waypoint while keeping camera state
        // untouched, so DiscoveredByPlayer and RevealAroundWaypoint are both
        // exercised by subsequent game ticks.
        shroud.revealAround(tile, game.rules.general.revealTriggerRadius);
        return true;
      },
      revealLocalMap: (): boolean => {
        if (!game.mapShroudTrait.getPlayerShroud(localPlayer)) return false;
        game.mapShroudTrait.revealMap(localPlayer, game);
        return true;
      },
      resetLocalShroud: (): boolean => {
        if (!game.mapShroudTrait.getPlayerShroud(localPlayer)) return false;
        game.mapShroudTrait.resetShroud(localPlayer, game);
        return true;
      },
      makeUnitInvulnerable: (id: number, durationTicks = 10_000): boolean => {
        const unit = getScenarioObjects().find((candidate) =>
          candidate.id === id && !candidate.isDestroyed && candidate.invulnerableTrait);
        if (!unit?.invulnerableTrait) return false;
        unit.invulnerableTrait.setActiveFor(durationTicks, game.currentTick);
        return true;
      },
      moveFirstToWaypoint: (name: string, owner: string | undefined, waypoint: number, fromWaypoint?: number): boolean => {
        const destination = game.map.getTileAtWaypoint(waypoint);
        const origin = fromWaypoint === undefined ? undefined : game.map.getTileAtWaypoint(fromWaypoint);
        const unit = getScenarioObjects().find((candidate) =>
          candidate.name?.toUpperCase() === name.toUpperCase() &&
          (!owner || candidate.owner?.scenarioHouseName === owner || candidate.owner?.country?.name === owner) &&
          candidate.isSpawned && !candidate.isDestroyed && candidate.moveTrait && candidate.unitOrderTrait);
        if (!destination || !unit?.moveTrait || !unit.unitOrderTrait) return false;
        unit.unitOrderTrait.cancelAllTasks();
        // Chronoshift-style relocation clears the previous TeamType task queue;
        // the following real MoveTask then exercises the target cell trigger.
        if (origin) unit.moveTrait.teleportUnitToTile(origin, undefined, true, false, game);
        unit.unitOrderTrait.addTask(new MoveTask(game, destination, false));
        return true;
      },
      moveFirstToMapCell: (name: string, owner: string | undefined, rx: number, ry: number, fromRx?: number, fromRy?: number): boolean => {
        const destination = game.map.tiles.getByMapCoords(rx, ry);
        const origin = fromRx === undefined || fromRy === undefined
          ? undefined
          : game.map.tiles.getByMapCoords(fromRx, fromRy);
        const unit = getScenarioObjects().find((candidate) =>
          candidate.name?.toUpperCase() === name.toUpperCase() &&
          (!owner || candidate.owner?.scenarioHouseName === owner || candidate.owner?.country?.name === owner) &&
          candidate.isSpawned && !candidate.isDestroyed && candidate.moveTrait && candidate.unitOrderTrait);
        if (!destination || !unit?.moveTrait || !unit.unitOrderTrait) return false;
        unit.unitOrderTrait.cancelAllTasks();
        if (origin) unit.moveTrait.teleportUnitToTile(origin, undefined, true, false, game);
        unit.unitOrderTrait.addTask(new MoveTask(game, destination, false));
        return true;
      },
      prepareUnitScoutingPath: (id: number, waypoint: number, minimumDistance = 12): {
        originRx: number; originRy: number; targetOffsetRx: number; targetOffsetRy: number; pathLength: number;
      } | undefined => {
        const destination = game.map.getTileAtWaypoint(waypoint);
        const unit = getScenarioObjects().find((candidate) =>
          candidate.id === id && candidate.owner?.isControlledBy(localPlayer) &&
          candidate.isSpawned && !candidate.isDestroyed && candidate.moveTrait && candidate.unitOrderTrait);
        if (!destination || !unit?.moveTrait || !unit.unitOrderTrait) return undefined;
        const speedType = (unit.rules as {
          speedType: Parameters<typeof game.map.terrain.getPassableSpeed>[1];
        }).speedType;
        const isInfantry = unit.isInfantry?.() === true;
        const isAvailable = (candidate: ReturnType<typeof game.map.tiles.getByMapCoords>): boolean => !!candidate &&
          game.map.mapBounds.isWithinBounds(candidate) &&
          game.map.terrain.getPassableSpeed(candidate, speedType, isInfantry, false) > 0 &&
          game.map.terrain.findObstacles({ tile: candidate, onBridge: undefined }, unit as never).length === 0;
        const targets = [];
        for (let radius = 0; radius <= 3; radius++) {
          for (let offsetRx = -radius; offsetRx <= radius; offsetRx++) {
            for (let offsetRy = -radius; offsetRy <= radius; offsetRy++) {
              if (Math.max(Math.abs(offsetRx), Math.abs(offsetRy)) !== radius) continue;
              const candidate = game.map.tiles.getByMapCoords(destination.rx + offsetRx, destination.ry + offsetRy);
              if (candidate && isAvailable(candidate) && !targets.includes(candidate)) targets.push(candidate);
            }
          }
        }
        const origins = [];
        for (let distance = Math.max(1, minimumDistance); distance <= minimumDistance + 12; distance++) {
          for (let offset = -distance; offset <= distance; offset++) {
            for (const candidate of [
              game.map.tiles.getByMapCoords(destination.rx - distance, destination.ry + offset),
              game.map.tiles.getByMapCoords(destination.rx + distance, destination.ry + offset),
              game.map.tiles.getByMapCoords(destination.rx + offset, destination.ry - distance),
              game.map.tiles.getByMapCoords(destination.rx + offset, destination.ry + distance),
            ]) if (candidate && isAvailable(candidate) && !origins.includes(candidate)) origins.push(candidate);
          }
        }
        let selected: { origin: typeof destination; target: typeof destination; pathLength: number } | undefined;
        findPath: for (const target of targets) {
          for (const origin of origins) {
            const path = game.map.terrain.computePath(
              speedType,
              isInfantry,
              origin,
              false,
              target,
              false,
              { bestEffort: false, maxExpandedNodes: 2_000 },
            );
            if (path.length >= 2) {
              selected = { origin, target, pathLength: path.length };
              break findPath;
            }
          }
        }
        if (!selected) return undefined;
        unit.unitOrderTrait.cancelAllTasks();
        unit.moveTrait.teleportUnitToTile(selected.origin, undefined, true, false, game);
        return {
          originRx: selected.origin.rx,
          originRy: selected.origin.ry,
          targetOffsetRx: selected.target.rx - destination.rx,
          targetOffsetRy: selected.target.ry - destination.ry,
          pathLength: selected.pathLength,
        };
      },
      prepareUnitNearObject: (
        id: number,
        targetId: number,
        minimumDistance = 2,
        maximumDistance = 6,
      ): { originRx: number; originRy: number; targetRx: number; targetRy: number; distance: number } | undefined => {
        const unit = getScenarioObjects().find((candidate) =>
          candidate.id === id && candidate.owner?.isControlledBy(localPlayer) &&
          candidate.isSpawned && !candidate.isDestroyed && candidate.moveTrait && candidate.unitOrderTrait);
        const targetObject = getScenarioObjects().find((candidate) =>
          candidate.id === targetId && candidate.isSpawned && !candidate.isDestroyed);
        const targetRx = targetObject?.tile?.rx;
        const targetRy = targetObject?.tile?.ry;
        if (
          !unit?.moveTrait || !unit.unitOrderTrait ||
          targetRx === undefined || targetRy === undefined
        ) return undefined;
        const speedType = (unit.rules as {
          speedType: Parameters<typeof game.map.terrain.getPassableSpeed>[1];
        }).speedType;
        const isInfantry = unit.isInfantry?.() === true;
        for (
          let distance = Math.max(1, Math.floor(minimumDistance));
          distance <= Math.max(minimumDistance, Math.floor(maximumDistance));
          distance++
        ) {
          for (let offsetRx = -distance; offsetRx <= distance; offsetRx++) {
            for (let offsetRy = -distance; offsetRy <= distance; offsetRy++) {
              if (Math.max(Math.abs(offsetRx), Math.abs(offsetRy)) !== distance) continue;
              const candidate = game.map.tiles.getByMapCoords(targetRx + offsetRx, targetRy + offsetRy);
              if (
                !candidate || !game.map.mapBounds.isWithinBounds(candidate) ||
                game.map.terrain.getPassableSpeed(candidate, speedType, isInfantry, false) <= 0 ||
                game.map.terrain.findObstacles({ tile: candidate, onBridge: undefined }, unit as never).length
              ) continue;
              unit.unitOrderTrait.cancelAllTasks();
              unit.moveTrait.teleportUnitToTile(candidate, undefined, true, false, game);
              return {
                originRx: candidate.rx,
                originRy: candidate.ry,
                targetRx,
                targetRy,
                distance,
              };
            }
          }
        }
        return undefined;
      },
      moveUnitToNearbyDeployTile: (id: number, minimumRadius = 2, maximumRadius = 24): {
        destinationRx: number; destinationRy: number; pathLength: number;
      } | undefined => {
        const unit = getScenarioObjects().find((candidate) =>
          candidate.id === id && candidate.owner?.isControlledBy(localPlayer) &&
          candidate.isSpawned && !candidate.isDestroyed && candidate.moveTrait &&
          candidate.unitOrderTrait && candidate.rules?.deploysInto);
        const deploysInto = unit?.rules?.deploysInto;
        const speedType = unit && (unit.rules as typeof unit.rules & {
          speedType?: Parameters<typeof game.map.terrain.computePath>[0];
        }).speedType;
        if (!unit?.tile || !unit.unitOrderTrait || !deploysInto || speedType === undefined) return undefined;
        const worker = game.getConstructionWorker(unit.owner!);
        for (let radius = Math.max(0, minimumRadius); radius <= Math.max(minimumRadius, maximumRadius); radius++) {
          const candidates = [];
          for (let offsetRx = -radius; offsetRx <= radius; offsetRx++) {
            for (let offsetRy = -radius; offsetRy <= radius; offsetRy++) {
              if (Math.max(Math.abs(offsetRx), Math.abs(offsetRy)) !== radius) continue;
              const tile = game.map.tiles.getByMapCoords(unit.tile.rx! + offsetRx, unit.tile.ry! + offsetRy);
              if (!tile || !worker.canPlaceAt(deploysInto, tile, {
                ignoreAdjacent: true,
                ignoreObjects: [unit as never],
              })) continue;
              candidates.push(tile);
            }
          }
          for (const destination of candidates) {
            const path = game.map.terrain.computePath(
              speedType,
              unit.isInfantry?.() === true,
              unit.tile as never,
              false,
              destination,
              false,
              { bestEffort: false, maxExpandedNodes: 5_000, ignoredBlockers: [unit as never] },
            );
            if (path.length < 2) continue;
            const playerUi = this.playerUi;
            if (!playerUi || !('pushOrder' in playerUi)) return undefined;
            playerUi.worldInteraction.unitSelectionHandler.selectSingleUnit(unit as never);
            playerUi.pushOrder(OrderType.Move, game.createTarget(undefined, destination) as never);
            return { destinationRx: destination.rx, destinationRy: destination.ry, pathLength: path.length };
          }
        }
        return undefined;
      },
      reinforceScenarioTeam: (teamId: string, waypoint?: number, chrono = false): boolean =>
        game.scenarioTeamRuntime?.reinforceTeam(teamId, waypoint, chrono) === true,
      getOccupyProbe: (
        sourceName: string,
        sourceOwner: string | undefined,
        targetName: string,
        targetOwner?: string,
      ): Record<string, unknown> | undefined => {
        const source = getScenarioObjects().find((candidate) =>
          candidate.name?.toUpperCase() === sourceName.toUpperCase() &&
          (!sourceOwner || candidate.owner?.scenarioHouseName === sourceOwner || candidate.owner?.country?.name === sourceOwner) &&
          candidate.owner?.isControlledBy(localPlayer) && candidate.isSpawned && !candidate.isDestroyed);
        const targetObject = getScenarioObjects().find((candidate) =>
          candidate.name?.toUpperCase() === targetName.toUpperCase() &&
          (!targetOwner || candidate.owner?.scenarioHouseName === targetOwner || candidate.owner?.country?.name === targetOwner) &&
          candidate.isSpawned && !candidate.isDestroyed);
        if (!source || !targetObject?.tile) return undefined;
        const order = new OccupyOrder(game as never);
        order.set(source as never, game.createTarget(targetObject as never, targetObject.tile as never) as never);
        return {
          allowed: order.isAllowed(),
          friendly: game.areFriendly(source as never, targetObject as never),
          sourceInfiltrate: source.rules?.infiltrate,
          sourceInfantry: source.isInfantry?.(),
          targetBuilding: targetObject.isBuilding?.(),
          targetSpyable: targetObject.rules?.spyable,
          valid: order.isValid(),
        };
      },
      getAttackProbe: (
        sourceId: number,
        targetName: string,
        targetOwner?: string,
        targetId?: number,
      ): Record<string, unknown> | undefined => {
        const source = getScenarioObjects().find((candidate) =>
          candidate.id === sourceId && candidate.owner?.isControlledBy(localPlayer) &&
          candidate.isSpawned && !candidate.isDestroyed);
        const targetObject = getScenarioObjects().find((candidate) =>
          candidate.name?.toUpperCase() === targetName.toUpperCase() &&
          (targetId === undefined || candidate.id === targetId) &&
          (!targetOwner || candidate.owner?.scenarioHouseName === targetOwner || candidate.owner?.country?.name === targetOwner) &&
          candidate.isSpawned && !candidate.isDestroyed);
        if (!source || !targetObject?.tile) return undefined;
        const order = new AttackOrder(game as never);
        order.set(source as never, game.createTarget(targetObject as never, targetObject.tile as never) as never);
        return {
          sourceId: source.id,
          sourceOwner: source.owner?.scenarioHouseName ?? source.owner?.country?.name,
          targetId: targetObject.id,
          targetOwner: targetObject.owner?.scenarioHouseName ?? targetObject.owner?.country?.name,
          sourceConsidersTargetFriendly: game.areFriendly(source as never, targetObject as never),
          targetConsidersSourceFriendly: game.areFriendly(targetObject as never, source as never),
          allowed: order.isAllowed(),
          valid: order.isValid(),
        };
      },
      selectAndAttackFirst: (
        sourceName: string,
        sourceOwner: string | undefined,
        targetName: string,
        targetOwner?: string,
        sourceId?: number,
        targetId?: number,
      ): boolean => {
        const source = getScenarioObjects().find((candidate) =>
          candidate.name?.toUpperCase() === sourceName.toUpperCase() &&
          (sourceId === undefined || candidate.id === sourceId) &&
          (!sourceOwner || candidate.owner?.scenarioHouseName === sourceOwner || candidate.owner?.country?.name === sourceOwner) &&
          candidate.owner?.isControlledBy(localPlayer) && candidate.isSpawned && !candidate.isDestroyed);
        const targetObject = getScenarioObjects().find((candidate) =>
          candidate.name?.toUpperCase() === targetName.toUpperCase() &&
          (targetId === undefined || candidate.id === targetId) &&
          (!targetOwner || candidate.owner?.scenarioHouseName === targetOwner || candidate.owner?.country?.name === targetOwner) &&
          candidate.isSpawned && !candidate.isDestroyed);
        const playerUi = this.playerUi;
        if (!source || !targetObject?.tile || !playerUi || !('pushOrder' in playerUi)) return false;
        playerUi.worldInteraction.unitSelectionHandler.selectSingleUnit(source as never);
        playerUi.pushOrder(OrderType.Attack, game.createTarget(targetObject as never, targetObject.tile as never) as never);
        return true;
      },
      selectAndCaptureFirst: (
        sourceName: string,
        sourceOwner: string | undefined,
        targetName: string,
        targetOwner?: string,
        sourceId?: number,
      ): boolean => {
        const targetObject = getScenarioObjects().find((candidate) =>
          candidate.name?.toUpperCase() === targetName.toUpperCase() &&
          (!targetOwner || candidate.owner?.scenarioHouseName === targetOwner || candidate.owner?.country?.name === targetOwner) &&
          candidate.isSpawned && !candidate.isDestroyed);
        const source = getScenarioObjects()
          .filter((candidate) =>
            candidate.name?.toUpperCase() === sourceName.toUpperCase() &&
            (sourceId === undefined || candidate.id === sourceId) &&
            (!sourceOwner || candidate.owner?.scenarioHouseName === sourceOwner || candidate.owner?.country?.name === sourceOwner) &&
            candidate.owner?.isControlledBy(localPlayer) && candidate.rules?.engineer &&
            candidate.isSpawned && !candidate.isDestroyed)
          .sort((left, right) => {
            const distance = (candidate: E2eScenarioObject): number =>
              Math.hypot(
                (candidate.tile?.rx ?? 0) - (targetObject?.tile?.rx ?? 0),
                (candidate.tile?.ry ?? 0) - (targetObject?.tile?.ry ?? 0),
              );
            return distance(left) - distance(right);
          })[0];
        const playerUi = this.playerUi;
        if (!source || !targetObject?.tile || !playerUi || !('pushOrder' in playerUi)) return false;
        playerUi.worldInteraction.unitSelectionHandler.selectSingleUnit(source as never);
        playerUi.pushOrder(OrderType.Capture, game.createTarget(targetObject as never, targetObject.tile as never) as never);
        return true;
      },
      selectAndEnterFirst: (
        sourceName: string,
        sourceOwner: string | undefined,
        targetName: string,
        targetOwner?: string,
      ): boolean => {
        const source = getScenarioObjects().find((candidate) =>
          candidate.name?.toUpperCase() === sourceName.toUpperCase() &&
          (!sourceOwner || candidate.owner?.scenarioHouseName === sourceOwner || candidate.owner?.country?.name === sourceOwner) &&
          candidate.owner?.isControlledBy(localPlayer) && candidate.isSpawned && !candidate.isDestroyed);
        const targetObject = getScenarioObjects().find((candidate) =>
          candidate.name?.toUpperCase() === targetName.toUpperCase() &&
          (!targetOwner || candidate.owner?.scenarioHouseName === targetOwner || candidate.owner?.country?.name === targetOwner) &&
          candidate.isSpawned && !candidate.isDestroyed);
        const playerUi = this.playerUi;
        if (!source || !targetObject?.tile || !playerUi || !('pushOrder' in playerUi)) return false;
        playerUi.worldInteraction.unitSelectionHandler.selectSingleUnit(source as never);
        playerUi.pushOrder(OrderType.Occupy, game.createTarget(targetObject as never, targetObject.tile as never) as never);
        return true;
      },
      selectAndMoveFirstToWaypoint: (name: string, owner: string | undefined, waypoint: number): boolean => {
        const destination = game.map.getTileAtWaypoint(waypoint);
        const unit = getScenarioObjects().find((candidate) =>
          candidate.name?.toUpperCase() === name.toUpperCase() &&
          (!owner || candidate.owner?.scenarioHouseName === owner || candidate.owner?.country?.name === owner) &&
          candidate.owner?.isControlledBy(localPlayer) && candidate.isSpawned && !candidate.isDestroyed);
        const playerUi = this.playerUi;
        if (!destination || !unit || !playerUi || !('pushOrder' in playerUi)) return false;
        playerUi.worldInteraction.unitSelectionHandler.selectSingleUnit(unit as never);
        playerUi.pushOrder(OrderType.Move, game.createTarget(undefined, destination) as never);
        return true;
      },
      selectByType: (name: string, owner?: string): Record<string, unknown>[] => {
        const unit = getScenarioObjects().find((candidate) =>
          candidate.name?.toUpperCase() === name.toUpperCase() &&
          (!owner || candidate.owner?.scenarioHouseName === owner || candidate.owner?.country?.name === owner) &&
          candidate.owner?.isControlledBy(localPlayer) && candidate.isSpawned && !candidate.isDestroyed);
        const handler = this.playerUi?.worldInteraction?.unitSelectionHandler;
        if (!unit || !handler) return [];
        handler.selectSingleUnit(unit as never);
        handler.selectByType();
        return game.getUnitSelection().getSelectedUnits().map((candidate) => ({
          id: candidate.id,
          name: candidate.name,
          owner: candidate.owner?.scenarioHouseName ?? candidate.owner?.country?.name,
        }));
      },
      setGameSpeedMultiplier: (multiplier: number): void => {
        const value = Math.max(0.1, Math.min(16, multiplier));
        game.desiredSpeed.value = value;
        game.speed.value = value;
      },
      startScenarioProduction: (owner: string): boolean => {
        const player = game.getAllPlayers().find((candidate) =>
          candidate.scenarioHouseName === owner || candidate.country?.name === owner || candidate.scenarioAliases.includes(owner));
        const houseId = player?.country?.id ?? player?.scenarioHouseId;
        if (houseId === undefined || !game.scenarioTeamRuntime) return false;
        game.scenarioTeamRuntime.productionBegins(houseId);
        return true;
      },
      setScenarioAiTriggers: (owner: string, enabled: boolean): boolean => {
        const player = game.getAllPlayers().find((candidate) =>
          candidate.scenarioHouseName === owner || candidate.country?.name === owner || candidate.scenarioAliases.includes(owner));
        const houseId = player?.country?.id ?? player?.scenarioHouseId;
        if (houseId === undefined || !game.scenarioTeamRuntime) return false;
        game.scenarioTeamRuntime.setAiTriggers(houseId, enabled);
        return true;
      },
      setScenarioSuperWeaponCharge: (owner: string, type: number, chargeTicks: number): boolean => {
        const player = game.getAllPlayers().find((candidate) =>
          candidate.scenarioHouseName === owner || candidate.country?.name === owner ||
          candidate.scenarioAliases.includes(owner));
        const superWeapon = player?.superWeaponsTrait?.getAll().find(
          (candidate) => candidate.rules.type === type,
        );
        if (!superWeapon) return false;
        superWeapon.chargeTicks = Math.max(0, Math.min(
          superWeapon.rechargeTicks,
          Math.floor(chargeTicks),
        ));
        superWeapon.status = superWeapon.chargeTicks === 0
          ? SuperWeaponStatus.Ready
          : SuperWeaponStatus.Charging;
        return true;
      },
      selectAndMoveUnitToWaypoint: (id: number, waypoint: number, offsetRx = 0, offsetRy = 0): boolean => {
        const waypointTile = game.map.getTileAtWaypoint(waypoint);
        const destination = waypointTile && game.map.tiles.getByMapCoords(
          waypointTile.rx + offsetRx,
          waypointTile.ry + offsetRy,
        );
        const unit = getScenarioObjects().find((candidate) =>
          candidate.id === id && candidate.owner?.isControlledBy(localPlayer) &&
          candidate.isSpawned && !candidate.isDestroyed);
        const playerUi = this.playerUi;
        if (!destination || !unit || !playerUi || !('pushOrder' in playerUi)) return false;
        playerUi.worldInteraction.unitSelectionHandler.selectSingleUnit(unit as never);
        playerUi.pushOrder(OrderType.Move, game.createTarget(undefined, destination) as never);
        return true;
      },
      getState: (): Record<string, unknown> => {
        const objects = game.getWorld().getAllObjects();
        const countdownTimer = game.countdownTimer as unknown as {
          getSeconds(): number;
          isRunning(): boolean;
          text?: string | number;
        };
        const selectablePlayerObjects = objects.filter((object) => {
          const candidate = object as { owner?: unknown; rules?: { selectable?: boolean } };
          return candidate.owner instanceof Object &&
            'isControlledBy' in candidate.owner &&
            (candidate.owner as GameScreenLocalPlayer).isControlledBy(localPlayer) &&
            candidate.rules?.selectable === true;
        });
        return {
          campaignId: game.gameOpts.campaignId,
          campaignCinemaMode: game.gameOpts.campaignCinemaMode ?? 'fast',
          mapDigest: game.gameOpts.mapDigest,
          mapName: game.gameOpts.mapName,
          mapSizeBytes: game.gameOpts.mapSizeBytes,
          mapBounds: {
            localSize: game.map.mapBounds.getLocalSize(),
            rawLocalSize: game.map.mapBounds.getRawLocalSize(),
          },
          cameraPan: cameraPan.getPan(),
          cameraPanLimits: cameraPan.getPanLimits(),
          countdown: {
            running: countdownTimer.isRunning(),
            seconds: countdownTimer.getSeconds(),
            text: countdownTimer.text,
          },
          currentTick: game.currentTick,
          inputEnabled: (this.playerUi?.worldInteraction as unknown as { isEnabled?(): boolean } | undefined)
            ?.isEnabled?.() === true,
          lastOrder: (globalThis as typeof globalThis & { __ra2webCampaignOrderDebug?: Record<string, unknown> })
            .__ra2webCampaignOrderDebug,
          messages: ui.messageList.getAll().map((message) => message.text),
          playerObjectCount: selectablePlayerObjects.length,
          selectedCount: game.getUnitSelection().getSelectedUnits().length,
          selectedIds: game.getUnitSelection().getSelectedUnits().map((object) => object.id),
          status: game.status,
          scenarioRuntime: game.scenarioTeamRuntime?.getDebugState(),
          targetFlashEvents: target.__ra2webCampaignTargetFlashEvents ?? [],
          triggerAnimEvents,
          viewport: ui.worldViewInitResult.worldScene.viewport,
          worldObjectCount: objects.length,
        };
      },
      getTriggerState: (ids: string[] = []): Record<string, unknown>[] => game.triggers.getDebugState(ids),
      getLocalVariables: (ids: string[] = []): Record<string, unknown>[] => game.triggers.getDebugVariables(ids),
      openBriefing: (): void => this.menu?.openDiplo(),
      openGameMenu: (): void => this.menu?.open(),
      setCountdownSeconds: (seconds: number): void => {
        (game.countdownTimer as unknown as { setSeconds(value: number): void }).setSeconds(seconds);
      },
      spawnBuildingAtWaypoint: (name: string, owner: string, waypoint: number): boolean => {
        const player = game.getAllPlayers().find((candidate) =>
          candidate.scenarioHouseName === owner || candidate.country?.name === owner || candidate.scenarioAliases.includes(owner));
        const tile = game.map.getTileAtWaypoint(waypoint);
        if (!player || !tile || !game.rules.hasObject(name, ObjectType.Building)) return false;
        const building = game.createObject(ObjectType.Building, name);
        game.changeObjectOwner(building, player);
        game.spawnObject(building, tile);
        return true;
      },
      spawnUnitAtWaypoint: (name: string, owner: string, waypoint: number, offsetRx = 0, offsetRy = 0): boolean => {
        const player = game.getAllPlayers().find((candidate) =>
          candidate.scenarioHouseName === owner || candidate.country?.name === owner || candidate.scenarioAliases.includes(owner));
        const waypointTile = game.map.getTileAtWaypoint(waypoint);
        const tile = waypointTile && game.map.tiles.getByMapCoords(
          waypointTile.rx + offsetRx,
          waypointTile.ry + offsetRy,
        );
        const type = [ObjectType.Infantry, ObjectType.Vehicle, ObjectType.Aircraft]
          .find((candidate) => game.rules.hasObject(name, candidate));
        if (!player || !tile || type === undefined) return false;
        const unit = game.createUnitForPlayer(game.rules.getObject(name, type), player);
        game.spawnObject(unit, tile);
        return true;
      },
    };
    target.__ra2webCampaignE2e = hook;
    this.disposables.add(() => {
      if (target.__ra2webCampaignE2e === hook) delete target.__ra2webCampaignE2e;
    });
  }
  async connectToServerInstance(
    e: GameScreenParams,
    t: GameScreenCredentials,
    i: import('@puzzl/core/lib/async/cancellation').CancellationToken,
  ): Promise<import('../../../network/gameopt/Parser').GameOptions> {
    let isConnectingMessageVisible = !1;
    const connectingTask = new V.Task<void>(async (cancellationToken) => {
      (await u.sleep(1e3),
        cancellationToken.isCancelled() ||
          (this.messageBoxApi.show(this.strings.get('TXT_CONNECTING'), void 0), (isConnectingMessageVisible = !0)));
    });
    connectingTask.start();
    try {
      let gameOptions: string;
      i.throwIfCancelled();
      this.gservStallRoute = {
        target: e.gservTransports ? { gservUrl: e.gservUrl, gservTransports: e.gservTransports } : e.gservUrl,
        gameId: e.gameId,
        user: t.user,
        pass: t.pass,
      };
      await this.gservCon.connect(e.gservTransports ? { gservUrl: e.gservUrl, gservTransports: e.gservTransports } : e.gservUrl, {
        cancelToken: i,
      });
      i.throwIfCancelled();
      await this.gservCon.cvers(this.engineVersion);
      i.throwIfCancelled();
      await this.gservCon.login(t.user, t.pass);
      i.throwIfCancelled();
      if (e.create) {
        gameOptions = this.gameOptsSerializer.serializeOptions(e.gameOpts);
        await this.gservCon.createGame(e.gameId, e.timestamp, gameOptions, this.engineVersion, this.engineModHash, e.createPrivateGame);
        i.throwIfCancelled();
        console.log(`Created game instance with id ${e.gameId}.`);
        this.localPrefs.removeItem(C.StorageKey.LastConnection);
      } else {
        await this.joinGame(e.gameId, 5, i);
        i.throwIfCancelled();
        console.log('Joined game instance with id ' + e.gameId);
      }
      gameOptions = await this.gservCon.gameOpts();
      i.throwIfCancelled();
      return this.gameOptsParser.parseOptions(gameOptions);
    } catch (error) {
      throw (this.gservCon.isOpen() || (isConnectingMessageVisible = !1), error);
    } finally {
      (connectingTask.cancel(), isConnectingMessageVisible && this.messageBoxApi.destroy());
    }
  }
  async joinGame(
    gameId: string,
    retryCount: number,
    cancellationToken: import('@puzzl/core/lib/async/cancellation').CancellationToken,
  ): Promise<void> {
    if (retryCount) {
      let lastError: unknown;
      for (; retryCount--; )
        try {
          return (
            console.log(`Attempting to join game with id ${gameId}...`, retryCount + ' retries left'),
            cancellationToken.throwIfCancelled(),
            void (await this.gservCon.joinGame(gameId, this.engineVersion, this.engineModHash))
          );
        } catch (error) {
          if (!(error instanceof s.GservError && error.code === s.GservError.Code.InstanceNonExistent)) throw error;
          ((lastError = error), await u.sleep(3e3));
        }
      throw (this.localPrefs.removeItem(C.StorageKey.LastConnection), lastError);
    }
    await this.gservCon.joinGame(gameId, this.engineVersion, this.engineModHash);
  }
  private async reconnectAfterStall(request: { lastReceivedTurn: number; hasReceivedTurn: boolean }): Promise<void> {
    const route = this.gservStallRoute;
    if (this.stallReconnectInFlight || this.isSinglePlayer || !route || !this.game) return;
    const cancellationToken = this.gameCancellationSource?.token;
    this.stallReconnectInFlight = true;
    this.ignoringStallClose = true;
    try {
      this.gservCon.closeForStallReconnect();
      await u.sleep(50);
      let lastError: unknown;
      for (let attempt = 0; attempt < 5; attempt++) {
        try {
          await this.gservCon.connect(route.target, { cancelToken: cancellationToken });
          await this.gservCon.cvers(this.engineVersion);
          await this.gservCon.login(route.user, route.pass);
          await this.gservCon.joinGame(route.gameId, this.engineVersion, this.engineModHash);
          lastError = undefined;
          break;
        } catch (error) {
          lastError = error;
          const retryable = error instanceof s.GservError && error.code === s.GservError.Code.InstanceAlreadyStarted;
          if (!retryable || attempt === 4) break;
          await u.sleep(200);
        }
      }
      if (lastError) throw lastError;
      await this.gservCon.resumeStall(request.lastReceivedTurn, request.hasReceivedTurn);
    } catch (error) {
      this.ignoringStallClose = false;
      if (!cancellationToken?.isCancelled()) this.handleFatalGservClose(error);
    } finally {
      this.ignoringStallClose = false;
      this.stallReconnectInFlight = false;
    }
  }
  handleFatalGservClose(e: unknown): void {
    noteWerhdGameEnd('disconnect');
    // A fatal close terminates pending preparation before the error dialog is
    // acknowledged. Late async resources must never install another scene.
    this.gameCancellationSource?.cancel();
    (this.replay && this.game && (this.replay.finish(this.game.currentTick), this.saveReplay(this.replay)),
      this.handleError(e, this.strings.get('TXT_YOURE_DISCON')),
      this.game &&
        this.sendGameRes(this.game, {
          disconnect: !0,
          desync: !1,
          quit: !1,
          finished: !1,
        }));
  }
  async transferAndLoadMapFile(
    t: GameScreenParams,
    i: string,
    r: string,
    s: import('@puzzl/core/lib/async/cancellation').CancellationToken,
  ): Promise<GameScreenMapSourceFile> {
    if ((t.create && t.singlePlayer) || !t.mapTransfer) return this.mapFileLoader.load(i, s);

    const message = this.strings.get('GUI:MapTransfer');
    this.messageBoxApi.show(message, undefined);
    const dialog = this.messageBoxApi.component;
    const onDownloadStateChange = (downloading: boolean): void => {
      if (dialog !== this.messageBoxApi.component) return;
      this.messageBoxApi.updateText(downloading && !s.isCancelled()
        ? createElement(Fragment, null, message, createElement('br'), createElement(DownloadInProgress, { strings: this.strings }))
        : message);
    };
    let cancelDownloadHint: (() => void) | undefined = () => onDownloadStateChange(false);
    s.register(() => cancelDownloadHint?.());

    try {
      if (t.create) {
        const map = await this.mapFileLoader.load(i, s, { onDownloadStateChange });
        if (this.mapTransferService.getUrl()) await this.mapTransferService.putMap(map.getBytes(), t.gameId, s);
        else this.gservCon.sendMap(map.readAsString());
        return map;
      }

      let bytes: Uint8Array;
      if (this.mapTransferService.getUrl()) {
        bytes = await this.mapTransferService.getMap(t.gameId, s, onDownloadStateChange);
      } else {
        let binary: string;
        onDownloadStateChange(true);
        try { binary = await this.gservCon.getMap(); }
        finally { onDownloadStateChange(false); }
        bytes = he.binaryStringToUint8Array(binary);
      }
      s.throwIfCancelled();
      const map = ce.VirtualFile.fromBytes(bytes, i);
      if (ue.MapDigest.compute(map) !== r) throw new ie.DownloadError('Transferred map is corrupt');
      if (this.mapDir) {
        try {
          if (!(await this.mapDir.containsEntry(map.filename))) {
            await this.mapDir.writeFile(map);
            this.mapList.addFromMapFile(map);
          }
          if (map.filename.toLowerCase() !== i.toLowerCase() && (await this.mapDir.containsEntry(i))) {
            await this.mapDir.deleteFile(i);
          }
        } catch (error) {
          console.error("Map couldn't be saved", [error]);
        }
      }
      return map;
    } finally {
      cancelDownloadHint = undefined;
      if (dialog === this.messageBoxApi.component) this.messageBoxApi.destroy();
    }
  }
  loadUi(
    e: GameScreenGame,
    t: GameScreenTheater,
    i: GameScreenLocalPlayer,
    r: number,
    s: string[],
    raceTextures?: RaceTextures,
    raceResources?: RaceResourceScope,
  ): GameScreenLoadUiResult {
    const battleResources = this.gameLoader.battleResources;
    if (isRaceGameModeId(e.gameOpts.gameMode) && !raceTextures) throw new Error("Race textures were not loaded");
    if (isRaceGameModeId(e.gameOpts.gameMode) && battleResources && !raceResources)
      throw new Error('Compressed race resources were not prepared');
    const sidebarModel = i.isObserver ? new T.SidebarModel(e) : new L.CombatantSidebarModel(i, e);
    const messageList = new F.MessageList(e.rules.audioVisual.messageDuration, 6, i);
    const chatHistory = new ye.ChatHistory();
    ((this.sidebarModel = sidebarModel), this.disposables.add(() => (this.sidebarModel = void 0)));
    const uiIni = A.Engine.getUiIni();
    const commandBarButtonList = new ee.CommandBarButtonList();
    (i.isObserver ||
      commandBarButtonList.fromIni(uiIni.getOrCreateSection(this.isSinglePlayer ? 'AdvancedCommandBar' : 'MultiplayerAdvancedCommandBar')),
      this.config.discordUrl && commandBarButtonList.buttons.push(te.CommandBarButtonType.BugReport),
      (this.hudFactory = new O.HudFactory(
        r,
        this.uiScene,
        sidebarModel,
        messageList,
        chatHistory,
        e.debugText,
        this.runtimeVars.debugText,
        i,
        e.getCombatants(),
        e.stalemateDetectTrait,
        e.countdownTimer,
        s,
        this.jsxRenderer,
        this.strings,
        commandBarButtonList.buttons,
        this.runtimeVars.persistentHoverTags,
        Boolean(e.gameOpts.campaignId),
      )),
      this.disposables.add(() => (this.hudFactory = void 0)));
    const hud = this.hudFactory.create();
    this.hud = hud;
    hud.onShortcutCommand.subscribe((command) => this.battleControlApi.executeKeyCommand(command));
    const minimap = (this.minimap = new B.Minimap(e, i, hud.getTextColor(), e.rules.general.radar));
    (hud.setMinimap(minimap),
      this.disposables.add(minimap, () => (this.minimap = void 0)),
      minimap.setPointerEvents(this.pointer.pointerEvents));
    const currentDate = new Date();
    const showAprilFools = currentDate.getMonth() + 1 === 4 && currentDate.getDate() === 1 && !this.isTournament;
    const portraitHud = Boolean(hud.mobileHudLayout) && isPortraitHudViewport(this.viewport.value);
    const hudGutter = {
      width: hud.sidebarWidth,
      rightWidth: portraitHud ? 0 : hud.sidebarWidth,
      leftWidth: hud.leftGutterWidth ?? 0,
      height: hud.actionBarHeight,
    };
    const worldView = new x.WorldView(
        hudGutter,
        e,
        this.sound,
        this.renderer,
        this.runtimeVars,
        minimap,
        this.strings,
        this.generalOptions,
        this.vxlGeometryPool,
        this.buildingImageDataCache,
        showAprilFools,
      );
    battleResources?.setForcedDisguiseName(showAprilFools ? e.rules.audioVisual.benderOfSpoons : undefined);
    if (battleResources) {
      worldView.setViewportResourcePolicy({
        prepareResource: (entity, signal) => battleResources.prepareResource(entity, signal),
        onError: (error) => {
          getRuntimeDiagnostic()?.fail('resource', '战场资源加载失败', error);
          reportBattleError(this.sentry, error, {
            screen: 'game', stage: 'entity', generalOptions: this.generalOptions, clientVersion: this.engineVersion,
          });
          this.errorHandler.handle(error, '战场资源加载失败，请查看错误详情。');
        },
        shpFrameSources: battleResources.shpFrameSources,
        prepareAnimation: (name, signal, usage) => battleResources.prepareAnimation(name, signal, usage),
        onAnimationError: (error) => {
          getRuntimeDiagnostic()?.fail('resource', '动画资源加载失败', error);
          reportBattleError(this.sentry, error, {
            screen: 'game', stage: 'animation', generalOptions: this.generalOptions, clientVersion: this.engineVersion,
          });
          this.errorHandler.handle(error, '动画资源加载失败，请查看错误详情。');
        },
        prepareTiles: (files, signal) => battleResources.prepareTiles(files, signal),
        onTileError: (error) => {
          getRuntimeDiagnostic()?.fail('resource', '地形资源加载失败', error);
          reportBattleError(this.sentry, error, {
            screen: 'game', stage: 'tile', generalOptions: this.generalOptions, clientVersion: this.engineVersion,
          });
          this.errorHandler.handle(error, '地形资源加载失败，请查看错误详情。');
        },
      });
    }
    let worldViewInitResult: ReturnType<typeof worldView.init>;
    try { worldViewInitResult = worldView.init(i, this.viewport.value, t); }
    catch (error) { worldView.dispose(); battleResources?.dispose(); throw error; }
    const raceWorldView = isRaceGameModeId(e.gameOpts.gameMode)
      ? new this.raceUi!.RaceWorldView({
          viewport: { x: 0, y: 0, ...this.viewport.value },
          game: e,
          theater: this.raceUi!.requireRaceTheaterPalettes(t),
          voxels: raceResources ? raceResources.voxels : A.Engine.getVoxels(),
          voxelAnims: raceResources ? raceResources.voxelAnims : A.Engine.getVoxelAnims(),
          geometryPool: this.vxlGeometryPool,
          localPlayerName: i.name,
          textures: raceTextures!,
          graphics: this.generalOptions.graphics,
        })
      : undefined;
    return (
      (this.worldView = worldView),
      (this.raceWorldView = raceWorldView),
      this.disposables.add(worldView, () => (this.worldView = void 0)),
      battleResources && this.disposables.add(() => this.gameLoader.clearStaticCaches()),
      battleResources && this.disposables.add(battleResources),
      raceWorldView &&
        this.disposables.add(() => {
          this.renderer.removeScene(raceWorldView);
          raceWorldView.dispose();
          this.raceWorldView = undefined;
        }),
      !raceWorldView && worldViewInitResult.worldScene.create3DObject(),
      {
        worldViewInitResult,
        raceWorldView,
        messageList,
        chatHistory,
        minimap,
      }
    );
  }
  initLockstep(
    t: GameScreenGame,
    e: GameScreenLocalPlayer,
    i: InstanceType<typeof import('../../../game/action/ActionFactory').ActionFactory<GameScreenAction>>,
    r: GameScreenActionQueue,
    s: InstanceType<typeof import('../../../network/gamestate/ReplayRecorder').ReplayRecorder>,
  ): GameScreenLockstepManager {
    const debugGameStateEnabled = this.runtimeVars.debugGameState.value;
    const debugLogStream = new h.DataStream();
    const debugLogger = debugGameStateEnabled
      ? (message: string): void => {
          debugLogStream.byteLength < 10485760 && debugLogStream.writeString(message + '\n');
        }
      : undefined;
    const lockstepManager = new d.LockstepManager(
        t,
        this.gservCon,
        this.gameOptsParser,
        this.gameOptsSerializer,
        new v.ActionSerializer(),
        i,
        r,
        () => {
          (this.gservCon.onClose.unsubscribe(this.onGservClose),
            this.gservCon.close(),
            this.handleGameError(
              'desync_error',
              this.strings.get('TS:DesyncDetected'),
              t,
              debugGameStateEnabled
                ? async () => {
                    let stateDump: Uint8Array | undefined;
                    let debugLog: Uint8Array | undefined;
                    try {
                      const debugState = JSON.stringify(lockstepManager.getDebugGameStateHistory(), void 0, 2);
                      (this.workerHostApi.queueTask(async (e) => {
                        stateDump = await e.compressFile(debugState, 'statedump.json');
                      }),
                        this.workerHostApi.queueTask(async (e) => {
                          debugLog = await e.compressFile(
                            new Uint8Array(debugLogStream.buffer, 0, debugLogStream.byteLength),
                            'lockstep.log',
                          );
                        }),
                        await this.workerHostApi.waitForTasks());
                    } catch (error) {
                      console.error('Failed to export debug data', error);
                    } finally {
                      this.workerHostApi.dispose();
                    }
                    return {
                      stateDump,
                      debugLog,
                    };
                  }
                : void 0,
            ));
        },
        this.actionLogger,
        this.lockstepLogger,
        debugLogger,
        s,
        debugGameStateEnabled,
        {
          gameId: String(t.id),
          mapName: t.gameOpts.mapName,
          officialMap: t.gameOpts.mapOfficial,
          tournament: this.isTournament,
          ...countWatchdogPlayers(t.gameOpts),
          botMix: countWatchdogBotMix(t.gameOpts),
        },
        this.config.stallReconnectEnabled,
      );
    let connectionInfoTask: InstanceType<typeof import('@puzzl/core/lib/async/Task').Task<void>> | undefined;
    return (
      lockstepManager.onStallReconnect.subscribe((request) => {
        void this.reconnectAfterStall(request);
      }),
      lockstepManager.onLagStateChange.subscribe((e) => {
        ((this.lagState = e),
          connectionInfoTask?.cancel(),
          (connectionInfoTask = void 0),
          e
            ? ((connectionInfoTask = new V.Task<void>(async (cancellationToken) => {
                (await u.sleep(q.CON_INFO_THRESH_MILLIS, cancellationToken),
                  cancellationToken.isCancelled() ||
                    this.menu?.openConnectionInfo(t.getCombatants(), this.gservCon, this.chatNetHandler!));
              })),
              connectionInfoTask.start().catch((error) => {
                if (!(error instanceof K.OperationCanceledError)) throw error;
              }),
              this.disposables.add(() => connectionInfoTask?.cancel()))
            : this.menu?.getCurrentScreen() instanceof J.ConnectionInfoScreen && this.menu.close());
      }),
      lockstepManager
    );
  }
  onViewportChange(): void {
    (this.loadingScreenApi?.updateViewport(), this.rerenderHud());
  }
  rerenderHud(): void {
    // The race scene also exists while loading, before the player HUD is ready.
    this.raceWorldView?.updateViewport({ x: 0, y: 0, ...this.viewport.value });
    if (this.hud) {
      const hudFactory = this.hudFactory!;
      const sidebarModel = this.sidebarModel!;
      const hudVisible = this.hud.isVisible();
      (this.uiScene.remove(this.hud), this.hud.destroy(), hudFactory.setSidebarModel(sidebarModel));
      const hud = hudFactory.create();
      hud.onShortcutCommand.subscribe((command) => this.battleControlApi.executeKeyCommand(command));
      this.hud = hud;
      hud.setMinimap(this.minimap!);
      // The world exists before playerUi is mounted at game start. Apply the
      // actual viewport now; later equal-size resyncs must not be needed to
      // replace the loading menu's width with the portrait battlefield width.
      this.worldView?.handleLayoutChange(this.viewport.value, {
        width: hud.sidebarWidth,
        rightWidth: hud.mobileHudLayout && isPortraitHudViewport(this.viewport.value)
          ? 0
          : hud.sidebarWidth,
        leftWidth: hud.leftGutterWidth ?? 0,
        height: hud.actionBarHeight,
      });
      if (this.portraitBattleRendering) {
        const portrait = Boolean(hud.mobileHudLayout) && isPortraitHudViewport(this.viewport.value);
        this.worldView!.setPortraitSampling(portrait);
        this.portraitBattleRendering.update(portrait, window.devicePixelRatio);
      }
      if (this.playerUi || this.menu) {
        this.uiScene.add(hud);
        this.menu?.handleHudChange(hud);
        if (this.raceWorldView) hud.setVisible(hudVisible);
        this.playerUi?.handleHudChange(hud);
        if (this.campaignMovies) requestAnimationFrame(() => this.campaignMovies?.remountRadar());
        if (this.chatTypingHandler) this.initHudChatTypingEvents(this.chatTypingHandler, this.chatNetHandler!, hud);
      }
    }
  }
  private initBattleRendering(player: GameScreenLocalPlayer, game: GameScreenGame, ui: GameScreenLoadUiResult): void {
    if (ui.raceWorldView) return;
    const worldScene = ui.worldViewInitResult.worldScene;
    const portrait = Boolean(this.hud!.mobileHudLayout) && isPortraitHudViewport(this.viewport.value);
    const rendering = new PortraitBattleRendering(this.renderer, worldScene.cameraZoom, this.generalOptions.memoryCompression.value);
    this.portraitBattleRendering = rendering;
    this.disposables.add(rendering, () => (this.portraitBattleRendering = undefined));
    this.worldView!.setPortraitSampling(portrait);
    // onGameStart runs after the battle viewport replaces the loading menu's
    // scaled viewport. Applying the portrait zoom earlier would clamp the
    // starting camera against the menu's much larger visible world area.
    rendering.update(portrait, window.devicePixelRatio);
    if (portrait && !player.isObserver && !game.gameOpts.campaignId) {
      const vehicles: readonly import('./worldInteraction/keyboard/command/CenterCameraTypes').CenterBaseUnit[] =
        player.getOwnedObjectsByType(ObjectType.Vehicle);
      const base = vehicles
        .find((unit) => game.rules.general.baseUnit.includes(unit.name));
      if (base) {
        const panning = new MapPanningHelper(game.map);
        worldScene.cameraPan.setPan(panning.computeCameraPanFromTile(base.tile.rx, base.tile.ry));
      }
    }
  }
  onGameStart(
    e: GameScreenLocalPlayer,
    r: GameScreenGame,
    t: GameScreenLoadUiResult,
    i: GameScreenActionQueue,
    s: GameScreenActionFactory,
    a: GameScreenReplay,
    n: GameScreenReplayRecorder,
    testRestartParams?: GameScreenParams,
  ): void {
    this.initBattleRendering(e, r, t);
    (this.localPrefs.removeItem(C.StorageKey.LastConnection),
      this.loadingScreenApi?.dispose(),
      this.music?.play($.MusicType.Normal).catch((e) => console.warn('Failed to play normal music', e)));
    const evaSpecs = new m.EvaSpecs(e.country?.side ?? f.SideType.GDI).readIni(
      A.Engine.getIni(A.Engine.getFileNameVariant('eva.ini')),
    );
    const eva: GameScreenEva = new p.Eva(evaSpecs, this.sound, this.renderer);
    (eva.init(),
      this.disposables.add(eva),
      this.initUi(e, r, n, i, s, this.hud!, eva, t, testRestartParams),
      this.bindScenarioCampaignUi(r, t, eva),
      this.renderer.removeScene(this.uiScene),
      t.raceWorldView
        ? (t.raceWorldView.create3DObject(), this.renderer.addScene(t.raceWorldView))
        : this.renderer.addScene(t.worldViewInitResult.worldScene),
      this.renderer.addScene(this.uiScene),
      this.pointer.setVisible(!0),
      r.onEnd.subscribe(() => this.onGameEnd(r, e, eva, a)),
      r.start(),
      this.isSinglePlayer || (this.lockstepManager && this.initNetStats(e, this.lockstepManager)),
      (() => {
        beginWerhdBattle({
          battleId: String(r.id),
          mission: {
            mapName: r.gameOpts.mapName,
            ...(typeof r.gameOpts.gameMode === 'number' ? { gameMode: r.gameOpts.gameMode } : {}),
            campaign: Boolean(r.gameOpts.campaignId),
            ...(r.gameOpts.campaignId ? { missionId: r.gameOpts.campaignId } : {}),
            ...(this.werhdMissionBriefing ? { briefing: this.werhdMissionBriefing } : {}),
          },
        });
        this.bindPlayerConsole(r, e, i, s, t);
        this.disposables.add(() => {
          this.battlePlayerConsole?.dispose();
          this.battlePlayerConsole = undefined;
        });
        (this.gameAnimationLoop = new c.GameAnimationLoop(e, this.renderer, this.sound, this.gameTurnMgr!, {
        skipFrames: !this.isSinglePlayer,
        simulationPaused: () => this.battleInput?.game === r &&
          ((this.battleInput.singlePlayer && this.battleInput.menuOpen) || this.battleInput.moviePaused ||
            this.testTurnManager?.isTestPaused() === true),
        onAfterTurn: () => this.battlePlayerConsole?.notifyTurn(),
        watchdog: {
          context: {
            buildVersion: resolveDiagnosticBuildVersion(),
            memoryCompression: this.generalOptions.memoryCompression.value,
            compactPathfinding: this.generalOptions.compactPathfinding.value,
            gameId: String(r.id),
            mapName: r.gameOpts.mapName,
            officialMap: r.gameOpts.mapOfficial,
            screen: 'Game',
            sessionKind: resolveWatchdogSessionKind({
              screen: 'Game',
              campaignId: r.gameOpts.campaignId,
              singlePlayer: this.isSinglePlayer,
            }),
            ...(!this.isSinglePlayer ? { tournament: Boolean(this.isTournament) } : {}),
            ...countWatchdogPlayers(r.gameOpts),
            botMix: countWatchdogBotMix(r.gameOpts),
            playerName: this.playerName,
            incidentUrl: this.config.sentry?.incidentUrl,
          },
          getTick: () => r.currentTick,
          getBattleInput: () => this.getBattleInputSnapshot(r),
        },
        onError: this.config.devMode
          ? void 0
          : (error, duringRender) => {
              const errorMessage = error instanceof Error ? error.message : undefined;
              error instanceof z.IrcConnection.SocketError ||
                this.handleGameError(
                  error,
                  errorMessage?.match(/memory|allocation/i)
                  ? this.strings.get('TS:GameCrashOom')
                  : this.strings.get('TS:GameCrashed') +
                    (duringRender || r.gameOpts.mapOfficial ? '' : '\n\n' + this.strings.get('TS:CustomMapCrash')),
                  r,
                  void 0,
                  duringRender,
                );
            },
        }));
      })(),
      this.uiAnimationLoop.stop(),
      this.gameAnimationLoop.start());
    this.toyGeometryRecovery?.enterBattle();
  }
  private bindPlayerConsole(
    game: GameScreenGame,
    player: GameScreenLocalPlayer,
    actionQueue: GameScreenActionQueue,
    actionFactory: GameScreenActionFactory,
    ui: GameScreenLoadUiResult,
  ): void {
    this.battlePlayerConsole?.dispose();
    this.battlePlayerConsole = attachPlayerConsole(window, {
      game,
      localPlayer: player,
      actionQueue: actionQueue instanceof LocalSkirmishActionQueue ? actionQueue.forActor(player) : actionQueue,
      actionFactory,
      playerUi: this.playerUi as { invalidateOrderSelectionSync?(): void } | undefined,
      camera: createPlayerConsoleCamera(ui.worldViewInitResult.worldScene.cameraPan),
      missionBriefing: this.werhdMissionBriefing,
      strings: this.strings,
    });
  }
  private syncBattleInput(input: BattleInputState, updatePointer = false): void {
    // Menu, scenario, and movie callbacks can arrive in any order within a battle.
    if (this.battleInput !== input) return;
    const driving = isRaceGameModeId(input.game.gameOpts.gameMode) && !input.localPlayer.isObserver;
    const modal = input.menuOpen || input.leaving || input.moviePaused;
    this.testPanel?.setHidden(modal);
    this.playerUi?.worldInteraction?.setEnabled(this.getBattleInputBlockers(input).length === 0 && !this.activeTestHouse?.defeated);
    if (updatePointer) {
      if (modal || driving) this.pointer.unlock();
      else this.pointer.lock();
    }
  }
  private getBattleInputBlockers(input: BattleInputState): BattleInputBlocker[] {
    const blockers: BattleInputBlocker[] = [];
    if (input.menuOpen) blockers.push(input.singlePlayer ? 'pause' : 'menu');
    if (input.moviePaused) blockers.push('movie');
    if (input.game.scenarioTeamRuntime?.isInputLocked()) blockers.push('scenario');
    if (input.leaving) blockers.push('leaving');
    if (isRaceGameModeId(input.game.gameOpts.gameMode) && !input.localPlayer.isObserver) blockers.push('race_driver');
    return blockers;
  }
  private getBattleInputSnapshot(game: GameScreenGame): BattleInputSnapshot | undefined {
    const input = this.battleInput;
    if (input?.game !== game || !input.singlePlayer || input.localPlayer.isObserver ||
      isRaceGameModeId(game.gameOpts.gameMode)) return;
    const blockers = this.getBattleInputBlockers(input);
    const interaction = this.playerUi?.worldInteraction;
    return {
      expectedEnabled: blockers.length === 0 && !this.activeTestHouse?.defeated,
      worldInteractionEnabled: interaction?.isEnabled(),
      controlApiConnected: this.battleControlApi._hasWorldInteraction(interaction),
      pointerHandlersAttached: interaction?.hasCanvasCommandHandlers(),
      observedAtTick: game.currentTick,
      blockers,
    };
  }
  private closeBattleInput(input = this.battleInput): void {
    if (!input || this.battleInput !== input) return;
    input.leaving = true;
    this.syncBattleInput(input, true);
  }
  private bindScenarioCampaignUi(game: GameScreenGame, ui: GameScreenLoadUiResult, eva: GameScreenEva): void {
    const runtime = game.scenarioTeamRuntime;
    const input = this.battleInput;
    if (!runtime || input?.game !== game) return;
    const moviesEnabled = shouldPlayCampaignMovies(this.isSinglePlayer, game.gameOpts);
    const movieCatalog = moviesEnabled
      ? readCampaignMovieCatalog(A.Engine.getIni(A.Engine.getFileNameVariant('art.ini')).getSection('Movies')) : [];
    if (moviesEnabled) {
      const subtitleColor = game.rules.colors.values().next().value?.asHexString() ?? '#ff9600';
      const movies = (this.campaignMovies = new CampaignMoviePlayer({
        baseUrls: this.config.campaignBaseUrls,
        loadSubtitles: signal => loadMovieSubtitles(A.Engine.vfs, this.config.campaignBaseUrls, signal),
        postRadarSubtitle: cue => {
          if (cue.text) ui.messageList.addMovieSubtitle(cue.text, subtitleColor, radarMovieSubtitleDuration(cue));
        },
        mountRadar: overlay => this.hud?.mountCampaignRadarMovie(overlay),
        updateMode: () => {
          if (this.battleInput !== input || !this.gameCancellationSource || this.gameCancellationSource.token.isCancelled()) return;
          const wasPaused = input.moviePaused;
          input.moviePaused = movies.pausesSimulation;
          this.syncBattleInput(input, wasPaused !== input.moviePaused);
        },
        getVolume: () => this.mixer.isMuted(U.ChannelType.Master) || this.mixer.isMuted(U.ChannelType.Voice)
          ? 0 : this.mixer.getVolume(U.ChannelType.Master) * this.mixer.getVolume(U.ChannelType.Voice),
        announceRadar: signal => this.playCampaignTransmissionCue(eva, signal),
        suspendGameAudio: mode => {
          const mutedChannels = mode === 'fullscreen'
            ? [U.ChannelType.Voice, U.ChannelType.Effect, U.ChannelType.Ambient, U.ChannelType.Music] : [U.ChannelType.Voice];
          eva.currentEvaPlaying?.stop();
          eva.evaWaitingList.length = 0;
          const releaseMute = this.mixer.muteTemporarily(mutedChannels);
          return () => {
            eva.evaWaitingList.length = 0;
            releaseMute();
          };
        },
      }));
      this.disposables.add(() => {
        if (this.campaignMovies === movies) this.campaignMovies = undefined;
        movies.dispose();
      });
    }
    const cameraPan = ui.worldViewInitResult.worldScene.cameraPan;
    const renderableManager = ui.worldViewInitResult.renderableManager;
    const flashDebugTarget = globalThis as typeof globalThis & {
      __ra2webCampaignTargetFlashEvents?: Array<Record<string, unknown>>;
    };
    const targetFlashEvents: Array<Record<string, unknown>> = [];
    if (new URLSearchParams(globalThis.location?.search).has('campaignE2e')) {
      flashDebugTarget.__ra2webCampaignTargetFlashEvents = targetFlashEvents;
    }
    this.disposables.add(() => {
      if (flashDebugTarget.__ra2webCampaignTargetFlashEvents === targetFlashEvents) {
        delete flashDebugTarget.__ra2webCampaignTargetFlashEvents;
      }
    });
    const panning = new MapPanningHelper(game.map);
    const panToWaypoint = (waypoint: number): void => {
      const tile = game.map.getTileAtWaypoint(waypoint);
      if (tile) cameraPan.setPan(panning.computeCameraPanFromTile(tile.rx, tile.ry));
    };
    const animatePanTo = (to: { x: number; y: number }, speed: number): void => {
      const from = cameraPan.getPan();
      const duration = Math.max(180, 1_100 - Math.max(1, speed) * 180);
      const startedAt = performance.now();
      let cancelled = false;
      const animate = (now: number): void => {
        if (cancelled) return;
        const progress = Math.min(1, (now - startedAt) / duration);
        const eased = progress * progress * (3 - 2 * progress);
        cameraPan.setPan({ x: from.x + (to.x - from.x) * eased, y: from.y + (to.y - from.y) * eased });
        if (progress < 1) requestAnimationFrame(animate);
      };
      requestAnimationFrame(animate);
      this.disposables.add(() => (cancelled = true));
    };
    const campaignUi: ScenarioCampaignUi = {
      centerCameraAtWaypoint: panToWaypoint,
      centerViewOnTeam: (units, speed) => {
        const unit = units.find((candidate) => candidate.isSpawned && !candidate.isDestroyed);
        if (unit) animatePanTo(panning.computeCameraPanFromTile(unit.tile.rx, unit.tile.ry), speed);
      },
      flashCameo: (_objectIndex, duration) => {
        const tab = this.sidebarModel?.tabs.find((candidate) => candidate.id === this.sidebarModel?.activeTabId);
        if (!tab) return;
        tab.flashing = true;
        const timer = globalThis.setTimeout(() => (tab.flashing = false), Math.max(250, duration * 100));
        this.disposables.add(() => globalThis.clearTimeout(timer));
      },
      flashTeam: (units, duration) => {
        const highlightedIds: number[] = [];
        for (const unit of units) {
          const renderable = renderableManager.getRenderableByGameObject(unit) as
            | { highlight?(): void }
            | undefined;
          if (!renderable?.highlight) continue;
          // RA2 routes Flash Team through the same Clicked_As_Target feedback
          // used when the player clicks a techno. Do not feed the map duration
          // into HighlightAnimRunner: that is the long veteran/elite promotion
          // glow, not the crisp target-click acknowledgement.
          renderable.highlight();
          highlightedIds.push(unit.id);
        }
        if (highlightedIds.length && flashDebugTarget.__ra2webCampaignTargetFlashEvents) {
          flashDebugTarget.__ra2webCampaignTargetFlashEvents.push({
            duration,
            effect: 'target-click',
            names: units.filter((unit) => highlightedIds.includes(unit.id)).map((unit) => unit.name),
            tick: game.currentTick,
            unitIds: highlightedIds,
          });
        }
      },
      moveCameraToWaypoint: (waypoint, speed) => {
        const tile = game.map.getTileAtWaypoint(waypoint);
        if (!tile) return;
        animatePanTo(panning.computeCameraPanFromTile(tile.rx, tile.ry), speed);
      },
      playMovie: (movieIndex, mode) => this.campaignMovies?.enqueue(movieCatalog[movieIndex], mode),
      playMusic: (theme) => {
        const spec = this.music?.getMusicSpec(theme);
        if (spec) void this.music?.selectPlaylistItem(spec);
      },
      setInputEnabled: () => this.syncBattleInput(input),
      setSidebarTab: (tab) => {
        const category = this.sidebarModel?.tabs[tab]?.id;
        if (category !== undefined) this.sidebarModel?.selectTab(category);
      },
    };
    runtime.bindUi(campaignUi);
    for (const name of this.campaignOpeningMovies) this.campaignMovies?.enqueue(name, 'fullscreen');
  }
  private async playCampaignTransmissionCue(eva: GameScreenEva, signal: AbortSignal): Promise<void> {
    if (signal.aborted || this.mixer.isMuted(U.ChannelType.Voice) || this.mixer.isMuted(U.ChannelType.Master)) return;
    const spec = eva.evaSpecs.getSpec('EVA_IncomingTransmission');
    if (!spec) return;
    try {
      const wav = this.sound.getWavFile(spec.sound);
      if (!wav) return;
      eva.currentEvaPlaying?.stop();
      eva.evaWaitingList.length = 0;
      const cue = this.sound.audioSystem.playWavFile(wav, U.ChannelType.Voice);
      eva.currentEvaPlaying = cue;
      if (!cue) return;
      try {
        while (!signal.aborted && cue.isPlaying()) await u.sleep(50);
      } finally {
        if (signal.aborted) cue.stop();
      }
    } catch (error) {
      console.warn('Campaign transmission cue unavailable', error);
    }
  }
  initNetStats(t: GameScreenLocalPlayer, r: GameScreenLockstepManager): void {
    let netStats: InstanceType<typeof import('./NetStats').NetStats> | undefined;
    const pingMonitor = new be.PingMonitor(r, this.gservCon, this.avgPing);
    this.disposables.add(pingMonitor);
    const handleFpsChange = (enabled: boolean): void => {
      (netStats?.dispose(),
        pingMonitor.setPingInterval(enabled ? 1e3 : 1e4),
        enabled &&
          ((netStats = new a.NetStats(r, t, this.renderer, pingMonitor)), netStats.init(), this.disposables.add(netStats)));
    };
    (handleFpsChange(this.runtimeVars.fps.value),
      pingMonitor.monitor(),
      this.runtimeVars.fps.onChange.subscribe(handleFpsChange),
      this.disposables.add(() => {
        this.runtimeVars.fps.onChange.unsubscribe(handleFpsChange);
      }));
  }
  initUi(
    localPlayer: GameScreenLocalPlayer,
    game: GameScreenGame,
    replayRecorder: GameScreenReplayRecorder,
    actionQueue: GameScreenActionQueue,
    actionFactory: GameScreenActionFactory,
    hud: GameScreenHud,
    eva: GameScreenEva,
    ui: GameScreenLoadUiResult,
    testRestartParams?: GameScreenParams,
  ): void {
    const { worldViewInitResult, messageList, chatHistory, minimap } = ui;
    const { worldScene, worldSound, superWeaponFxHandler, beaconFxHandler, renderableManager } = worldViewInitResult;
    const playEva = eva.play.bind(eva);
    eva.play = (name: string, queue?: boolean) => {
      try {
        noteWerhdMessage({ channel: 'eva', key: name, text: this.strings.get(name) });
      } catch (error) {
        console.warn('werhdClient message', error);
      }
      playEva(name, queue);
    };
    const soundHandler = new M.SoundHandler(game, worldSound, eva, this.sound, game.events, messageList, this.strings, localPlayer);
    this.disposables.add(game.events.subscribe(X.EventType.TriggerFlash, (event: {
      objects?: Array<{ id?: number }>;
    }) => {
      for (const object of event.objects ?? []) {
        const renderable = renderableManager.getRenderableByGameObject(object as never) as
          | { highlight?(): void }
          | undefined;
        renderable?.highlight?.();
      }
    }));
    if (
      (soundHandler.init(),
      this.disposables.add(soundHandler),
      messageList.onNewMessage.subscribe((message) => {
        if (message.animate || message.audible) this.sound.play(_.SoundKey.IncomingMessage, U.ChannelType.Ui);
        const screenMessage = message as { text?: string; key?: string };
        if (screenMessage.text) {
          noteWerhdMessage({
            channel: 'screen',
            text: screenMessage.text,
            ...(screenMessage.key ? { key: screenMessage.key } : {}),
          });
        }
      }),
      re.isIpad())
    ) {
      const handleFullScreenChange = (enabled: boolean): void => {
        this.sidebarModel!.topTextLeftAlign = enabled;
      };
      (this.fullScreen.onChange.subscribe(handleFullScreenChange),
        this.disposables.add(() => this.fullScreen.onChange.unsubscribe(handleFullScreenChange)));
    }
    this.uiScene.add(hud);
    const menu = (this.menu = new k.GameMenu(
      this.gameMenuSubScreens,
      game,
      localPlayer,
      chatHistory,
      this.isSinglePlayer ? void 0 : this.gservCon,
      this.isSinglePlayer,
      this.isTournament,
      this.sentry,
    ));
    (menu.init(hud),
      this.initGameMenuEvents(menu, eva, game, localPlayer, actionQueue, actionFactory),
      this.disposables.add(menu, () => (this.menu = void 0)));
    const createInteractionFactory = (player: GameScreenLocalPlayer, mountedHud: GameScreenHud) =>
      new R.WorldInteractionFactory(
        player,
        game,
        game.getUnitSelection(),
        renderableManager,
        this.uiScene,
        worldScene,
        this.pointer,
        this.renderer,
        this.keyBinds,
        this.generalOptions,
        this.runtimeVars.freeCamera,
        this.runtimeVars.debugPaths,
        this.config.devMode,
        document,
        minimap,
        this.strings,
        mountedHud.getTextColor(),
        this.runtimeVars.debugText,
        this.battleControlApi,
      );
    let tauntHandler: InstanceType<typeof import('./TauntHandler').TauntHandler> | undefined;
    if (!this.isSinglePlayer) {
      const tauntPlayback = new Y.TauntPlayback(this.sound.audioSystem, A.Engine.getTaunts());
      tauntHandler = new Q.TauntHandler(
        this.gservCon,
        localPlayer,
        game,
        replayRecorder,
        this.tauntsEnabled,
        tauntPlayback,
        this.mutedPlayers,
      );
      (tauntHandler.init(), this.disposables.add(tauntHandler));
    }
    const discordUrl = this.config.discordUrl;
    const sidebarModel = this.sidebarModel!;
    const createCombatantUi = (
      player: GameScreenLocalPlayer,
      sidebarModel: InstanceType<typeof L.CombatantSidebarModel>,
      mountedHud: GameScreenHud,
    ) => new P.CombatantUi(
      game, player, this.isSinglePlayer,
      actionQueue instanceof LocalSkirmishActionQueue ? actionQueue.forActor(player) : actionQueue,
      actionFactory, sidebarModel, this.renderer, worldScene, soundHandler, messageList, this.sound, eva,
      createInteractionFactory(player, mountedHud),
      menu, this.pointer, this.runtimeVars, this.speedCheat, this.strings, tauntHandler, renderableManager,
      superWeaponFxHandler, beaconFxHandler, this.messageBoxApi, discordUrl,
    );
    if (localPlayer.isObserver) {
      const observerUi = (this.playerUi = new I.ObserverUi(
        game,
        void 0,
        sidebarModel,
        void 0,
        this.renderer,
        worldScene,
        this.sound,
        createInteractionFactory(localPlayer, hud),
        menu,
        this.runtimeVars,
        this.strings,
        renderableManager,
        this.messageBoxApi,
        discordUrl,
      ));
      observerUi.onPlayerChange.subscribe(({ player, sidebarModel: nextSidebarModel }) => {
        ((this.sidebarModel = nextSidebarModel),
          this.rerenderHud(),
          this.worldView?.changeLocalPlayer(player),
          this.minimap?.changeLocalPlayer(player));
      });
    } else if (sidebarModel instanceof L.CombatantSidebarModel) {
      this.playerUi = createCombatantUi(localPlayer, sidebarModel, hud);
    } else throw new Error('Expected a combatant sidebar model for a non-observer player');
    this.playerUi.init(hud);
    this.disposables.add(() => {
      this.playerUi?.dispose();
      this.playerUi = undefined;
    });
    if (testRestartParams && actionQueue instanceof LocalSkirmishActionQueue) {
      this.initSkirmishTestPanel(game, localPlayer, (player) => {
        this.playerUi?.dispose();
        this.playerUi = undefined;
        game.getUnitSelection().deselectAll();
        game.setSkirmishTestInputPlayer(player);
        actionQueue.setActor(player);
        this.activeTestHouse = player;
        soundHandler.changeLocalPlayer(player);
        messageList.localPlayer = player;
        menu.localPlayer = player;
        const nextSidebar = new L.CombatantSidebarModel(player, game);
        nextSidebar.topTextLeftAlign = this.sidebarModel?.topTextLeftAlign ?? false;
        this.sidebarModel = nextSidebar;
        this.hudFactory!.localPlayer = player;
        this.rerenderHud();
        const activeUi = createCombatantUi(player, nextSidebar, this.hud!);
        this.playerUi = activeUi;
        activeUi.init(this.hud!);
        activeUi.invalidateOrderSelectionSync();
        this.bindPlayerConsole(game, player, actionQueue, actionFactory, ui);
      }, testRestartParams, actionQueue);
    }
    if (!this.isSinglePlayer) {
      const wolConnection = this.wolService.getConnection();
      const chatPlayers: Array<ConstructorParameters<typeof H.ChatNetHandler>[5]> = game.getNonNeutralPlayers();
      const playerColors = new Map<string, string>(chatPlayers.map((player) => [player.name, player.color.asHexString()]));
      const chatMessageFormat = new Te.ChatMessageFormat(this.strings, localPlayer.name, playerColors);
      const chatNetHandler = new H.ChatNetHandler(
        this.gservCon,
        wolConnection,
        messageList,
        chatHistory,
        chatMessageFormat,
        localPlayer,
        game,
        replayRecorder,
        this.mutedPlayers,
      );
      (chatNetHandler.init(), this.disposables.add(chatNetHandler));
      const worldInteraction = this.playerUi.worldInteraction!;
      const chatTypingHandler = new G.ChatTypingHandler(
        worldInteraction.keyboardHandler,
        worldInteraction.arrowScrollHandler,
        messageList,
        chatHistory,
      );
      ((worldInteraction.chatTypingHandler = chatTypingHandler),
        (this.chatTypingHandler = chatTypingHandler),
        (this.chatNetHandler = chatNetHandler),
        this.disposables.add(() => (this.chatTypingHandler = this.chatNetHandler = void 0)),
        this.initHudChatTypingEvents(chatTypingHandler, chatNetHandler, hud),
        menu.onSendMessage.subscribe((message) => {
          message.value.length && chatNetHandler.submitMessage(message.value, message.recipient);
        }));
      const handlePlayerDisconnect = (playerName: string): void => {
        const players: Array<{ name: string; isObserver: boolean }> = game.getAllPlayers();
        const player = players.find((candidate) => candidate.name === playerName);
        player
          ? player.isObserver && messageList.addSystemMessage(this.strings.get('TXT_LEFT_GAME', formatDisplayNickname(playerName)), 'grey')
          : console.warn(`[gserv] Ignoring disconnect for unknown player "${playerName}"`);
      };
      (this.gservCon.onPlayerDisconnect.subscribe(handlePlayerDisconnect),
        this.disposables.add(() => this.gservCon.onPlayerDisconnect.unsubscribe(handlePlayerDisconnect)));
      const handlePrivateMessageNotAllowed = (): void => {
        messageList.addSystemMessage(this.strings.get('TS:ChatRestricted'), 'white');
      };
      (this.gservCon.onPrivMsgNotAllowed.subscribe(handlePrivateMessageNotAllowed),
        this.disposables.add(() => this.gservCon.onPrivMsgNotAllowed.unsubscribe(handlePrivateMessageNotAllowed)));
    }
    this.bindRacePlay(localPlayer, game, actionQueue, actionFactory, ui, eva);
    this.syncBattleInput(this.battleInput!);
  }
  private initSkirmishTestPanel(
    game: GameScreenGame,
    primary: GameScreenLocalPlayer,
    activateHouse: (player: GameScreenLocalPlayer) => void,
    restartParams: GameScreenParams,
    actionQueue: Pick<LocalSkirmishActionQueue<GameAction>, 'push'>,
  ): void {
    const turnManager = this.gameTurnMgr;
    // The legacy root can remain menu-sized and scaled in a portrait battle.
    const container = this.renderer.getCanvas().ownerDocument.body;
    if (!(turnManager instanceof E.SoloPlayTurnManager) || !container)
      throw new Error('Test mode requires the local turn manager and battle controls');
    this.testTurnManager = turnManager;
    const definition = (player: GameScreenLocalPlayer) => ({
      slot: player.skirmishManualSlot === undefined ? 1 : player.skirmishManualSlot + 1,
      label: player.country
        ? `${player.name} · ${getCountryUiText(this.strings, player.country.name, player.country.rules.uiName)}`
        : player.name,
      color: player.color.asHexString(),
      defeated: player.defeated,
    });
    const roster = game.getSkirmishTestCommandHouses();
    let houses = roster.map(definition);
    let fullMap = false;
    this.activeTestHouse = primary;
    const usable = () => this.battleInput?.game === game &&
      !this.battleInput.leaving && !this.battleInput.menuOpen && !this.battleInput.moviePaused;
    const update = () => panel.update(
      houses, definition(this.activeTestHouse ?? primary).slot, turnManager.isTestPaused(), fullMap,
    );
    const applyView = () => {
      const visiblePlayer = fullMap ? undefined : this.activeTestHouse;
      this.worldView?.changeLocalPlayer(visiblePlayer);
      this.minimap?.changeLocalPlayer(visiblePlayer);
    };
    const switchHouse = (player: GameScreenLocalPlayer) => {
      if (!usable() || this.activeTestHouse === player || !game.canCommandSkirmishTestHouse(player)) return;
      activateHouse(player);
      applyView();
      this.syncBattleInput(this.battleInput!);
      update();
    };
    const panel = this.testPanel = new SkirmishTestPanel(container, this.strings, {
      switchHouse: (slot) => {
        const player = roster.find((candidate) => definition(candidate).slot === slot);
        if (player) switchHouse(player);
      },
      togglePause: () => {
        if (!usable()) return;
        turnManager.setTestPaused(!turnManager.isTestPaused());
        update();
      },
      step: () => {
        if (usable() && turnManager.stepTestTick()) this.gameAnimationLoop?.tickGame(performance.now());
      },
      toggleView: () => {
        if (!usable()) return;
        fullMap = !fullMap;
        const action = new SetTestFullMapAction(game);
        action.enabled = fullMap;
        actionQueue.push(action);
        game.previewSkirmishTestFullMap(fullMap);
        applyView();
        update();
      },
      restart: () => {
        if (!usable()) return;
        this.finishSkirmishTest(game);
        void this.onLeave().then(() => this.onEnter(restartParams))
          .catch((error) => this.handleError(error, this.strings.get('TS:GameInitError')));
      },
      end: () => {
        if (!usable()) return;
        this.finishSkirmishTest(game);
        this.controller?.goToScreen(n.ScreenType.MainMenuRoot, {
          route: this.returnTo ?? new me.MainMenuRoute(o.ScreenType.Skirmish),
        });
      },
    });
    update();
    this.disposables.add(panel, () => {
      this.testPanel = undefined;
      this.testTurnManager = undefined;
      this.activeTestHouse = undefined;
    });
    this.disposables.add(game.events.subscribe(X.EventType.PlayerDefeated, ({ target }) => {
      if (!roster.includes(target)) return;
      houses = roster.map(definition);
      update();
      if (!usable() || target !== this.activeTestHouse) return;
      // PlayerDefeated is emitted during a simulation turn. Switch after that
      // turn has finished and after normal-settlement handlers have run.
      queueMicrotask(() => {
        if (!usable() || !this.activeTestHouse?.defeated) return;
        const next = roster.find((player) => game.canCommandSkirmishTestHouse(player));
        if (next) switchHouse(next);
        else this.syncBattleInput(this.battleInput!);
      });
    }));
  }
  private finishSkirmishTest(game: GameScreenGame): void {
    this.closeBattleInput();
    const replay = this.replay;
    if (replay) {
      replay.finish(game.currentTick);
      this.saveReplay(replay);
    }
    noteWerhdGameEnd('quit');
  }
  bindRacePlay(
    localPlayer: GameScreenLocalPlayer,
    game: GameScreenGame,
    actionQueue: GameScreenActionQueue,
    actionFactory: GameScreenActionFactory,
    ui: GameScreenLoadUiResult,
    eva: GameScreenEva,
  ): void {
    const input = this.battleInput;
    if (input?.game !== game || !isRaceGameModeId(game.gameOpts.gameMode) ||
      !this.playerUi?.worldInteraction || localPlayer.isObserver) return;
    const { RacePlayController, RaceAudio, raceVoiceRules } = this.raceUi!;
    const worldInteraction = this.playerUi.worldInteraction;
    const raceHudHost = this.renderer.getCanvas().parentElement;
    if (!raceHudHost) throw new Error('Race HUD requires the mounted game canvas');
    const controller = new RacePlayController({
      game,
      localPlayer,
      actionQueue,
      actionFactory,
      worldScene: ui.worldViewInitResult.worldScene,
      raceWorldView: ui.raceWorldView,
      renderableManager: ui.worldViewInitResult.renderableManager,
      worldInteraction,
      messageList: ui.messageList,
      host: raceHudHost,
      driverNames: new Map(game.playerList.getCombatants().map((player, index) => [player.name, player.isAi ? `AI ${index + 1}` : formatDisplayNickname(player.name)])),
      strings: this.strings,
      audio: new RaceAudio(this.sound, eva.evaSpecs, new Map(game.raceTrait!.session!.cars.map(car =>
        [car.playerName, raceVoiceRules(car.vehicleName, game.rules.getObject(car.vehicleName, ObjectType.Vehicle))])), localPlayer.name,
        game.rules.audioVisual.nukeTakeOff ? game.art.getAnimation(game.rules.audioVisual.nukeTakeOff).startSound : undefined),
      getMenuOpen: () => input.menuOpen || input.leaving,
      openMenu: () => this.menu?.open(),
    });
    controller.attach();
    // Race controls are DOM buttons; pointer lock redirects their mouse events
    // to the game canvas. Keep the native cursor available while driving.
    this.hudPointerMode!.setDrivingNativeControls(true);
    this.hud?.setVisible(false);
    this.disposables.add(controller);
    this.disposables.add(game.events.subscribe(X.EventType.PlayerResigned, (event: { target: unknown }) => {
      if (event.target !== localPlayer || !localPlayer.isObserver || this.battleInput !== input || input.leaving) return;
      controller.dispose();
      this.hudPointerMode?.setDrivingNativeControls(false);
      this.hud?.setVisible(true);
      this.syncBattleInput(input);
    }));
    if (this.menu) {
      this.menu.onOpen.subscribe(() => this.hud?.setVisible(true));
      this.menu.onCancel.subscribe(() => this.hud?.setVisible(localPlayer.isObserver));
    }
  }
  initHudChatTypingEvents(
    chatTypingHandler: GameScreenChatTypingHandler,
    chatNetHandler: GameScreenChatNetHandler,
    hud: GameScreenHud,
  ): void {
    (hud.onMessageCancel.subscribe(() => {
      chatTypingHandler.endTyping();
    }),
      hud.onMessageSubmit.subscribe((message) => {
        (chatTypingHandler.endTyping(),
          message.value.length && chatNetHandler.submitMessage(message.value, message.recipient));
      }));
  }
  initGameMenuEvents(
    menu: GameScreenGameMenu,
    eva: GameScreenEva,
    game: GameScreenGame,
    localPlayer: GameScreenLocalPlayer,
    actionQueue: GameScreenActionQueue,
    actionFactory: GameScreenActionFactory,
  ): void {
    const input: BattleInputState = {
      game, localPlayer, singlePlayer: !!this.isSinglePlayer, menuOpen: false, moviePaused: false, leaving: false,
    };
    this.battleInput = input;
    let releaseMenuMute: (() => void) | undefined;
    this.disposables.add(() => {
      releaseMenuMute?.();
      if (this.battleInput === input) this.battleInput = undefined;
    });
    menu.onOpen.subscribe(() => {
      if (this.battleInput !== input || input.menuOpen || input.leaving) return;
      input.menuOpen = true;
      this.hudPointerMode?.setMenuOpen(true);
      this.syncBattleInput(input, true);
      if (input.singlePlayer) {
        noteWerhdPhase('paused');
        releaseMenuMute = this.mixer.muteTemporarily([U.ChannelType.Effect, U.ChannelType.Ambient]);
        mainThreadWatchdog.suspend('game_menu');
      }
    });
    menu.onQuit.subscribe(async () => {
      if (!this.controller || this.battleInput !== input || input.leaving) return;
      noteWerhdGameEnd('quit');
      this.closeBattleInput(input);
      releaseMenuMute?.();
      releaseMenuMute = undefined;
      if (!localPlayer.isObserver) eva.play('EVA_BattleControlTerminated');
      this.pointer.setVisible(false);
      this.playerUi!.dispose();
      if (!localPlayer.isObserver && !input.singlePlayer && !this.lagState) {
        actionQueue.push(actionFactory.create(Z.ActionType.ResignGame));
        await new Promise<void>((resolve) => {
          this.lockstepManager!.onActionsSent.subscribeOnce(() => resolve());
        });
      }
      if (this.battleInput !== input) return;
      this.gameCancellationSource?.cancel();
      (this.gservCon.onClose.unsubscribe(this.onGservClose),
        this.gservCon.close(),
        this.gameTurnMgr!.dispose(),
        this.replay && (this.replay.finish(this.game.currentTick), this.saveReplay(this.replay)),
        this.isSinglePlayer ||
          this.sendGameRes(game, {
            disconnect: !1,
            desync: !1,
            quit: !0,
            finished: !1,
          }),
        localPlayer.isObserver || this.logGame(game, !1),
        await u.sleep(2e3),
        this.battleInput === input && this.controller?.goToScreen(n.ScreenType.MainMenuRoot, {
          route: game.gameOpts.campaignId
            ? new me.MainMenuRoute(o.ScreenType.Campaign)
            : isSoloSpecialMissionSession({
                  gameMode: game.gameOpts.gameMode,
                  humanPlayers: game.gameOpts.humanPlayers,
                  singlePlayer: this.isSinglePlayer,
                })
              ? this.returnTo ?? new me.MainMenuRoute(o.ScreenType.Home)
              : new me.MainMenuRoute(o.ScreenType.Score, {
                  game,
                  localPlayer,
                  isQuit: !0,
                  won: false,
                  singlePlayer: this.isSinglePlayer,
                  tournament: this.isTournament,
                  returnTo: this.returnTo ?? new me.MainMenuRoute(o.ScreenType.Home),
                }),
        }));
    });
    menu.onObserve.subscribe(() => {
      if (this.battleInput !== input || input.leaving) return;
      input.menuOpen = false;
      this.hudPointerMode?.setMenuOpen(false);
      this.syncBattleInput(input, true);
      actionQueue.push(actionFactory.create(Z.ActionType.ObserveGame));
      this.logGame(game, false);
    });
    menu.onCancel.subscribe(() => {
      if (this.battleInput !== input || !input.menuOpen || input.leaving) return;
      input.menuOpen = false;
      this.hudPointerMode?.setMenuOpen(false);
      if (input.singlePlayer) {
        releaseMenuMute?.();
        releaseMenuMute = undefined;
        mainThreadWatchdog.resume('game_menu');
        noteWerhdPhase('inGame');
      }
      this.syncBattleInput(input, true);
    });
  }
  async onGameEnd(
    game: GameScreenGame,
    localPlayer: GameScreenLocalPlayer,
    eva: GameScreenEva,
    replay: GameScreenReplay,
  ): Promise<void> {
    const input = this.battleInput;
    if (input?.game !== game || input.leaving) return;
    this.closeBattleInput(input);
    const isCampaign = Boolean(game.gameOpts.campaignId);
    const soloSpecialMission = isSoloSpecialMissionSession({
      gameMode: game.gameOpts.gameMode,
      humanPlayers: game.gameOpts.humanPlayers,
      singlePlayer: this.isSinglePlayer,
    });
    const useScenarioOutcome = isCampaign || soloSpecialMission;
    const allies: Array<{ defeated: boolean }> = game.alliances.getAllies(localPlayer);
    // ScenarioEnd(false) marks only the local scenario player as defeated. Scripted
    // allied houses may legitimately remain alive, but they must not turn a campaign
    // failure into a multiplayer team victory.
    const locallyWon = useScenarioOutcome
      ? !localPlayer.defeated
      : !localPlayer.defeated || allies.some((player) => !player.defeated);
    const won =
      this.authoritativeGameResult === WolGameReportResult.Win
        ? true
        : this.authoritativeGameResult === WolGameReportResult.Loss
          ? false
          : locallyWon;
    noteWerhdGameEnd(won ? 'victory' : 'defeat');
    const resultType = useScenarioOutcome
      ? won && !localPlayer.isObserver
        ? l.GameResultType.SpVictory
        : l.GameResultType.SpDefeat
      : won && !localPlayer.isObserver
        ? l.GameResultType.MpVictory
        : l.GameResultType.MpDefeat;
    if (isCampaign && new URLSearchParams(globalThis.location?.search).has('campaignE2e')) {
      (globalThis as typeof globalThis & {
        __ra2webCampaignResult?: { frame: number; kind: string };
      }).__ra2webCampaignResult = {
        frame: resultType,
        kind: resultType === l.GameResultType.SpVictory ? 'campaign-victory' : 'campaign-defeat',
      };
    }
    const [resultPopup] = this.jsxRenderer.render(
      g.jsx(l.GameResultPopup, {
        type: resultType,
        viewport: this.viewport.value,
      }),
    );
    (this.pointer.setVisible(!1),
      this.playerUi!.dispose(),
      this.gservCon.onClose.unsubscribe(this.onGservClose),
      this.gservCon.close(),
      this.uiScene.add(resultPopup),
      localPlayer.isObserver || eva.play(won ? 'EVA_YouAreVictorious' : 'EVA_YouHaveLost', !0),
      replay.finish(game.currentTick),
      this.saveReplay(replay),
      this.isSinglePlayer ||
        this.authoritativeGameResult !== void 0 ||
        this.sendGameRes(game, {
          disconnect: !1,
          desync: !1,
          quit: !1,
          finished: !game.alliances.getHostilePlayers().length,
        }),
      localPlayer.isObserver || this.logGame(game, won),
      await u.sleep(5e3),
      this.uiScene.remove(resultPopup),
      resultPopup.destroy(),
      this.battleInput === input && this.controller?.goToScreen(n.ScreenType.MainMenuRoot, {
        route: isCampaign && !won
          ? new me.MainMenuRoute(o.ScreenType.Campaign)
          : soloSpecialMission && !won
            ? this.returnTo ?? new me.MainMenuRoute(o.ScreenType.Home)
            : new me.MainMenuRoute(o.ScreenType.Score, {
                game,
                localPlayer,
                isQuit: !1,
                won,
                singlePlayer: this.isSinglePlayer,
                tournament: this.isTournament,
                returnTo: this.returnTo ?? new me.MainMenuRoute(o.ScreenType.Home),
              }),
      }));
  }
  logGame(game: GameScreenGame, won: boolean): void {
    window.gtag?.('event', 'game_finish', {
      singlePlayer: Number(this.isSinglePlayer),
      numPlayers:
        (game.gameOpts.humanPlayers as Array<{ countryId: number }>).filter((player) => player.countryId !== pe.OBS_COUNTRY_ID).length +
        game.gameOpts.aiPlayers.filter((player) => !!player).length,
      won: Number(won),
      tournament: Number(this.isTournament),
      duration: game.currentTime,
    });
  }
  private readWerhdBriefing(
    gameOpts: { campaignId?: string; mapName?: string },
    mapFile: { getSection?: (name: string) => unknown },
  ): string | undefined {
    try {
      const mission = getCampaignMission(gameOpts.campaignId)
        ?? (gameOpts.mapName ? getCampaignMissionByMapName(gameOpts.mapName) : undefined);
      const key = mission?.briefingKey ?? mission?.loadBriefingKey;
      if (key) return this.strings.get(key);
      if (typeof mapFile.getSection !== 'function') return undefined;
      return resolveSpecialMissionBriefing(readSpecialMissionLayout(mapFile as never).briefing, this.strings);
    } catch (error) {
      console.warn('werhd mission briefing', error);
      return undefined;
    }
  }
  async onLeave(): Promise<void> {
    this.battleInput = undefined;
    this.toyGeometryRecovery?.leaveBattle();
    if (getWerhdClient()?.phase !== 'score') noteWerhdPhase('menu');
    this.gameCancellationSource?.cancel();
    this.gameCancellationSource = undefined;
    if (!this.isSinglePlayer) this.gservCon.onClose.unsubscribe(this.onGservClose);
    this.hudPointerMode?.dispose();
    this.hudPointerMode = undefined;
    (this.pointer.unlock(),
      this.gameAnimationLoop &&
        (this.gameAnimationLoop.destroy(), (this.gameAnimationLoop = void 0), this.uiAnimationLoop.start()),
      this.hud && (this.uiScene.remove(this.hud), this.hud.destroy(), (this.hud = void 0)),
      this.gameTurnMgr?.dispose(),
      (this.gameTurnMgr = void 0),
      (this.lockstepManager = void 0),
      this.disposables.dispose(),
      this.isSinglePlayer ||
        (this.wolService.setAutoReconnect(!1),
        this.gservCon.onClose.unsubscribe(this.onGservClose),
        this.gservCon.close()));
    setPwaUpdateBlocked(false);
  }
  handleGservConError(error: unknown, route?: GameScreenParams): void {
    if (error instanceof s.GservError && error.code === s.GservError.Code.OutdatedClient) {
      if (!this.gameAnimationLoop) setPwaUpdateBlocked(false);
      requestOnlineClientUpdate(this.messageBoxApi, this.strings);
      return;
    }
    if (!(error instanceof K.OperationCanceledError)) {
      let message: string;
      if (error instanceof s.GservError && error.code === s.GservError.Code.InstanceNonExistent)
        message = this.strings.get('WOL:InstanceNotFound');
      else if (error instanceof s.GservError && error.code === s.GservError.Code.BadLogin) message = this.strings.get('TXT_BADPASS');
      else if (error instanceof s.GservError && error.code === s.GservError.Code.AlreadyLoggedIn)
        message = this.strings.get('WOL:AlreadyLoggedIn');
      else if (error instanceof s.GservError && error.code === s.GservError.Code.OutdatedClient)
        message = this.strings.get('TXT_YOURGAME_OUTDATED');
      else if (error instanceof s.GservError && error.code === s.GservError.Code.TooManyLoginAttempts)
        message = this.strings.get('WOL:TooManyLoginAttempts');
      else if (error instanceof s.GservError && error.code === s.GservError.Code.CreatedTooManyInstances)
        message = this.strings.get('WOL:CreatedTooManyInstances');
      else if (error instanceof s.GservError && error.code === s.GservError.Code.InstanceNotAllowed)
        message = this.strings.get('WOL:InstanceNotAllowed');
      else if (error instanceof s.GservError && error.code === s.GservError.Code.InstanceAlreadyStarted)
        message = this.strings.get('WOL:GameAlreadyStarted');
      else if (error instanceof s.GservError && error.code === s.GservError.Code.InstanceVersMismatch)
        message = this.strings.get('TXT_MISMATCH');
      else {
        if (error instanceof z.IrcConnection.SocketError) return;
        reportProtocolIncident(error, {
          eventType: 'gserv_connect_failed',
          service: 'gserv',
          stage: 'connect_to_instance',
          diagnostics: this.gservCon.getProtocolDiagnostics(),
          ...(error instanceof s.GservError ? { applicationErrorCode: error.code } : {}),
          ...(route
            ? {
                context: {
                  gameId: route.gameId,
                  gameTimestamp: route.timestamp,
                },
              }
            : {}),
        });
        z.IrcConnection.isConnectionUnavailableError(error)
          ? (message = this.strings.get('TS:ConnectFailed'))
          : ((message = this.strings.get('WOL:MatchBadParameters')),
            error instanceof s.GservError
              ? this.sendDebugInfo(
                  new Error('Gserv error ' + error.code, {
                    cause: error,
                  }),
                )
              : error instanceof z.IrcConnection.NoReplyError ||
                this.sendDebugInfo(
                  new Error(`Failed to connect to game instance (${error instanceof Error ? error.message || error.name : String(error)})`, {
                    cause: error,
                  }),
                ));
      }
      this.handleError(error, message);
    }
  }
  handleMapLoadError(error: unknown, mapName: string): void {
    if (!(error instanceof K.OperationCanceledError || error instanceof z.IrcConnection.SocketError)) {
        const errorMessage = typeof error === 'string' ? error : error instanceof Error ? error.message : undefined;
      const message =
        error instanceof ie.DownloadError
          ? 404 === error.statusCode
            ? this.strings.get('TS:MapNotFound', mapName)
            : this.strings.get('TS:MapDownloadFailed', mapName)
          : errorMessage?.match(/memory|allocation/i)
            ? this.strings.get('TS:GameInitOom')
            : error instanceof z.IrcConnection.NoReplyError
              ? this.strings.get('TS:MapDownloadFailed', mapName)
              : this.strings.get('TXT_MAP_ERROR');
      // Distinguish "the CDN does not have it" from "we downloaded it but cannot read
      // it": only the latter points at a client-side parser gap.
      reportMapIncident({
        reason:
          error instanceof ie.DownloadError
            ? 404 === error.statusCode
              ? 'download-not-found'
              : 'download-failed'
            : error instanceof z.IrcConnection.NoReplyError
              ? 'transfer-no-reply'
              : errorMessage?.match(/memory|allocation/i)
                ? 'out-of-memory'
                : 'load-failed',
        details: {
          ...describeMapSource({
            engine: A.Engine.getActiveEngine(),
            mapName,
            mod: A.Engine.getActiveMod(),
          }),
          ...(error instanceof ie.DownloadError && error.statusCode !== undefined
            ? { statusCode: error.statusCode }
            : {}),
          stage: 'game-start',
        },
        error,
      });
      this.handleError(error, message);
    }
  }
  handleGameLoadError(error: unknown, route: GameScreenParams, gameOpts: import('../../../network/gameopt/Parser').GameOptions): void {
    if (!this.gameAnimationLoop) setPwaUpdateBlocked(false);
    if (!(error instanceof K.OperationCanceledError || error instanceof z.IrcConnection.SocketError)) {
      const reportHandledLoadError = () => reportBattleError(this.sentry, error, {
        screen: 'game', stage: 'load', generalOptions: this.generalOptions, clientVersion: this.engineVersion,
      });
      getRuntimeDiagnostic()?.fail('resource', '战场加载失败', error);
      if (A.Engine.gameResSource === GameResSource.Cdn && classifyResourceRecovery(error, 'load')?.reason === 'cdn') {
        reportHandledLoadError();
        this.handleCdnGameLoadError(error);
        return;
      }
      let message: string;
      const storageMessageKey = getStorageFailureMessageKey(error);
      if (storageMessageKey) {
        reportHandledLoadError();
        message = this.strings.get(storageMessageKey);
      } else if (error instanceof ie.DownloadError) {
        reportHandledLoadError();
        message = this.strings.get('TS:AssetLoadError');
      } else if (error instanceof se.IOError) {
        reportHandledLoadError();
        message = this.strings.get('ts:storage_io_error');
      }
      else {
        const errorMessage = typeof error === 'string' ? error : error instanceof Error ? error.message : undefined;
        if (errorMessage?.match(/memory|allocation/i)) {
          reportHandledLoadError();
          message = this.strings.get('TS:GameInitOom');
        }
        else {
          ((message = this.strings.get('TS:GameInitError')),
            gameOpts.mapOfficial || (message += '\n\n' + this.strings.get('TS:CustomMapCrash')));
          const replay = new N.Replay();
          (replay.init(route.gameId, route.timestamp, gameOpts, this.engineVersion, this.engineModHash),
            (replay.debugInfo = error instanceof Error ? error.stack ?? error.message : String(error)),
            replay.finish(0),
            this.sendDebugInfo(
              error,
              {
                gameId: route.gameId,
                replay,
                map: this.debugMapFile,
                official: gameOpts.mapOfficial,
                loadFailure: true,
              },
            ));
        }
      }
      this.handleError(error, message);
    }
  }
  handleCdnGameLoadError(error: unknown): void {
    this.closeBattleInput();
    this.gameTurnMgr?.setErrorState();
    this.pointer.unlock();
    const closeConnections = (): void => {
      (this.wolService.closeWolConnection(),
        !this.isSinglePlayer &&
          this.gservCon.isOpen() &&
          (this.gservCon.onClose.unsubscribe(this.onGservClose), this.gservCon.close()));
    };
    this.errorHandler.handle(
      error,
      this.strings.get('TS:AssetLoadError'),
      () => {
        closeConnections();
        requestForcedGameResPrompt();
        location.reload();
      },
      this.strings.get('ts:res_return_initial'),
    );
  }
  handleGameError(
    error: unknown,
    message: string,
    game: GameScreenGame,
    getDebugData?: () => Promise<GameScreenDebugData>,
    fatal?: boolean,
  ): void {
    if (error instanceof Error && error.message.match(/out of memory|buffer allocation|WebGLRenderingContext/i)) {
      reportBattleError(this.sentry, error, {
        screen: 'game', stage: 'runtime', generalOptions: this.generalOptions, clientVersion: this.engineVersion,
      });
    }
    getRuntimeDiagnostic()?.fail(fatal ? 'renderer' : 'javascript', message, error);
    const replay = this.replay;
    (replay &&
      ((replay.name += ' (crashdump)'),
      (replay.debugInfo = error instanceof Error ? error.stack ?? error.message : String(error)),
      'desync_error' === error &&
        (replay.debugInfo +=
          '\nConstants: ' +
          [Math.E, Math.LN10, Math.LN2, Math.LOG10E, Math.LOG2E, Math.PI, Math.SQRT1_2, Math.SQRT2].join(',')),
      replay.finish(game.currentTick),
      this.saveReplay(replay)),
      this.handleError(error, message, fatal),
      this.sendDebugInfo(
        error,
        {
          gameId: game.id,
          replay,
          map: this.debugMapFile,
          official: game.gameOpts.mapOfficial,
        },
        getDebugData,
      ),
      'desync_error' === error &&
        this.sendGameRes(game, {
          disconnect: !1,
          desync: !0,
          quit: !1,
          finished: !1,
        }));
  }
  sendDebugInfo(
    error: unknown,
    { gameId, replay, map, official, loadFailure }: GameScreenDebugInfo = {},
    getDebugData?: () => Promise<GameScreenDebugData>,
  ): void {
    const sentry = this.sentry;
    if (!sentry) return;
    if (error instanceof Error && error.message.match(/out of memory|buffer allocation|WebGLRenderingContext/i)) {
      reportBattleError(sentry, error, {
        screen: 'game', stage: 'runtime', generalOptions: this.generalOptions, clientVersion: this.engineVersion,
      });
      return;
    }
    (async () => {
        let debugData: GameScreenDebugData | undefined;
        let debugCollectionError: string | undefined;
        try { debugData = getDebugData ? await getDebugData() : undefined; }
        catch (collectionError) {
          debugCollectionError = 'Failed to collect game debug data';
          try {
            debugCollectionError = String(collectionError instanceof Error
              ? `${collectionError.name}: ${collectionError.message}` : collectionError).slice(0, 512);
          } catch { /* Keep a bounded fallback without replacing the original error. */ }
        }
        sentry.captureException(error, (scope: import('../../../util/Sentry').SentryScope) => {
          if (loadFailure) {
            try {
              const context = getBattleErrorCaptureContext(error, {
                screen: 'game', stage: 'load', generalOptions: this.generalOptions, clientVersion: this.engineVersion,
              });
              for (const [key, value] of Object.entries(context.tags)) scope.setTag(key, value);
              for (const [key, value] of Object.entries(context.extra)) scope.setExtra(key, value);
            } catch { /* Preserve the original capture even if optional metadata cannot be collected. */ }
          }
          if (debugCollectionError) scope.setExtra('debugCollectionError', debugCollectionError);
          if (
            (gameId && scope.setTag('gameId', gameId),
            scope.setTag('nick', this.playerName),
            scope.setTag('tournament', this.isTournament),
            debugData?.stateDump &&
              scope.addAttachment({
                filename: 'statedump.7z',
                data: debugData.stateDump,
              }),
            debugData?.debugLog &&
              scope.addAttachment({
                filename: 'lockstep_log.7z',
                data: debugData.debugLog,
              }),
            replay)
          )
            try {
              scope.addAttachment({
                filename: replay.name + N.Replay.extension,
                data: replay.serialize(),
              });
            } catch (attachmentError) {
              scope.setExtra('replayError', attachmentError);
            }
          return (
            map &&
              (scope.addAttachment({
                filename: map.filename,
                data: map.getBytes(),
              }),
              scope.setTag('mapName', map.filename)),
            void 0 !== official && scope.setTag('officialMap', official),
            scope
          );
        });
      })().catch((captureError) => console.error('Failed sending error to sentry', captureError));
  }
  handleError(error: unknown, message: string, fatal?: boolean): void {
    if (error instanceof MemoryBudgetExceededError) {
      message = `内存压缩模式的资源预算不足（上限 ${Math.round(error.limitBytes / 1048576)} MiB，当前请求 ${Math.ceil(error.requestedBytes / 1024)} KiB）。\n${error.message}`;
    }
    this.closeBattleInput();
    (this.gameTurnMgr && this.gameTurnMgr.setErrorState(), this.pointer.unlock());
    const closeConnections = (): void => {
      (this.wolService.closeWolConnection(),
        !this.isSinglePlayer &&
          this.gservCon.isOpen() &&
          (this.gservCon.onClose.unsubscribe(this.onGservClose), this.gservCon.close()));
    };
    (this.errorHandler.handle(
      error,
      message,
      fatal
        ? void 0
        : () => {
            (closeConnections(), this.controller?.goToScreen(n.ScreenType.MainMenuRoot));
          },
      ),
      fatal && (closeConnections(), this.playerUi?.dispose()));
  }
  saveReplay(replay: GameScreenReplay): void {
    (async () => {
      try {
        await this.replayManager.saveReplay(replay);
      } catch (error) {
        (error instanceof i.StorageQuotaError ||
          error instanceof se.IOError ||
          error instanceof r.FileNotFoundError ||
          error instanceof oe.ReplayStorageError ||
          this.sendDebugInfo(error, {
            replay,
            gameId: this.game?.id,
          }),
          console.error(error),
          this.toastApi.push(this.strings.get('GUI:SaveReplayError')));
      }
    })();
  }
  sendGameRes(game: GameScreenGame, status: GameScreenResultStatus): void {
    (async () => {
      if (this.wgameresService.getUrl())
        try {
          const gameRes = new ge.GameRes().fromGame(game, this.isTournament, this.getGameResClientInfo(status));
          const payload = gameRes.toBinary();
          await this.wgameresService.sendGameResPacket(payload);
        } catch (error) {
          console.error(error);
        }
    })();
  }
  getGameResClientInfo(status: GameScreenResultStatus): import('../../../network/gameres/GameResClientInfo').GameResClientInfo {
    return {
      clientVers: this.engineVersion,
      avgFps: 0,
      avgRtt: this.avgPing.calculate() ?? 0,
      outOfSync: status.desync,
      gameSku: this.wolService.getConfig().getClientSku(),
      accountName: this.playerName,
      suddenDisconnect: status.disconnect,
      quit: status.quit,
      finished: status.finished,
      pingsRecv: 0,
      pingsSent: 0,
    };
  }
}),
  (__export_GameScreen = Se));
export { __export_GameScreen as GameScreen };
import { getRuntimeDiagnostic } from '../../../diagnostics/RuntimeDiagnostics';
