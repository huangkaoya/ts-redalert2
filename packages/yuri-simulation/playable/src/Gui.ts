import * as __dep0 from "react";
import { configureMemoryCompressionRuntime } from "./util/MemoryCompressionRuntime";
import type { SelectedCacheStorage } from './engine/gameRes/SelectedCacheStorage';
import { GeometryCacheStorageSession } from './engine/gfx/geometry/GeometryCacheStorageSession';
import { IndexedDbVxlGeometryStore } from './engine/gfx/geometry/IndexedDbVxlGeometryStore';
import { isToyDiagnosticBuild, TOY_DIAGNOSTIC_BUILD } from './diagnostics/ToyDiagnosticBuild';
import { ToyGeometryRecovery } from './diagnostics/ToyGeometryRecovery';
import { StorageCleanupError } from './data/vfs/StorageOperationError';
import { configureCompactPathfindingRuntime } from "./util/CompactPathfindingRuntime";
import { getRuntimeDiagnostic } from "./diagnostics/RuntimeDiagnostics";
import { loadUpdateNotes, renderUpdateNotes } from "./gui/updateNotes";
import { getMultiplayerCompatibilityHash } from "./network/gamestate/multiplayerCompatibility";
import * as __dep1 from "./engine/Engine";
import * as __dep2 from "./engine/EngineType";
import * as __dep3 from "./gui/UiScene";
import * as __dep4 from "./engine/gfx/Renderer";
import * as __dep5 from "./game/rules/Rules";
import * as __dep6 from "./gui/screen/RootController";
import * as __dep7 from "./gui/screen/mainMenu/MainMenuRootScreen";
import * as __dep8 from "./gui/screen/game/GameScreen";
import * as __dep9 from "./gui/screen/game/gameMenu/ScreenType";
import * as __dep10 from "./gui/screen/mainMenu/ScreenType";
import * as __dep11 from "./gui/screen/ScreenType";
import * as __dep12 from "./gui/component/MessageBoxApi";
import * as __dep13 from "./network/WolConnection";
import * as __dep14 from "./network/GservConnection";
import * as __dep15 from "./network/gameopt/Parser";
import * as __dep16 from "./network/gameopt/Serializer";
import * as __dep17 from "./engine/ResourceLoader";
import * as __dep18 from "./ErrorHandler";
import * as __dep19 from "./engine/UiAnimationLoop";
import * as __dep20 from "./util/Logger";
import * as __dep21 from "./tools/DevToolsApi";
import * as __dep22 from "./gui/jsx/JsxRenderer";
import * as __dep23 from "./gui/Pointer";
import * as __dep24 from "./engine/sound/Sound";
import * as __dep25 from "./engine/sound/AudioSystem";
import * as __dep26 from "./engine/sound/Mixer";
import * as __dep27 from "./engine/sound/SoundSpecs";
import * as __dep28 from "./engine/sound/ChannelType";
import * as __dep29 from "./LocalPrefs";
import * as __dep30 from "./gui/screen/game/worldInteraction/keyboard/KeyBinds";
import * as __dep31 from "./gui/ReplayManager";
import * as __dep32 from "./gui/screen/replay/ReplayScreen";
import * as __dep33 from "./data/vfs/FileNotFoundError";
import * as __dep34 from "./engine/sound/Music";
import * as __dep35 from "./engine/sound/MusicSpecs";
import * as __dep36 from "./gui/screen/game/GameLoader";
import * as __dep37 from "./util/BoxedVar";
import * as __dep38 from "./engine/renderable/builder/vxlGeometry/VxlGeometryPool";
import * as __dep39 from "./engine/gfx/geometry/VxlGeometryCache";
import * as __dep40 from "./engine/gfx/RendererError";
import * as __dep41 from "./gui/replay/ReplayStorageFileSystem";
import * as __dep42 from "./gui/replay/ReplayStorageMemStorage";
import * as __dep43 from "./network/gamestate/Replay";
import * as __dep44 from "./data/vfs/StorageQuotaError";
import * as __dep45 from "./gui/CanvasMetrics";
import * as __dep46 from "./data/vfs/IOError";
import * as __dep47 from "./util/disposable/CompositeDisposable";
import * as __dep48 from "./gui/component/ToastApi";
import * as __dep49 from "./network/WolService";
import * as __dep50 from "./gui/screen/mainMenu/main/HomeScreen";
import * as __dep51 from "./gui/screen/mainMenu/lobby/SkirmishScreen";
import * as __dep52 from "./gui/screen/mainMenu/login/LoginScreen";
import * as __dep53 from "./gui/screen/mainMenu/newAccount/NewAccountScreen";
import * as __dep54 from "./gui/screen/mainMenu/customGame/CustomGameScreen";
import * as __dep55 from "./gui/screen/mainMenu/lobby/LobbyScreen";
import * as __dep56 from "./gui/screen/mainMenu/mapSel/MapSelScreen";
import * as __dep57 from "./gui/screen/replay/ReplaySelScreen";
import * as __dep58 from "./gui/screen/mainMenu/score/ScoreScreen";
import { loadYuriSovietScoreArt } from "./gui/screen/mainMenu/score/SovietScoreArt";
import * as __dep59 from "./gui/screen/mainMenu/infoAndCredits/InfoAndCreditsScreen";
import * as __dep60 from "./gui/screen/mainMenu/credits/CreditsScreen";
import * as __dep61 from "./gui/screen/options/OptionsScreen";
import * as __dep62 from "./gui/screen/options/SoundOptsScreen";
import * as __dep63 from "./gui/screen/options/KeyboardScreen";
import * as __dep64 from "./gui/screen/options/StorageScreen";
import * as __dep65 from "./gui/screen/mainMenu/patchNotes/PatchNotesScreen";
import * as __dep66 from "./gui/screen/game/gameMenu/GameMenuHomeScreen";
import * as __dep67 from "./gui/screen/game/gameMenu/DiploScreen";
import * as __dep68 from "./gui/screen/game/gameMenu/ConnectionInfoScreen";
import * as __dep69 from "./gui/screen/game/gameMenu/QuitConfirmScreen";
import * as __dep70 from "./gui/screen/game/loadingScreen/LoadingScreenApiFactory";
import * as __dep71 from "./gui/screen/game/MapFileLoader";
import * as __dep72 from "./gui/screen/mainMenu/modSel/ModSelScreen";
import * as __dep73 from "./gui/screen/mainMenu/modSel/ModManager";
import * as __dep74 from "./gui/screen/mainMenu/quickGame/QuickGameScreen";
import * as __dep75 from "./network/ladder/WLadderService";
import * as __dep76 from "./gui/screen/mainMenu/ladder/LadderScreen";
import * as __dep77 from "./network/WolConfig";
import * as __dep78 from "./gui/screen/mainMenu/ladderRules/LadderRulesScreen";
import { MultiSourceResourceLoader } from "./engine/MultiSourceResourceLoader";
import * as __dep79 from "./ClientApi";
import * as __dep80 from "./network/WGameResService";
import * as __dep81 from "./network/MapTransferService";
import * as __dep82 from "./util/string";
import * as __dep83 from "./RouteHelper";
import * as __dep84 from "./worker/workerHost";
import * as __dep85 from "./engine/sound/RemoteMusicProvider";
import { isUltraLowResourceMode } from "./util/UltraLowResourceMode";
import { BasicErrorBoxApi } from "./gui/component/BasicErrorBoxApi";
import { formatErrorReport } from "./util/ErrorReport";
import { GeometryCacheRepairUi, resolveLegacyGeometryModelQuality } from "./gui/GeometryCacheRepairUi";
import {
  markReturnToCurrentClient,
  returnToCurrentClient,
  shouldReturnToCurrentClient,
} from "./pwa/oldClientScope";
import {
  resolveOldClientVersion,
  type OldClientVersionManifest,
} from "./gui/replay/OldClientVersionResolver";
import { CampaignScreen } from "./gui/screen/mainMenu/campaign/CampaignScreen";
import { CampaignReturnScreen, SinglePlayerScreen } from "./gui/screen/mainMenu/main/SinglePlayerScreen";
import { MainMenuRoute } from "./gui/screen/mainMenu/MainMenuRoute";
import { goToCampaignEntry, readCampaignEntry } from "./game/campaign/CampaignEntry";
import type { CampaignEdition } from "./game/campaign/CampaignMission";
import { CampaignResourceManager } from "./engine/campaignRes/CampaignResourceManager";
import { setCampaignAssetResolver } from "./game/campaign/CampaignAssetResolver";
import type { Config } from "./Config";
import type { Strings } from "./data/Strings";
import type { CdnResourceLoader } from "./engine/gameRes/CdnResourceLoader";
import type { GameResConfig } from "./engine/gameRes/GameResConfig";
import type { ServerRegions } from "./network/ServerRegions";
import type { ServerRegion } from "./network/ServerRegions";
import type { WolGameStart } from "./network/WolConnection";
import type { WolGameReport } from "./network/WolGameReport";
import type { Sentry } from "./util/Sentry";
import type { BoxedVar } from "./util/BoxedVar";
type GuiLocalPrefs = InstanceType<typeof import("./LocalPrefs").LocalPrefs>;
type GuiConsoleVars = InstanceType<typeof import("./ConsoleVars").ConsoleVars>;
type GuiFullScreen = InstanceType<typeof import("./gui/FullScreen").FullScreen>;
type GuiGeneralOptions = InstanceType<
  typeof import("./gui/screen/options/GeneralOptions").GeneralOptions
>;
type GuiInitialRoute = import("./gui/screen/ScreenParamsMap").RootReplayRouteOptions;
type GuiStoredGameParams = Omit<
  import("./gui/screen/ScreenParamsMap").RootGameScreenParams,
  "returnTo"
> & { compatibilityHash?: number };
type GuiRootController = InstanceType<
  typeof import("./gui/screen/RootController").RootController
>;
type GuiMusic = InstanceType<typeof import("./engine/sound/Music").Music>;
type GuiMusicFileProvider = GuiMusic["audioFiles"];
type GuiReplayManager = InstanceType<
  typeof import("./gui/ReplayManager").ReplayManager
>;
type GuiSound = InstanceType<typeof import("./engine/sound/Sound").Sound>;
type GuiStorageDirectory = Awaited<
  ReturnType<typeof import("./engine/Engine").Engine.getModDir>
>;
type GuiReplay = InstanceType<typeof import("./network/gamestate/Replay").Replay>;

export interface GuiCampaignSession {
  edition: CampaignEdition;
  entry?: 'ra2' | 'single-player' | 'yuri';
  strict?: boolean;
  switchTo(entry: 'ra2' | 'single-player', error?: unknown): void;
}

let __export_Gui;
var p: typeof __dep0,
  G: typeof __dep1,
  V: typeof __dep2,
  W: typeof __dep3,
  o: typeof __dep4,
  z: typeof __dep5,
  K: typeof __dep6,
  q: typeof __dep7,
  $: typeof __dep8,
  Q: typeof __dep9,
  Y: typeof __dep10,
  Z: typeof __dep11,
  X: typeof __dep12,
  J: typeof __dep13,
  ee: typeof __dep14,
  te: typeof __dep15,
  ie: typeof __dep16,
  re: typeof __dep17,
  se: typeof __dep18,
  l: typeof __dep19,
  ae: typeof __dep20,
  c: typeof __dep21,
  ne: typeof __dep22,
  oe: typeof __dep23,
  h: typeof __dep24,
  u: typeof __dep25,
  d: typeof __dep26,
  g: typeof __dep27,
  m: typeof __dep28,
  le: typeof __dep29,
  ce: typeof __dep30,
  he: typeof __dep31,
  ue: typeof __dep32,
  de: typeof __dep33,
  f: typeof __dep34,
  y: typeof __dep35,
  ge: typeof __dep36,
  pe: typeof __dep37,
  me: typeof __dep38,
  fe: typeof __dep39,
  ye: typeof __dep40,
  Te: typeof __dep41,
  ve: typeof __dep42,
  T: typeof __dep43,
  be: typeof __dep44,
  Se: typeof __dep45,
  we: typeof __dep46,
  v: typeof __dep47,
  Ee: typeof __dep48,
  Ce: typeof __dep49,
  xe: typeof __dep50,
  Oe: typeof __dep51,
  Ae: typeof __dep52,
  Me: typeof __dep53,
  Re: typeof __dep54,
  Pe: typeof __dep55,
  Ie: typeof __dep56,
  ke: typeof __dep57,
  Be: typeof __dep58,
  Ne: typeof __dep59,
  je: typeof __dep60,
  Le: typeof __dep61,
  De: typeof __dep62,
  Fe: typeof __dep63,
  _e: typeof __dep64,
  Ue: typeof __dep65,
  He: typeof __dep66,
  Ge: typeof __dep67,
  Ve: typeof __dep68,
  We: typeof __dep69,
  ze: typeof __dep70,
  Ke: typeof __dep71,
  qe: typeof __dep72,
  $e: typeof __dep73,
  Qe: typeof __dep74,
  Ye: typeof __dep75,
  Ze: typeof __dep76,
  Xe: typeof __dep77,
  Je: typeof __dep78,
  et: typeof __dep79,
  tt: typeof __dep80,
  it: typeof __dep81,
  b: typeof __dep82,
  S: typeof __dep83,
  rt: typeof __dep84,
  nt: typeof __dep85,
  i;
(function (e) {
  p = e;
})(__dep0);
(function (e) {
  G = e;
})(__dep1);
(function (e) {
  V = e;
})(__dep2);
(function (e) {
  W = e;
})(__dep3);
(function (e) {
  o = e;
})(__dep4);
(function (e) {
  z = e;
})(__dep5);
(function (e) {
  K = e;
})(__dep6);
(function (e) {
  q = e;
})(__dep7);
(function (e) {
  $ = e;
})(__dep8);
(function (e) {
  Q = e;
})(__dep9);
(function (e) {
  Y = e;
})(__dep10);
(function (e) {
  Z = e;
})(__dep11);
(function (e) {
  X = e;
})(__dep12);
(function (e) {
  J = e;
})(__dep13);
(function (e) {
  ee = e;
})(__dep14);
(function (e) {
  te = e;
})(__dep15);
(function (e) {
  ie = e;
})(__dep16);
(function (e) {
  re = e;
})(__dep17);
(function (e) {
  se = e;
})(__dep18);
(function (e) {
  l = e;
})(__dep19);
(function (e) {
  ae = e;
})(__dep20);
(function (e) {
  c = e;
})(__dep21);
(function (e) {
  ne = e;
})(__dep22);
(function (e) {
  oe = e;
})(__dep23);
(function (e) {
  h = e;
})(__dep24);
(function (e) {
  u = e;
})(__dep25);
(function (e) {
  d = e;
})(__dep26);
(function (e) {
  g = e;
})(__dep27);
(function (e) {
  m = e;
})(__dep28);
(function (e) {
  le = e;
})(__dep29);
(function (e) {
  ce = e;
})(__dep30);
(function (e) {
  he = e;
})(__dep31);
(function (e) {
  ue = e;
})(__dep32);
(function (e) {
  de = e;
})(__dep33);
(function (e) {
  f = e;
})(__dep34);
(function (e) {
  y = e;
})(__dep35);
(function (e) {
  ge = e;
})(__dep36);
(function (e) {
  pe = e;
})(__dep37);
(function (e) {
  me = e;
})(__dep38);
(function (e) {
  fe = e;
})(__dep39);
(function (e) {
  ye = e;
})(__dep40);
(function (e) {
  Te = e;
})(__dep41);
(function (e) {
  ve = e;
})(__dep42);
(function (e) {
  T = e;
})(__dep43);
(function (e) {
  be = e;
})(__dep44);
(function (e) {
  Se = e;
})(__dep45);
(function (e) {
  we = e;
})(__dep46);
(function (e) {
  v = e;
})(__dep47);
(function (e) {
  Ee = e;
})(__dep48);
(function (e) {
  Ce = e;
})(__dep49);
(function (e) {
  xe = e;
})(__dep50);
(function (e) {
  Oe = e;
})(__dep51);
(function (e) {
  Ae = e;
})(__dep52);
(function (e) {
  Me = e;
})(__dep53);
(function (e) {
  Re = e;
})(__dep54);
(function (e) {
  Pe = e;
})(__dep55);
(function (e) {
  Ie = e;
})(__dep56);
(function (e) {
  ke = e;
})(__dep57);
(function (e) {
  Be = e;
})(__dep58);
(function (e) {
  Ne = e;
})(__dep59);
(function (e) {
  je = e;
})(__dep60);
(function (e) {
  Le = e;
})(__dep61);
(function (e) {
  De = e;
})(__dep62);
(function (e) {
  Fe = e;
})(__dep63);
(function (e) {
  _e = e;
})(__dep64);
(function (e) {
  Ue = e;
})(__dep65);
(function (e) {
  He = e;
})(__dep66);
(function (e) {
  Ge = e;
})(__dep67);
(function (e) {
  Ve = e;
})(__dep68);
(function (e) {
  We = e;
})(__dep69);
(function (e) {
  ze = e;
})(__dep70);
(function (e) {
  Ke = e;
})(__dep71);
(function (e) {
  qe = e;
})(__dep72);
(function (e) {
  $e = e;
})(__dep73);
(function (e) {
  Qe = e;
})(__dep74);
(function (e) {
  Ye = e;
})(__dep75);
(function (e) {
  Ze = e;
})(__dep76);
(function (e) {
  Xe = e;
})(__dep77);
(function (e) {
  Je = e;
})(__dep78);
(function (e) {
  et = e;
})(__dep79);
(function (e) {
  tt = e;
})(__dep80);
(function (e) {
  it = e;
})(__dep81);
(function (e) {
  b = e;
})(__dep82);
(function (e) {
  S = e;
})(__dep83);
(function (e) {
  rt = e;
})(__dep84);
(function (e) {
  nt = e;
})(__dep85);
__export_Gui = i = class {
  declare appVersion: string;
  declare appLocale: string;
  declare engineVersion: string;
  declare engineModHash: number;
  declare gpuTier: { isMobile: boolean; tier: number } | undefined;
  declare config: Config;
  declare gameResConfig: GameResConfig;
  declare appResPath: string;
  declare localPrefs: GuiLocalPrefs;
  declare generalOptions: GuiGeneralOptions;
  declare rootEl: HTMLElement;
  declare viewport: BoxedVar<ScreenRect>;
  declare fullScreen: GuiFullScreen;
  declare strings: Strings;
  declare cdnResourceLoader: CdnResourceLoader;
  declare serverRegions: ServerRegions;
  declare runtimeVars: GuiConsoleVars;
  declare sentry: Sentry | undefined;
  private readonly selectedCacheStorage: SelectedCacheStorage | undefined;
  private geometryCacheSession?: GeometryCacheStorageSession;
  private geometryCachePool?: InstanceType<typeof me.VxlGeometryPool>;
  private campaignResources?: CampaignResourceManager;
  private destroyPromise?: Promise<void>;
  declare disposables: InstanceType<typeof __dep47.CompositeDisposable>;
  declare handleFullScreenChange: (enabled: boolean) => void;
  declare handleViewportChange: (viewport: ScreenRect) => void;
  declare renderer: InstanceType<typeof __dep4.Renderer> | undefined;
  declare uiScene: InstanceType<typeof __dep3.UiScene> | undefined;
  declare canvasMetrics: InstanceType<typeof __dep45.CanvasMetrics> | undefined;
  declare pointer: InstanceType<typeof __dep23.Pointer> | undefined;
  declare jsxRenderer: InstanceType<typeof __dep22.JsxRenderer> | undefined;
  declare toastApi: InstanceType<typeof __dep48.ToastApi> | undefined;
  declare messageBoxApi: InstanceType<typeof __dep12.MessageBoxApi> | undefined;
  declare rootController:
    InstanceType<typeof __dep6.RootController> | undefined;
  constructor(
    e: string,
    t: string,
    i: string,
    r: number,
    s: { isMobile: boolean; tier: number } | undefined,
    a: Config,
    n: GameResConfig,
    o: string,
    l: GuiLocalPrefs,
    c: GuiGeneralOptions,
    h: HTMLElement,
    u: BoxedVar<ScreenRect>,
    d: GuiFullScreen,
    g: Strings,
    p: CdnResourceLoader,
    m: ServerRegions,
    f: GuiConsoleVars,
    y: Sentry | undefined,
    selectedCacheStorage?: SelectedCacheStorage,
    private readonly campaignSession?: GuiCampaignSession,
  ) {
    this.selectedCacheStorage = selectedCacheStorage;
    ((this.appVersion = e),
      (this.appLocale = t),
      (this.engineVersion = i),
      (this.engineModHash = r),
      (this.gpuTier = s),
      (this.config = a),
      (this.gameResConfig = n),
      (this.appResPath = o),
      (this.localPrefs = l),
      (this.generalOptions = c),
      configureMemoryCompressionRuntime(() => c.memoryCompression.value),
      configureCompactPathfindingRuntime(() => c.compactPathfinding.value),
      (this.rootEl = h),
      (this.viewport = u),
      (this.fullScreen = d),
      (this.strings = g),
      (this.cdnResourceLoader = p),
      (this.serverRegions = m),
      (this.runtimeVars = f),
      (this.sentry = y),
      (this.disposables = new v.CompositeDisposable()),
      (this.handleFullScreenChange = (e) => {
        e && this.pointer?.getUserLockMode() && this.pointer.lock();
      }),
      (this.handleViewportChange = (e) => {
        var t;
        (this.renderer?.setViewportSize(e.width, e.height),
          this.uiScene &&
            ((t = W.UiScene.createCamera(this.viewport.value)),
            this.uiScene.setCamera(t),
            this.uiScene.setViewport(this.viewport.value),
            this.jsxRenderer?.setCamera(t),
            this.messageBoxApi?.updateViewport(this.viewport.value),
            this.rootController?.rerenderCurrentScreen(),
            this.canvasMetrics?.notifyViewportChange()));
      }));
  }
  getRootController() {
    if (!this.rootController)
      throw new Error("Root controller is not initialized");
    return this.rootController;
  }
  async init(e?: GuiInitialRoute) {
    getRuntimeDiagnostic()?.setPhase('初始化图形环境');
    let t = this.strings,
      i,
      r;
    try {
      ({ renderer: i, uiAnimationLoop: r } = this.initRenderer(
        this.rootEl,
        this.viewport.value,
        this.config.devMode,
      ));
    } catch (e) {
      if (this.campaignSession?.strict) throw e;
      if (e instanceof ye.RendererError)
        return (
          console.error(e.cause),
          void await new BasicErrorBoxApi(this.viewport, t, this.rootEl).showError(e, t.get("TS:RendererInitError"))
        );
      throw e;
    }
    ((this.renderer = i),
      this.viewport.onChange.subscribe(this.handleViewportChange),
      this.disposables.add(() =>
        this.viewport.onChange.unsubscribe(this.handleViewportChange),
      ),
      this.fullScreen.onChange.subscribe(this.handleFullScreenChange),
      this.disposables.add(() =>
        this.fullScreen.onChange.unsubscribe(this.handleFullScreenChange),
      ));
    const gameResConfig = this.gameResConfig;
    let a = (this.uiScene = W.UiScene.factory(this.viewport.value)),
      n = (this.canvasMetrics = new Se.CanvasMetrics(i.getCanvas(), window, i));
    (n.init(), this.disposables.add(n));
    let o = (this.pointer = oe.Pointer.factory(
      G.Engine.getImages().get(
        G.Engine.getActiveEngine() === V.EngineType.YurisRevenge
          ? "mouse.sha"
          : "mouse.shp",
      )!,
      G.Engine.getPalettes().get("mousepal.pal")!,
      i,
      document,
      n,
      this.generalOptions.mouseAcceleration,
    ));
    (o.init(), this.disposables.add(o), a.add(o.getSprite()));
    var l = (this.jsxRenderer = new ne.JsxRenderer(
      G.Engine.getImages(),
      G.Engine.getPalettes(),
      a.getCamera(),
      o.pointerEvents,
    ));
    ((this.toastApi = new Ee.ToastApi(this.viewport, a, l)),
      this.disposables.add(this.toastApi),
      (this.messageBoxApi = new X.MessageBoxApi(this.viewport.value, a, l)));
    const c = new se.ErrorHandler(this.messageBoxApi, t, () => ({
        clientVersion: this.engineVersion,
        memoryCompression: this.generalOptions.memoryCompression.value,
        compactPathfinding: this.generalOptions.compactPathfinding.value,
        ultraLowResources: isUltraLowResourceMode(this.generalOptions),
      }), (error, options) => this.sentry?.reportRuntimeException(error, options)),
      h = new te.Parser(),
      u = new ie.Serializer();
    let d = (this.rootController = new K.RootController(this.serverRegions));
    const g = G.Engine.getMpModes();
    const keyBindsFileName = G.Engine.getFileNameVariant("keyboard.ini");
    let m = new ce.KeyBinds(
      G.Engine.rfs?.getRootDirectory(),
      keyBindsFileName,
      G.Engine.getIni(keyBindsFileName),
    );
    await m.load();
    const replayDir = await G.Engine.getReplayDir().catch((e) => {
      (console.error("Couldn't get replay directory", [e]),
        e instanceof be.StorageQuotaError ||
          e instanceof we.IOError ||
          e instanceof de.FileNotFoundError ||
          this.sentry?.captureException(
            new Error(`Couldn't get replay directory (${e.name})`, {
              cause: e,
            }),
          ));
    });
    const replayStorage = replayDir
      ? new Te.ReplayStorageFileSystem(replayDir, this.sentry)
      : new ve.ReplayStorageMemStorage();
    const T = new he.ReplayManager(replayStorage);
    let v = this.generalOptions;
    var transportReporter: (info: {
      service: "wol" | "gserv";
      kind: "websocket" | "webtransport";
      url: string;
    }) => void = ({ service, kind, url }) => {
      this.sentry?.setTransport(service, kind, url);
    };
    const mapResourceLoader = new MultiSourceResourceLoader(
        this.config.mapsBaseUrls,
        this.config.mapsFileAliases,
        this.config.mapsPreferPrimary,
      ),
      appResourceLoader = new re.ResourceLoader(this.appResPath),
      modResourceLoader = new MultiSourceResourceLoader(
        this.config.modsBaseUrls,
      ),
      C = ae.AppLogger.get("wol"),
      wolConfig = Xe.WolConfig.factory(Xe.ClientType.Cdral2),
      wolConnection = J.WolConnection.factory(C, transportReporter);
    const wolService = new Ce.WolService(
      wolConfig,
      wolConnection,
      this.appVersion,
      this.appLocale,
    );
    wolService.init();
    this.disposables.add(() => {
      try { wolService.closeWolConnection(); }
      finally { wolService.dispose(); }
    });
    const ladderService = new Ye.WLadderService(wolConfig),
      gameResService = new tt.WGameResService(wolService, wolConfig),
      mapTransferService = new it.MapTransferService(wolService),
      gservLogger = ae.AppLogger.get("gserv"),
      gservConnection = ee.GservConnection.factory(
        gservLogger,
        transportReporter,
      ),
      mapList = G.Engine.getMapList()!;
    this.disposables.add(() => gservConnection.close());
    const modDir = await G.Engine.getModDir().catch((e): undefined => {
      (console.error("Couldn't get mods directory", [e]),
        e instanceof be.StorageQuotaError ||
          e instanceof we.IOError ||
          e instanceof de.FileNotFoundError ||
          this.sentry?.captureException(
            new Error(`Couldn't get mods directory (${e.name})`, {
              cause: e,
            }),
          ));
    });
    let j = modDir
      ? new $e.ModManager(window.location, modDir)
      : void 0;
    // Browser E2E fixture installer. Production users cannot reach this path:
    // it is created only for the explicit campaignE2eModSeed query. The
    // resulting files still go through the normal persistent Mod directory and
    // the next navigation loads them through GameRes.loadMod.
    if (modDir && new URLSearchParams(globalThis.location?.search ?? "").has("campaignE2eModSeed")) {
      const target = globalThis as typeof globalThis & {
        __ra2webModE2e?: {
          installFromManifest(url: string): Promise<{ id: string; entries: number; bytes: number }>;
          installGameFromManifest(url: string): Promise<{ entries: number; bytes: number }>;
          getFixtureState(): Promise<{ gameReady: boolean; modEntries: number }>;
        };
      };
      target.__ra2webModE2e = {
        getFixtureState: async () => {
          const root = G.Engine.rfs?.getRootDirectory();
          const rootEntries = new Set((await root?.listEntries() ?? []).map((name) => name.toLowerCase()));
          const modEntries = await modDir.containsEntry("athse")
            ? (await (await modDir.getDirectory("athse")).listEntries()).length
            : 0;
          return {
            gameReady: ["ra2.mix", "language.mix", "multi.mix"].every((name) => rootEntries.has(name)),
            modEntries,
          };
        },
        installGameFromManifest: async (url: string) => {
          const root = G.Engine.rfs?.getRootDirectory();
          if (!root) throw new Error("E2E game resource directory is not available");
          const manifestResponse = await fetch(url, { cache: "no-store" });
          if (!manifestResponse.ok) throw new Error(`Unable to load E2E game manifest (${manifestResponse.status})`);
          const manifest = await manifestResponse.json() as { entries?: unknown };
          const entries = Array.isArray(manifest.entries) ? manifest.entries.map(String) : [];
          if (entries.length !== 3 || entries.some((name) =>
            !["ra2.mix", "language.mix", "multi.mix"].includes(name.toLowerCase()))) {
            throw new Error("Invalid E2E game manifest");
          }
          let bytes = 0;
          for (const name of entries) {
            const response = await fetch(`/__ra2web_e2e_game/files/${encodeURIComponent(name)}`, { cache: "no-store" });
            if (!response.ok) throw new Error(`Unable to load E2E game file ${name} (${response.status})`);
            const file = new File([await response.arrayBuffer()], name);
            bytes += file.size;
            // GameRes.lookForGameFiles compares the canonical lowercase RA2
            // archive names before its case-insensitive RFS wrapper is built.
            await root.writeFile(file, name.toLowerCase());
          }
          return { entries: entries.length, bytes };
        },
        installFromManifest: async (url: string) => {
          const manifestResponse = await fetch(url, { cache: "no-store" });
          if (!manifestResponse.ok) throw new Error(`Unable to load E2E Mod manifest (${manifestResponse.status})`);
          const manifest = await manifestResponse.json() as { id?: unknown; entries?: unknown };
          const id = String(manifest.id ?? "");
          const entries = Array.isArray(manifest.entries)
            ? manifest.entries.map(String)
            : [];
          if (!/^[a-z0-9-_]+$/i.test(id) || !entries.length || entries.some((name) =>
            !/^[a-z0-9][a-z0-9._-]*$/i.test(name))) {
            throw new Error("Invalid E2E Mod manifest");
          }
          const directory = await modDir.getOrCreateDirectory(id);
          let bytes = 0;
          for (const name of entries) {
            const response = await fetch(`/__ra2web_e2e_mod/files/${encodeURIComponent(name)}`, { cache: "no-store" });
            if (!response.ok) throw new Error(`Unable to load E2E Mod file ${name} (${response.status})`);
            const file = new File([await response.arrayBuffer()], name);
            bytes += file.size;
            await directory.writeFile(file);
          }
          return { id, entries: entries.length, bytes };
        },
      };
      this.disposables.add(() => {
        if (target.__ra2webModE2e) delete target.__ra2webModE2e;
      });
    }
    const activeMod = G.Engine.getActiveMod(),
      modMeta = activeMod ? await j?.loadModMeta(activeMod) : void 0,
      mapDir = await G.Engine.getMapDir().catch((e): undefined => {
        console.error("Couldn't get map dir", [e]);
      }),
      rulesLogger = ae.AppLogger.get("ini");
    let D;
    try {
      D = new z.Rules(G.Engine.getRules(), rulesLogger);
    } catch (e) {
      if (this.campaignSession?.strict) throw e;
      if (activeMod && j)
        return (
          console.error(e),
          i.addScene(a),
          (this.uiScene = a),
          this.rootEl.appendChild(a.getHtmlContainer()!.getElement()!),
          await this.messageBoxApi.alert(
            t.get("TS:ModLoadError"),
            t.get("GUI:Ok"),
            e,
          ),
          void j.loadMod(void 0)
        );
      throw e;
    }
    if (!G.Engine.vfs) throw new Error("VFS is not initialized");
    const isYuriCampaign = G.Engine.getActiveEngine() === V.EngineType.YurisRevenge;
    const originalCampaign = this.campaignSession
      ? this.campaignSession.edition === 'ra2'
      : !isYuriCampaign && readCampaignEntry(window.location) === 'ra2';
    const switchCampaign = (entry: 'ra2' | 'single-player', error?: unknown): void => {
      if (this.campaignSession) this.campaignSession.switchTo(entry, error);
      else goToCampaignEntry(entry);
    };
    const leaveOriginalCampaign = originalCampaign
      ? (error?: unknown) => switchCampaign('single-player', error)
      : undefined;
    const editionCacheRoot = G.Engine.rfs?.getRootDirectory();
    const editionCacheName = G.Engine.rfsSettings.cacheDir;
    const getEditionCacheDir = async () => await editionCacheRoot?.getOrCreateDirectory(editionCacheName, true);
    // The stock website lobby defaults to speed 6. INI dialog speeds are
    // inverted, and both room hosts use these defaults only without saved options.
    if (isYuriCampaign && !activeMod) D.mpDialogSettings.gameSpeed = 0;
    const activeModDirectory =
        activeMod && modDir
          ? await modDir.getDirectory(activeMod).catch((error) => {
              console.warn(`Unable to open active Mod directory "${activeMod}" for campaign overrides`, error);
              return undefined;
            })
          : undefined,
      campaignResources = (this.campaignResources = new CampaignResourceManager(this.config.campaignBaseUrls, {
        preferPrimary: this.config.campaignPreferPrimary,
        getCacheDir: getEditionCacheDir,
        vfs: G.Engine.vfs,
        activeMod,
        activeModDirectory,
        preserveOriginalTypeCatalog: originalCampaign,
      })),
      E = new Ke.MapFileLoader(mapResourceLoader, G.Engine.vfs, appResourceLoader, campaignResources);
    const { mixer: b, sound, music } = await this.initSound(D);
    var reportSelectedRegion = (e: ServerRegion | undefined) => {
        this.sentry?.setSelectedRegion(e);
      },
      reportCurrentUser = ({ user: e }: { user?: string }) => {
        (this.sentry?.setUserName(e), reportLobbyContext());
      },
      reportLobbyContext = () => {
        this.sentry?.setLobbyContext({
          channelName: wolConnection.getCurrentGameChannel?.(),
          channels: wolConnection.getCurrentChannels?.(),
        });
      },
      reportGameReport = (e: WolGameReport) => {
        let t = wolConnection.getCurrentUser?.(),
          i = t ? e.players.find((e) => e.name === t) : void 0,
          r =
            0 === i?.resultType
              ? "win"
              : 1 === i?.resultType
                ? "loss"
                : 2 === i?.resultType
                  ? "draw"
                  : "<none>";
        (this.sentry?.setTags({
          lastGameReportId: e.gameId,
          lastGameResult: r,
        }),
          this.sentry?.setExtras({
            lastGameReportId: e.gameId,
            lastGameReportDurationSeconds: e.duration,
            lastGameReportPlayers: e.players.map((e) => ({
              name: e.name,
              result: e.resultType,
              points: e.points,
            })),
            lastGameResult: "<none>" === r ? null : r,
            lastGameResultPoints: i?.points?.value ?? null,
            lastGameResultPointGain: i?.points?.gain ?? null,
          }));
      },
      reportGameStart = (e: WolGameStart) => {
        this.sentry?.setGameContext({
          gameId: e.gameId,
          gameTimestamp: e.timestamp,
          gameChannel: wolConnection.getCurrentGameChannel?.(),
          playerName: wolConnection.getCurrentUser?.(),
        });
      },
      reportRootScreen = (e: number | undefined) => {
        (this.sentry?.setActiveScreen(
          void 0 !== e ? "Root:" + Z.ScreenType[e] : "Root:<none>",
          "root",
        ),
          e !== Z.ScreenType.Game && this.sentry?.setGameContext({}));
      };
    (this.serverRegions.onSelectedRegionChange.subscribe(reportSelectedRegion),
      this.disposables.add(() =>
        this.serverRegions.onSelectedRegionChange.unsubscribe(
          reportSelectedRegion,
        ),
      ),
      wolService.onLoginStateChange.subscribe(reportCurrentUser),
      this.disposables.add(() =>
        wolService.onLoginStateChange.unsubscribe(reportCurrentUser),
      ),
      wolConnection.onJoinChannel.subscribe(reportLobbyContext),
      this.disposables.add(() =>
        wolConnection.onJoinChannel.unsubscribe(reportLobbyContext),
      ),
      wolConnection.onLeaveChannel.subscribe(reportLobbyContext),
      this.disposables.add(() =>
        wolConnection.onLeaveChannel.unsubscribe(reportLobbyContext),
      ),
      wolConnection.onGameStart.subscribe(reportGameStart),
      this.disposables.add(() =>
        wolConnection.onGameStart.unsubscribe(reportGameStart),
      ),
      wolConnection.onGameReport.subscribe(reportGameReport),
      this.disposables.add(() =>
        wolConnection.onGameReport.unsubscribe(reportGameReport),
      ),
      d.onScreenChange.subscribe(reportRootScreen),
      this.disposables.add(() =>
        d.onScreenChange.unsubscribe(reportRootScreen),
      ),
      this.serverRegions.selectedRegion &&
        reportSelectedRegion(this.serverRegions.selectedRegion),
      this.sentry?.setGameContext({}),
      reportLobbyContext(),
      reportCurrentUser({
        user: wolService.getConnection().getCurrentUser?.(),
      }));
    const mainMenuScreens = new Map()
      .set(
        Y.ScreenType.Home,
        leaveOriginalCampaign ? new CampaignReturnScreen(leaveOriginalCampaign) : new xe.HomeScreen(
          t,
          this.fullScreen,
          this.appVersion,
          !(!G.Engine.rfs || !modDir),
          !G.Engine.getActiveMod() && this.config.quickMatchEnabled,
        ),
      )
      .set(Y.ScreenType.SinglePlayer, new SinglePlayerScreen(t, isYuriCampaign, isYuriCampaign && this.config.ra2CampaignAvailable
        ? () => switchCampaign('ra2')
        : undefined))
      .set(
        Y.ScreenType.Campaign,
        new CampaignScreen(d, t, l, E, c, campaignResources, isYuriCampaign ? 'yuri' : 'ra2', leaveOriginalCampaign,
          this.campaignSession && (() => this.toastApi?.push(t.get('GUI:CampaignResourceError')))),
      )
      .set(
        Y.ScreenType.Skirmish,
        new Oe.SkirmishScreen(
          d,
          c,
          this.messageBoxApi,
          t,
          D,
          l,
          E,
          mapList,
          g,
          this.localPrefs,
        ),
      )
      .set(
        Y.ScreenType.Login,
        new Ae.LoginScreen(
          wolService,
          ladderService,
          gameResService,
          mapTransferService,
          t,
          l,
          this.messageBoxApi,
          this.serverRegions,
          this.config.serversUrl,
          this.config.breakingNewsUrl,
          C,
          c,
          this.localPrefs,
          d,
          this.config.devMode,
        ),
      )
      .set(
        Y.ScreenType.NewAccount,
        new Me.NewAccountScreen(
          this.appLocale,
          t,
          l,
          this.messageBoxApi,
          this.serverRegions,
          c,
          this.localPrefs,
        ),
      )
      .set(
        Y.ScreenType.QuickGame,
        new Qe.QuickGameScreen(
          this.config.unrankedQueueEnabled,
          this.engineVersion,
          getMultiplayerCompatibilityHash(this.engineModHash),
          this.appLocale,
          D,
          wolService,
          wolConnection,
          ladderService,
          this.serverRegions,
          d,
          this.messageBoxApi,
          a,
          l,
          t,
          this.localPrefs,
          sound,
          c,
        ),
      )
      .set(
        Y.ScreenType.Ladder,
        new Ze.LadderScreen(
          ladderService,
          l,
          c,
          this.messageBoxApi,
          this.serverRegions,
          t,
          this.appLocale,
        ),
      )
      .set(
        Y.ScreenType.CustomGame,
        new Re.CustomGameScreen(
          getMultiplayerCompatibilityHash(this.engineModHash),
          t,
          wolConnection,
          wolService,
          ladderService,
          l,
          sound,
          this.serverRegions,
          mapList,
          c,
        ),
      )
      .set(
        Y.ScreenType.Lobby,
        new Pe.LobbyScreen(
          this.config.botsEnabled,
          getMultiplayerCompatibilityHash(this.engineModHash),
          modMeta,
          d,
          c,
          this.messageBoxApi,
          t,
          a,
          wolConnection,
          wolService,
          ladderService,
          mapTransferService,
          gservConnection,
          D,
          h,
          u,
          l,
          E,
          mapList,
          g,
          sound,
          this.localPrefs,
        ),
      )
      .set(
        Y.ScreenType.MapSelection,
        new Ie.MapSelScreen(
          t,
          l,
          E,
          c,
          this.messageBoxApi,
          this.localPrefs,
          mapList,
          g,
          mapDir,
          this.sentry,
        ),
      )
      .set(
        Y.ScreenType.ReplaySelection,
        new ke.ReplaySelScreen(
          this.engineVersion,
          this.engineModHash,
          activeMod,
          this.config.oldClientsBaseUrl,
          d,
          t,
          l,
          c,
          this.messageBoxApi,
          T,
          a,
          D,
          this.sentry,
        ),
      )
      .set(
        Y.ScreenType.Score,
        new Be.ScoreScreen(
          t,
          l,
          this.messageBoxApi,
          this.localPrefs,
          this.config,
          wolService,
          G.Engine.getActiveEngine() === V.EngineType.YurisRevenge
            ? (imageName, paletteName) => loadYuriSovietScoreArt(G.Engine.vfs!, imageName, paletteName)
            : undefined,
        ),
      )
      .set(
        Y.ScreenType.InfoAndCredits,
        new Ne.InfoAndCreditsScreen(t, this.config, this.messageBoxApi),
      )
      .set(Y.ScreenType.Credits, new je.CreditsScreen(t, l))
      .set(
        Y.ScreenType.Options,
        new Le.OptionsScreen(
          t,
          l,
          v,
          this.localPrefs,
          this.fullScreen,
          !1,
          !!G.Engine.rfs,
        ),
      )
      .set(
        Y.ScreenType.OptionsSound,
        new De.SoundOptsScreen(t, l, b, void 0, this.localPrefs),
      )
      .set(Y.ScreenType.OptionsKeyboard, new Fe.KeyboardScreen(t, l, m))
      .set(
        Y.ScreenType.OptionsStorage,
        new _e.StorageScreen(t, l, this.messageBoxApi, G.Engine.rfs!),
      );
    (j &&
      mainMenuScreens.set(
        Y.ScreenType.ModSelection,
        new qe.ModSelScreen(
          d,
          t,
          l,
          c,
          this.messageBoxApi,
          j,
          G.Engine.getActiveMod(),
          this.config.modSdkUrl,
          modResourceLoader,
          this.sentry,
        ),
      ),
      this.config.patchNotesUrl &&
        mainMenuScreens.set(
          Y.ScreenType.PatchNotes,
          new Ue.PatchNotesScreen(t, l, this.config.patchNotesUrl),
        ),
      this.config.ladderRulesUrl &&
        mainMenuScreens.set(
          Y.ScreenType.LadderRules,
          new Je.LadderRulesScreen(t, l, this.config.ladderRulesUrl),
        ));
    const mainMenuVideoUrl = originalCampaign ? undefined : await this.getMainMenuVideoUrl(
      gameResConfig,
      modDir,
    );
    const mainMenuRootScreen = new q.MainMenuRootScreen(
      mainMenuScreens,
      a,
      gameResConfig,
      t,
      G.Engine.getImages(),
      l,
      mainMenuVideoUrl,
      this.cdnResourceLoader,
      sound,
      music,
      this.sentry,
      v,
      undefined,
      isYuriCampaign || originalCampaign ? [] : undefined,
      originalCampaign ? new MainMenuRoute(Y.ScreenType.Campaign) : undefined,
    );
    let ultraLowResources = isUltraLowResourceMode(v);
    ultraLowResources &&
      console.info(
        "[resources] Ultra low resource mode enabled: VXL geometry cache is memory-only.",
      );
    // A Bili user agent on an ordinary site is not a Toy cache context.
    const committedToyGeometry = typeof window !== 'undefined' && /^\/toy(?:\/|$)/i.test(window.location.pathname);
    const toyByteGeometry = TOY_DIAGNOSTIC_BUILD && isToyDiagnosticBuild();
    const geometryRepairUi = committedToyGeometry ? new GeometryCacheRepairUi(this.messageBoxApi!) : undefined;
    const legacyGeometryQuality = committedToyGeometry
      ? resolveLegacyGeometryModelQuality(this.localPrefs, v.graphics.models.value)
      : undefined;
    let geometryByteStore: IndexedDbVxlGeometryStore | undefined;
    if (committedToyGeometry && !ultraLowResources) {
      this.geometryCacheSession = new GeometryCacheStorageSession(this.selectedCacheStorage, G.Engine.rfsSettings.cacheDir);
      if (toyByteGeometry) {
        const store = new IndexedDbVxlGeometryStore();
        geometryByteStore = store;
        this.geometryCacheSession.signal.addEventListener('abort', () => store.close(), { once: true });
      } else await this.geometryCacheSession.getDirectory();
    }
    const geometryRecovery = geometryByteStore && new ToyGeometryRecovery(
      (diagnostic, error) => this.sentry?.captureToyGeometryRecovery(diagnostic, error),
    );
    const vxlGeometryCache = new fe.VxlGeometryCache(
      ultraLowResources ? void 0 : committedToyGeometry ? this.geometryCacheSession!.getDirectory : getEditionCacheDir,
      G.Engine.getActiveMod(),
      {
        committed: committedToyGeometry, legacyModelQuality: legacyGeometryQuality, sessionSignal: this.geometryCacheSession?.signal,
        ...(geometryByteStore ? {
          byteStore: geometryByteStore,
          onCacheRecovery: (error, file, readPath) => geometryRecovery?.noteRequired(file, error, readPath),
        } : {}),
      },
    );
    let memoryVxlGeometryCache = vxlGeometryCache;
    let _ = new me.VxlGeometryPool(vxlGeometryCache, v.graphics.models.value,
      geometryRepairUi ? {
        workers: rt.workerHostApi,
        cacheRecovery: geometryRecovery,
        sessionSignal: this.geometryCacheSession?.signal,
        confirmLegacyRepair: (request, signal) => geometryRepairUi.confirm(request, signal),
        confirmCommittedRepair: (request, error, signal) => geometryRepairUi.confirm(request, signal,
          formatErrorReport(error, "模型缓存校验失败，可选择修复此模型缓存。", {
            clientVersion: this.engineVersion,
            memoryCompression: this.generalOptions.memoryCompression.value,
            compactPathfinding: this.generalOptions.compactPathfinding.value,
            ultraLowResources: isUltraLowResourceMode(this.generalOptions),
          })),
        onRepairProgress: (event) => geometryRepairUi.progress(event),
        onRepairFailure: ({ fileName, error }) => geometryRepairUi.showFailure(fileName,
          formatErrorReport(error, `模型 ${fileName} 的缓存修复未完成，请查看错误详情。`, {
            clientVersion: this.engineVersion,
            memoryCompression: this.generalOptions.memoryCompression.value,
            compactPathfinding: this.generalOptions.compactPathfinding.value,
            ultraLowResources: isUltraLowResourceMode(this.generalOptions),
          }), this.geometryCacheSession?.signal),
      } : undefined,
    );
    this.geometryCachePool = _;
    const updateModelQuality = (e: typeof v.graphics.models.value) => {
      (_.setModelQuality(e),
        _.clear(),
        !committedToyGeometry && _.clearStorage().catch((e) =>
          console.warn("Couldn't clear VXL geocache", [e]),
        ));
    };
    v.graphics.models.onChange.subscribe(updateModelQuality);
    this.disposables.add(() => v.graphics.models.onChange.unsubscribe(updateModelQuality));
    const gameStarted = new pe.BoxedVar(!1),
      gameState = new Map(),
      actionLogger = ae.AppLogger.get("action"),
      lockstepLogger = ae.AppLogger.get("lockstep"),
      gameLoader = new ge.GameLoader(
        rt.workerHostApi,
        this.cdnResourceLoader,
        appResourceLoader,
        D,
        g,
        sound,
        rulesLogger,
        actionLogger,
        gameStarted,
        gameResConfig,
        _,
        gameState,
        this.runtimeVars.debugBotIndex,
        v,
        campaignResources,
      ),
      gameEventTypes = new Set<string>();
    let U = new pe.BoxedVar(
      Boolean(
        Number(this.localPrefs.getItem(le.StorageKey.TauntsEnabled) ?? "1"),
      ),
    );
    const H = (e: boolean) => {
      this.localPrefs.setItem(le.StorageKey.TauntsEnabled, String(Number(e)));
    };
    (U.onChange.subscribe(H),
      this.disposables.add(() => U.onChange.unsubscribe(H)));
    const gameMenuScreens = new Map()
      .set(Q.ScreenType.Home, new He.GameMenuHomeScreen(t, this.fullScreen))
      .set(
        Q.ScreenType.Diplo,
        new Ge.DiploScreen(t, l, i, g, U, gameEventTypes),
      )
      .set(Q.ScreenType.ConnectionInfo, new Ve.ConnectionInfoScreen(t, l))
      .set(Q.ScreenType.QuitConfirm, new We.QuitConfirmScreen(t))
      .set(
        Q.ScreenType.Options,
        new Le.OptionsScreen(t, l, v, this.localPrefs, this.fullScreen, !0, !1),
      )
      .set(
        Q.ScreenType.OptionsSound,
        new De.SoundOptsScreen(t, l, b, music, this.localPrefs),
      )
      .set(Q.ScreenType.OptionsKeyboard, new Fe.KeyboardScreen(t, l, m));
    const loadingScreenApiFactory = new ze.LoadingScreenApiFactory(
      D,
      t,
      a,
      l,
      gameResConfig,
      gservConnection,
      ladderService,
    );
    const clientApi = new et.ClientApi();
    (window.dispatchEvent(
      new CustomEvent("CdApiReady", {
        detail: clientApi,
      }),
    ),
      (window.CdApi = clientApi));
    this.disposables.add(() => {
      if (window.CdApi === clientApi) delete window.CdApi;
    });
    const gameScreen = new $.GameScreen(
      rt.workerHostApi,
      gservConnection,
      gameResService,
      wolService,
      mapTransferService,
      this.engineVersion,
      this.engineModHash,
      c,
      gameMenuScreens,
      loadingScreenApiFactory,
      h,
      u,
      this.config,
      t,
      i,
      a,
      this.runtimeVars,
      this.messageBoxApi,
      this.toastApi,
      r,
      this.viewport,
      l,
      o,
      sound,
      music,
      b,
      m,
      v,
      this.localPrefs,
      actionLogger,
      lockstepLogger,
      T,
      this.fullScreen,
      E,
      mapDir,
      mapList,
      gameLoader,
      _,
      gameState,
      gameEventTypes,
      U,
      gameStarted,
      this.sentry,
      clientApi.battleControl,
      geometryRecovery,
    );
    const replayScreen = new ue.ReplayScreen(
      this.engineVersion,
      this.engineModHash,
      c,
      gameMenuScreens,
      loadingScreenApiFactory,
      this.config,
      t,
      i,
      a,
      this.runtimeVars,
      this.messageBoxApi,
      r,
      this.viewport,
      l,
      o,
      sound,
      music,
      m,
      v,
      actionLogger,
      this.fullScreen,
      E,
      gameLoader,
      _,
      gameState,
      () => {
        if (void 0 === e) {
          d.goToScreen(Z.ScreenType.MainMenuRoot);
          return;
        }
        if (shouldReturnToCurrentClient()) {
          returnToCurrentClient();
          return;
        }
        window.close();
        void (async () => {
          await this.destroy();
          document.body.appendChild(document.createTextNode(t.get("GUI:ReplayWindowClose")));
        })();
      },
      clientApi.battleControl,
      this.sentry,
      campaignResources,
    );
    (d.addScreen(Z.ScreenType.MainMenuRoot, mainMenuRootScreen),
      d.addScreen(Z.ScreenType.Game, gameScreen),
      d.addScreen(Z.ScreenType.Replay, replayScreen),
      i.addScene(a),
      (this.uiScene = a),
      this.rootEl.appendChild(a.getHtmlContainer()!.getElement()!));
    if (import.meta.env.DEV || import.meta.env.VITE_RA2WEB_MEMORY_PROBE === "1") {
      let { installMemoryStatsProbe } =
        await import("./tools/MemoryStatsProbe");
      this.disposables.add(
        installMemoryStatsProbe({
          getMemoryCompressionEnabled: () => this.generalOptions.memoryCompression.value,
          rootController: d,
          mainMenuRootScreen,
          gameScreen,
          replayScreen,
          renderer: i,
          engine: G.Engine,
          vxlGeometryCache: memoryVxlGeometryCache,
          sound,
          rootScreenType: Z.ScreenType,
          mainMenuScreenType: Y.ScreenType,
        }),
      );
    }
    await this.routeToInitialScreen(d, v, music, sound, e, T);
  }
  async getMainMenuVideoUrl(e: GameResConfig, _t: GuiStorageDirectory) {
    if (this.config.mainMenuVideoEnabled === false) return undefined;
    // Site-branded menu video always comes from CDN (not local BIK/webm).
    // A sharded primary manifest can place the file on a later shard; without that
    // mapping, keep the site's first resource URL instead of a saved import source.
    const shardBaseUrl = e?.getMappedCdnResourceBaseUrl?.('ra2ts_l.mp4');
    if (shardBaseUrl) return e.getCdnResourceUrl('ra2ts_l.mp4?menu=werhd');
    const cdnBaseUrl = this.config.gameresBaseUrls[0];
    if (!cdnBaseUrl) throw new Error("Missing game resource CDN URL for the main menu video");
    return cdnBaseUrl.replace(/\/+$/, "") + "/ra2ts_l.mp4?menu=werhd";
  }
  async routeToInitialScreen(
    e: GuiRootController,
    t: GuiGeneralOptions,
    i: GuiMusic | undefined,
    r: GuiSound,
    s: GuiInitialRoute | undefined,
    a: GuiReplayManager,
  ) {
    const messageBoxApi = this.messageBoxApi!;
    let didShowDialog = !1;
    const campaignEntry = this.campaignSession?.entry ?? readCampaignEntry(window.location);
    const directSkirmish = new URLSearchParams(window.location.search).get('start') === 'skirmish';
    const menuRoute = directSkirmish
      ? new MainMenuRoute(Y.ScreenType.Skirmish)
      : campaignEntry === 'single-player'
      ? new MainMenuRoute(Y.ScreenType.SinglePlayer)
      : campaignEntry === 'ra2' || campaignEntry === 'yuri'
        ? new MainMenuRoute(Y.ScreenType.Campaign)
        : undefined;
    const goToMainMenu = async (): Promise<void> => {
      this.sentry?.setGameContext({});
      this.sentry?.setRoute({ kind: 'main-menu', path: window.location.hash || '#/' });
      await e.goToScreenBlocking(Z.ScreenType.MainMenuRoot, menuRoute ? { route: menuRoute } : undefined);
    };
    if (directSkirmish || this.campaignSession?.strict) return goToMainMenu();
    const lastConnection = campaignEntry ? undefined : this.localPrefs.getItem(le.StorageKey.LastConnection);
    let reconnectParams: GuiStoredGameParams | undefined;
    if (lastConnection)
      try {
        reconnectParams = JSON.parse(lastConnection) as GuiStoredGameParams;
      } catch (e) {
        console.error(`Unable to decode game params string "${lastConnection}"`);
      }
    if (reconnectParams && reconnectParams.compatibilityHash !== getMultiplayerCompatibilityHash(this.engineModHash)) {
      this.localPrefs.removeItem(le.StorageKey.LastConnection);
      reconnectParams = undefined;
    }
    if (reconnectParams) {
      const reconnect = await messageBoxApi.confirm(
        this.strings.get("TS:ReconnectPrompt"),
        this.strings.get("TS:Reconnect"),
        this.strings.get("GUI:Quit"),
      );
      if (((didShowDialog = !0), reconnect))
        return (
          (reconnectParams.create = !1),
          this.sentry?.setGameContext({
            gameId: reconnectParams.gameId,
            gameTimestamp: reconnectParams.timestamp,
            playerName: reconnectParams.playerName,
            create: reconnectParams.create,
            isSinglePlayer: !!reconnectParams.singlePlayer,
            tournament: reconnectParams.tournament,
          }),
          this.sentry?.setRoute({
            kind: "game-reconnect",
            path: window.location.hash || "#/",
            gameId: reconnectParams.gameId,
            gameTimestamp: reconnectParams.timestamp,
            playerName: reconnectParams.playerName,
            create: reconnectParams.create,
            tournament: reconnectParams.tournament,
          }),
          void e.goToScreen(Z.ScreenType.Game, reconnectParams)
        );
      this.localPrefs.removeItem(le.StorageKey.LastConnection);
    }
    const gpuTier = this.gpuTier;
    if (gpuTier) {
      const lastGpuTier = this.localPrefs.getItem(le.StorageKey.LastGpuTier);
      if (2 <= gpuTier.tier)
        void 0 !== lastGpuTier && Number(lastGpuTier) !== gpuTier.tier
          ? ((await this.confirmHighGfxSettings()) &&
              (t.graphics.applyHighPreset(),
              this.localPrefs.setItem(le.StorageKey.Options, t.serialize())),
            (didShowDialog = !0))
          : void 0 === lastGpuTier &&
            gpuTier.isMobile &&
            (t.graphics.applyLowPreset(),
            this.localPrefs.setItem(le.StorageKey.Options, t.serialize()));
      else
        (void 0 === lastGpuTier || 2 <= Number(lastGpuTier)) &&
          ((await this.confirmLowGfxSettings()) &&
            (t.graphics.applyLowPreset(),
            this.localPrefs.setItem(le.StorageKey.Options, t.serialize())),
          (didShowDialog = !0));
      this.localPrefs.setItem(le.StorageKey.LastGpuTier, "" + gpuTier.tier);
    }
    if (void 0 === s) {
      const updateNotes = await loadUpdateNotes();
      const lastSeenPatch = this.localPrefs.getItem(le.StorageKey.LastSeenPatch);
      if (updateNotes && lastSeenPatch !== updateNotes.version) {
        await new Promise<void>((resolve) =>
          messageBoxApi.show(
            renderUpdateNotes(updateNotes),
            [
              {
                label: "我知道了",
                onClick: resolve,
              },
            ],
            {
              className: "update-notes-box",
            },
          ),
        );
        this.localPrefs.setItem(le.StorageKey.LastSeenPatch, updateNotes.version);
        didShowDialog = !0;
      }
    }
    if (i && !didShowDialog && r.audioSystem.isSuspended())
      await new Promise<void>((resolve) =>
        messageBoxApi.show(
          this.strings.get("GUI:RequestAudioPermission"),
          this.strings.get("GUI:OK"),
          () => {
            void (async () => {
              await r.audioSystem.resume().catch((error: unknown) => console.error(error));
              await r.audioSystem.initMusicLoop().catch((error: unknown) => console.error(error));
              resolve();
            })();
          },
        ),
      );
    let replay: GuiReplay | undefined;
    if (void 0 !== s)
      try {
        if (void 0 !== s.replayId) {
          const replayEntries = await a.loadList();
          const replayEntry = replayEntries.find((entry) => entry.id === s.replayId);
          if (!replayEntry) throw new Error(`Replay ID "${s.replayId}" not found`);
          const replayHeader = await new T.Replay().parseHeader(await a.loadSerializedReplay(replayEntry));
          if (replayHeader.engineVersion !== this.engineVersion || replayHeader.modHash !== this.engineModHash) {
            await this.loadReplayWithOldClient(s.replayId, replayHeader.engineVersion, replayHeader.modHash);
            replay = void 0;
          } else {
            replay = await a.loadReplay(replayEntry);
          }
        } else {
          const replayUrl = s.replayUrl;
          if (!replayUrl) throw new Error("Replay URL is missing");
          const url = new URL(replayUrl);
          let isWhitelisted = !1;
          for (const allowedDomain of this.config.replaysUrlWhitelist)
            if (url.hostname.endsWith(allowedDomain)) {
              isWhitelisted = !0;
              break;
            }
          if (!isWhitelisted)
            throw new Error(
              `Can't load replay from URL "${url.href}".` +
                "Domain is not within the allowed list of domains.",
            );
          const replayBytes = await new re.ResourceLoader("").loadBinary(replayUrl);
          replay = new T.Replay();
          replay.unserialize(b.uint8ArrayToBinaryString(replayBytes), {
            name: "untitled.rpl",
            timestamp: Date.now(),
          });
          const replayEngineVersion = replay.engineVersion;
          const replayModHash = replay.modHash;
          if (replayEngineVersion === undefined || replayModHash === undefined)
            throw new Error("Replay did not provide an engine version or mod hash");
          if (replayEngineVersion !== this.engineVersion || replayModHash !== this.engineModHash) {
            await this.loadReplayWithOldClient(encodeURIComponent(url.href), replayEngineVersion, replayModHash);
            replay = void 0;
          }
        }
      } catch (e) {
        (console.error("Failed to load replay", e),
          await messageBoxApi.alert(
            this.strings.get("GUI:ReplayError"),
            this.strings.get("GUI:Ok"),
            e,
          ));
      }
    if (!replay) return goToMainMenu();
    this.sentry?.setGameContext({});
    this.sentry?.setRoute({
      kind: 'replay',
      path: window.location.hash || '#/',
      replayId: s?.replayId,
      replayUrl: s?.replayUrl,
    });
    e.goToScreen(Z.ScreenType.Replay, { replay });
  }
  async loadReplayWithOldClient(replayRef: string, t: string, modHash: number) {
    let manifest: OldClientVersionManifest | undefined;
    const oldClientsBaseUrl = this.config.oldClientsBaseUrl;
    const messageBoxApi = this.messageBoxApi!;
    if (oldClientsBaseUrl) {
      messageBoxApi.show(this.strings.get("GUI:LoadingEx"), undefined);
      try {
        const versionLoader = new re.ResourceLoader(oldClientsBaseUrl, { retry: true });
        const result = await versionLoader.loadJson("versions.json");
        manifest =
          typeof result === "object" && result !== null
            ? (result as OldClientVersionManifest)
            : void 0;
      } catch (e) {
        console.warn("Couldn't download client version list", e);
      } finally {
        messageBoxApi.destroy();
      }
    }
    const oldClientVersion = resolveOldClientVersion(manifest, t, modHash);
    if (oldClientVersion && oldClientsBaseUrl) {
      const activeMod = G.Engine.getActiveMod();
      const routeQuery = activeMod
        ? `?${S.RouteHelper.modQueryStringName}=` + encodeURIComponent(activeMod)
        : "";
      markReturnToCurrentClient();
      window.location.href = `${oldClientsBaseUrl}v${oldClientVersion}/${routeQuery}#/replay/` + replayRef;
      return;
    }
    await messageBoxApi.alert(
      this.strings.get(
        t !== this.engineVersion
          ? "GUI:ReplayVersionMismatch"
          : "GUI:ReplayModMismatch",
        t,
      ),
      this.strings.get("GUI:Ok"),
    );
  }
  async confirmLowGfxSettings() {
    return await this.messageBoxApi!.confirm(
      p.createElement("div", {
        dangerouslySetInnerHTML: {
          __html: this.strings
            .get("TS:RendererWarning")
            .replace(/\n/g, "<br />")
            .replace(/\{\/?link\}/g, ""),
        },
      }),
      this.strings.get("TS:RendererUseLow"),
      this.strings.get("TS:RendererIgnore"),
    );
  }
  async confirmHighGfxSettings() {
    return await this.messageBoxApi!.confirm(
      this.strings.get("TS:RendererChangeDesc"),
      this.strings.get("GUI:Yes"),
      this.strings.get("GUI:No"),
    );
  }
  initRenderer(t: HTMLElement, e: ScreenRect, i: boolean) {
    var { width: r, height: s } = e;
    let a = new o.Renderer(r, s);
    a.init(t);
    const n = new l.UiAnimationLoop(a);
    this.disposables.add(n, () => {
      const contextLoss = a.renderer?.extensions.get('WEBGL_lose_context') as WEBGL_lose_context | undefined;
      try { a.destroy(); }
      finally { contextLoss?.loseContext(); }
    });
    c.DevToolsApi.registerVar('fps', this.runtimeVars.fps);
    this.disposables.add(() => c.DevToolsApi.unregisterVar('fps'));
    const updateStats = (enabled: boolean): void => {
      if (enabled) a.initStats(t);
      else a.destroyStats();
    };
    this.runtimeVars.fps.onChange.subscribe(updateStats);
    this.disposables.add(() => this.runtimeVars.fps.onChange.unsubscribe(updateStats));
    if (i) this.runtimeVars.fps.value = true;
    if (this.runtimeVars.fps.value) a.initStats(t);
    n.start();
    const handleContextMenu = (event: MouseEvent): void => {
      const target = event.target as HTMLAnchorElement;
      if (target.nodeName !== 'A' || !target.href.length) event.preventDefault();
    };
    t.addEventListener('contextmenu', handleContextMenu);
    this.disposables.add(() => t.removeEventListener('contextmenu', handleContextMenu));
    if (!i) {
      const handleBeforeUnload = (event: BeforeUnloadEvent): void => {
        if (this.rootController?.getCurrentScreen()?.preventUnload) {
          event.preventDefault();
          event.returnValue = '';
        }
      };
      window.addEventListener('beforeunload', handleBeforeUnload);
      this.disposables.add(() => window.removeEventListener('beforeunload', handleBeforeUnload));
    }
    const canvas = a.getCanvas();
    const handleCanvasMouseDown = (event: MouseEvent): void => event.preventDefault();
    canvas.addEventListener('mousedown', handleCanvasMouseDown);
    this.disposables.add(() => canvas.removeEventListener('mousedown', handleCanvasMouseDown));
    return { renderer: a, uiAnimationLoop: n };
  }
  async initSound(e: InstanceType<typeof z.Rules>) {
    let i;
    var r = this.localPrefs.getItem(le.StorageKey.Mixer);
    if (r)
      try {
        i = new d.Mixer().unserialize(r);
      } catch (e) {
        console.warn("Failed to read mixer values from local storage", [e]);
      }
    i ||
      ((i = new d.Mixer()),
      i.setVolume(m.ChannelType.Master, 0.4),
      i.setVolume(m.ChannelType.CreditTicks, 0.2),
      i.setVolume(m.ChannelType.Music, 0.3),
      i.setVolume(m.ChannelType.Ambient, 0.3));
    let s = new h.Sound(
      new u.AudioSystem(i, () => this.generalOptions.memoryCompression.value),
      G.Engine.getSounds(),
      new g.SoundSpecs(G.Engine.getSoundIni()),
      e.audioVisual,
      document,
    );
    (s.initialize(), this.disposables.add(s));
    let a;
    try {
      a = !!(await G.Engine.rfs?.containsEntry(G.Engine.rfsSettings.musicDir));
    } catch (e) {
      const errorName = (e as { name: string }).name;
      (console.error("Couldn't get music directory", [e]),
        e instanceof be.StorageQuotaError ||
          e instanceof we.IOError ||
          e instanceof de.FileNotFoundError ||
          this.sentry?.captureException(
            new Error(`Couldn't get music directory (${errorName})`, {
              cause: e,
            }),
          ),
        (a = !1));
    }
    let n;
    // Music has its own configured resource origin. Campaign/local game-resource
    // packs can legitimately omit theme MP3s, so keep the remote provider as a
    // fallback regardless of how the main game resources were mounted.
    const o = this.config.musicBaseUrls.length > 0;
    const campaignThemeProvider = new nt.VfsMusicProvider(G.Engine.vfs);
    if (a || o || G.Engine.vfs) {
      let e: GuiMusicFileProvider = G.Engine.getThemes();
      e = new nt.FallbackMusicProvider(e, campaignThemeProvider);
      o &&
        (e = new nt.FallbackMusicProvider(
          e,
          new nt.RemoteMusicProvider(this.config.musicBaseUrls),
        ));
      ((n = new f.Music(
        s.audioSystem,
        e,
        new y.MusicSpecs(
          G.Engine.getIni(G.Engine.getFileNameVariant("theme.ini")),
        ),
      )),
        this.disposables.add(n));
      r = this.localPrefs.getItem(le.StorageKey.MusicOpts);
      if (r)
        try {
          n.unserializeOptions(r);
        } catch (e) {
          console.warn("Failed to read music options from local storage", [e]);
        }
    }
    return {
      mixer: i,
      sound: s,
      music: n,
    };
  }
  closeGeometryCacheSession(): void {
    this.geometryCacheSession?.close();
    const pool = this.geometryCachePool;
    this.geometryCachePool = undefined;
    pool?.clear();
  }

  destroy(): Promise<void> {
    return this.destroyPromise ??= this.destroySession();
  }

  private async destroySession(): Promise<void> {
    // Stop provider/storage work before leaving the screen. Release installed
    // render resources only after the screen has ended its own game work.
    const failures: unknown[] = [];
    const clean = async (cleanup: () => void | Promise<void>): Promise<void> => {
      try { await cleanup(); }
      catch (error) { failures.push(error); }
    };
    await clean(() => this.geometryCacheSession?.close());
    await clean(() => this.messageBoxApi?.destroy());
    this.messageBoxApi = undefined;
    await clean(() => this.rootController?.leaveCurrentScreen());
    await clean(() => this.rootController?.destroy());
    this.rootController = undefined;
    await clean(() => this.campaignResources?.waitForPendingOperations());
    await clean(() => {
      if (!this.campaignResources) return;
      setCampaignAssetResolver(undefined);
      this.campaignResources.dispose();
      this.campaignResources = undefined;
    });
    await clean(() => {
      this.uiScene?.getHtmlContainer()?.getElement()?.remove();
      this.uiScene?.destroy();
    });
    this.uiScene = undefined;
    await clean(() => this.disposables.dispose());
    await clean(() => this.closeGeometryCacheSession());
    if (failures.length === 1) throw failures[0];
    if (failures.length) throw new StorageCleanupError(failures[0], failures.slice(1), 'GUI teardown failed');
  }
};
export { __export_Gui as Gui };
