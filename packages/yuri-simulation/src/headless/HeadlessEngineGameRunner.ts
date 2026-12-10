import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as THREE from "three";
import "../runtime/lzo1x";
import { Crc32 } from "../data/Crc32";
import { MapFile } from "../data/MapFile";
import { VirtualFile } from "../data/vfs/VirtualFile";
import { FileNotFoundError } from "../data/vfs/FileNotFoundError";
import { Engine } from "./EngineFacade";
import { EngineType } from "../engine/EngineType";
import { GameResSource } from "../engine/gameRes/GameResSource";
import { YURI_CDN_BASE_MIXES } from "../engine/resourceConfigs";
import {
  ActionFactory,
  ActionFactoryReg,
  ActionQueue,
  ActionType,
  AppLogger,
  GameApi,
  GameFactory,
  ProductionApi,
  resourceConfigs,
  ResourceType,
  theaterSpecificResources,
  TileSets,
  type HeadlessAction,
} from "./HeadlessGameFacade";
import { MixinRules } from "../game/ini/MixinRules";
import { GameStatus } from "../game/Game";
import { getYuriCdnTheaterResources } from "../engine/resourceConfigs";
import { BoxedVar } from "../util/BoxedVar";
import { asHeadlessFacade } from "./HeadlessBridge";
import {
  runtimePerformanceMonitor,
  type RuntimePerformanceSnapshot,
} from "../util/RuntimePerformanceMonitor";
import {
  GservConnection,
  type NetRateChange,
} from "../network/GservConnection";
import { Parser, type GameOptions } from "../network/gameopt/Parser";
import { Serializer } from "../network/gameopt/Serializer";
import { ActionSerializer } from "../network/gamestate/ActionSerializer";
import { LockstepManager } from "../network/gamestate/LockstepManager";
import { GameRes } from "../network/gameres/GameRes";
import { isValidQueuedResignCompletion } from "./HeadlessGameResPolicy";
import { prepareBattleGasParticles } from "../game/particle/prepareBattleGasParticles";
import { prepareBattleInfantryMutations } from "../game/gameobject/infantry/prepareBattleInfantryMutations";
import { prepareBattleDominatorAnimations } from "../game/superweapon/prepareBattleDominatorAnimations";
import { prepareBattleDeploymentAnimations } from "../game/art/prepareBattleDeploymentAnimations";
import { Replay } from "../network/gamestate/Replay";
import { ReplayRecorder } from "../network/gamestate/ReplayRecorder";
import { ReplayTurnManager } from "../network/gamestate/ReplayTurnManager";
import type {
  HeadlessAccount,
  HeadlessEngineGameSnapshot,
  HeadlessGameStartInfo,
  HeadlessRoomOptions,
  HeadlessRuntime,
} from "./types";
import type { HeadlessLogger } from "./HeadlessLogger";
import { HEADLESS_BUILD_ID } from "./HeadlessBuildInfo";
import {
  OVERLAY_FILE_NAMES,
  WERHDEXP_ARCHIVE_NAME,
  mountOverlayArchive,
  mountWerhdexpArchive,
  mountWerhdexpAudioBags,
  overlayDirectory,
  prependCurrentGeneration,
  type OverlayFileBytes,
} from "../engine/gameRes/CurrentGenResources";
import { version as overlayVersion } from "../version";

type ResourceLayout = {
  rootDir: string;
  resDir: string;
  runtimeDir: string;
  gameResBaseUrl: string;
  mapsBaseUrl: string;
};

type EngineResources = {
  layout: ResourceLayout;
  loadedTheaterMixes: Set<string>;
  cdnManifest: CdnManifest;
};

type CdnManifest = {
  version: number;
  format: string;
  checksums: Record<string, number | undefined>;
};

type GameLike = {
  currentTick: number;
  status: number;
  desiredSpeed: { value: number };
  events: unknown;
  init(localPlayer: unknown): void;
  start(): void;
  update(): void;
  dispose?(): void;
  getHash(): number;
  getPlayer(playerId: number): { name: string };
  getPlayerByName(name: string): unknown;
  getPlayerNumber(player: unknown): number;
  getCombatants(): Array<{
    name: string;
    isAi?: boolean;
    defeated?: boolean;
    dropped?: boolean;
  }>;
  getAllPlayers(): Array<{
    name: string;
    defeated?: boolean;
    dropped?: boolean;
  }>;
  debugGetState(): unknown;
  onEnd: {
    subscribe(listener: () => void): void;
    unsubscribe(listener: () => void): void;
  };
};

type QueueableAction = HeadlessAction;

type TelemetryRecord = Record<string, unknown> & {
  attackEffectiveness?: TelemetryRecord;
  attackOutcomeAdaptation?: TelemetryRecord;
  chronoAssault?: TelemetryRecord;
  combat?: TelemetryRecord;
  commitments?: unknown;
  current?: unknown;
  decision?: TelemetryRecord;
  details?: TelemetryRecord;
  economy?: TelemetryRecord;
  forces?: TelemetryRecord;
  insolventAttackRetry?: TelemetryRecord;
  localDefence?: TelemetryRecord;
  missions?: TelemetryRecord;
  performance?: TelemetryRecord;
  rulesDriven?: TelemetryRecord;
  strategyState?: TelemetryRecord;
};

function toTelemetryRecord(value: unknown): TelemetryRecord {
  return value !== null && typeof value === 'object'
    ? (value as TelemetryRecord)
    : {};
}

function hasTelemetryName(
  value: TelemetryRecord,
): value is TelemetryRecord & { name: string } {
  return typeof value.name === 'string';
}

let engineResourcesPromise: Promise<EngineResources> | undefined;
let engineResourcesKey: string | undefined;

export class HeadlessEngineGameRunner {
  private phase = "idle";
  private lastError: string | undefined;
  private actionsSent = 0;
  private actionsReceived = 0;
  private actionsProcessed = 0;
  private localResignActionsQueued = 0;
  private matchResolutionActionsQueued = 0;
  private lagState = false;
  private gameEnded = false;
  private hasRate = false;
  private turnLoop: EngineTurnLoop | undefined;
  private turnManager: LockstepManager | undefined;
  private game: GameLike | undefined;
  private matchResolver: HeadlessMatchResolver | undefined;
  private replay: Replay | undefined;
  private replayPath: string | undefined;
  private replayError: string | undefined;
  private replayPersisted = false;
  private gameEndWaiters: Array<() => void> = [];
  private readonly handleRateChange = (rateChange: NetRateChange): void => {
    this.turnManager?.setRate(rateChange);
    this.hasRate = true;
  };
  private onGameEnd = (): void => {
    this.gameEnded = true;
    this.phase = "ended";
    this.persistLocalReplay(true);
    for (const resolve of this.gameEndWaiters.splice(0)) resolve();
  };

  constructor(
    private readonly id: string,
    private readonly account: HeadlessAccount,
    private readonly runtime: HeadlessRuntime,
    private readonly gserv: GservConnection,
    private readonly logger: HeadlessLogger,
  ) {}

  async startHost(
    start: HeadlessGameStartInfo,
    gameOptions: GameOptions,
    room: HeadlessRoomOptions,
  ): Promise<void> {
    await this.startEngineGame(start, gameOptions, room);
  }

  async startJoiner(
    start: HeadlessGameStartInfo,
    gameOptions: GameOptions | undefined,
    room: HeadlessRoomOptions,
  ): Promise<void> {
    const resolvedOptions =
      gameOptions ?? new Parser().parseOptions(await this.gserv.gameOpts());
    await this.startEngineGame(start, resolvedOptions, room);
  }

  snapshot(): HeadlessEngineGameSnapshot {
    return {
      phase: this.phase,
      currentTick: this.game?.currentTick ?? 0,
      actionsSent: this.actionsSent,
      actionsReceived: this.actionsReceived,
      actionsProcessed: this.actionsProcessed,
      localResignActionsQueued: this.localResignActionsQueued,
      matchResolutionActionsQueued: this.matchResolutionActionsQueued,
      gameEnded: this.gameEnded,
      lagState: this.lagState,
      lastError: this.lastError,
      headlessBuildId: HEADLESS_BUILD_ID,
      gameResult: this.gameEnded ? this.createGameResultSnapshot() : undefined,
      sync: this.turnManager?.getSyncSnapshot(),
      replayPath: this.replayPath,
      replayError: this.replayError,
    };
  }

  waitForGameEnd(maxNetworkTurns: number): Promise<void> {
    if (this.gameEnded) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const watcher = setInterval(() => {
        if (this.gameEnded) {
          clearInterval(watcher);
          resolve();
          return;
        }
        if (this.lastError) {
          clearInterval(watcher);
          reject(new Error(this.lastError));
          return;
        }
        if (this.actionsSent >= maxNetworkTurns) {
          clearInterval(watcher);
          reject(
            new Error(
              `Timed out waiting for real game end after ${maxNetworkTurns} network turns`,
            ),
          );
        }
      }, 500);
      this.gameEndWaiters.push(() => {
        clearInterval(watcher);
        resolve();
      });
    });
  }

  async stop(): Promise<void> {
    this.phase = "stopping";
    this.turnLoop?.destroy();
    this.turnLoop = undefined;
    this.persistLocalReplay(this.gameEnded);
    this.gserv.onRateChange.unsubscribe(this.handleRateChange);
    this.turnManager?.dispose();
    this.turnManager = undefined;
    this.matchResolver = undefined;
    this.game?.onEnd.unsubscribe(this.onGameEnd);
    this.game?.dispose?.();
    this.game = undefined;
    this.phase = "stopped";
  }

  createGameResPacket(): Uint8Array {
    return this.createGameRes().toBinary();
  }

  private createGameRes(): GameRes {
    if (!this.game || !this.gameEnded) throw new Error('Cannot create game result before the game ends');
    const localPlayer = this.game.getPlayerByName(this.account.user) as
      | { defeated?: boolean; resigned?: boolean }
      | undefined;
    if (this.localResignActionsQueued > 0 && !localPlayer?.defeated && !localPlayer?.resigned) {
      throw new Error(
        `Headless local resignation was queued but not applied for ${this.account.user}`,
      );
    }
    const game = asHeadlessFacade<Parameters<GameRes['fromGame']>[0]>(this.game);
    const finished = !(game as typeof game & { alliances: { getHostilePlayers(): unknown[] } }).alliances.getHostilePlayers().length;
    const result = new GameRes().fromGame(game, true, {
      accountName: this.account.user,
      avgFps: 0,
      avgRtt: 0,
      clientVers: this.runtime.engineVersion,
      finished,
      gameSku: this.runtime.wolConfig.getClientSku(),
      outOfSync: false,
      pingsRecv: 0,
      pingsSent: 0,
      quit: false,
      suddenDisconnect: false,
    });
    const localResult = result.players.find((player) => player.name === this.account.user);
    if (
      this.localResignActionsQueued > 0 &&
      !isValidQueuedResignCompletion(localPlayer, localResult?.completionStatus)
    ) {
      throw new Error(
        `Headless local resignation produced invalid completion status ${localResult?.completionStatus ?? "missing"}`,
      );
    }
    return result;
  }

  private createGameResultSnapshot(): NonNullable<HeadlessEngineGameSnapshot['gameResult']> {
    if (!this.game) throw new Error('Cannot snapshot a game result before the game is initialized');
    const result = this.createGameRes();
    return {
      finished: result.client.finished,
      players: result.players.map((reportedPlayer) => {
        const player = this.game!.getPlayerByName(reportedPlayer.name) as
          | { defeated?: boolean; resigned?: boolean; dropped?: boolean }
          | undefined;
        return {
          name: reportedPlayer.name,
          completionStatus: reportedPlayer.completionStatus,
          defeated: player?.defeated === true,
          resigned: player?.resigned === true,
          dropped: player?.dropped === true,
        };
      }),
    };
  }

  private async startEngineGame(
    start: HeadlessGameStartInfo,
    gameOptions: GameOptions,
    room: HeadlessRoomOptions,
  ): Promise<void> {
    this.phase = "loading-resources";
    const resources = await ensureEngineResources(this.runtime, this.logger);
    this.phase = "creating-game";
    const game = await createGameInstance(
      resources,
      start,
      gameOptions,
      room,
      this.account.user,
    );
    this.game = game;
    game.onEnd.subscribe(this.onGameEnd);

    const actionFactory = new ActionFactory();
    // Browser gameplay suppresses its own resign/drop action because the UI has already applied the local lifecycle
    // transition before sending it. The headless bot has no such UI path, so every returned lockstep lifecycle action
    // must be applied exactly as replay playback applies it. Otherwise a local bot resignation is ignored and the
    // opponent's post-victory exit can be misreported as a headless win.
    new ActionFactoryReg().register(actionFactory, game, undefined);
    const actionQueue = new ActionQueue();
    const pushAction = actionQueue.push.bind(actionQueue);
    actionQueue.push = (...actions: Parameters<typeof pushAction>) => {
      this.localResignActionsQueued += actions.filter(
        (action) => (action as QueueableAction).actionType === ActionType.ResignGame,
      ).length;
      return pushAction(...actions);
    };
    const replay = new Replay();
    const replayEngineVersion = Engine.getVersion();
    if (this.runtime.engineVersion !== replayEngineVersion) {
      throw new Error(
        `Headless runtime engine version ${this.runtime.engineVersion} does not match replay engine version ${replayEngineVersion}`,
      );
    }
    replay.init(
      start.gameId,
      start.timestamp,
      gameOptions,
      replayEngineVersion,
      room.modHash,
    );
    this.replay = replay;
    const localPlayer = game.getPlayerByName(this.account.user);
    if (!localPlayer) {
      throw new Error(`Cannot record replay for missing player ${this.account.user}`);
    }
    const replayRecorder = new ReplayRecorder(
      replay,
      game.getPlayerNumber(localPlayer),
      gameOptions.humanPlayers,
      new ActionSerializer(),
    );
    const turnManager = new LockstepManager(
      game,
      this.gserv,
      new Parser(),
      new Serializer(),
      new ActionSerializer(),
      actionFactory,
      actionQueue,
      (info) => {
        this.handleTurnLoopError(
          new Error(
            `Headless engine desync detected: ${JSON.stringify({
              server: info,
              sync: turnManager.getSyncSnapshot(),
            })}`,
          ),
        );
      },
      AppLogger.get("headless-action"),
      AppLogger.get("headless-net"),
      undefined,
      replayRecorder,
      false,
      {
        gameId: String(start.gameId),
        mapName: gameOptions.mapName,
        officialMap: gameOptions.mapOfficial,
      },
    );
    this.turnManager = turnManager;
    this.matchResolver = HeadlessMatchResolver.create(
      gameOptions,
      this.account.user,
      room.matchResolveAfterTurns,
      actionFactory,
      actionQueue,
      () => {
        this.matchResolutionActionsQueued++;
      },
    );
    turnManager.init();
    turnManager.onActionsSent.subscribe(() => {
      this.actionsSent++;
    });
    turnManager.onActionsReceived.subscribe(() => {
      this.actionsReceived++;
    });
    turnManager.onActionsProcessed.subscribe(() => {
      this.actionsProcessed++;
    });
    turnManager.onLagStateChange.subscribe((lagState) => {
      this.lagState = lagState;
    });
    this.gserv.onRateChange.unsubscribe(this.handleRateChange);
    this.gserv.onRateChange.subscribe(this.handleRateChange);

    this.gserv.sendLoadedPercent(100);
    this.gserv.sendPlayerActive(true);
    game.start();
    this.turnLoop = new EngineTurnLoop(
      turnManager,
      () => this.hasRate && !this.gameEnded,
      () => {
        this.matchResolver?.update(this.actionsSent);
      },
      (error) => this.handleTurnLoopError(error),
    );
    this.turnLoop.start();
    this.phase = "in-game";
    this.logger.info("headless engine game started", {
      user: this.account.user,
      gameId: start.gameId,
      mapName: gameOptions.mapName,
      aiPlayers: gameOptions.aiPlayers.filter(Boolean).length,
      turnIntervalMillis: room.turnIntervalMillis,
      matchResolveAfterTurns: room.matchResolveAfterTurns,
    });
  }

  private handleTurnLoopError(error: unknown): void {
    this.lastError = error instanceof Error ? error.message : String(error);
    this.phase = "error";
    this.turnManager?.setErrorState();
    this.turnLoop?.destroy();
    this.persistLocalReplay(false);
    this.logger.error("headless engine turn loop failed", error);
  }

  private persistLocalReplay(complete: boolean): void {
    if (this.replayPersisted || !this.replay || !this.game) return;
    const outputDir = this.runtime.replayOutputDir;
    if (!outputDir) {
      this.replayError = "replay output directory is not configured";
      return;
    }
    try {
      this.replay.finish(this.game.currentTick);
      this.replay.debugInfo = JSON.stringify({
        source: "headless-ranked-local",
        complete,
        user: this.account.user,
        phase: this.phase,
        lastError: this.lastError,
        headlessBuildId: HEADLESS_BUILD_ID,
        engineVersion: this.runtime.engineVersion,
        siteUrl: this.runtime.siteUrl,
        sync: this.turnManager?.getSyncSnapshot(),
      });
      fs.mkdirSync(outputDir, { recursive: true, mode: 0o700 });
      const target = path.join(
        outputDir,
        `${Replay.sanitizeFileName(this.replay.gameId ?? this.id)}.rpl`,
      );
      const temporary = `${target}.tmp`;
      const serializedReplay = this.replay.serialize();
      this.validateLocalReplay(serializedReplay);
      fs.writeFileSync(temporary, serializedReplay, { mode: 0o600 });
      fs.renameSync(temporary, target);
      this.replayPath = target;
      this.replayPersisted = true;
      this.replayError = undefined;
    } catch (error) {
      this.replayError = error instanceof Error ? error.message : String(error);
      this.logger.error("failed to persist local headless replay", error);
    }
  }

  private validateLocalReplay(serializedReplay: string): void {
    if (!this.replay || !this.game) throw new Error("Cannot validate a replay before the game is initialized");
    const parsed = new Replay();
    parsed.unserialize(serializedReplay, {
      name: this.replay.name,
      timestamp: this.replay.timestamp ?? Date.now(),
    });
    const expectedEngineVersion = Engine.getVersion();
    if (parsed.engineVersion !== expectedEngineVersion) {
      throw new Error(
        `Recorded replay engine version ${parsed.engineVersion ?? "<missing>"} does not match browser engine version ${expectedEngineVersion}`,
      );
    }
    if (parsed.modHash !== this.replay.modHash) {
      throw new Error(`Recorded replay mod hash ${parsed.modHash ?? "<missing>"} does not match ${this.replay.modHash}`);
    }
    if (parsed.gameId !== this.replay.gameId || parsed.gameTimestamp !== this.replay.gameTimestamp) {
      throw new Error("Recorded replay identity does not match the ranked game");
    }
    if (parsed.endTick !== this.game.currentTick) {
      throw new Error(`Recorded replay end tick ${parsed.endTick ?? "<missing>"} does not match game tick ${this.game.currentTick}`);
    }
    let previousTick = -1;
    for (const event of parsed.getEvents()) {
      if (event.tickNo < previousTick || event.tickNo > parsed.endTick) {
        throw new Error(`Recorded replay has an out-of-order event at tick ${event.tickNo}`);
      }
      previousTick = event.tickNo;
    }
  }
}

class HeadlessMatchResolver {
  private queued = false;

  private constructor(
    private readonly actionFactory: InstanceType<typeof ActionFactory>,
    private readonly actionQueue: InstanceType<typeof ActionQueue>,
    private readonly afterTurns: number,
    private readonly onQueued: () => void,
  ) {}

  static create(
    gameOptions: GameOptions,
    localPlayerName: string,
    afterTurns: number | undefined,
    actionFactory: InstanceType<typeof ActionFactory>,
    actionQueue: InstanceType<typeof ActionQueue>,
    onQueued: () => void,
  ): HeadlessMatchResolver | undefined {
    if (!afterTurns || afterTurns < 1) return undefined;
    if (!shouldResolveHeadlessMatchAsLoss(gameOptions, localPlayerName))
      return undefined;
    return new HeadlessMatchResolver(
      actionFactory,
      actionQueue,
      afterTurns,
      onQueued,
    );
  }

  update(actionsSent: number): void {
    if (this.queued || actionsSent < this.afterTurns) return;
    this.queued = true;
    this.actionQueue.push(
      this.actionFactory.create(ActionType.ObserveGame) as QueueableAction,
    );
    this.onQueued();
  }
}

function shouldResolveHeadlessMatchAsLoss(
  gameOptions: GameOptions,
  localPlayerName: string,
): boolean {
  const playerIndex = gameOptions.humanPlayers.findIndex(
    (player) => player.name === localPlayerName,
  );
  if (playerIndex < 0) return false;
  if (gameOptions.hostTeams)
    return gameOptions.humanPlayers[playerIndex]?.teamId === 1;
  return playerIndex > 0;
}

class EngineTurnLoop {
  private stopped = false;
  private lastGameFrame = 0;
  private lastGameTurnMillis = 0;
  private startTime: number | undefined;

  constructor(
    private readonly turnManager: LockstepManager,
    private readonly canTick: () => boolean,
    private readonly beforeTurn: () => void,
    private readonly onError: (error: unknown) => void,
  ) {}

  start(): void {
    this.stopped = false;
    void this.run();
  }

  destroy(): void {
    this.stopped = true;
  }

  private async run(): Promise<void> {
    while (!this.stopped) {
      try {
        if (!this.canTick()) {
          await sleep(10);
          continue;
        }
        const now = performance.now();
        if (this.updateDeltaGameFrames(now) > 0) {
          this.beforeTurn();
          this.turnManager.doGameTurn(now);
        }
        await sleep(0);
      } catch (error) {
        this.stopped = true;
        this.onError(error);
      }
    }
  }

  private updateDeltaGameFrames(now: number): number {
    const turnMillis = this.turnManager.getTurnMillis();
    const resetFrames = turnMillis !== this.lastGameTurnMillis;
    this.lastGameTurnMillis = turnMillis;
    if (resetFrames) {
      this.lastGameFrame = 0;
      this.startTime = now;
    }
    if (this.startTime === undefined) {
      this.startTime = now;
      return 0;
    }
    const elapsed = now - this.startTime;
    const frame = Math.round(elapsed / turnMillis);
    const delta = frame - this.lastGameFrame;
    this.lastGameFrame = frame;
    return delta;
  }
}

async function ensureEngineResources(
  runtime: HeadlessRuntime,
  logger: HeadlessLogger,
): Promise<EngineResources> {
  const layout = resolveResourceLayout(runtime);
  const key = layout.rootDir;
  if (engineResourcesPromise) {
    if (engineResourcesKey !== key)
      throw new Error(
        `Headless engine resource root changed from ${engineResourcesKey} to ${key}`,
      );
    return engineResourcesPromise;
  }
  engineResourcesKey = key;
  engineResourcesPromise = initializeEngineResources(layout, logger);
  return engineResourcesPromise;
}

export async function prewarmHeadlessEngineResources(
  runtime: HeadlessRuntime,
  logger: HeadlessLogger,
): Promise<void> {
  const resources = await ensureEngineResources(runtime, logger);
  const files = [
    "build-gen.mix",
    "anims.mix",
    "vxl.mix",
    "isotemp.mix",
    "temperat.mix",
    "tem.mix",
    "isosnow.mix",
    "snow.mix",
    "sno.mix",
    "isourb.mix",
    "urban.mix",
    "urb.mix",
  ];
  for (const fileName of files) {
    await ensureCdnResourceFile(
      resources.layout,
      resources.cdnManifest,
      fileName,
      logger,
    );
  }
}

async function initializeEngineResources(
  layout: ResourceLayout,
  logger: HeadlessLogger,
): Promise<EngineResources> {
  const { getOriginPrivateDirectory } = await import("file-system-access");
  const nodeAdapter = await import("file-system-access/lib/adapters/node.js");
  const globals = globalThis as typeof globalThis & { THREE?: unknown };
  globals.THREE ??= THREE;
  const cdnManifest = await loadCdnManifest(layout, logger);

  AppLogger.useDefaults();
  AppLogger.setLevel(AppLogger.WARN);
  Engine.destroy();
  Engine.setActiveEngine(EngineType.YurisRevenge);
  Engine.initGameResSource(GameResSource.Cdn);

  const resHandle = await getOriginPrivateDirectory(
    nodeAdapter.default,
    layout.resDir,
  );
  const rfs = await Engine.initRfs(resHandle);
  const vfs = await Engine.initVfs(rfs, AppLogger.get("headless-vfs"));
  const exclude = ["keyboard.ini", "theme.ini"].map((fileName) =>
    Engine.getFileNameVariant(fileName),
  );
  await vfs.loadStandaloneFiles({ exclude });
  await vfs.loadExtraMixFiles(Engine.getActiveEngine());
  const nestedMixNames = mountWerhdexpArchive(
    vfs,
    fs.readFileSync(path.join(layout.resDir, WERHDEXP_ARCHIVE_NAME)),
  );
  mountOverlayArchive(vfs, loadOverlayFilesFromDisk(layout.resDir));
  const extraAudioBagNames = mountWerhdexpAudioBags(vfs);
  prependCurrentGeneration(vfs, {
    nestedMixNames,
    extraAudioBagNames,
    scope: "full",
  });
  for (const mixName of ["ini.mix", "ui.mix", "strings.mix"]) {
    await ensureCdnResourceFile(layout, cdnManifest, mixName, logger);
    await vfs.addMixFile(mixName);
  }
  const yuriMixes = YURI_CDN_BASE_MIXES.filter((name) => cdnManifest.checksums[name] !== undefined);
  for (const mixName of yuriMixes) {
    await ensureCdnResourceFile(layout, cdnManifest, mixName, logger);
    await vfs.addMixFile(mixName);
  }
  if (yuriMixes.length) await vfs.loadImplicitMixFiles(Engine.getActiveEngine());
  logger.info("headless engine resources ready", {
    rootDir: layout.rootDir,
    overlayVersion,
    nestedMixNames,
  });
  Engine.loadRules();

  return {
    layout,
    loadedTheaterMixes: new Set(),
    cdnManifest,
  };
}

async function createGameInstance(
  resources: EngineResources,
  start: HeadlessGameStartInfo,
  gameOptions: GameOptions,
  room: HeadlessRoomOptions,
  localPlayerName: string,
  replayMode = false,
): Promise<GameLike> {
  if (!Engine.vfs) throw new Error("Headless Engine VFS is not initialized");
  const mapFile = new MapFile(
    await loadMapFile(resources.layout, gameOptions.mapName),
  );
  await loadTheaterResources(resources, mapFile);

  const gameModes = Engine.getMpModes();
  const gameMode =
    gameModes.getById(gameOptions.gameMode) ?? gameModes.getAll()[0];
  if (!gameMode)
    throw new Error(`No game mode available for ${gameOptions.gameMode}`);
  const rulesOverride = Engine.getIni(gameMode.rulesOverride);
  const mixinRules = MixinRules.getTypes(gameOptions)
    .map((type) => Engine.mixinRulesFileNames.get(type))
    .filter((fileName): fileName is string => !!fileName)
    .map((fileName) => Engine.getIni(fileName));
  const theaterSettings = Engine.getTheaterSettings(
    Engine.getActiveEngine(),
    mapFile.theaterType,
  );
  const tileSets = new TileSets(
    Engine.getTheaterIni(Engine.getActiveEngine(), mapFile.theaterType),
  );
  tileSets.loadTileData(Engine.getTileData(), theaterSettings.extension);
  const game = GameFactory.create(
    mapFile,
    tileSets,
    Engine.getRules(),
    Engine.getArt(),
    Engine.getAi(),
    rulesOverride,
    mixinRules,
    start.gameId,
    start.timestamp,
    {
      ...gameOptions,
      gameMode: gameMode.id,
    },
    gameModes,
    replayMode,
    {},
    AppLogger.get("headless-ini"),
    new BoxedVar(false),
    new BoxedVar(0),
    AppLogger.get("headless-action"),
  ) as GameLike & Pick<InstanceType<typeof import('../game/Game').Game>, 'art' | 'rules' | 'gasClouds' | 'dominatorAnimations' | 'deploymentAnimations' | 'infantryMutations'>;
  if (Engine.getActiveEngine() === EngineType.YurisRevenge) {
    await Promise.all([
      prepareBattleGasParticles(game, Engine.vfs),
      prepareBattleDominatorAnimations(game, Engine.vfs),
      prepareBattleDeploymentAnimations(game, Engine.vfs),
      prepareBattleInfantryMutations(game, Engine.vfs),
    ]);
  }
  const localPlayer = game.getPlayerByName(localPlayerName);
  if (!localPlayer)
    throw new Error(
      `Local headless player "${localPlayerName}" not found in game`,
    );
  game.init(localPlayer);
  if (room.turnIntervalMillis <= 0)
    throw new Error("Invalid headless turn interval");
  return game;
}

async function loadMapFile(
  layout: ResourceLayout,
  mapName: string,
): Promise<VirtualFile> {
  if (!Engine.vfs) throw new Error("Headless Engine VFS is not initialized");
  try {
    return await Engine.vfs.openFileWithRfs(mapName);
  } catch (error) {
    if (!(error instanceof FileNotFoundError)) throw error;
  }
  const mapUrl = new URL(mapName, layout.mapsBaseUrl).toString();
  const response = await fetch(mapUrl);
  if (!response.ok) {
    throw new Error(`Failed to fetch map ${mapUrl}: ${response.status} ${response.statusText}`);
  }
  return VirtualFile.fromBytes(new Uint8Array(await response.arrayBuffer()), mapName);
}

async function loadTheaterResources(
  resources: EngineResources,
  mapFile: MapFile,
): Promise<void> {
  if (!Engine.vfs) throw new Error("Headless Engine VFS is not initialized");
  const engineType = Engine.getActiveEngine();
  const yuriMixes = engineType === EngineType.YurisRevenge
    ? Engine.getTheaterSettings(engineType, mapFile.theaterType).mixes : undefined;
  const resourceTypes = yuriMixes
    ? getYuriCdnTheaterResources(yuriMixes, name => resources.cdnManifest.checksums[name] !== undefined)
    : theaterSpecificResources.get(mapFile.theaterType);
  if (!resourceTypes)
    throw new Error(`Unsupported theater type ${mapFile.theaterType}`);
  const requiredTypes = [
    ResourceType.BuildGen,
    ResourceType.Anims,
    ResourceType.Vxl,
    ...resourceTypes,
  ];
  for (const resourceType of requiredTypes) {
    const config = resourceConfigs.get(resourceType);
    if (!config?.src || resources.loadedTheaterMixes.has(config.src)) continue;
    await ensureCdnResourceFile(
      resources.layout,
      resources.cdnManifest,
      config.src,
      undefined,
    );
    await Engine.vfs.addMixFile(config.src);
    resources.loadedTheaterMixes.add(config.src);
  }
  for (const name of yuriMixes ?? []) {
    if (Engine.vfs.hasArchive(name) || !Engine.vfs.fileExists(name)) continue;
    await Engine.vfs.addMixFile(name);
    resources.loadedTheaterMixes.add(name);
  }
}

async function loadCdnManifest(
  layout: ResourceLayout,
  logger: HeadlessLogger,
): Promise<CdnManifest> {
  const manifestPath = path.join(layout.resDir, "cdn-manifest.json");
  if (fs.existsSync(manifestPath)) {
    return JSON.parse(fs.readFileSync(manifestPath, "utf8")) as CdnManifest;
  }
  const manifestUrl = new URL(
    "manifest.json",
    layout.gameResBaseUrl,
  ).toString();
  const response = await fetch(manifestUrl);
  if (!response.ok)
    throw new Error(
      `Failed to fetch CDN manifest ${manifestUrl}: ${response.status} ${response.statusText}`,
    );
  const manifest = (await response.json()) as CdnManifest;
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, undefined, 2)}\n`);
  logger.info("headless CDN manifest cached", {
    manifestUrl,
    manifestPath,
  });
  return manifest;
}

async function ensureCdnResourceFile(
  layout: ResourceLayout,
  manifest: CdnManifest,
  fileName: string,
  logger: HeadlessLogger | undefined,
): Promise<void> {
  const localPath = path.join(layout.resDir, fileName);
  const checksum = manifest.checksums[fileName];
  if (checksum === undefined)
    throw new Error(`Missing checksum for CDN resource "${fileName}"`);
  if (fs.existsSync(localPath)) {
    const bytes = fs.readFileSync(localPath);
    const actualCrc = Crc32.calculateCrc(bytes);
    if (actualCrc === checksum) return;
    throw new Error(
      `Local CDN resource checksum mismatch for ${fileName}: ${actualCrc} != ${checksum}`,
    );
  }
  const sourceUrl = new URL(fileName, layout.gameResBaseUrl).toString();
  const url = appendChecksum(sourceUrl, checksum);
  const response = await fetch(url);
  if (!response.ok)
    throw new Error(
      `Failed to fetch CDN resource ${url}: ${response.status} ${response.statusText}`,
    );
  const bytes = new Uint8Array(await response.arrayBuffer());
  const actualCrc = Crc32.calculateCrc(bytes);
  if (actualCrc !== checksum)
    throw new Error(
      `Downloaded CDN resource checksum mismatch for ${fileName}: ${actualCrc} != ${checksum}`,
    );
  fs.mkdirSync(path.dirname(localPath), { recursive: true });
  fs.writeFileSync(localPath, bytes);
  logger?.info("headless CDN resource cached", {
    fileName,
    localPath,
    bytes: bytes.byteLength,
  });
}

function appendChecksum(url: string, checksum: number): string {
  const parsed = new URL(url);
  parsed.searchParams.set("h", String(checksum));
  return parsed.toString();
}

function loadOverlayFilesFromDisk(resDir: string): OverlayFileBytes[] {
  const overlayDir = path.join(resDir, overlayDirectory());
  return OVERLAY_FILE_NAMES.map((fileName) => ({
    fileName,
    bytes: new Uint8Array(fs.readFileSync(path.join(overlayDir, fileName))),
  }));
}

function resolveResourceLayout(runtime: HeadlessRuntime): ResourceLayout {
  const bundleDir = path.dirname(fileURLToPath(import.meta.url));
  const candidates = [
    runtime.resourceRoot,
    bundleDir,
    path.resolve(bundleDir, ".."),
    path.resolve(bundleDir, "../.."),
    path.resolve(process.cwd(), "dist/headless"),
    path.resolve(process.cwd(), "dist"),
    path.resolve(process.cwd(), "public"),
  ].filter((candidate): candidate is string => !!candidate);
  for (const candidate of candidates) {
    const root = path.resolve(candidate);
    const siteRoot = fs.existsSync(path.join(root, "res", WERHDEXP_ARCHIVE_NAME))
      ? root
      : fs.existsSync(path.join(root, WERHDEXP_ARCHIVE_NAME))
        ? path.dirname(root)
        : undefined;
    if (!siteRoot) continue;
    const layout = {
      rootDir: siteRoot,
      resDir: path.join(siteRoot, "res"),
      runtimeDir: path.join(siteRoot, "runtime"),
      gameResBaseUrl:
        runtime.gameResBaseUrl ?? new URL("v2/", runtime.siteUrl).toString(),
      mapsBaseUrl:
        runtime.mapsBaseUrl ?? new URL("map/", runtime.siteUrl).toString(),
    };
    if (fs.existsSync(path.join(layout.resDir, WERHDEXP_ARCHIVE_NAME)))
      return layout;
  }
  throw new Error(
    `Unable to locate headless resource root. Checked: ${candidates.join(", ")}`,
  );
}

function sleep(millis: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, millis));
}

type Bot3DiagnosticBot = {
  name: string;
  getTelemetrySnapshot?(): unknown;
  getSuperWeaponControllerSnapshot?(): unknown;
};

type Bot3DiagnosticGame = GameLike & {
  botManager?: {
    bots?: Map<unknown, Bot3DiagnosticBot>;
  };
};

export type Bot3ReplayDiagnosticResult = {
  gameId: string;
  timestamp: number;
  aiName: string | null;
  aiCountry: string | null;
  baseUnit: string[];
  startError: string | null;
  initialAiObjects: unknown[];
  samples: unknown[];
  finalAiObjects: unknown[];
  finalQueues: unknown[];
  finalTelemetry: unknown;
};

/**
 * Runs one replay header through the game engine without networking.
 * This is intentionally exported only for local diagnostics; production callers do not import it.
 */
export async function diagnoseBot3ReplayHeader(
  runtime: HeadlessRuntime,
  gameId: string,
  timestamp: number,
  gameOptions: GameOptions,
  maxTicks: number,
  logger: HeadlessLogger,
): Promise<Bot3ReplayDiagnosticResult> {
  const resources = await ensureEngineResources(runtime, logger);
  const localPlayerName = gameOptions.humanPlayers[0]?.name;
  if (!localPlayerName)
    throw new Error("Replay diagnostic requires one human player");
  const room: HeadlessRoomOptions = {
    description: "bot3 replay diagnostic",
    mapName: gameOptions.mapName,
    mapTitle: gameOptions.mapTitle,
    mapDigest: gameOptions.mapDigest,
    mapSizeBytes: gameOptions.mapSizeBytes,
    mapOfficial: gameOptions.mapOfficial,
    maxSlots: gameOptions.maxSlots,
    gameMode: gameOptions.gameMode,
    modHash: 0,
    privateGame: true,
    turnIntervalMillis: 200,
    aiPlayerCount: gameOptions.aiPlayers.filter(Boolean).length,
    aiDifficulty: gameOptions.aiPlayers.find(Boolean)?.difficulty ?? 0,
  };
  const game = (await createGameInstance(
    resources,
    { gameId, timestamp, gservUrl: "local://bot3-replay-diagnostic" },
    gameOptions,
    room,
    localPlayerName,
  )) as Bot3DiagnosticGame;
  const gameApi = new GameApi(game, true);
  const aiCombatant = game.getCombatants().find((combatant) => combatant.isAi);
  const aiName = aiCombatant?.name ?? null;
  const aiPlayer = aiName
    ? (game.getPlayerByName(aiName) as
        | { country?: { name?: string }; production?: unknown }
        | undefined)
    : undefined;
  const bot =
    aiCombatant && game.botManager?.bots
      ? game.botManager.bots.get(aiCombatant)
      : undefined;
  const snapshotObjects = (): unknown[] =>
    aiName
      ? gameApi
          .getVisibleUnits(aiName, "self")
          .map((unitId) => gameApi.getGameObjectData(unitId))
          .filter((value) => value !== undefined)
          .map((value) => ({
            id: value!.id,
            name: value!.name,
            rulesName: value!.rules.name,
            owner: value!.owner,
            type: value!.type,
            rx: value!.tile.rx,
            ry: value!.tile.ry,
          }))
      : [];
  const snapshotQueues = (): unknown[] => {
    if (!aiPlayer?.production) return [];
    const productionApi = new ProductionApi(aiPlayer.production);
    return new Array(6).fill(0).map((_value, queueType) => {
      const queue = productionApi.getQueueData(queueType);
      return {
        queueType,
        status: queue.status,
        size: queue.size,
        items: queue.items.map((item) => ({
          name: item.rules.name,
          quantity: item.quantity,
          progress: item.progress,
        })),
      };
    });
  };
  const initialAiObjects = snapshotObjects();
  const sampleTicks = new Set([
    0, 1, 12, 24, 36, 48, 60, 72, 84, 96, 108, 120, 300, 600, 1200,
  ]);
  const samples: unknown[] = [];
  let startError: string | null = null;
  try {
    game.start();
  } catch (error) {
    startError =
      error instanceof Error ? (error.stack ?? error.message) : String(error);
  }
  if (!startError) {
    while (game.currentTick < maxTicks && game.status !== GameStatus.Ended) {
      game.update();
      if (sampleTicks.has(game.currentTick)) {
        samples.push({
          tick: game.currentTick,
          aiObjects: snapshotObjects(),
          queues: snapshotQueues(),
          telemetry: bot?.getTelemetrySnapshot?.() ?? null,
        });
      }
    }
  }
  const result: Bot3ReplayDiagnosticResult = {
    gameId,
    timestamp,
    aiName,
    aiCountry: aiPlayer?.country?.name ?? null,
    baseUnit: [...gameApi.getGeneralRules().baseUnit],
    startError,
    initialAiObjects,
    samples,
    finalAiObjects: snapshotObjects(),
    finalQueues: snapshotQueues(),
    finalTelemetry: bot?.getTelemetrySnapshot?.() ?? null,
  };
  game.dispose?.();
  return result;
}

type ReplayExecutionObject = {
  id: number;
  owner: string;
  name: string;
  type: number;
  rx: number;
  ry: number;
  hitPoints: number | undefined;
  maxHitPoints: number | undefined;
  attackState: number | undefined;
  stance: number | undefined;
  buildStatus: number | undefined;
  isIdle: boolean | undefined;
  task: string | null;
  targetId: number | null;
  targetName: string | null;
  debugText: string | null;
};

type ReplayAiPeriodicSnapshot = {
  country: string | null;
  credits: number | null;
  ownValue: number | null;
  mobileCombatUnits: number | null;
  idleCombatUnits: number | null;
  forceCommitments: Record<
    string,
    {
      units: number | null;
      value: number | null;
      idleUnits: number | null;
      idleValue: number | null;
      idleFraction: number | null;
    }
  >;
  activeMissions: number | null;
  assignedUnits: number | null;
  attackMissions: Array<{
    name: string;
    state: string | null;
    unitCount: number | null;
    minimumUnits: number | null;
    targetRulesName: string | null;
    targetReason: string | null;
    launchCommittedUnits: number | null;
    launchCommittedValue: number | null;
    currentIdleUnitCount: number | null;
    closestObjectiveDistance: number | null;
    attackingStartedAtTick: number | null;
    firstContactAtTick: number | null;
    firstAttackDecisionTick: number | null;
    firstEffectiveHitTick: number | null;
    lastEffectiveHitTick: number | null;
    lastObjectiveProgressTick: number | null;
    lastLegalTargetTick: number | null;
    lockedTargetScans: number | null;
    lockedTargetScansWithoutEffect: number | null;
    routeProgressTimeouts: number | null;
    effectiveEnemyValue: number | null;
    effectiveOwnAttritionValue: number | null;
    battlefieldReinforcementRequests: number | null;
    battlefieldReinforcementUnits: number | null;
    battlefieldReinforcementArbitrationDeferrals: number | null;
  }>;
  defenceMissions: Array<{
    name: string;
    unitCount: number | null;
    unitIds: number[];
    anchorUnitId: number | null;
    maximumAssignedUnits: number | null;
    lastHostileSignature: string | null;
  }>;
  kills: number | null;
  losses: number | null;
  enemyValueDestroyed: number | null;
  ownValueLost: number | null;
  launchedMissions: number | null;
  effectiveMissions: number | null;
  attackCommittedUnits: number | null;
  attackEffectiveEnemyValue: number | null;
  attackTradeRatio: number | null;
  attackAuthorized: boolean | null;
  baseEmergencyActive: boolean | null;
  localHostileCount: number | null;
  harvesterHarassmentContracts: number | null;
  harvesterHarassmentCooldownSuppressions: number | null;
  insolventRetryDecision: string | null;
  decisionMeanMs: number | null;
  decisionMaxMs: number | null;
};

export type Bot3ReplayExecutionDiagnosticResult = {
  schemaVersion: 2;
  objectTraceMode: "full" | "periodic-only";
  periodicIntervalTicks: number;
  periodicOffsetTicks: number;
  localPlayerName: string;
  stopReason: "replay-end" | "game-end" | "chrono-handoff-window";
  gameId: string;
  timestamp: number;
  mapName: string;
  endTick: number;
  finalGameHash: number;
  replayEventCount: number;
  aiName: string | null;
  aiCountry: string | null;
  aiPlayers: Array<{ name: string; country: string | null }>;
  humanActionLog: string[];
  objectLifecycle: Array<{
    tick: number;
    event: "spawn" | "unspawn" | "morph";
    object: ReplayExecutionObject;
  }>;
  focusTrace: Array<{ tick: number; objects: ReplayExecutionObject[] }>;
  periodic: Array<{
    tick: number;
    gameHash: number;
    compositions: Record<string, Record<string, number>>;
    localPlayerObjects: ReplayExecutionObject[];
    strategicObjects: Record<string, ReplayExecutionObject[]>;
    queues: Record<string, unknown[]>;
    ai: Record<string, ReplayAiPeriodicSnapshot>;
    superWeapons: unknown[];
  }>;
  finalSuperWeapons: unknown[];
  finalSuperWeaponController: unknown;
  finalTelemetry: unknown;
  finalSuperWeaponControllersByAi: Record<string, unknown>;
  finalTelemetryByAi: Record<string, unknown>;
  runtimePerformance: RuntimePerformanceSnapshot;
};

/** Replays the recorded human actions while the exact bundled deterministic AI recomputes its own lockstep actions. */
/** The parts `Game.getHash` combines, so a mismatch can be traced to one of them. */
export interface ReplayHashDetail {
  tick: number;
  lastRandom: number | null;
  nextObjectId: number;
  alliances: number;
  players: Array<{ name: string; hash: number; state?: unknown }>;
  gameTraits: number[];
  objects: Array<{
    id: number;
    name: string;
    hash: number;
    traitHashes?: string[];
    x: number;
    y: number;
    z: number;
  }>;
}

export interface ReplayGameHashTrace {
  gameId: string;
  timestamp: number;
  mapName: string;
  replayEndTick: number;
  /** `[currentTick, Game.getHash()]` after each `doGameTurn`, in order. */
  hashes: Array<[number, number]>;
  /** The actions the bots issue, as `BotManager.update` processes them: the update's start tick, the player, the payload. */
  botActions?: Array<{ tick: number; player: string; id: number; params: number[] }>;
  /** The draws from the game's generator made while a bot decides: `[tick, method, min, max, value]`. */
  botDraws?: Array<[number, string, number | null, number | null, number]>;
  /** Component breakdown for the first `detailTicks` turns. */
  detail: ReplayHashDetail[];
}

type HashDetailGame = {
  prng: { getLastRandom(): number | undefined };
  nextObjectId: { value: number };
  alliances: { getHash(): number };
  playerList: { getAll(): Array<{ name: string; getHash(): number }> };
  traits: { getAll(): Array<{ getHash?(): number }> };
  world: {
    getAllObjects(): Array<{
      id: number;
      name: string;
      getHash(): number;
      position?: { worldPosition?: { x: number; y: number; z: number } };
    }>;
  };
};

function snapshotHashDetail(game: unknown, tick: number): ReplayHashDetail {
  const source = game as HashDetailGame;
  return {
    tick,
    lastRandom: source.prng.getLastRandom() ?? null,
    nextObjectId: source.nextObjectId.value,
    alliances: source.alliances.getHash(),
    players: source.playerList
      .getAll()
      .map((player) => ({ name: player.name, hash: player.getHash(), state: (player as unknown as { debugGetState?: () => unknown }).debugGetState?.() })),
    gameTraits: source.traits.getAll().map((trait) => trait.getHash?.() ?? 0),
    objects: source.world.getAllObjects().map((object) => ({
      id: object.id,
      name: object.name,
      hash: object.getHash(),
      traitHashes: process.env.RA2WEB_REPLAY_TRAIT_HASHES ? (object as unknown as { traits: { getAll(): unknown[] } }).traits.getAll().map((trait: unknown) => `${(trait as { constructor: { name: string } }).constructor.name}:${(trait as { getHash?(): number }).getHash?.() ?? 0}`) : undefined,
      x: object.position?.worldPosition?.x ?? 0,
      y: object.position?.worldPosition?.y ?? 0,
      z: object.position?.worldPosition?.z ?? 0,
    })),
  };
}

/**
 * Runs a recorded replay through the real engine and records `Game.getHash()`
 * after every turn. This is the reference the Rust simulation is compared to.
 */
export async function traceReplayGameHashes(
  runtime: HeadlessRuntime,
  replayData: string,
  maxTicks: number,
  logger: HeadlessLogger,
  options: { localPlayerName?: string; detailTicks?: number; detailFrom?: number } = {},
): Promise<ReplayGameHashTrace> {
  const replay = new Replay();
  replay.unserialize(replayData, {
    name: "replay-hash-trace",
    timestamp: Date.now(),
  });
  const gameOptions = replay.gameOpts;
  if (
    !gameOptions ||
    replay.gameId === undefined ||
    replay.gameTimestamp === undefined ||
    replay.endTick === undefined
  ) {
    throw new Error("Replay hash trace requires a complete replay");
  }
  const resources = await ensureEngineResources(runtime, logger);
  const localPlayerName =
    options.localPlayerName ?? gameOptions.humanPlayers[0]?.name;
  if (!localPlayerName)
    throw new Error("Replay hash trace requires one human player");
  const room: HeadlessRoomOptions = {
    description: "replay hash trace",
    mapName: gameOptions.mapName,
    mapTitle: gameOptions.mapTitle,
    mapDigest: gameOptions.mapDigest,
    mapSizeBytes: gameOptions.mapSizeBytes,
    mapOfficial: gameOptions.mapOfficial,
    maxSlots: gameOptions.maxSlots,
    gameMode: gameOptions.gameMode,
    modHash: replay.modHash ?? 0,
    privateGame: true,
    turnIntervalMillis: 200,
    aiPlayerCount: gameOptions.aiPlayers.filter(Boolean).length,
    aiDifficulty: gameOptions.aiPlayers.find(Boolean)?.difficulty ?? 0,
  };
  const game = await createGameInstance(
    resources,
    {
      gameId: replay.gameId,
      timestamp: replay.gameTimestamp,
      gservUrl: "local://replay-hash-trace",
    },
    gameOptions,
    room,
    localPlayerName,
    // This parameter disables stalemate detection; match the actual ReplayScreen loader flag.
    gameOptions.humanPlayers.length === 1,
  );
  if (process.env.RA2WEB_REPLAY_TILE_TRACE) {
    for (const pair of process.env.RA2WEB_REPLAY_TILE_TRACE.split(";")) {
      const [rx, ry] = pair.split(",").map(Number);
      const tile = (game as any).map.tiles.getByMapCoords(rx, ry);
      process.stderr.write(`tile ${rx},${ry} z=${tile?.z} ramp=${tile?.rampType} land=${tile?.landType}\n`);
    }
  }
  const actionFactory = new ActionFactory();
  new ActionFactoryReg().register(actionFactory, game, undefined);
  const replayTurnManager = new ReplayTurnManager(
    asHeadlessFacade(game),
    replay,
    actionFactory,
    { debug: () => undefined },
  );
  replayTurnManager.init();
  game.start();
  const stopTick = Math.min(replay.endTick, Math.max(0, maxTicks));
  const botActions: NonNullable<ReplayGameHashTrace["botActions"]> = [];
  const botDraws: NonNullable<ReplayGameHashTrace["botDraws"]> = [];
  {
    const manager = (game as any).botManager;
    if (manager?.actionQueue?.dequeueAll) {
      const dequeue = manager.actionQueue.dequeueAll.bind(manager.actionQueue);
      manager.actionQueue.dequeueAll = () => {
        const actions = dequeue();
        for (const action of actions)
          botActions.push({ tick: game.currentTick, player: action.player.name, id: action.actionType, params: Array.from(action.serialize() as Uint8Array) });
        return actions;
      };
      let deciding = false;
      for (const bot of manager.bots.values()) {
        const decide = bot.onGameTick.bind(bot);
        bot.onGameTick = (api: unknown) => {
          deciding = true;
          try {
            return decide(api);
          } finally {
            deciding = false;
          }
        };
      }
      const prng = (game as any).prng;
      for (const method of ["generateRandom", "generateRandomInt"]) {
        const original = prng[method].bind(prng);
        prng[method] = (min?: number, max?: number) => {
          const value = original(min, max);
          if (deciding) botDraws.push([game.currentTick, method, min ?? null, max ?? null, value]);
          return value;
        };
      }
    }
  }
  const hashes: Array<[number, number]> = [];
  const detail: ReplayHashDetail[] = [];
  const detailTicks = options.detailTicks ?? 0;
  const detailFrom = options.detailFrom ?? 0;
  try {
    while (game.currentTick <= stopTick && game.status !== GameStatus.Ended) {
      replayTurnManager.doGameTurn(0);
      hashes.push([game.currentTick, game.getHash()]);
      if (hashes.length <= detailTicks)
        detail.push(hashes.length >= detailFrom ? snapshotHashDetail(game, game.currentTick) : (null as unknown as ReplayHashDetail));
    }
  } finally {
    game.dispose?.();
  }
  return {
    gameId: replay.gameId,
    timestamp: replay.gameTimestamp,
    mapName: gameOptions.mapName,
    replayEndTick: replay.endTick,
    hashes,
    botActions,
    botDraws,
    detail,
  };
}

export async function diagnoseBot3ReplayExecution(
  runtime: HeadlessRuntime,
  replayData: string,
  maxTicks: number,
  logger: HeadlessLogger,
  options: {
    objectTraceMode?: "full" | "periodic-only";
    periodicIntervalTicks?: number;
    periodicOffsetTicks?: number;
    localPlayerName?: string;
    stopAfterChronoHandoffTicks?: number;
  } = {},
): Promise<Bot3ReplayExecutionDiagnosticResult> {
  const replay = new Replay();
  replay.unserialize(replayData, {
    name: "bot3-full-replay-diagnostic",
    timestamp: Date.now(),
  });
  const gameOptions = replay.gameOpts;
  if (
    !gameOptions ||
    replay.gameId === undefined ||
    replay.gameTimestamp === undefined ||
    replay.endTick === undefined
  ) {
    throw new Error("Replay diagnostic requires a complete replay");
  }
  const resources = await ensureEngineResources(runtime, logger);
  const localPlayerName =
    options.localPlayerName ?? gameOptions.humanPlayers[0]?.name;
  if (!localPlayerName)
    throw new Error("Replay diagnostic requires one human player");
  if (!gameOptions.humanPlayers.some((player) => player?.name === localPlayerName)) {
    throw new Error(`Replay diagnostic player not found: ${localPlayerName}`);
  }
  const room: HeadlessRoomOptions = {
    description: "bot3 full replay diagnostic",
    mapName: gameOptions.mapName,
    mapTitle: gameOptions.mapTitle,
    mapDigest: gameOptions.mapDigest,
    mapSizeBytes: gameOptions.mapSizeBytes,
    mapOfficial: gameOptions.mapOfficial,
    maxSlots: gameOptions.maxSlots,
    gameMode: gameOptions.gameMode,
    modHash: replay.modHash ?? 0,
    privateGame: true,
    turnIntervalMillis: 200,
    aiPlayerCount: gameOptions.aiPlayers.filter(Boolean).length,
    aiDifficulty: gameOptions.aiPlayers.find(Boolean)?.difficulty ?? 0,
  };
  const game = (await createGameInstance(
    resources,
    {
      gameId: replay.gameId,
      timestamp: replay.gameTimestamp,
      gservUrl: "local://bot3-full-replay-diagnostic",
    },
    gameOptions,
    room,
    localPlayerName,
    true,
  )) as Bot3DiagnosticGame & {
    getObjectById?(id: number): {
      debugText?: unknown;
      rules?: { name?: string };
      unitOrderTrait?: { getCurrentTask?(): unknown };
    } | undefined;
  };
  const gameApi = new GameApi(game, true);
  const combatants = game.getCombatants();
  const aiCombatants = combatants.filter((combatant) => combatant.isAi);
  const aiCombatant = aiCombatants[0];
  const aiName = aiCombatant?.name ?? null;
  const aiPlayer = aiName
    ? (game.getPlayerByName(aiName) as
        | { country?: { name?: string }; production?: unknown }
        | undefined)
    : undefined;
  const bot =
    aiCombatant && game.botManager?.bots
      ? game.botManager.bots.get(aiCombatant)
      : undefined;
  const aiEntries = aiCombatants.map((combatant) => {
    const player = game.getPlayerByName(combatant.name) as
      | { country?: { name?: string } }
      | undefined;
    return {
      combatant,
      player,
      bot: game.botManager?.bots?.get(combatant),
    };
  });
  const finiteNumber = (value: unknown): number | null =>
    typeof value === "number" && Number.isFinite(value) ? value : null;
  const snapshotAi = (): Record<string, ReplayAiPeriodicSnapshot> =>
    Object.fromEntries(
      aiEntries.map(({ combatant, player, bot: aiBot }) => {
        const telemetry = toTelemetryRecord(aiBot?.getTelemetrySnapshot?.());
        const missions = toTelemetryRecord(telemetry.missions);
        const forces = toTelemetryRecord(telemetry.forces);
        const combat = toTelemetryRecord(telemetry.combat);
        const effectiveness = toTelemetryRecord(combat.attackEffectiveness);
        const strategyState = toTelemetryRecord(telemetry.strategyState);
        const rulesDriven = toTelemetryRecord(strategyState.rulesDriven);
        const performance = toTelemetryRecord(telemetry.performance);
        const currentMissions = Array.isArray(missions.current)
          ? missions.current.filter(
              (mission: unknown): mission is TelemetryRecord =>
                mission !== null && typeof mission === 'object',
            )
          : [];
        const attackMissions = currentMissions
          .filter(
            (mission): mission is TelemetryRecord & { name: string } =>
              hasTelemetryName(mission) &&
              (mission.name.startsWith("attack_") ||
                mission.name.startsWith("chrono-assault-")),
          )
          .sort((left, right) => String(left.name).localeCompare(String(right.name)))
          .map((mission) => ({
            name: mission.name,
            state: typeof mission.state === "string" ? mission.state : null,
            unitCount: finiteNumber(mission.unitCount),
            minimumUnits: finiteNumber(mission.minimumUnits),
            targetRulesName:
              typeof mission?.details?.targetRulesName === "string"
                ? mission.details.targetRulesName
                : null,
            targetReason:
              typeof mission?.details?.targetReason === "string"
                ? mission.details.targetReason
                : null,
            launchCommittedUnits: finiteNumber(
              mission?.details?.launchCommittedUnits,
            ),
            launchCommittedValue: finiteNumber(
              mission?.details?.launchCommittedValue,
            ),
            currentIdleUnitCount: finiteNumber(
              mission?.details?.currentIdleUnitCount,
            ),
            closestObjectiveDistance: finiteNumber(
              mission?.details?.closestObjectiveDistance,
            ),
            attackingStartedAtTick: finiteNumber(
              mission?.details?.attackingStartedAtTick,
            ),
            firstContactAtTick: finiteNumber(
              mission?.details?.firstContactAtTick,
            ),
            firstAttackDecisionTick: finiteNumber(
              mission?.details?.firstAttackDecisionTick,
            ),
            firstEffectiveHitTick: finiteNumber(
              mission?.details?.firstEffectiveHitTick,
            ),
            lastEffectiveHitTick: finiteNumber(
              mission?.details?.lastEffectiveHitTick,
            ),
            lastObjectiveProgressTick: finiteNumber(
              mission?.details?.lastObjectiveProgressTick,
            ),
            lastLegalTargetTick: finiteNumber(
              mission?.details?.lastLegalTargetTick,
            ),
            lockedTargetScans: finiteNumber(
              mission?.details?.lockedTargetScans,
            ),
            lockedTargetScansWithoutEffect: finiteNumber(
              mission?.details?.lockedTargetScansWithoutEffect,
            ),
            routeProgressTimeouts: finiteNumber(
              mission?.details?.routeProgressTimeouts,
            ),
            effectiveEnemyValue: finiteNumber(
              mission?.details?.effectiveEnemyValue,
            ),
            effectiveOwnAttritionValue: finiteNumber(
              mission?.details?.effectiveOwnAttritionValue,
            ),
            battlefieldReinforcementRequests: finiteNumber(
              mission?.details?.battlefieldReinforcementRequests,
            ),
            battlefieldReinforcementUnits: finiteNumber(
              mission?.details?.battlefieldReinforcementUnits,
            ),
            battlefieldReinforcementArbitrationDeferrals: finiteNumber(
              mission?.details?.battlefieldReinforcementArbitrationDeferrals,
            ),
          }));
        const defenceMissions = currentMissions
          .filter(
            (mission): mission is TelemetryRecord & { name: string } =>
              hasTelemetryName(mission) &&
              mission.name.startsWith("globalDefence."),
          )
          .sort((left, right) => String(left.name).localeCompare(String(right.name)))
          .map((mission) => ({
            name: mission.name,
            unitCount: finiteNumber(mission.unitCount),
            unitIds: Array.isArray(mission.unitIds)
              ? mission.unitIds.filter(
                  (unitId: unknown): unitId is number =>
                    typeof unitId === "number" && Number.isFinite(unitId),
                )
              : [],
            maximumAssignedUnits: finiteNumber(
              mission?.details?.maximumAssignedUnits,
            ),
            anchorUnitId: finiteNumber(mission?.details?.anchorUnitId),
            lastHostileSignature:
              typeof mission?.details?.lastHostileSignature === "string"
                ? mission.details.lastHostileSignature
                : null,
          }));
        const forceCommitments =
          forces.commitments !== null &&
          typeof forces.commitments === "object"
            ? Object.fromEntries(
                Object.entries(forces.commitments)
                  .sort(([left], [right]) => left.localeCompare(right))
                  .map(([name, rawMetric]) => {
                    const metric = toTelemetryRecord(rawMetric);
                    return [
                      name,
                      {
                        units: finiteNumber(metric?.units),
                        value: finiteNumber(metric?.value),
                        idleUnits: finiteNumber(metric?.idleUnits),
                        idleValue: finiteNumber(metric?.idleValue),
                        idleFraction: finiteNumber(metric?.idleFraction),
                      },
                    ];
                  }),
              )
            : {};
        return [
          combatant.name,
          {
            country: player?.country?.name ?? null,
            credits: finiteNumber(toTelemetryRecord(telemetry.economy).credits),
            ownValue: finiteNumber(toTelemetryRecord(telemetry.economy).ownValue),
            mobileCombatUnits: finiteNumber(
              forces.mobileCombatUnits,
            ),
            idleCombatUnits: finiteNumber(forces.idleCombatUnits),
            forceCommitments,
            activeMissions: finiteNumber(missions.active),
            assignedUnits: finiteNumber(missions.assignedUnits),
            attackMissions,
            defenceMissions,
            kills: finiteNumber(combat.kills),
            losses: finiteNumber(combat.losses),
            enemyValueDestroyed: finiteNumber(
              combat.enemyValueDestroyed,
            ),
            ownValueLost: finiteNumber(combat.ownValueLost),
            launchedMissions: finiteNumber(
              effectiveness.launchedMissions,
            ),
            effectiveMissions: finiteNumber(
              effectiveness.effectiveMissions,
            ),
            attackCommittedUnits: finiteNumber(
              effectiveness.launchCommittedUnits,
            ),
            attackEffectiveEnemyValue: finiteNumber(
              effectiveness.effectiveEnemyValue,
            ),
            attackTradeRatio: finiteNumber(
              effectiveness.missionAttributedValueTradeRatio,
            ),
            attackAuthorized:
              typeof strategyState.attackAuthorized === "boolean"
                ? strategyState.attackAuthorized
                : null,
            baseEmergencyActive:
              typeof rulesDriven.localDefence?.baseEmergencyActive === "boolean"
                ? rulesDriven.localDefence.baseEmergencyActive
                : null,
            localHostileCount: finiteNumber(
              rulesDriven.localDefence?.hostileCount,
            ),
            harvesterHarassmentContracts: finiteNumber(
              rulesDriven.attackOutcomeAdaptation?.harvesterHarassmentContracts,
            ),
            harvesterHarassmentCooldownSuppressions: finiteNumber(
              rulesDriven.attackOutcomeAdaptation?.harvesterHarassmentCooldownSuppressions,
            ),
            insolventRetryDecision:
              typeof rulesDriven.insolventAttackRetry?.decision === "string"
                ? rulesDriven.insolventAttackRetry.decision
                : null,
            decisionMeanMs: finiteNumber(
              performance.decision?.meanMs,
            ),
            decisionMaxMs: finiteNumber(
              performance.decision?.maxMs,
            ),
          } satisfies ReplayAiPeriodicSnapshot,
        ];
      }),
    );
  const focusRules = new Set(["ORCA", "J5", "DEST2", "ASWPLC", "ZEP", "MSAM"]);
  const snapshotObjects = (): ReplayExecutionObject[] =>
    combatants.flatMap((combatant) =>
      gameApi
        .getVisibleUnits(combatant.name, "self")
        .map((unitId) => {
          // Visible-unit indexes can retain an id for the remainder of the tick in which
          // the underlying object is destroyed. Diagnostics must skip that transient id
          // instead of changing or aborting the replay simulation.
          try {
            const object = gameApi.getGameObjectData(unitId);
            if (!object) return null;
            const unit = gameApi.getUnitData(unitId);
            const raw = game.getObjectById?.(object.id);
            const task = raw?.unitOrderTrait?.getCurrentTask?.();
            const taskRecord = toTelemetryRecord(task);
            const taskTarget = toTelemetryRecord(taskRecord.target);
            const target = toTelemetryRecord(
              taskTarget.obj ?? taskRecord.targetObject ?? taskRecord.target,
            );
            let targetObject: ReturnType<NonNullable<typeof game.getObjectById>> | undefined;
            if (typeof target.id === 'number') {
              try {
                targetObject = game.getObjectById?.(target.id);
              } catch {
                targetObject = undefined;
              }
            }
            return {
              id: object.id,
              owner: combatant.name,
              name: object.rules.name,
              type: object.type,
              rx: object.tile.rx,
              ry: object.tile.ry,
              hitPoints: object.hitPoints,
              maxHitPoints: object.maxHitPoints,
              attackState: unit?.attackState,
              stance: unit?.stance,
              buildStatus: unit?.buildStatus,
              isIdle: unit?.isIdle,
              task: typeof task?.constructor?.name === 'string' ? task.constructor.name : null,
              targetId: typeof target.id === 'number' ? target.id : null,
              targetName: targetObject?.rules?.name ?? null,
              debugText:
                typeof raw?.debugText === "string" ? raw.debugText : null,
            } as ReplayExecutionObject;
          } catch {
            return null;
          }
        })
        .filter((object): object is ReplayExecutionObject => object !== null),
    );
  const snapshotQueues = (): Record<string, unknown[]> =>
    Object.fromEntries(
      combatants.map((combatant) => {
        const player = game.getPlayerByName(combatant.name) as
          | { production?: unknown }
          | undefined;
        if (!player?.production) return [combatant.name, []];
        const production = new ProductionApi(player.production);
        return [
          combatant.name,
          new Array(6).fill(0).map((_value, queueType) => {
            const queue = production.getQueueData(queueType);
            return {
              queueType,
              status: queue.status,
              items: queue.items.map((item) => ({
                name: item.rules.name,
                quantity: item.quantity,
                progress: item.progress,
              })),
            };
          }),
        ];
      }),
    );
  const composition = (
    objects: ReplayExecutionObject[],
  ): Record<string, Record<string, number>> =>
    Object.fromEntries(
      combatants.map((combatant) => [
        combatant.name,
        objects
          .filter((object) => object.owner === combatant.name)
          .reduce<Record<string, number>>((counts, object) => {
            counts[object.name] = (counts[object.name] ?? 0) + 1;
            return counts;
          }, {}),
      ]),
    );

  const humanActionLog: string[] = [];
  const actionFactory = new ActionFactory();
  new ActionFactoryReg().register(actionFactory, game, undefined);
  const replayTurnManager = new ReplayTurnManager(
    asHeadlessFacade(game),
    replay,
    actionFactory,
    {
      debug: (message: string) => humanActionLog.push(message),
    },
  );
  const objectLifecycle: Bot3ReplayExecutionDiagnosticResult["objectLifecycle"] =
    [];
  const focusTrace: Bot3ReplayExecutionDiagnosticResult["focusTrace"] = [];
  const periodic: Bot3ReplayExecutionDiagnosticResult["periodic"] = [];
  runtimePerformanceMonitor.setEnabled(true, false);
  runtimePerformanceMonitor.reset();
  const objectTraceMode = options.objectTraceMode ?? "full";
  const periodicIntervalTicks = options.periodicIntervalTicks ?? 300;
  const periodicOffsetTicks = options.periodicOffsetTicks ?? 0;
  if (
    !Number.isSafeInteger(periodicIntervalTicks) ||
    periodicIntervalTicks < 1
  ) {
    throw new Error("Replay periodic interval must be a positive integer");
  }
  if (
    !Number.isSafeInteger(periodicOffsetTicks) ||
    periodicOffsetTicks < 0 ||
    periodicOffsetTicks >= periodicIntervalTicks
  ) {
    throw new Error("Replay periodic offset must be within the interval");
  }
  let previous = new Map<string, ReplayExecutionObject>();
  if (objectTraceMode === "full") {
    previous = new Map(
      snapshotObjects().map((object) => [`${object.owner}:${object.id}`, object]),
    );
    for (const object of previous.values())
      objectLifecycle.push({ tick: 0, event: "spawn", object });
  }

  replayTurnManager.init();
  game.start();
  const stopTick = Math.min(replay.endTick, Math.max(0, maxTicks));
  let chronoHandoffObservedAtTick: number | null = null;
  let stopReason: Bot3ReplayExecutionDiagnosticResult["stopReason"] =
    "replay-end";
  while (game.currentTick <= stopTick && game.status !== GameStatus.Ended) {
    replayTurnManager.doGameTurn(0);
    const periodicTick =
      game.currentTick === 1 ||
      (game.currentTick - periodicOffsetTicks) % periodicIntervalTicks === 0;
    const fullTraceTick = objectTraceMode === "full";
    const objects = fullTraceTick || periodicTick ? snapshotObjects() : [];
    if (fullTraceTick) {
      const current = new Map(
        objects.map((object) => [`${object.owner}:${object.id}`, object]),
      );
      for (const [key, object] of current) {
        const prior = previous.get(key);
        if (!prior)
          objectLifecycle.push({
            tick: game.currentTick,
            event: "spawn",
            object,
          });
        else if (prior.name !== object.name)
          objectLifecycle.push({
            tick: game.currentTick,
            event: "morph",
            object,
          });
      }
      for (const [key, object] of previous) {
        if (!current.has(key))
          objectLifecycle.push({
            tick: game.currentTick,
            event: "unspawn",
            object,
          });
      }
      previous = current;
    }
    if (fullTraceTick && game.currentTick % 12 === 0) {
      const focused = objects.filter((object) => focusRules.has(object.name));
      if (focused.length > 0)
        focusTrace.push({ tick: game.currentTick, objects: focused });
    }
    if (periodicTick) {
      periodic.push({
        tick: game.currentTick,
        gameHash: game.getHash(),
        compositions: composition(objects),
        localPlayerObjects: objects
          .filter((object) => object.owner === localPlayerName)
          .sort((left, right) => left.id - right.id),
        strategicObjects: Object.fromEntries(
          aiCombatants.map((combatant) => [
            combatant.name,
            objects
              .filter(
                (object) =>
                  object.owner === combatant.name &&
                  (object.type === 2 || object.name.endsWith("MCV")),
              )
              .sort((left, right) => left.id - right.id),
          ]),
        ),
        queues: snapshotQueues(),
        ai: snapshotAi(),
        superWeapons: gameApi.getAllSuperWeaponData(),
      });
    }
    if (
      options.stopAfterChronoHandoffTicks !== undefined &&
      options.stopAfterChronoHandoffTicks >= 0 &&
      game.currentTick % 30 === 0
    ) {
      const handoffObserved = aiEntries.some(({ bot: aiBot }) => {
        const snapshot = toTelemetryRecord(
          aiBot?.getSuperWeaponControllerSnapshot?.(),
        );
        return Number(snapshot.chronoAssault?.handoffs ?? 0) > 0;
      });
      if (handoffObserved && chronoHandoffObservedAtTick === null) {
        chronoHandoffObservedAtTick = game.currentTick;
      }
      if (
        chronoHandoffObservedAtTick !== null &&
        game.currentTick >=
          chronoHandoffObservedAtTick + options.stopAfterChronoHandoffTicks
      ) {
        stopReason = "chrono-handoff-window";
        break;
      }
    }
  }
  if (game.status === GameStatus.Ended) stopReason = "game-end";
  const result: Bot3ReplayExecutionDiagnosticResult = {
    schemaVersion: 2,
    objectTraceMode,
    periodicIntervalTicks,
    periodicOffsetTicks,
    localPlayerName,
    stopReason,
    gameId: replay.gameId,
    timestamp: replay.gameTimestamp,
    mapName: gameOptions.mapName,
    endTick: game.currentTick,
    finalGameHash: game.getHash(),
    replayEventCount: replay.getEvents().length,
    aiName,
    aiCountry: aiPlayer?.country?.name ?? null,
    aiPlayers: aiEntries.map(({ combatant, player }) => ({
      name: combatant.name,
      country: player?.country?.name ?? null,
    })),
    humanActionLog,
    objectLifecycle,
    focusTrace,
    periodic,
    finalSuperWeapons: gameApi.getAllSuperWeaponData(),
    finalSuperWeaponController:
      bot?.getSuperWeaponControllerSnapshot?.() ?? null,
    finalTelemetry: bot?.getTelemetrySnapshot?.() ?? null,
    finalSuperWeaponControllersByAi: Object.fromEntries(
      aiEntries.map(({ combatant, bot: aiBot }) => [
        combatant.name,
        aiBot?.getSuperWeaponControllerSnapshot?.() ?? null,
      ]),
    ),
    finalTelemetryByAi: Object.fromEntries(
      aiEntries.map(({ combatant, bot: aiBot }) => [
        combatant.name,
        aiBot?.getTelemetrySnapshot?.() ?? null,
      ]),
    ),
    runtimePerformance: runtimePerformanceMonitor.snapshot(),
  };
  replayTurnManager.dispose();
  game.dispose?.();
  return result;
}
