import * as __dep0 from "../../../engine/Engine";
import * as __dep1 from "../game/component/hud/viewmodel/SidebarModel";
import * as __dep2 from "../../../tools/DevToolsApi";
import * as __dep3 from "../../../engine/GameAnimationLoop";
import * as __dep4 from "../../../util/disposable/CompositeDisposable";
import * as __dep5 from "../game/SoundHandler";
import * as __dep6 from "../game/worldInteraction/WorldInteractionFactory";
import * as __dep7 from "../game/ObserverUi";
import * as __dep8 from "../game/GameMenu";
import * as __dep9 from "../game/WorldView";
import { isRaceGameModeId } from '../../../game/race/RaceMode';
import { isScenarioSessionFromGameOpts } from '../../../game/ai/AiControlPolicy';
import { HudPointerMode } from '../game/HudPointerMode';
import * as __dep10 from "../../../engine/sound/Eva";
import * as __dep11 from "../../../engine/sound/EvaSpecs";
import * as __dep12 from "../game/HudFactory";
import * as __dep13 from "../game/component/Minimap";
import * as __dep14 from "../../../game/SideType";
import * as __dep15 from "../../../network/gamestate/ReplayTurnManager";
import * as __dep16 from "../../../game/action/ActionFactory";
import * as __dep17 from "../../../game/action/ActionFactoryReg";
import * as __dep18 from "../game/component/hud/viewmodel/MessageList";
import * as __dep19 from "../../../engine/sound/Music";
import * as __dep20 from "../../../network/gamestate/replay/ChatMessageReplayEvent";
import * as __dep21 from "../../../engine/sound/SoundKey";
import * as __dep22 from "../../../engine/sound/ChannelType";
import * as __dep23 from "../../../network/gamestate/replay/TauntReplayEvent";
import * as __dep24 from "../game/TauntPlayback";
import * as __dep25 from "../game/component/hud/commandBar/CommandBarButtonType";
import * as __dep26 from "../../../util/userAgent";
import * as __dep27 from "../RootScreen";
import * as __dep28 from "../game/loadingScreen/LoadingScreenApiFactory";
import * as __dep29 from "../../../data/MapFile";
import * as __dep30 from "../../../engine/ResourceLoader";
import * as __dep31 from "../../../engine/MapDigest";
import * as __dep32 from "../../chat/ChatHistory";
import { CancellationTokenSource } from '@puzzl/core/lib/async/cancellation';
import type * as ErrorHandlerModule from "../../../ErrorHandler";
import type { ValueRef } from "../../../util/ValueRef";
import type { LoadingScreenApi } from "../game/loadingScreen/LoadingScreenApiFactory";
import type { TheaterType } from "../../../engine/TheaterType";
import { countWatchdogBotMix, countWatchdogPlayers, mainThreadWatchdog } from "../../../util/MainThreadWatchdog";
import type { BattleResourceResidency } from "../../../engine/BattleResourceResidency";
import type { WorldViewViewportResources } from "../game/WorldView";
import type { GeneralOptions } from "../options/GeneralOptions";
import { commandButtonConfigs } from "../game/component/hud/commandBar/commandButtonConfigs";
import { resolveDiagnosticBuildVersion } from '../../../util/diagnosticBuildVersion';
import { reportBattleError } from '../../../util/BattleErrorReporter';
import type { Sentry } from '../../../util/Sentry';
import {
  prepareCampaignReplayResources,
  type ReplayCampaignResources,
  type ReplayResourceMessageBox,
} from './prepareCampaignReplayResources';
const E = __dep0,
  C = __dep1,
  x = __dep2,
  l = __dep3,
  A = __dep4,
  m = __dep5,
  f = __dep6,
  y = __dep7;
const T = __dep8,
  O = __dep9,
  c = __dep10,
  h = __dep11,
  M = __dep12,
  R = __dep13,
  u = __dep14,
  P = __dep15;
const I = __dep16,
  k = __dep17,
  B = __dep18,
  d = __dep19,
  N = __dep20,
  v = __dep21,
  b = __dep22,
  j = __dep23;
const L = __dep24,
  D = __dep25,
  S = __dep26,
  i = __dep27,
  F = __dep28,
  _ = __dep29,
  U = __dep30,
  H = __dep31,
  G = __dep32;

interface ReplayPointer {
  lock(): void;
  setNativeControls(enabled: boolean): void;
  pointerEvents: unknown;
  setVisible(value: boolean): void;
  unlock(): void;
}
interface ReplayMusic {
  play(type: unknown): Promise<unknown>;
}
interface ReplaySound {
  audioSystem: unknown;
  play(key: unknown, channel: unknown): void;
}
interface ReplayScene {
  add(object: unknown): void;
  remove(object: unknown): void;
}
interface ReplayRenderer {
  addScene(scene: unknown): void;
  removeScene(scene: unknown): void;
}
interface ReplayConfig {
  devMode: boolean;
  discordUrl: string | undefined;
  sentry?: { incidentUrl?: string };
}
interface ReplayRuntimeVars {
  debugPaths: ValueRef<boolean>;
  debugText: ValueRef<boolean>;
  freeCamera: ValueRef<boolean>;
  persistentHoverTags: ValueRef<boolean>;
}
interface ReplayFullScreen {
  onChange: {
    subscribe(listener: (value: boolean) => void): void;
    unsubscribe(listener: (value: boolean) => void): void;
  };
}
interface ReplayMapDigestSource {
  getBytes(): Uint8Array;
}
interface ReplayMapFileLoader {
  load(name: string): Promise<ReplayMapDigestSource>;
}
interface ReplayGameOpts {
  gameMode: number;
  aiPlayers?: unknown[];
  campaignId?: string;
  humanPlayers: { name: string }[];
  mapDigest: string;
  mapName: string;
  mapOfficial: boolean;
}
interface ReplayDescriptor {
  engineVersion: string;
  gameId: string;
  gameOpts: ReplayGameOpts;
  gameTimestamp: number;
  modHash: number;
}
interface ReplayScreenParams {
  replay: ReplayDescriptor;
}
interface ReplayPlayer {
  color: { asHexString(): string };
  name: string;
}
interface ReplayGame {
  countdownTimer: unknown;
  currentTick: number;
  debugText: unknown;
  desiredSpeed: ValueRef<number>;
  dispose(): void;
  events: unknown;
  gameOpts: ReplayGameOpts;
  getCombatants(): unknown;
  getPlayer(id: unknown): ReplayPlayer;
  getUnitSelection(): unknown;
  rules: {
    audioVisual: { messageDuration: number };
    general: { radar: unknown };
  };
  speed: ValueRef<number>;
  stalemateDetectTrait: unknown;
  start(): void;
}
interface ReplayGameLoader {
  readonly battleResources: Pick<BattleResourceResidency,
    'prepareResource' | 'prepareAnimation' | 'prepareTiles' | 'shpFrameSources' | 'pinFiles' | 'dispose'> | undefined;
  clearStaticCaches(): void;
  load(
    gameId: string,
    timestamp: number,
    opts: ReplayGameOpts,
    map: unknown,
    playerId: unknown,
    observer: boolean,
    loadingScreen: LoadingScreenApi,
    cancelToken?: undefined,
    raceMapSource?: ReplayMapDigestSource,
  ): Promise<{
    cameoFilenames: unknown;
    game: ReplayGame;
    hudSide: unknown;
    theater: { type: TheaterType };
  }>;
}
interface ReplaySidebarModel {
  topTextLeftAlign: boolean;
}
interface ReplayMessageList {
  addChatMessage(message: string, color: string): void;
  addSystemMessage(message: string, color: string): void;
  onNewMessage: {
    subscribe(listener: (message: { animate: boolean }) => void): void;
  };
}
interface ReplayHud {
  actionBarHeight: number;
  destroy(): void;
  getTextColor(): unknown;
  leftGutterWidth: number | undefined;
  onCommandBarButtonClick: {
    subscribe(listener: (button: number) => void): void;
  };
  setMinimap(minimap: unknown): void;
  sidebarWidth: number;
}
interface ReplayHudFactory {
  create(): ReplayHud;
  setSidebarModel(model: ReplaySidebarModel): void;
}
interface ReplayMinimap {
  changeLocalPlayer(player: unknown): void;
  dispose(): void;
  setPointerEvents(pointerEvents: unknown): void;
}
interface ReplayWorldScene {
  create3DObject(): void;
}
interface ReplayWorldView {
  dispose(): void;
  setViewportResourcePolicy(resources: WorldViewViewportResources): void;
  changeLocalPlayer(player: unknown): void;
  handleViewportChange(viewport: unknown): void;
  handleLayoutChange(viewport: unknown, gutter: {
    width: number;
    rightWidth: number;
    leftWidth: number;
    height: number;
  }): void;
}
interface ReplayMenu {
  dispose(): void;
  handleHudChange(hud: ReplayHud): void;
  init(hud: ReplayHud): void;
  onCancel: { subscribe(listener: () => void): void };
  onOpen: { subscribe(listener: () => void): void };
  onQuit: { subscribe(listener: () => void): void };
}
interface ReplayPlayerUi {
  dispose(): void;
  handleHudChange(hud: ReplayHud): void;
  init(hud: ReplayHud): void;
  onPlayerChange: {
    subscribe(
      listener: (event: {
        player: unknown;
        sidebarModel: ReplaySidebarModel;
      }) => void,
    ): void;
  };
  worldInteraction: { setEnabled(value: boolean): void };
}
interface ReplayTurnManager {
  dispose(): void;
  doGameTurn(time: number): void;
  init(): void;
  onReplayEvent: {
    subscribe(listener: (event: unknown) => void): void;
    unsubscribe(listener: (event: unknown) => void): void;
  };
  setErrorState(): void;
}
type ReplayDisposables = InstanceType<typeof A.CompositeDisposable>;
type ReplayErrorHandler = InstanceType<typeof ErrorHandlerModule.ErrorHandler>;
type ReplayLoadingScreenFactory = InstanceType<
  typeof F.LoadingScreenApiFactory
>;
const constructReplayRuntime = <Result>(
  constructor: unknown,
  args: unknown[],
): Result => new (constructor as new (...values: unknown[]) => Result)(...args);

type ReplayGeneralOptions = Pick<InstanceType<typeof GeneralOptions>, 'memoryCompression' | 'compactPathfinding'> &
  Partial<Pick<InstanceType<typeof GeneralOptions>, 'graphics'>>;

export class ReplayScreen extends i.RootScreen<unknown> {
  private readonly disposables: ReplayDisposables;
  private readonly engineModHash: number;
  private readonly engineVersion: string;
  private readonly errorHandler: ReplayErrorHandler;
  private readonly gameLoader: ReplayGameLoader;
  private readonly gameMenuSubScreens: unknown;
  private readonly generalOptions: ReplayGeneralOptions;
  private readonly sentry: Pick<Sentry, 'captureException'> | undefined;
  private readonly loadingScreenApiFactory: ReplayLoadingScreenFactory;
  private readonly mapFileLoader: ReplayMapFileLoader;
  private readonly messageBoxApi: ReplayResourceMessageBox;
  private readonly campaignResources: ReplayCampaignResources | undefined;
  private readonly pointer: ReplayPointer;
  private readonly renderer: ReplayRenderer;
  private readonly runtimeVars: ReplayRuntimeVars;
  private readonly sound: ReplaySound;
  private readonly strings: StringLookup;
  private readonly uiAnimationLoop: { start(): void; stop(): void };
  private readonly uiScene: ReplayScene;
  private readonly viewport: ValueRef<unknown>;
  private actionLogger: unknown;
  private baseSpeed: number | undefined;
  private battleControlApi: unknown;
  private buildingImageDataCache: unknown;
  private config: ReplayConfig;
  private fullScreen: ReplayFullScreen;
  private game: ReplayGame | undefined;
  private gameAnimationLoop: { destroy(): void; start(): void } | undefined;
  private gameTurnMgr: ReplayTurnManager | undefined;
  private hud: ReplayHud | undefined;
  private hudPointerMode: HudPointerMode | undefined;
  private hudFactory: ReplayHudFactory | undefined;
  private jsxRenderer: unknown;
  private keyBinds: unknown;
  private leaveAction: () => void;
  private loadingScreenApi: LoadingScreenApi | undefined;
  private mapRenderable: unknown;
  private menu: ReplayMenu | undefined;
  private messageList: ReplayMessageList | undefined;
  private minimap: ReplayMinimap | undefined;
  private music: ReplayMusic | undefined;
  private params: ReplayScreenParams | undefined;
  private playerUi: ReplayPlayerUi | undefined;
  private sidebarModel: ReplaySidebarModel | undefined;
  private vxlGeometryPool: unknown;
  private worldView: ReplayWorldView | undefined;

  constructor(
    engineVersion: string,
    engineModHash: number,
    errorHandler: ReplayErrorHandler,
    gameMenuSubScreens: unknown,
    loadingScreenApiFactory: ReplayLoadingScreenFactory,
    config: ReplayConfig,
    strings: StringLookup,
    renderer: ReplayRenderer,
    uiScene: ReplayScene,
    runtimeVars: ReplayRuntimeVars,
    messageBoxApi: ReplayResourceMessageBox,
    uiAnimationLoop: { start(): void; stop(): void },
    viewport: ValueRef<unknown>,
    jsxRenderer: unknown,
    pointer: ReplayPointer,
    sound: ReplaySound,
    music: ReplayMusic | undefined,
    keyBinds: unknown,
    generalOptions: ReplayGeneralOptions,
    actionLogger: unknown,
    fullScreen: ReplayFullScreen,
    mapFileLoader: ReplayMapFileLoader,
    gameLoader: ReplayGameLoader,
    vxlGeometryPool: unknown,
    buildingImageDataCache: unknown,
    leaveAction: () => void,
    battleControlApi: unknown,
    sentry?: Pick<Sentry, 'captureException'>,
    campaignResources?: ReplayCampaignResources,
  ) {
    (super(),
      (this.engineVersion = engineVersion),
      (this.engineModHash = engineModHash),
      (this.errorHandler = errorHandler),
      (this.campaignResources = campaignResources),
      (this.gameMenuSubScreens = gameMenuSubScreens),
      (this.loadingScreenApiFactory = loadingScreenApiFactory),
      (this.config = config),
      (this.strings = strings),
      (this.renderer = renderer),
      (this.uiScene = uiScene),
      (this.runtimeVars = runtimeVars),
      (this.messageBoxApi = messageBoxApi),
      (this.uiAnimationLoop = uiAnimationLoop),
      (this.viewport = viewport),
      (this.jsxRenderer = jsxRenderer),
      (this.pointer = pointer),
      (this.sound = sound),
      (this.music = music),
      (this.keyBinds = keyBinds),
      (this.generalOptions = generalOptions),
      (this.sentry = sentry),
      (this.actionLogger = actionLogger),
      (this.fullScreen = fullScreen),
      (this.mapFileLoader = mapFileLoader),
      (this.gameLoader = gameLoader),
      (this.vxlGeometryPool = vxlGeometryPool),
      (this.buildingImageDataCache = buildingImageDataCache),
      (this.leaveAction = leaveAction),
      (this.battleControlApi = battleControlApi),
      (this.preventUnload = !0),
      (this.disposables = new A.CompositeDisposable()));
  }
  async onEnter(params: ReplayScreenParams): Promise<void> {
    const hudPointerMode = new HudPointerMode(this.pointer);
    this.hudPointerMode = hudPointerMode;
    this.disposables.add(hudPointerMode, () => {
      if (this.hudPointerMode === hudPointerMode) this.hudPointerMode = undefined;
    });
    ((this.params = params),
      this.disposables.add(() => (this.params = void 0)),
      this.pointer.lock(),
      this.pointer.setVisible(!1),
      this.music
        ?.play(d.MusicType.Loading)
        .catch((error: unknown) =>
          console.warn("Failed to play replay loading music", error),
        ));
    const { gameId, gameTimestamp, gameOpts, engineVersion, modHash } =
      params.replay;
    const mismatch =
      engineVersion !== this.engineVersion
        ? this.strings.get("GUI:ReplayVersionMismatch", engineVersion)
        : modHash !== this.engineModHash
          ? this.strings.get("GUI:ReplayModMismatch")
          : undefined;
    if (mismatch) {
      this.messageBoxApi.show(mismatch, this.strings.get("GUI:Ok"), () => {
        this.leaveAction();
      });
      return;
    }
    const loadingScreen = this.loadingScreenApiFactory.create(
      F.LoadingScreenType.Replay,
    );
    ((this.loadingScreenApi = loadingScreen),
      this.disposables.add(
        loadingScreen,
        () => (this.loadingScreenApi = void 0),
      ));
    const mapName = gameOpts.mapName;
    let gameLoadResult: {
      cameoFilenames: unknown;
      game: ReplayGame;
      hudSide: unknown;
      theater: { type: TheaterType };
    };
    let resourceCancellation: CancellationTokenSource | undefined;
    try {
      if (gameOpts.campaignId || mapName.startsWith('campaign/')) {
        const resources = this.campaignResources;
        if (!resources) throw new Error('Campaign resource package is not initialized');
        if (!resources.isReady) {
          const cancellation = new CancellationTokenSource();
          resourceCancellation = cancellation;
          this.disposables.add(() => cancellation.cancel());
          this.pointer.unlock();
          this.pointer.setVisible(true);
          const ready = await prepareCampaignReplayResources(resources, this.messageBoxApi, this.strings, cancellation);
          if (!ready) {
            this.leaveAction();
            return;
          }
          cancellation.token.throwIfCancelled();
          resourceCancellation = undefined;
          this.pointer.lock();
          this.pointer.setVisible(false);
        }
      }
      const mapBytes = await this.mapFileLoader.load(mapName);
      if (H.MapDigest.compute(mapBytes) !== gameOpts.mapDigest) {
        this.handleError(
          "Map digest mismatch",
          this.strings.get("TS:MapMismatch", mapName),
          undefined,
          'load',
        );
        return;
      }
      const mapFile = constructReplayRuntime<unknown>(_.MapFile, [mapBytes]);
      const singlePlayer = gameOpts.humanPlayers.length === 1;
      // Scenario discovery and scripted shroud operate from the recorded
      // player's House even when WorldView is in spectator mode.
      const recordedPlayerName = singlePlayer && isScenarioSessionFromGameOpts(gameOpts)
        ? gameOpts.humanPlayers[0].name : undefined;
      const loadArgs: Parameters<ReplayGameLoader['load']> = [
        gameId,
        gameTimestamp,
        gameOpts,
        mapFile,
        recordedPlayerName,
        singlePlayer,
        loadingScreen,
      ];
      if (isRaceGameModeId(gameOpts.gameMode)) loadArgs.push(undefined, mapBytes);
      gameLoadResult = await this.gameLoader.load(...loadArgs);
    } catch (error: unknown) {
      if (resourceCancellation?.token.isCancelled()) return;
      if (resourceCancellation) {
        this.handleError(error, this.strings.get('TXT_DOWNLOAD_FAILED'), undefined, 'load');
        return;
      }
      const message = (error as { message?: string }).message;
      const errorText = message?.match(/memory|allocation/i)
        ? this.strings.get("TS:GameInitOom")
        : error instanceof U.DownloadError
          ? this.strings.get("TS:MapNotFound", mapName)
          : this.strings.get("TS:GameInitError") +
            (gameOpts.mapOfficial
              ? ""
              : "\n\n" + this.strings.get("TS:CustomMapCrash"));
      this.handleError(error, errorText, undefined, 'load');
      return;
    }
    const { game, theater, hudSide, cameoFilenames } = gameLoadResult;
    const memoryCompression = this.generalOptions.memoryCompression.value;
    const battleResources = this.gameLoader.battleResources;
    let resourceWorldView: ReplayWorldView | undefined;
    let resourcesDisposed = false;
    const disposeCompressedResources = (): void => {
      if (resourcesDisposed) return;
      resourcesDisposed = true;
      // CompositeDisposable runs in insertion order. This owner is registered
      // before theater/game cleanup, but only releases sources after the world.
      try { resourceWorldView?.dispose(); }
      finally {
        resourceWorldView = undefined;
        try { this.gameLoader.clearStaticCaches(); }
        finally { battleResources?.dispose(); }
      }
    };
    if (memoryCompression) this.disposables.add(disposeCompressedResources);
    ((this.game = game),
      (this.baseSpeed = game.speed.value),
      this.disposables.add(() => (this.game = void 0)),
      this.disposables.add(() => {
        E.Engine.unloadTheater(theater.type);
        if (!memoryCompression) this.gameLoader.clearStaticCaches();
      }),
      this.disposables.add(game));
    const sidebarModel = constructReplayRuntime<ReplaySidebarModel>(
      C.SidebarModel,
      [game, params.replay],
    );
    const messageList = constructReplayRuntime<ReplayMessageList>(
      B.MessageList,
      [game.rules.audioVisual.messageDuration, 6, void 0],
    );
    const chatHistory = constructReplayRuntime<unknown>(G.ChatHistory, []);
    ((this.sidebarModel = sidebarModel),
      this.disposables.add(() => (this.sidebarModel = void 0)),
      (this.messageList = messageList),
      this.disposables.add(() => (this.messageList = void 0)));
    const commandButtons = [
      D.CommandBarButtonType.ReplayRewind,
      D.CommandBarButtonType.ReplayPlay,
      D.CommandBarButtonType.ReplayPause,
      D.CommandBarButtonType.ReplaySpeed,
    ];
    let hud: ReplayHud;
    try {
      if (memoryCompression) {
        if (!battleResources) throw new Error('Compressed replay resource scope was not loaded');
        // Resolve from the same configuration that Hud uses to read the icons.
        // Replay controls are not part of the common battle-side artwork set.
        const commandImages = new Set<string>();
        for (const type of commandButtons) {
          const config = commandButtonConfigs.find(entry => entry.type === type);
          if (config) commandImages.add(config.icon);
        }
        await battleResources.pinFiles(commandImages);
      }
      ((this.hudFactory = constructReplayRuntime<ReplayHudFactory>(M.HudFactory, [
        hudSide,
        this.uiScene,
        sidebarModel,
        messageList,
        chatHistory,
        game.debugText,
        this.runtimeVars.debugText,
        void 0,
        game.getCombatants(),
        game.stalemateDetectTrait,
        game.countdownTimer,
        cameoFilenames,
        this.jsxRenderer,
        this.strings,
        commandButtons,
        this.runtimeVars.persistentHoverTags,
      ])),
        this.disposables.add(() => (this.hudFactory = void 0)));
      hud = this.hudFactory.create();
      this.hud = hud;
    } catch (error: unknown) {
      let failure = error;
      try { if (memoryCompression) disposeCompressedResources(); }
      catch (cleanupError: unknown) {
        failure = new AggregateError([error, cleanupError],
          'Replay HUD initialization and resource cleanup failed', { cause: error });
      }
      const errorText = error instanceof Error && /memory|allocation/i.test(error.message)
        ? this.strings.get('TS:GameInitOom') : this.strings.get('TS:GameInitError');
      this.handleError(failure, errorText, undefined, 'load');
      return;
    }
    const minimap = (this.minimap = constructReplayRuntime<ReplayMinimap>(
      R.Minimap,
      [game, void 0, hud.getTextColor(), game.rules.general.radar],
    ));
    (hud.setMinimap(minimap),
      this.disposables.add(minimap, () => (this.minimap = void 0)),
      minimap.setPointerEvents(this.pointer.pointerEvents));
    const rect = {
      width: hud.sidebarWidth,
      rightWidth: hud.sidebarWidth,
      leftWidth: hud.leftGutterWidth ?? 0,
      height: hud.actionBarHeight,
    };
    const worldView = constructReplayRuntime<
      ReplayWorldView & {
        init(
          player: unknown,
          viewport: unknown,
          gameTheater: unknown,
        ): {
          renderableManager: unknown;
          worldScene: ReplayWorldScene;
          worldSound: unknown;
        };
      }
    >(O.WorldView, [
      rect,
      game,
      this.sound,
      this.renderer,
      this.runtimeVars,
      minimap,
      this.strings,
      this.generalOptions,
      this.vxlGeometryPool,
      this.buildingImageDataCache,
    ]);
    if (memoryCompression) resourceWorldView = worldView;
    let world: ReturnType<typeof worldView.init>;
    try {
      if (memoryCompression) {
        if (!battleResources) throw new Error('Compressed replay resource scope was not loaded');
        worldView.setViewportResourcePolicy({
          prepareResource: (entity, signal) => battleResources.prepareResource(entity, signal),
          onError: error => this.handleError(error, '战场资源加载失败，请查看错误详情。', undefined, 'entity'),
          shpFrameSources: battleResources.shpFrameSources,
          prepareAnimation: (name, signal, usage) => battleResources.prepareAnimation(name, signal, usage),
          onAnimationError: error => this.handleError(error, '动画资源加载失败，请查看错误详情。', undefined, 'animation'),
          prepareTiles: (files, signal) => battleResources.prepareTiles(files, signal),
          onTileError: error => this.handleError(error, '地形资源加载失败，请查看错误详情。', undefined, 'tile'),
        });
      }
      world = worldView.init(void 0, this.viewport.value, theater);
      world.worldScene.create3DObject();
    } catch (error: unknown) {
      if (memoryCompression) disposeCompressedResources();
      else worldView.dispose();
      const errorText = error instanceof Error && /memory|allocation/i.test(error.message)
        ? this.strings.get('TS:GameInitOom') : this.strings.get('TS:GameInitError');
      this.handleError(error, errorText, undefined, 'load');
      return;
    }
    const { worldScene, worldSound, renderableManager } = world;
    this.worldView = worldView;
    if (!memoryCompression) this.disposables.add(worldView);
    this.disposables.add(() => (this.worldView = void 0));
    const actionFactory = constructReplayRuntime<unknown>(I.ActionFactory, []);
    constructReplayRuntime<{
      register(factory: unknown, targetGame: unknown, player: unknown): void;
    }>(k.ActionFactoryReg, []).register(actionFactory, game, void 0);
    const gameTurnMgr = (this.gameTurnMgr =
      constructReplayRuntime<ReplayTurnManager>(P.ReplayTurnManager, [
        game,
        params.replay,
        actionFactory,
        this.actionLogger,
      ]));
    this.gameTurnMgr.init();
    const tauntPlayback = constructReplayRuntime<{
      playTaunt(player: unknown, tauntNo: unknown): Promise<unknown>;
    }>(L.TauntPlayback, [this.sound.audioSystem, E.Engine.getTaunts()]);
    const onReplayEvent = (event: unknown): void => {
      if (event instanceof N.ChatMessageReplayEvent) {
        const payload = event.payload;
        const player = game.getPlayer(payload.playerId);
        messageList.addChatMessage(
          this.strings.get("TS:ReplayChatFrom", player.name) +
            " " +
            payload.message,
          player.color.asHexString(),
        );
      } else if (event instanceof j.TauntReplayEvent) {
        const payload = event.payload;
        tauntPlayback
          .playTaunt(game.getPlayer(payload.playerId), payload.tauntNo)
          .catch((error: unknown) => console.error(error));
      }
    };
    (gameTurnMgr.onReplayEvent.subscribe(onReplayEvent),
      this.disposables.add(() =>
        gameTurnMgr.onReplayEvent.unsubscribe(onReplayEvent),
      ),
      this.onGameStart(
        game,
        minimap,
        messageList,
        worldScene,
        worldSound,
        renderableManager,
      ),
      x.DevToolsApi.registerCommand("reset", async () => {
        (await this.onLeave(), await this.onEnter(params));
      }),
      x.DevToolsApi.registerVar("speed", game.desiredSpeed),
      this.disposables.add(
        () => x.DevToolsApi.unregisterCommand("reset"),
        () => x.DevToolsApi.unregisterVar("speed"),
      ));
  }
  onViewportChange(): void {
    (this.loadingScreenApi?.updateViewport(), this.rerenderHud());
  }
  rerenderHud(): void {
    if (this.hud) {
      (this.uiScene.remove(this.hud),
        this.hud.destroy(),
        this.hudFactory!.setSidebarModel(this.sidebarModel!));
      let hud = this.hudFactory!.create();
      ((this.hud = hud),
        hud.setMinimap(this.minimap!),
        this.worldView &&
          (this.uiScene.add(hud),
          this.menu?.handleHudChange(hud),
          this.worldView.handleLayoutChange(this.viewport.value, {
            width: hud.sidebarWidth,
            rightWidth: hud.sidebarWidth,
            leftWidth: hud.leftGutterWidth ?? 0,
            height: hud.actionBarHeight,
          }),
          this.playerUi?.handleHudChange(hud),
          this.initHudEvents(hud, this.messageList!)));
    }
  }
  onGameStart(
    game: ReplayGame,
    minimap: ReplayMinimap,
    messageList: ReplayMessageList,
    worldScene: ReplayWorldScene,
    worldSound: unknown,
    renderableManager: unknown,
  ): void {
    (this.loadingScreenApi?.dispose(),
      this.music
        ?.play(d.MusicType.Normal)
        .catch((error: unknown) =>
          console.warn("Failed to play replay music", error),
        ));
    const fileName = E.Engine.getFileNameVariant("eva.ini");
    const ini = E.Engine.getIni(fileName);
    const evaSpecs = constructReplayRuntime<{
      readIni(value: unknown): unknown;
    }>(h.EvaSpecs, [u.SideType.GDI]).readIni(ini);
    const eva = constructReplayRuntime<{ dispose(): void; init(): void }>(
      c.Eva,
      [evaSpecs, this.sound, this.renderer],
    );
    (eva.init(), this.disposables.add(eva));
    try {
      this.initUi(
        game,
        worldScene,
        worldSound,
        eva,
        renderableManager,
        minimap,
        messageList,
      );
    } catch (error: unknown) {
      const message = (error as { message?: string }).message;
      const errorText = message?.match(/memory|allocation/i)
        ? this.strings.get("TS:GameInitOom")
        : this.strings.get("TS:GameInitError");
      this.handleError(error, errorText, undefined, 'load');
      return;
    }
    (this.renderer.removeScene(this.uiScene),
      this.renderer.addScene(worldScene),
      this.renderer.addScene(this.uiScene),
      this.pointer.setVisible(!0),
      game.start(),
      (this.gameAnimationLoop = constructReplayRuntime<{
        destroy(): void;
        start(): void;
      }>(l.GameAnimationLoop, [
        void 0,
        this.renderer,
        this.sound,
        this.gameTurnMgr!,
        {
          skipFrames: !0,
          skipBudgetMillis: 8,
          watchdog: {
            context: {
              buildVersion: resolveDiagnosticBuildVersion(),
              memoryCompression: this.generalOptions.memoryCompression.value,
              compactPathfinding: this.generalOptions.compactPathfinding.value,
              gameId: this.params?.replay.gameId,
              mapName: game.gameOpts.mapName,
              officialMap: game.gameOpts.mapOfficial,
              screen: 'Replay',
              sessionKind: 'replay',
              ...countWatchdogPlayers(game.gameOpts),
              botMix: countWatchdogBotMix(game.gameOpts),
              incidentUrl: this.config.sentry?.incidentUrl,
            },
            getTick: () => game.currentTick,
          },
          onError: this.config.devMode
            ? void 0
            : (error: unknown, isMapError: boolean | undefined) =>
                this.handleError(
                  error,
                  this.strings.get("TS:GameCrashed") +
                    (isMapError || game.gameOpts.mapOfficial
                      ? ""
                      : "\n\n" + this.strings.get("TS:CustomMapCrash")),
                  isMapError,
                ),
        },
      ])),
      this.uiAnimationLoop.stop(),
      this.gameAnimationLoop.start());
  }
  initUi(
    game: ReplayGame,
    worldScene: ReplayWorldScene,
    worldSound: unknown,
    eva: unknown,
    renderableManager: unknown,
    minimap: ReplayMinimap,
    messageList: ReplayMessageList,
  ): void {
    const soundHandler = constructReplayRuntime<{
      dispose(): void;
      init(): void;
    }>(m.SoundHandler, [
      game,
      worldSound,
      eva,
      this.sound,
      game.events,
      messageList,
      this.strings,
      void 0,
    ]);
    if (
      (soundHandler.init(),
      this.disposables.add(soundHandler),
      messageList.onNewMessage.subscribe((message) => {
        message.animate &&
          this.sound.play(v.SoundKey.IncomingMessage, b.ChannelType.Ui);
      }),
      S.isIpad())
    ) {
      const setTopTextAlignment = (value: boolean): void => {
        this.sidebarModel!.topTextLeftAlign = value;
      };
      (this.fullScreen.onChange.subscribe(setTopTextAlignment),
        this.disposables.add(() =>
          this.fullScreen.onChange.unsubscribe(setTopTextAlignment),
        ));
    }
    (this.uiScene.add(this.hud!), this.initHudEvents(this.hud!, messageList));
    const menu = (this.menu = constructReplayRuntime<ReplayMenu>(T.GameMenu, [
      this.gameMenuSubScreens,
      game,
      void 0,
      void 0,
      void 0,
      !0,
    ]));
    (menu.init(this.hud!),
      this.initGameMenuEvents(menu),
      this.disposables.add(menu, () => (this.menu = void 0)));
    const worldInteraction = constructReplayRuntime<unknown>(
      f.WorldInteractionFactory,
      [
        void 0,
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
        this.hud!.getTextColor(),
        this.runtimeVars.debugText,
        this.battleControlApi,
      ],
    );
    const playerUi = (this.playerUi = constructReplayRuntime<ReplayPlayerUi>(
      y.ObserverUi,
      [
        game,
        void 0,
        this.sidebarModel!,
        this.params!.replay,
        this.renderer,
        worldScene,
        this.sound,
        worldInteraction,
        menu,
        this.runtimeVars,
        this.strings,
        renderableManager,
        this.messageBoxApi,
        this.config.discordUrl,
      ],
    ));
    (playerUi.onPlayerChange.subscribe(({ player, sidebarModel }) => {
      ((this.sidebarModel = sidebarModel),
        this.rerenderHud(),
        this.worldView?.changeLocalPlayer(player),
        this.minimap!.changeLocalPlayer(player));
    }),
      playerUi.init(this.hud!),
      this.disposables.add(playerUi, () => (this.playerUi = void 0)));
  }
  initGameMenuEvents(menu: ReplayMenu): void {
    (menu.onOpen.subscribe(() => {
      this.hudPointerMode?.setMenuOpen(true);
      (this.pointer.unlock(), this.playerUi!.worldInteraction.setEnabled(!1));
    }),
      menu.onQuit.subscribe(async () => {
        (this.playerUi!.dispose(),
          this.gameTurnMgr!.dispose(),
          this.leaveAction());
      }),
      menu.onCancel.subscribe(() => {
        this.hudPointerMode?.setMenuOpen(false);
        (this.pointer.lock(), this.playerUi!.worldInteraction.setEnabled(!0));
      }));
  }
  initHudEvents(hud: ReplayHud, messageList: ReplayMessageList): void {
    hud.onCommandBarButtonClick.subscribe((button) => {
      switch (
        (this.sound.play(v.SoundKey.GenericClick, b.ChannelType.Ui), button)
      ) {
        case D.CommandBarButtonType.ReplayRewind:
          (async () => {
            const params = this.params!;
            (await this.onLeave(), await this.onEnter(params));
          })().catch((error: unknown) => console.error(error));
          break;
        case D.CommandBarButtonType.ReplayPlay:
          ((this.game!.desiredSpeed.value = this.baseSpeed!),
            mainThreadWatchdog.resume('replay_pause'),
            this.game!.speed.value === Number.EPSILON
              ? this.gameTurnMgr!.doGameTurn(performance.now())
              : this.game!.speed.value !== this.baseSpeed &&
                messageList.addSystemMessage(
                  this.strings.get("TS:ReplaySpeedConfirm", "1x"),
                  "grey",
                ));
          break;
        case D.CommandBarButtonType.ReplayPause:
          (this.game!.desiredSpeed.value = Number.EPSILON,
            mainThreadWatchdog.suspend('replay_pause'));
          break;
        case D.CommandBarButtonType.ReplaySpeed: {
          this.game!.speed.value === Number.EPSILON &&
            ((this.game!.desiredSpeed.value = this.baseSpeed!),
            mainThreadWatchdog.resume('replay_pause'),
            this.gameTurnMgr!.doGameTurn(performance.now()));
          let speed = Math.floor(
            this.game!.desiredSpeed.value / this.baseSpeed!,
          );
          ((speed = 16 === speed ? 1 : 2 * speed),
            (this.game!.desiredSpeed.value = speed * this.baseSpeed!),
            messageList.addSystemMessage(
              this.strings.get("TS:ReplaySpeedConfirm", speed + "x"),
              "grey",
            ));
          break;
        }
        default:
          console.warn("Unhandled command type " + button);
      }
    });
  }
  async onLeave(): Promise<void> {
    this.hudPointerMode?.dispose();
    this.hudPointerMode = undefined;
    (this.pointer.unlock(),
      this.gameAnimationLoop &&
        (this.gameAnimationLoop.destroy(),
        (this.gameAnimationLoop = void 0),
        this.uiAnimationLoop.start()),
      this.hud &&
        (this.uiScene.remove(this.hud),
        this.hud.destroy(),
        (this.hud = void 0)),
      this.gameTurnMgr?.dispose(),
      (this.gameTurnMgr = void 0),
      this.disposables.dispose());
  }
  handleError(
    error: unknown,
    message: string,
    suppressLeaveAction?: boolean,
    stage: 'load' | 'entity' | 'animation' | 'tile' | 'runtime' = 'runtime',
  ): void {
    reportBattleError(this.sentry, error, {
      screen: 'replay', stage, generalOptions: this.generalOptions, clientVersion: this.engineVersion,
    });
    (this.gameTurnMgr && this.gameTurnMgr.setErrorState(),
      this.pointer.unlock(),
      this.errorHandler.handle(
        error,
        message,
        suppressLeaveAction
          ? void 0
          : () => {
              this.leaveAction();
            },
      ),
      suppressLeaveAction && this.playerUi?.dispose());
  }
}
