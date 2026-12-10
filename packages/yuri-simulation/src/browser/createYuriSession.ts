import { MapFile } from '../data/MapFile';
import { FileNotFoundError } from '../data/vfs/FileNotFoundError';
import { RealFileSystem } from '../data/vfs/RealFileSystem';
import { VirtualFile } from '../data/vfs/VirtualFile';
import { Engine } from '../engine/Engine';
import { EngineType } from '../engine/EngineType';
import {
  mountOverlayArchive,
  mountWerhdexpArchive,
  mountWerhdexpAudioBags,
  OVERLAY_FILE_NAMES,
  prependCurrentGeneration,
  WERHDEXP_ARCHIVE_NAME,
} from '../engine/gameRes/CurrentGenResources';
import { GameResSource } from '../engine/gameRes/GameResSource';
import { getYuriCdnTheaterResources, resourceConfigs, ResourceType, YURI_CDN_BASE_MIXES } from '../engine/resourceConfigs';
import { prepareBattleDeploymentAnimations } from '../game/art/prepareBattleDeploymentAnimations';
import { Game, GameStatus } from '../game/Game';
import { GameFactory } from '../game/GameFactory';
import { prepareBattleInfantryMutations } from '../game/gameobject/infantry/prepareBattleInfantryMutations';
import { LOCAL_SKIRMISH_GAME_ID, NO_TEAM_ID, RANDOM_COLOR_ID, RANDOM_START_POS } from '../game/gameopts/constants';
import { AiDifficulty } from '../game/gameopts/GameOpts';
import { MixinRules } from '../game/ini/MixinRules';
import { prepareBattleGasParticles } from '../game/particle/prepareBattleGasParticles';
import { prepareBattleDominatorAnimations } from '../game/superweapon/prepareBattleDominatorAnimations';
import { TileSets } from '../game/theater/TileSets';
import type { GameOptions } from '../network/gameopt/Parser';
import { BoxedVar } from '../util/BoxedVar';
import { AppLogger } from '../util/Logger';
import type { YuriSimulationInput, YuriSimulationProgress, YuriSimulationResult } from './contracts';

class UploadedResourceDirectory extends RealFileSystem {
  readonly entries: ReadonlyMap<string, File>;

  constructor(files: readonly File[]) {
    super();
    this.entries = new Map(files.map(file => [file.name.toLowerCase(), file]));
  }

  override async openFile(name: string): Promise<VirtualFile> {
    const file = this.entries.get(name.toLowerCase());
    if (!file) throw new FileNotFoundError(`Local resource "${name}" is missing`);
    return VirtualFile.fromBytes(new Uint8Array(await file.arrayBuffer()), name.toLowerCase());
  }

  override async *getEntries(): AsyncGenerator<string> {
    yield* this.entries.keys();
  }
}

type SimulationGame = InstanceType<typeof Game>;

export async function executeYuriSimulation(
  input: YuriSimulationInput,
  report: (progress: YuriSimulationProgress) => void,
): Promise<YuriSimulationResult> {
  if (!Number.isSafeInteger(input.seed)) throw new Error('随机种子必须是整数');
  if (!Number.isInteger(input.ticks) || input.ticks < 1 || input.ticks > 15000) {
    throw new Error('模拟步数必须在 1 到 15000 之间');
  }
  const resourceFiles = input.resources.filter(file => /\.mix$/i.test(file.name));
  const resources = new UploadedResourceDirectory(resourceFiles);
  const overlay = new UploadedResourceDirectory(input.overlay.filter(file =>
    /(?:^|\/)overlay\//i.test(file.webkitRelativePath) || file.name.toLowerCase() === WERHDEXP_ARCHIVE_NAME));
  const mapName = input.map.name.toLowerCase();
  const localPlayerName = 'Yuri Debug';
  let game: SimulationGame | undefined;
  try {
    report({ stage: 'assets' });
    AppLogger.useDefaults();
    AppLogger.setLevel(AppLogger.WARN);
    Engine.destroy();
    Engine.setActiveEngine(EngineType.YurisRevenge);
    Engine.initGameResSource(GameResSource.Cdn);
    const vfs = await Engine.initVfs(resources, AppLogger.get('yuri-debug-vfs'));
    await vfs.loadExtraMixFiles(EngineType.YurisRevenge);
    const nestedMixNames = mountWerhdexpArchive(vfs, (await overlay.openFile(WERHDEXP_ARCHIVE_NAME)).getBytes());
    mountOverlayArchive(vfs, await Promise.all(
      OVERLAY_FILE_NAMES.map(async fileName => ({
        fileName,
        bytes: (await overlay.openFile(fileName)).getBytes(),
      })),
    ));
    prependCurrentGeneration(vfs, { nestedMixNames, extraAudioBagNames: mountWerhdexpAudioBags(vfs), scope: 'full' });
    for (const name of ['ini.mix', 'ui.mix', 'strings.mix', ...YURI_CDN_BASE_MIXES]) await vfs.addMixFile(name);
    await vfs.loadImplicitMixFiles(EngineType.YurisRevenge);
    Engine.loadRules();

    report({ stage: 'setup' });
    const map = new MapFile(VirtualFile.fromBytes(new Uint8Array(await input.map.arrayBuffer()), mapName));
    const mapSlots = map.startingLocations.length;
    if (mapSlots < 2) throw new Error('请选择有至少两个起始位置的尤里遭遇战地图');
    const theater = Engine.getTheaterSettings(EngineType.YurisRevenge, map.theaterType);
    const theaterResources = getYuriCdnTheaterResources(theater.mixes, name => resources.entries.has(name));
    for (const type of [ResourceType.BuildGen, ResourceType.Anims, ResourceType.Vxl, ...theaterResources]) {
      const name = resourceConfigs.get(type)?.src;
      if (name && !vfs.hasArchive(name)) await vfs.addMixFile(name);
    }
    for (const name of theater.mixes) {
      if (!vfs.hasArchive(name) && vfs.fileExists(name)) await vfs.addMixFile(name);
    }
    const gameModes = Engine.getMpModes();
    const gameMode = gameModes.getById(1);
    if (!gameMode) throw new Error('模拟资源缺少标准遭遇战模式');
    const options: GameOptions = {
      gameSpeed: 6,
      credits: 10000,
      unitCount: 0,
      shortGame: true,
      superWeapons: true,
      buildOffAlly: true,
      mcvRepacks: true,
      cratesAppear: false,
      gameMode: gameMode.id,
      hostTeams: false,
      mapTitle: mapName,
      maxSlots: mapSlots,
      mapOfficial: false,
      mapSizeBytes: input.map.size,
      mapName,
      mapDigest: '',
      destroyableBridges: true,
      multiEngineer: false,
      noDogEngiKills: false,
      instantCapture: true,
      delayedOils: false,
      humanPlayers: [{ name: localPlayerName, countryId: 0, colorId: 0, startPos: RANDOM_START_POS, teamId: NO_TEAM_ID }],
      aiPlayers: [undefined, { countryId: 9, colorId: RANDOM_COLOR_ID, startPos: RANDOM_START_POS, teamId: NO_TEAM_ID, difficulty: AiDifficulty.NativeMedium }],
    };
    const mixinRules = MixinRules.getTypes(options)
      .map(type => Engine.mixinRulesFileNames.get(type))
      .filter((name): name is string => Boolean(name))
      .map(name => Engine.getIni(name));
    const tileSets = new TileSets(Engine.getTheaterIni(EngineType.YurisRevenge, map.theaterType));
    tileSets.loadTileData(Engine.getTileData(), theater.extension);
    game = GameFactory.create(
      map, tileSets, Engine.getRules(), Engine.getArt(), Engine.getAi(), Engine.getIni(gameMode.rulesOverride),
      mixinRules, LOCAL_SKIRMISH_GAME_ID, input.seed, options, gameModes, false, {},
      AppLogger.get('yuri-debug-ini'), new BoxedVar(false), new BoxedVar(0), AppLogger.get('yuri-debug-action'),
    ) as unknown as SimulationGame;
    await Promise.all([
      prepareBattleGasParticles(game, vfs),
      prepareBattleDominatorAnimations(game, vfs),
      prepareBattleDeploymentAnimations(game, vfs),
      prepareBattleInfantryMutations(game, vfs),
    ]);
    game.init(game.getPlayerByName(localPlayerName));
    game.start();
    report({ stage: 'simulation', tick: game.currentTick });
    while (game.currentTick < input.ticks && game.status !== GameStatus.Ended) {
      game.update();
      if (game.currentTick % 150 === 0) report({ stage: 'simulation', tick: game.currentTick });
    }
    return {
      map: mapName,
      seed: input.seed,
      tick: game.currentTick,
      hash: game.getHash(),
      players: game.getCombatants().map(player => ({
        name: player.isAi ? '尤里脚本 AI' : '本地玩家',
        country: player.country.name,
        credits: player.credits,
        objects: player.getOwnedObjects().length,
      })),
    };
  } finally {
    game?.dispose();
    Engine.destroy();
  }
}
