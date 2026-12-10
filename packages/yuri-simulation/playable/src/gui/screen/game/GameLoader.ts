import type { AggregatedShp } from '../../../engine/renderable/builder/ShpAggregator';
import type { ShpRenderSource } from '../../../data/ShpFrameSource';
import * as __dep0 from '../../../data/DataStream';
import * as __dep1 from '@puzzl/core/lib/async/cancellation';
import * as __dep2 from '../../../engine/ResourceLoader';
import * as __dep3 from '../../../engine/resourceConfigs';
import * as __dep4 from '../../../engine/Engine';
import * as __dep5 from '../../../engine/EngineType';
import * as __dep6 from '../../../engine/TheaterType';
import * as __dep7 from '../../../util/time';
import * as __dep8 from '../../../game/SideType';
import * as __dep9 from '../../../game/Coords';
import * as __dep10 from '../../../engine/IsoCoords';
import * as __dep11 from '../../../engine/type/ObjectType';
import * as __dep12 from '../../../engine/ImageFinder';
import * as __dep13 from '../../../engine/renderable/builder/ShpBuilder';
import * as __dep14 from '../../../engine/renderable/entity/PipOverlay';
import * as __dep15 from '../../../engine/renderable/builder/CanvasSpriteBuilder';
import * as __dep16 from '../../../game/theater/TileSets';
import * as __dep17 from '../../../game/GameFactory';
import * as __dep18 from '../../../engine/renderable/fx/TrailerSmokeFx';
import * as __dep19 from '../../../engine/renderable/builder/ShpAggregator';
import * as __dep20 from '../../../engine/renderable/entity/building/BuildingShpHelper';
import * as __dep21 from '../../../engine/renderable/entity/building/BuildingAnimArtProps';
import * as __dep22 from '../../../util/math';
import * as __dep23 from '../../../data/MixFile';
import * as __dep24 from '../../../util/userAgent';
import * as __dep25 from '../../../game/gameopts/GameOptRandomGen';
import * as __dep26 from '../../../engine/renderable/DebugRenderable';
import { MixinRules } from '../../../game/ini/MixinRules';
import * as __dep28 from '../../../util/typeGuard';
import { getRankedAiName } from '../../../game/gameopts/RankedAiNames';
import { getSkirmishComputerSlots, getSkirmishManualPlayerName, getSkirmishTestMode, type ManualPlayerOptions } from '../../../game/gameopts/SkirmishTestMode';
import { isRaceGameModeId } from '../../../game/race/RaceMode';
import { prepareBattleGasParticles } from '../../../game/particle/prepareBattleGasParticles';
import { prepareBattleDominatorAnimations } from '../../../game/superweapon/prepareBattleDominatorAnimations';
import { prepareBattleDeploymentAnimations } from '../../../game/art/prepareBattleDeploymentAnimations';
import { prepareBattleInfantryMutations } from '../../../game/gameobject/infantry/prepareBattleInfantryMutations';
import { isScenarioSessionFromGameOpts } from '../../../game/ai/AiControlPolicy';
import { OBS_COUNTRY_ID } from '../../../game/gameopts/constants';
import { isUltraLowResourceMode } from '../../../util/UltraLowResourceMode';
import { beginVxlEntryStats, readVxlEntryProfile, type VxlEntryProfile, type VxlEntryStats } from '../../../util/VxlEntryProfile';
import { beginCdnEntryBatch, beginCdnEntryStats, readCdnEntryProfile, type CdnEntryBatchStats, type CdnEntryProfile, type CdnEntryStats } from '../../../util/CdnEntryProfile';
import type { CancellationToken } from '@puzzl/core/lib/async/cancellation';
import type { IniSection } from '../../../data/IniSection';
import { IniFile } from '../../../data/IniFile';
import type { ShpFile } from '../../../data/ShpFile';
import type { ObjectArtImage } from '../../../engine/ImageFinder';
import type { EngineTheater } from '../../../engine/EngineTypes';
import type { TechnoRules } from '../../../game/rules/TechnoRules';
import type { GameFactoryGame, GameFactoryMapFile } from '../../../game/GameFactory';
import type { GameOptions, PlayerOptions } from '../../../network/gameopt/Parser';
import type { UltraLowResourceOptions } from '../../../util/UltraLowResourceMode';
import type { workerHostApi } from '../../../worker/workerHost';
import type { BoxedVar } from '../../../util/BoxedVar';
import type { VirtualFile } from '../../../data/vfs/VirtualFile';
import type { RaceTrait } from '../../../game/race/RaceTrait';
import type { LoadingScreenMapFile } from './loadingScreen/LoadingScreenMapPreview';
import type { Archive } from '../../../data/vfs/Archive';
import type { ResourceType } from '../../../engine/resourceConfigs';
import type { MemoryCompressionOptions } from '../../../util/MemoryCompressionProfile';
import { BattleResourceResidency } from '../../../engine/BattleResourceResidency';
import { TmpFile } from '../../../data/TmpFile';
import { mixDatabase } from '../../../engine/mixDatabase';
import { pad } from '../../../util/string';
import type { VxlGeometryPool } from '../../../engine/renderable/builder/vxlGeometry/VxlGeometryPool';
import type { ResourceLoader, ResourceProgressHandler } from '../../../engine/ResourceLoader';
import { IndexedMixArchive } from '../../../data/vfs/IndexedMixArchive';
import { DamageSmokeFx } from '../../../engine/renderable/fx/DamageSmokeFx';
import { ensureDiskBackedCurrentGeneration } from '../../../engine/gameRes/DiskBackedCurrentGeneration';
import { OVERLAY_ARCHIVE_NAME } from '../../../engine/gameRes/CurrentGenResources';
import { attachBinaryReadDiagnostic } from '../../../diagnostics/BinaryReadDiagnostic';

type GameLoaderProgress = (progress: number) => void;
type GameLoaderDownloadState = (downloading: boolean) => void;
type GameLoaderLoadingScreen = {
  onDownloadStateChange?(downloading: boolean): void;
  onLoadProgress(progress: number): void;
  start(players: GameLoaderLoadingPlayer[], mapTitle: string, playerName?: string, mapName?: string, mapFile?: LoadingScreenMapFile): void | Promise<void>;
};
type GameLoaderLoadingPlayer = Omit<PlayerOptions, 'startPos'> & {
  startPos?: number;
  aiDifficulty?: number;
  displayName?: string;
  isAi?: boolean;
  skirmishManualSlot?: number;
};
type GameLoaderWav = {
  getRawData(): Uint8Array | undefined;
  isRawImaAdpcm(): boolean | undefined;
  setData(data: ArrayBuffer | Uint8Array): void;
};
type GameLoaderSound = {
  getWavFile(name: string, reportMissing?: boolean): GameLoaderWav | undefined;
  soundSpecs: { getAll(): Iterable<{ sounds: string[] }> };
};
type GameLoaderResourceCollection = { pop(resourceType: number): Uint8Array };
type GameLoaderCdnResourceBatch = {
  resources: GameLoaderResourceCollection;
  resourceTypes: ResourceType[];
};
type GameLoaderResourceLoader = {
  getResourceFileName(resourceType: number): string | undefined;
  hasResource?(name: string): boolean;
  loadResources(resourceTypes: number[], cancelToken?: CancellationToken, onProgress?: GameLoaderProgress, onDownloadStateChange?: GameLoaderDownloadState): Promise<GameLoaderResourceCollection>;
  loadResourceFile?(resourceType: number, cancelToken?: CancellationToken, progress?: ResourceProgressHandler): Promise<File>;
  loadDiskFile?: ResourceLoader['loadDiskFile'];
};
type GameLoaderCampaignResources = {
  activateForCampaign(): void;
  deactivateForNonCampaign(): void;
  getLegacyCampaignRulesArt?(
    primaryRules: IniFile,
    primaryArt: IniFile,
    rulesFileName: string,
    artFileName: string,
    mapName: string,
  ): Promise<{ rules: IniFile; art: IniFile; authoredRules?: IniFile } | undefined>;
};
type GameLoaderObjectRule = Pick<
  InstanceType<typeof TechnoRules>,
  'deployToLand' | 'freeUnit' | 'harvester' | 'imageName' | 'name' | 'noSpawnAlt' | 'spawned' | 'spawns' | 'techLevel' | 'turret' | 'turretAnim' | 'turretAnimIsVoxel' | 'turretCount' | 'type' | 'undeploysInto' | 'unloadingClass'
>;
type GameLoaderArtObject = ObjectArtImage & {
  altCameo: string;
  art: IniSection;
  bibShape?: string;
  cameo: string;
  demandLoad: boolean;
  hasShadow: boolean;
  isVoxel: boolean;
  translucent: boolean | undefined;
  translucency: number | undefined;
};
type GameLoaderRules = {
  aircraftRules: Map<string, GameLoaderObjectRule>;
  animationNames: Set<string>;
  buildingRules: Map<string, GameLoaderObjectRule>;
  getMultiplayerCountries(): unknown[];
  getObject(name: string, type: number): GameLoaderObjectRule;
  hasObject(name: string, type: number): boolean;
  infantryRules: Map<string, GameLoaderObjectRule>;
  superWeaponRules: Map<string, { sidebarImage: string }>;
  vehicleRules: Map<string, GameLoaderObjectRule>;
};
type GameLoaderArt = {
  getAnimation(name: string): GameLoaderArtObject;
  getObject(name: string, type: number): GameLoaderArtObject;
  hasObject(name: string, type: number): boolean;
};
type GameLoaderMap = {
  getInitialMapObjects(): { technos: Array<{ isAircraft(): boolean; isVehicle(): boolean; name: string; type: number }> };
  mapBounds: { getFullSize(): { width: number } };
  structures: Iterable<{ name: string }>;
};
type GameLoaderMapFile = GameFactoryMapFile & LoadingScreenMapFile & {
  structures: Array<{ name: string }>;
  theaterType: import('../../../engine/TheaterType').TheaterType;
};
type GameLoaderPlayer = { country: { side: number }; isObserver: boolean };
export type GameLoaderGame = InstanceType<typeof import('../../../game/Game').Game>;
type GameLoaderTheater = EngineTheater;
type GameLoaderVoxels = { get(name: string): import('../../../data/VxlFile').VxlFile | undefined; has(name: string): boolean };
type GameLoaderImageFinder = {
  find(name: string, useTheaterExtension: boolean): ShpFile;
  findByObjectArt(art: ObjectArtImage): ShpFile;
};
type GameLoaderVxlGeometryPool = {
  clear(): void;
  clearOtherModStorage(): Promise<void>;
  getModelQuality(): number;
  assertGenerationSource?(vxlFile: import('../../../data/VxlFile').VxlFile): void;
  beginCacheRecovery?: InstanceType<typeof VxlGeometryPool>['beginCacheRecovery'];
  captureGenerationIdentity?(vxlFile: import('../../../data/VxlFile').VxlFile, vxlFileName: string, quality: number, memoryCompression: boolean): string | undefined;
  loadFromStorage(vxlFile: import('../../../data/VxlFile').VxlFile, vxlFileName: string, signal?: AbortSignal): Promise<boolean>;
  persistToStorage(vxlFile: import('../../../data/VxlFile').VxlFile, vxlFileName: string, geometry: ArrayBuffer[], signal?: AbortSignal, quality?: number, memoryCompression?: boolean, expectedIdentity?: string): Promise<void>;
  prepareVisibleFile: InstanceType<typeof VxlGeometryPool>['prepareVisibleFile'];
  removeFile: InstanceType<typeof VxlGeometryPool>['removeFile'];
};
type GameLoaderVxlWorker = {
  generateVxlGeometry(file: import('../../../data/VxlFile').VxlFile, modelQuality: number): Promise<ArrayBuffer[]>;
};

let __export_GameLoader: typeof h;
let f: typeof __dep0;
let b: typeof __dep1;
let y: typeof __dep2;
let T: typeof __dep3;
let v: typeof __dep4;
let s: typeof __dep5;
let n: typeof __dep6;
let M: typeof __dep7;
let S: typeof __dep8;
let w: typeof __dep9;
let E: typeof __dep10;
let R: typeof __dep11;
let P: typeof __dep12;
let I: typeof __dep13;
let i: typeof __dep14;
let r: typeof __dep15;
let d: typeof __dep16;
let g: typeof __dep17;
let a: typeof __dep18;
let k: typeof __dep19;
let B: typeof __dep20;
let N: typeof __dep21;
let o: typeof __dep22;
let C: typeof __dep23;
let x: typeof __dep24;
let l: typeof __dep25;
let c: typeof __dep26;
let m: typeof __dep28;
(function (e) {
  f = e;
})(__dep0);
(function (e) {
  b = e;
})(__dep1);
(function (e) {
  y = e;
})(__dep2);
(function (e) {
  T = e;
})(__dep3);
(function (e) {
  v = e;
})(__dep4);
(function (e) {
  s = e;
})(__dep5);
(function (e) {
  n = e;
})(__dep6);
(function (e) {
  M = e;
})(__dep7);
(function (e) {
  S = e;
})(__dep8);
(function (e) {
  w = e;
})(__dep9);
(function (e) {
  E = e;
})(__dep10);
(function (e) {
  R = e;
})(__dep11);
(function (e) {
  P = e;
})(__dep12);
(function (e) {
  I = e;
})(__dep13);
(function (e) {
  i = e;
})(__dep14);
(function (e) {
  r = e;
})(__dep15);
(function (e) {
  d = e;
})(__dep16);
(function (e) {
  g = e;
})(__dep17);
(function (e) {
  a = e;
})(__dep18);
(function (e) {
  k = e;
})(__dep19);
(function (e) {
  B = e;
})(__dep20);
(function (e) {
  N = e;
})(__dep21);
(function (e) {
  o = e;
})(__dep22);
(function (e) {
  C = e;
})(__dep23);
(function (e) {
  x = e;
})(__dep24);
(function (e) {
  l = e;
})(__dep25);
(function (e) {
  c = e;
})(__dep26);
(function (e) {
  m = e;
})(__dep28);
function safeConsoleTime(e: string): void {
  const t = globalThis.console?.time;
  typeof t === 'function' && t.call(globalThis.console, e);
}
function safeConsoleTimeEnd(e: string): void {
  const t = globalThis.console?.timeEnd;
  typeof t === 'function' && t.call(globalThis.console, e);
}
class h {
  private readonly workerHostApi: typeof workerHostApi;
  private readonly cdnResourceLoader: GameLoaderResourceLoader;
  private readonly appResourceLoader: GameLoaderResourceLoader;
  private readonly rules: Pick<GameLoaderRules, 'getMultiplayerCountries'>;
  private readonly gameModes: { getById(id: number): { rulesOverride: string; type: unknown } };
  private readonly sound: GameLoaderSound;
  private readonly iniLogger: unknown;
  private readonly actionLogger: unknown;
  private readonly speedCheat: unknown;
  private readonly gameResConfig: { isCdn(): boolean };
  private readonly vxlGeometryPool: GameLoaderVxlGeometryPool;
  private readonly buildingImageDataCache: Map<string, AggregatedShp<ShpRenderSource>>;
  private readonly debugBotIndex: BoxedVar<number>;
  private readonly generalOptions: UltraLowResourceOptions & MemoryCompressionOptions;
  private vxlEntryProfile: VxlEntryProfile = 'baseline';
  private vxlEntryStats: VxlEntryStats | undefined;
  private cdnEntryProfile: CdnEntryProfile = 'baseline';
  private cdnEntryStats: CdnEntryStats | undefined;
  battleResources: BattleResourceResidency | undefined;

  constructor(
    t: typeof workerHostApi,
    i: GameLoaderResourceLoader,
    r: GameLoaderResourceLoader,
    s: Pick<GameLoaderRules, 'getMultiplayerCountries'>,
    a: { getById(id: number): { rulesOverride: string; type: unknown } },
    n: GameLoaderSound,
    o: unknown,
    l: unknown,
    c: unknown,
    h: { isCdn(): boolean },
    u: GameLoaderVxlGeometryPool,
    d: Map<string, AggregatedShp<ShpRenderSource>>,
    g: BoxedVar<number>,
    U: UltraLowResourceOptions & MemoryCompressionOptions,
    private readonly campaignResources?: GameLoaderCampaignResources,
  ) {
    ((this.workerHostApi = t),
      (this.cdnResourceLoader = i),
      (this.appResourceLoader = r),
      (this.rules = s),
      (this.gameModes = a),
      (this.sound = n),
      (this.iniLogger = o),
      (this.actionLogger = l),
      (this.speedCheat = c),
      (this.gameResConfig = h),
      (this.vxlGeometryPool = u),
      (this.buildingImageDataCache = d),
      (this.debugBotIndex = g),
      (this.generalOptions = U));
  }
  async load(
    e: string | number,
    t: string | number,
    i: GameOptions,
    r: GameLoaderMapFile,
    s: string | undefined,
    a: boolean,
    n: GameLoaderLoadingScreen,
    o?: CancellationToken,
    raceMapSource?: VirtualFile,
  ): Promise<{ game: GameLoaderGame; theater: GameLoaderTheater; hudSide: number; cameoFilenames: string[] }> {
    const playerInfos = this.resolveLoadingPlayerInfos(e, t, i, r);
    const memoryCompressionEnabled = this.generalOptions.memoryCompression.value;
    if (!memoryCompressionEnabled && v.Engine.vfs &&
      [...v.Engine.vfs.allArchives.values()].some((archive) => archive instanceof IndexedMixArchive)) {
      // The loading screen itself reads synchronously in standard mode. Restore
      // archives before creating it when the previous match used compression.
      await v.Engine.vfs.materializeIndexedArchives();
      v.Engine.clearTheaterCache();
    }
    const loadingScreenStarted = n.start(playerInfos, i.mapTitle, s, i.mapName, r);
    if (memoryCompressionEnabled) {
      await loadingScreenStarted;
      o?.throwIfCancelled();
    }
    this.battleResources?.dispose();
    this.battleResources = memoryCompressionEnabled ? new BattleResourceResidency(this.vxlGeometryPool, this.workerHostApi, this.buildingImageDataCache) : undefined;
    this.vxlEntryProfile = readVxlEntryProfile(memoryCompressionEnabled);
    this.cdnEntryProfile = readCdnEntryProfile(memoryCompressionEnabled);
    const cdnStats = this.cdnEntryStats = beginCdnEntryStats(this.cdnEntryProfile);
    const stats = this.vxlEntryStats = beginVxlEntryStats(this.vxlEntryProfile);
    const entryStarted = performance.now();
    const entryWorkers = new Set<number>();
    const unsubscribeWorkers = stats && this.workerHostApi.subscribeWorkerLifecycle((event) => {
      if (event.kind === 'created') {
        entryWorkers.add(event.workerId);
        stats.workersCreated++;
      } else {
        entryWorkers.delete(event.workerId);
      }
      stats.activeWorkers = entryWorkers.size;
      stats.peakActiveWorkers = Math.max(stats.peakActiveWorkers, stats.activeWorkers);
    });
    try {
      if (this.vxlEntryProfile === 'baseline') this.workerHostApi.warmUpPool();
      const result = await this.doLoad(e, t, i, r, s, a, n, o, raceMapSource);
      if (stats && stats.phase !== 'failed') stats.phase = 'complete';
      if (cdnStats) cdnStats.phase = 'complete';
      return result;
    } catch (error) {
      this.battleResources?.dispose();
      this.battleResources = undefined;
      if (stats) stats.phase = 'failed';
      if (cdnStats) cdnStats.phase = 'failed';
      throw error;
    } finally {
      try {
        n.onDownloadStateChange?.(false);
        await this.workerHostApi.dispose();
      } finally {
        unsubscribeWorkers?.();
        if (stats) stats.durationsMs.total = performance.now() - entryStarted;
      }
    }
  }
  resolveLoadingPlayerInfos(e: string | number, t: string | number, i: GameOptions, mapFile?: LoadingScreenMapFile): GameLoaderLoadingPlayer[] {
    let r = l.GameOptRandomGen.factory(e, t),
      s = r.generateColors(i),
      a = r.generateCountries(i, this.rules);
    let starts: Map<ManualPlayerOptions, number> | undefined;
    let startingLocationCount = 0;
    // GameFactory uses a fresh PRNG in this exact order. Resolve on our own
    // instance so rendering never consumes the battle's random sequence.
    // Scenario Houses and race tracks own their placement independently.
    if (!isScenarioSessionFromGameOpts(i) && !isRaceGameModeId(i.gameMode) && mapFile?.startingLocations) {
      const entries = [...mapFile.startingLocations.entries()];
      if (entries.length && entries.every(([index, point], position) =>
        index === position && point && Number.isFinite(point.x) && Number.isFinite(point.y))) {
        try {
          const locations = entries.map(([, point]) => point);
          starts = r.generateStartLocations(i, locations);
          startingLocationCount = locations.length;
        } catch (error) {
          console.warn('Could not resolve loading player starting positions', error);
        }
      }
    }
    const positionInfo = (player: ManualPlayerOptions): { startPos?: number } => {
      const startPos = starts?.get(player) ?? player.startPos;
      return starts && player.countryId !== OBS_COUNTRY_ID && Number.isSafeInteger(startPos) &&
        startPos >= 0 && startPos < startingLocationCount ? { startPos } : {};
    };
    const humans = i.humanPlayers.map((player) => {
      const { startPos: _requestedStartPos, ...info } = player;
      return {
        ...info,
        colorId: s.get(player) ?? player.colorId,
        countryId: a.get(player) ?? player.countryId,
        ...positionInfo(player),
      };
    });
    const testMode = getSkirmishTestMode(e, i);
    const opponents = getSkirmishComputerSlots(i, testMode).map((entry) => {
      const { slot, options: player } = entry;
      const { startPos: _requestedStartPos, ...info } = player;
      const displayedPlayer = {
        ...info,
        colorId: s.get(player) ?? player.colorId,
        countryId: a.get(player) ?? player.countryId,
        ...positionInfo(player),
      };
      if (entry.manual === false) return {
        ...displayedPlayer,
        name: `@@AI${slot + 1}@@`,
        isAi: true,
        aiDifficulty: entry.options.difficulty,
        displayName: i.ranked ? getRankedAiName(e, t, slot) : undefined,
      };
      return { ...displayedPlayer, name: getSkirmishManualPlayerName(slot), skirmishManualSlot: slot };
    });
    return [...humans, ...opponents];
  }
  async doLoad(
    e: string | number,
    t: string | number,
    i: GameOptions,
    r: GameLoaderMapFile,
    s: string | undefined,
    a: boolean,
    n: GameLoaderLoadingScreen,
    o?: CancellationToken,
    raceMapSource?: VirtualFile,
  ): Promise<{ game: GameLoaderGame; theater: GameLoaderTheater; hudSide: number; cameoFilenames: string[] }> {
    if (!v.Engine.vfs) throw new Error('Virtual File System not initialized');
    const onDownloadStateChange = n.onDownloadStateChange?.bind(n);
    (this.clearStaticCaches(), this.buildingImageDataCache.clear());
    if (this.generalOptions.memoryCompression.value) {
      v.Engine.clearTheaterCache();
      v.Engine.images.clear();
      v.Engine.voxels.clear();
      v.Engine.voxelAnims.clear();
      this.vxlGeometryPool.clear();
      if (!this.appResourceLoader.loadDiskFile) throw new Error('Memory compression requires a disk-backed application resource loader');
      const assetVersion = typeof __RA2WEB_ASSET_VERSION__ === 'string' ? __RA2WEB_ASSET_VERSION__ : '';
      await ensureDiskBackedCurrentGeneration(
        v.Engine.vfs,
        { loadDiskFile: this.appResourceLoader.loadDiskFile.bind(this.appResourceLoader) },
        assetVersion,
        Boolean(v.Engine.getActiveMod()),
        o,
        { onDownloadStateChange },
      );
    } else if ([...v.Engine.vfs.allArchives.values()].some((archive) => archive instanceof IndexedMixArchive)) {
      await v.Engine.vfs.materializeIndexedArchives();
      v.Engine.clearTheaterCache();
    }
    try {
      v.Engine.getActiveMod() || (await this.loadFestiveAssets(o, onDownloadStateChange));
    } catch (e) {
      if (e instanceof b.OperationCanceledError) throw e;
      console.error("Couldn't load festive assets", e);
    }
    await this.loadCampaignAssets(i, o);
    (await this.loadTheater(r.theaterType, o, (e) => n.onLoadProgress((e / 100) * 30), onDownloadStateChange), await M.sleep(1));
    if (this.battleResources) {
      const modeRules = this.gameModes.getById(i.gameMode).rulesOverride;
      const mixinRules = MixinRules.getTypes(i).map((type) => v.Engine.mixinRulesFileNames.get(type)).filter(m.isNotNullOrUndefined);
      for (const name of [modeRules, ...mixinRules]) {
        await this.prepareIni(name);
      }
    }
    const { game, theater } = await this.createGame(e, t, i, r, a, raceMapSource);
    let hudSide: number = S.SideType.GDI;
    let loadingPlayer: GameLoaderPlayer | undefined;
    if (s) {
      const player = game.getPlayerByName(s);
      loadingPlayer = player;
      player.isObserver || (hudSide = player.country.side);
    }
    const raceMode = isRaceGameModeId(i.gameMode);
    if (this.generalOptions.memoryCompression.value && this.gameResConfig.isCdn()) {
      await this.mountDiskResources([
        T.ResourceType.Sounds,
        ...(hudSide === S.SideType.GDI ? [T.ResourceType.EvaAlly, T.ResourceType.UiAlly] : [T.ResourceType.EvaSov, T.ResourceType.UiSov]),
        T.ResourceType.Cameo,
      ], o, (progress) => n.onLoadProgress(30 + progress * .15), onDownloadStateChange);
    }
    const resourceBatch = this.gameResConfig.isCdn() && !this.generalOptions.memoryCompression.value
      ? await this.loadCdnResources(
          [
            T.ResourceType.Sounds,
            ...(hudSide === S.SideType.GDI
              ? [T.ResourceType.EvaAlly, T.ResourceType.UiAlly]
              : [T.ResourceType.EvaSov, T.ResourceType.UiSov]),
            T.ResourceType.Cameo,
          ],
          o,
          (progress) => n.onLoadProgress(30 + (progress / 100) * 15),
          onDownloadStateChange,
        )
      : undefined;
    const resources = resourceBatch?.resources;
    if (resourceBatch?.resourceTypes.includes(T.ResourceType.Cameo)) {
      this.mountMemoryArchive(
        this.parseMemoryArchive(resourceBatch.resources.pop(T.ResourceType.Cameo), T.ResourceType.Cameo),
        this.cdnResourceLoader.getResourceFileName(T.ResourceType.Cameo)!,
      );
    }
    if (this.battleResources) await v.Engine.vfs.addIndexedMixFile('cameocd.mix');
    else await v.Engine.vfs!.addMixFile('cameocd.mix');
    const cameoFilenames = this.collectCameoFileNames(game);
    await this.loadHudSideImages(resources, hudSide);
    if (this.battleResources) {
      this.battleResources.bind(game, theater);
      const essential = new Set(cameoFilenames);
      for (const archive of ['sidec01.mix', 'sidec02.mix', 'sidec02md.mix', 'sidec01cd.mix', 'sidec02cd.mix']) {
        for (const name of mixDatabase.get(archive) ?? []) if (/\.(shp|pal)$/.test(name) && v.Engine.vfs.fileExists(name)) essential.add(name);
      }
      for (const name of ['shroud.shp', 'pipbrd.shp', 'pips.shp', 'pips2.shp', 'select.shp', 'mouse.shp']) {
        if (v.Engine.vfs.fileExists(name)) essential.add(name);
      }
      await this.battleResources.pinFiles(essential);
      await v.Engine.vfs.addBagFile('audio.bag');
    }
    if ((n.onLoadProgress(40), await M.sleep(1), resources)) {
      for (const resourceType of [T.ResourceType.Sounds, hudSide === S.SideType.GDI ? T.ResourceType.EvaAlly : T.ResourceType.EvaSov]) {
        if (resourceBatch?.resourceTypes.includes(resourceType)) {
          this.mountMemoryArchive(
            this.parseMemoryArchive(resources.pop(resourceType), resourceType),
            this.cdnResourceLoader.getResourceFileName(resourceType)!,
          );
        }
      }
      await v.Engine.vfs!.addBagFile('audio.bag');
    }
    (n.onLoadProgress(45), await M.sleep(1));
    const isMobile = /iPhone|Android|CrOS|Windows Phone|webOS/i.test(navigator.userAgent) || x.isIpad();
    const skipOptionalPrewarm = isMobile || this.generalOptions.memoryCompression.value;
    const ultraLowResources = isUltraLowResourceMode(this.generalOptions);
    let imageFinder: GameLoaderImageFinder | undefined;
    ultraLowResources && console.info('[resources] Ultra low resource mode enabled: skipping battlefield texture/VXL preload.');
    return (
      skipOptionalPrewarm ||
        (safeConsoleTime('Load sounds'),
        await this.prepareSounds(o, (e) => n.onLoadProgress(45 + (e / 100) * 15)),
        safeConsoleTimeEnd('Load sounds')),
      n.onLoadProgress(60),
      await M.sleep(1),
      skipOptionalPrewarm ||
        ultraLowResources ||
        raceMode ||
        ((imageFinder = new P.ImageFinder(v.Engine.getImages(), theater) as GameLoaderImageFinder),
        safeConsoleTime('Load textures'),
        await this.prepareTextures(game.rules, game.art, r, imageFinder, o, (progress) => n.onLoadProgress(60 + (progress / 100) * 10)),
        safeConsoleTimeEnd('Load textures')),
      n.onLoadProgress(70),
      await M.sleep(1),
      ultraLowResources || this.generalOptions.memoryCompression.value ||
        (safeConsoleTime('Load voxels'),
        await this.prepareVxlGeometries(game.rules, game.art, game.map, v.Engine.getVoxels(), o, (progress) =>
          n.onLoadProgress(70 + (progress / 100) * 20),
        ),
        safeConsoleTimeEnd('Load voxels')),
      await M.sleep(1),
      o?.throwIfCancelled(),
      E.IsoCoords.init({
        x: 0,
        y: (game.map.mapBounds.getFullSize().width * w.Coords.getWorldTileSize()) / 2,
      }),
      game.init(loadingPlayer),
      o?.throwIfCancelled(),
      n.onLoadProgress(95),
      await M.sleep(1),
      {
        game,
        theater,
        hudSide,
        cameoFilenames,
      }
    );
  }
  collectCameoFileNames(e: GameLoaderGame): string[] {
    let filenames: string[] = [];
    const objectRules = [
        ...e.rules.buildingRules.values(),
        ...e.rules.infantryRules.values(),
        ...e.rules.vehicleRules.values(),
        ...e.rules.aircraftRules.values(),
      ];
    for (const objectRule of objectRules) {
      if (!e.art.hasObject(objectRule.name, objectRule.type)) continue;
      const art = e.art.getObject(objectRule.name, objectRule.type);
      filenames.push(art.cameo + '.shp', art.altCameo + '.shp');
    }
    for (const superWeaponRule of e.rules.superWeaponRules.values()) {
      if (superWeaponRule.sidebarImage.length) filenames.push(superWeaponRule.sidebarImage + '.shp');
    }
    return [...new Set(filenames.filter((fileName) => v.Engine.getImages().has(fileName)))];
  }
  async prepareSounds(s: CancellationToken | undefined, a: GameLoaderProgress): Promise<void> {
    const soundFiles = new Map<GameLoaderWav, Uint8Array>();
    for (var t of this.sound.soundSpecs.getAll())
      for (var i of t.sounds) {
        // sound.ini can contain optional unit voices from a larger mod pack than
        // the active audio archive. Pre-decode what is available without
        // reporting every unused optional entry as a runtime resource failure;
        // an actual playback attempt still uses the default reporting path.
        const file = this.sound.getWavFile(i, false);
        const rawData = file?.getRawData();
        file?.isRawImaAdpcm() && rawData && soundFiles.set(file, rawData);
      }
    let n = 0,
      o = soundFiles.size;
    if (o) {
      const files = [...soundFiles].sort(([, first], [, second]) => first.length - second.length);
      var l = this.workerHostApi.concurrency;
      try {
        for (let e = 0; e < l; e++)
          (this.workerHostApi.queueTask(async (t) => {
            for (; files.length && !s?.isCancelled(); ) {
              const [file, rawData] = files.pop()!;
              const decoded = await t.decodeWav(rawData);
              (file.setData(decoded), n++);
              const percent = (n / o) * 100;
              Math.floor(percent) % 10 == 0 && a(percent);
            }
          }),
            await Promise.resolve());
        (await this.workerHostApi.waitForTasks(), s?.throwIfCancelled());
      } catch (e) {
        if (e instanceof b.OperationCanceledError) throw e;
        console.error(e);
      }
    }
  }
  async loadTheater(t: number, i: CancellationToken | undefined, r: GameLoaderProgress, onDownloadStateChange?: GameLoaderDownloadState): Promise<void> {
    if (this.gameResConfig.isCdn()) {
      const engineType = v.Engine.getActiveEngine();
      const yuriMixes = engineType === __dep5.EngineType.YurisRevenge
        ? v.Engine.getTheaterSettings(engineType, t).mixes : undefined;
      const theaterResources = yuriMixes && this.cdnResourceLoader.hasResource
        ? T.getYuriCdnTheaterResources(yuriMixes, name => this.cdnResourceLoader.hasResource!(name))
        : T.theaterSpecificResources.get(t);
      if (!theaterResources) throw new Error('Unhandled theater type ' + n.TheaterType[t]);
      const battleResources = yuriMixes
        ? [T.ResourceType.YuriBattleArt, T.ResourceType.YuriBattleAudio].filter((type) =>
          this.cdnResourceLoader.hasResource?.(this.getCdnResourceFileName(type)))
        : [];
      const indexed = this.battleResources !== undefined;
      const mount = async (types: ResourceType[], progress: GameLoaderProgress): Promise<void> => {
        if (indexed) {
          await this.mountDiskResources(types, i, progress, onDownloadStateChange);
          return;
        }
        const batch = await this.loadCdnResources(types, i, progress, onDownloadStateChange);
        for (const type of batch.resourceTypes) {
          this.mountMemoryArchive(this.parseMemoryArchive(batch.resources.pop(type), type), this.getCdnResourceFileName(type));
        }
      };
      const theaterStartProgress = battleResources.length ? 60 : 0;
      if (battleResources.length) {
        await mount(battleResources, (progress) => r(progress * theaterStartProgress / 100));
        // Preserve the original game's art priority over the shared RA2/theater packs.
        await this.mountNestedCdnMixes(T.YURI_CDN_BATTLE_ART_MEMBERS, indexed, i);
      }
      const theaterEndProgress = indexed || battleResources.length ? 100 : 60;
      await mount([T.ResourceType.BuildGen, T.ResourceType.Anims, T.ResourceType.Vxl, ...theaterResources],
        (progress) => r(theaterStartProgress + progress * (theaterEndProgress - theaterStartProgress) / 100));
      await this.mountNestedCdnMixes(yuriMixes, indexed, i);
      if (indexed) await this.prepareTheaterMetadata(t, i);
    } else {
      if (this.battleResources) {
        const settings = v.Engine.getTheaterSettings(v.Engine.getActiveEngine(), t);
        for (const name of settings.mixes) await v.Engine.vfs!.addIndexedMixFile(name);
        await this.prepareTheaterMetadata(t, i);
      }
      r(100);
    }
  }

  private async mountNestedCdnMixes(mixes: readonly string[] | undefined, indexed: boolean, cancel?: CancellationToken): Promise<void> {
    const vfs = v.Engine.vfs;
    if (!mixes || !vfs) return;
    for (const name of mixes) {
      cancel?.throwIfCancelled();
      if (vfs.allArchives.has(name) || !vfs.fileExists(name)) continue;
      await (indexed ? vfs.addIndexedMixFile(name) : vfs.addMixFile(name));
    }
  }

  private async mountDiskResources(types: ResourceType[], cancel?: CancellationToken, progress?: GameLoaderProgress, onDownloadStateChange?: GameLoaderDownloadState): Promise<void> {
    const vfs = v.Engine.vfs;
    const readFile = this.cdnResourceLoader.loadResourceFile;
    if (!vfs || !readFile) throw new Error('Memory compression requires a disk-backed CDN loader and VFS');
    for (let index = 0; index < types.length; index++) {
      cancel?.throwIfCancelled();
      const type = types[index];
      let received = 0;
      const file = await readFile.call(this.cdnResourceLoader, type, cancel, {
        onDownloadStateChange,
        onProgress: (bytes, total) => {
          received += bytes;
          if (total) progress?.((index + Math.min(1, received / total)) / types.length * 100);
        },
      });
      await vfs.addIndexedMixFile(this.getCdnResourceFileName(type), file);
      progress?.((index + 1) / types.length * 100);
    }
  }

  private parseMemoryArchive(bytes: Uint8Array, resourceType: ResourceType): InstanceType<typeof C.MixFile> {
    try { return new C.MixFile(new f.DataStream(bytes)); }
    catch (error) {
      try {
        // Resolve the diagnostic name only after failure. Successful parsing and
        // the caller's existing filename lookup keep their original ordering.
        attachBinaryReadDiagnostic(error, { filename: this.cdnResourceLoader.getResourceFileName(resourceType) }, 'mix-index');
      } catch { /* Metadata lookup must not replace the parser's original error. */ }
      throw error;
    }
  }

  private mountMemoryArchive(archive: InstanceType<typeof C.MixFile>, name: string): void {
    const vfs = v.Engine.vfs;
    if (!vfs) throw new Error('VFS is not initialized');
    if (vfs.allArchives.get(name) instanceof IndexedMixArchive) vfs.replaceArchive(name, archive);
    else vfs.addArchive(archive, name);
  }

  private async prepareTheaterMetadata(type: number, cancel?: CancellationToken): Promise<void> {
    const vfs = v.Engine.vfs;
    if (!vfs || !this.battleResources) throw new Error('Compressed theater resource scope is missing');
    const settings = v.Engine.getTheaterSettings(v.Engine.getActiveEngine(), type);
    await this.prepareIni(settings.theaterIni);
    const palettes = new Set([settings.isoPaletteName, settings.overlayPaletteName, settings.unitPaletteName, settings.libPaletteName, 'anim.pal']);
    for (const values of mixDatabase.values()) for (const name of values) if (name.endsWith('.pal') && vfs.fileExists(name)) palettes.add(name);
    await this.battleResources.pinFiles(palettes);
    const ini = v.Engine.getTheaterIni(v.Engine.getActiveEngine(), type);
    for (let index = 0; ; index++) {
      const section = ini.getSection('TileSet' + pad(index, '0000'));
      if (!section) break;
      for (let tile = 1; tile <= section.getNumber('TilesInSet'); tile++) {
        for (let suffix = -1; suffix < 26; suffix++) {
          if (suffix >= 0 && section.getString('SetName') === 'Bridges') break;
          const name = section.getString('FileName') + pad(tile, '00') + (suffix < 0 ? '' : String.fromCharCode(97 + suffix)) + settings.extension;
          if (!vfs.fileExists(name)) break;
          cancel?.throwIfCancelled();
          const lease = await vfs.leaseFile(name);
          try { v.Engine.tileData.set(name, TmpFile.fromMetadata(lease.file)); }
          finally { lease.release(); }
        }
      }
    }
  }

  private async prepareIni(name: string): Promise<void> {
    if (v.Engine.iniFiles.peek(name)) return;
    if (!v.Engine.vfs) throw new Error('INI resources require VFS');
    const lease = await v.Engine.vfs.leaseFile(name);
    try { v.Engine.iniFiles.set(name, new IniFile(lease.file)); }
    finally { lease.release(); }
  }
  private async loadCdnResources(
    resourceTypes: ResourceType[],
    cancelToken: CancellationToken | undefined,
    onProgress: GameLoaderProgress,
    onDownloadStateChange?: GameLoaderDownloadState,
  ): Promise<GameLoaderCdnResourceBatch> {
    let batchStats: CdnEntryBatchStats | undefined;
    try {
      if (this.cdnEntryProfile === 'baseline') {
        batchStats = this.startCdnBatchStats(resourceTypes, []);
        const resources = await this.cdnResourceLoader.loadResources(resourceTypes, cancelToken, onProgress, onDownloadStateChange);
        if (batchStats) batchStats.phase = 'complete';
        return { resources, resourceTypes };
      }
      const vfs = v.Engine.vfs;
      if (!vfs) throw new Error('VFS is not initialized');
      cancelToken?.throwIfCancelled();
      // These archives outlive a match in the existing VFS. UI and theater MIXs
      // must still be read on every entry. No archive is retained between batches.
      const reusableTypes: ReadonlySet<ResourceType> = new Set([
        T.ResourceType.BuildGen, T.ResourceType.Anims, T.ResourceType.Vxl,
        T.ResourceType.Sounds, T.ResourceType.EvaAlly, T.ResourceType.EvaSov, T.ResourceType.Cameo,
        T.ResourceType.YuriBattleArt, T.ResourceType.YuriBattleAudio,
      ]);
      const skippedArchives = new Map<string, Archive>();
      const requestedTypes = resourceTypes.filter((resourceType) => {
        if (!reusableTypes.has(resourceType)) return true;
        const fileName = this.getCdnResourceFileName(resourceType);
        const archive = vfs.allArchives.get(fileName);
        if (archive === undefined) return true;
        skippedArchives.set(fileName, archive);
        return false;
      });
      batchStats = this.startCdnBatchStats(requestedTypes, [...skippedArchives.keys()]);
      const resources = await this.cdnResourceLoader.loadResources(requestedTypes, cancelToken, onProgress, onDownloadStateChange);
      cancelToken?.throwIfCancelled();
      if (v.Engine.vfs !== vfs) throw new Error('VFS changed while loading CDN entry resources');
      for (const [fileName, archive] of skippedArchives) {
        if (vfs.allArchives.get(fileName) !== archive) {
          throw new Error(`Mounted CDN archive changed while loading entry resources: ${fileName}`);
        }
      }
      if (batchStats) batchStats.phase = 'complete';
      return { resources, resourceTypes: requestedTypes };
    } catch (error) {
      if (batchStats) batchStats.phase = 'failed';
      throw error;
    }
  }
  private getCdnResourceFileName(resourceType: ResourceType): string {
    const fileName = this.cdnResourceLoader.getResourceFileName(resourceType);
    if (fileName === undefined) throw new Error(`Missing CDN resource file name for type ${resourceType}`);
    return fileName;
  }
  private startCdnBatchStats(resourceTypes: ResourceType[], skippedFileNames: readonly string[]): CdnEntryBatchStats | undefined {
    if (!this.cdnEntryStats) return undefined;
    return beginCdnEntryBatch(this.cdnEntryStats, resourceTypes.map((resourceType) => this.getCdnResourceFileName(resourceType)), skippedFileNames);
  }
  async createGame(
    e: string | number,
    t: string | number,
    i: GameOptions,
    r: GameLoaderMapFile,
    s: boolean,
    raceMapSource?: VirtualFile,
  ): Promise<{ game: GameLoaderGame; theater: GameLoaderTheater }> {
    let raceTrait: RaceTrait | undefined;
    let raceCore: typeof import('../../../game/race/RaceCore').raceCore | undefined;
    if (isRaceGameModeId(i.gameMode)) {
      ({ raceCore } = await import('../../../game/race/RaceCore'));
      const { RaceTrait, RaceMapSource } = raceCore;
      if (!(raceMapSource instanceof RaceMapSource)) throw new Error('Race game requires its loaded terrain source');
      raceTrait = new RaceTrait(raceMapSource.track);
    }
    const gameModeRules = v.Engine.getIni(this.gameModes.getById(i.gameMode).rulesOverride);
    const mixinRules = MixinRules.getTypes(i)
        .map((e) => v.Engine.mixinRulesFileNames.get(e))
        .filter(m.isNotNullOrUndefined)
        .map((e) => v.Engine.getIni(e));
    const theater = await v.Engine.loadTheater(r.theaterType);
    const engineType = v.Engine.getActiveEngine();
    const theaterSettings = v.Engine.getTheaterSettings(engineType, r.theaterType);
    const theaterIni = v.Engine.getTheaterIni(engineType, r.theaterType);
    const tileSets = new d.TileSets(theaterIni);
    let activeRules = v.Engine.getRules();
    let activeArt = v.Engine.getArt();
    if (raceCore && engineType === __dep5.EngineType.YurisRevenge) {
      const overlay = v.Engine.vfs?.allArchives.get(OVERLAY_ARCHIVE_NAME);
      if (!overlay) throw new Error('Yuri race requires the WERHD resource overlay');
      ({ rules: activeRules, art: activeArt } = raceCore.prepareYuriRaceRules(activeRules, activeArt, overlay));
    }
    // Build a mission-local catalog for authored map references and legacy Mods.
    // Engine.rules/art are shared by later skirmish and online games.
    const campaignIni = i.campaignId
      ? await this.campaignResources?.getLegacyCampaignRulesArt?.(
        activeRules,
        activeArt,
        v.Engine.getFileNameVariant('rules.ini'),
        v.Engine.getFileNameVariant('art.ini'),
        i.mapName,
      )
      : undefined;
    tileSets.loadTileData(v.Engine.getTileData(), theaterSettings.extension);
    const game = g.GameFactory.create(
          r,
          tileSets,
          campaignIni?.rules ?? activeRules,
          campaignIni?.art ?? activeArt,
          v.Engine.getAi(),
          gameModeRules,
          mixinRules,
          e,
          t,
          i,
          this.gameModes,
          s,
          {},
          this.iniLogger,
          this.speedCheat,
          this.debugBotIndex,
          this.actionLogger,
          raceTrait,
          campaignIni?.authoredRules,
    ) as GameLoaderGame;
    if (engineType === __dep5.EngineType.YurisRevenge) {
      await Promise.all([
        prepareBattleGasParticles(game, v.Engine.vfs),
        prepareBattleDominatorAnimations(game, v.Engine.vfs),
        prepareBattleDeploymentAnimations(game, v.Engine.vfs),
        prepareBattleInfantryMutations(game, v.Engine.vfs),
      ]);
    }
    return { game, theater };
  }
  async loadHudSideImages(e: GameLoaderResourceCollection | undefined, t: number): Promise<void> {
    if (!v.Engine.vfs) throw new Error('VFS is not initialized');
    const yuriThirdSide = v.Engine.getActiveEngine() === s.EngineType.YurisRevenge && t === S.SideType.ThirdSide;
    if (this.battleResources) {
      const side = t === S.SideType.GDI ? 'sidec01.mix' : 'sidec02.mix';
      // CDN side archive was indexed above. Nested overrides keep original priority.
      if (!v.Engine.vfs.hasArchive(side)) await v.Engine.vfs.addIndexedMixFile(side);
      if (yuriThirdSide) await v.Engine.vfs.addIndexedMixFile('sidec02md.mix');
      await v.Engine.vfs.addIndexedMixFile(t === S.SideType.GDI ? 'sidec01cd.mix' : 'sidec02cd.mix');
      return;
    }
    if (
      (v.Engine.vfs.removeArchive('sidec01.mix'),
      v.Engine.vfs.removeArchive('sidec02.mix'),
      v.Engine.vfs.removeArchive('sidec02md.mix'),
      v.Engine.vfs.removeArchive('sidec01cd.mix'),
      v.Engine.vfs.removeArchive('sidec02cd.mix'),
      v.Engine.unloadSideMixData(),
      e)
    ) {
      // CDN ships sidec01/sidec02 only. ThirdSide still uses the Soviet base
      // sidec02.mix, then overlays sidec02md.mix from nested ra2md (below).
      var i = t === S.SideType.GDI ? T.ResourceType.UiAlly : T.ResourceType.UiSov,
        r = this.cdnResourceLoader.getResourceFileName(i);
      if (r !== 'sidec01.mix' && r !== 'sidec02.mix') throw new Error(`Side mix file name "${r}" mismatch`);
      v.Engine.vfs.addArchive(new C.MixFile(new f.DataStream(e.pop(i)), r), r);
    } else {
      await v.Engine.vfs.addMixFile(t === S.SideType.GDI ? 'sidec01.mix' : 'sidec02.mix');
    }
    // YR ThirdSide radar/UI deltas live in sidec02md.mix (nested inside ra2md.mix
    // or as a loose install file). Required for both CDN and local: radary.shp +
    // radaryuri.pal are not in sidec02.mix.
    if (yuriThirdSide) {
      await v.Engine.vfs.addMixFile('sidec02md.mix');
    }
    await v.Engine.vfs.addMixFile(t === S.SideType.GDI ? 'sidec01cd.mix' : 'sidec02cd.mix');
  }
  async loadFestiveAssets(cancelToken?: CancellationToken, onDownloadStateChange?: GameLoaderDownloadState): Promise<void> {
    const date = new Date();
    const month = date.getMonth() + 1;
    const day = date.getDate();
    const resourceType =
      (month === 10 && o.isBetween(day, 24, 31)) || (month === 11 && o.isBetween(day, 1, 6))
        ? T.ResourceType.HalloweenMix
        : month === 12 && o.isBetween(day, 16, 31)
          ? T.ResourceType.XmasMix
          : undefined;
    if (resourceType === undefined) return;
    const fileName = this.appResourceLoader.getResourceFileName(resourceType);
    if (!v.Engine.vfs!.hasArchive(fileName!)) {
      const resources = await this.appResourceLoader.loadResources([resourceType], cancelToken, undefined, onDownloadStateChange);
      const archive = new C.MixFile(new f.DataStream(resources.pop(resourceType)), fileName);
      v.Engine.vfs!.addArchive(archive, fileName!);
    }
  }
  async loadCampaignAssets(gameOptions: GameOptions, cancelToken?: CancellationToken): Promise<void> {
    if (!v.Engine.vfs) throw new Error('VFS is not initialized');
    if (!gameOptions.campaignId) {
      this.campaignResources?.deactivateForNonCampaign();
      // A campaign may be followed by a skirmish without reinitializing the
      // Engine. Drop the cached campaign ai.ini so the normal installation/mod
      // version (and old-priest bot path) is restored on the next lookup.
      v.Engine.iniFiles.clear(v.Engine.getFileNameVariant('ai.ini'));
      if (this.battleResources) await this.prepareIni(v.Engine.getFileNameVariant('ai.ini'));
      // Engine.loadRules caches the parsed file separately from iniFiles.
      // Refresh that pointer too; otherwise a campaign followed by skirmish
      // in the same page would keep passing the campaign catalog to Ai.
      v.Engine.ai = v.Engine.iniFiles.get(v.Engine.getFileNameVariant('ai.ini'));
      return;
    }
    if (!this.campaignResources) throw new Error('Campaign resource package is not initialized');
    this.campaignResources.activateForCampaign();
    // Engine cached ai.ini during initial resource loading. Refresh it now so
    // GameFactory receives the scoped campaign (or Mod campaign overlay)
    // catalog. The package is unmounted before every non-campaign game.
    v.Engine.iniFiles.clear(v.Engine.getFileNameVariant('ai.ini'));
    if (this.battleResources) await this.prepareIni(v.Engine.getFileNameVariant('ai.ini'));
    v.Engine.ai = v.Engine.iniFiles.get(v.Engine.getFileNameVariant('ai.ini'));
  }
  async prepareTextures(
    rules: GameLoaderRules,
    art: GameLoaderArt,
    mapFile: GameLoaderMapFile,
    imageFinder: GameLoaderImageFinder,
    cancelToken: CancellationToken | undefined,
    onProgress: GameLoaderProgress,
  ): Promise<void> {
    const buildingShpHelper = new B.BuildingShpHelper(imageFinder);
    const aggregator = new k.ShpAggregator();
    const animationNames = new Set<string>();
    let lastYield = performance.now();
    const mapStructureNames = new Set<string>();
    for (const structure of mapFile.structures) mapStructureNames.add(structure.name);
    const buildingNames: string[] = [];
    for (const [name, rule] of rules.buildingRules) {
      if (mapStructureNames.has(name) || rule.techLevel !== -1) buildingNames.push(name);
    }
    let completed = 0;
    const total = buildingNames.length + rules.animationNames.size;
    for (const name of buildingNames) {
      cancelToken?.throwIfCancelled();
      const now = performance.now();
      if (now - lastYield > 1000) {
        lastYield = now;
        onProgress((completed / total) * 100);
        await M.sleep(0);
      }
      completed++;
      if (this.buildingImageDataCache.has(name) || !art.hasObject(name, R.ObjectType.Building)) continue;
      const buildingArt = art.getObject(name, R.ObjectType.Building);
      if (buildingArt.demandLoad) continue;
      const buildingAnimArtProps = new N.BuildingAnimArtProps();
      buildingAnimArtProps.read(buildingArt.art, art);
      for (const anims of buildingAnimArtProps.getAll().values()) for (const anim of anims) animationNames.add(anim.name);
      try {
        const baseShape = imageFinder.findByObjectArt(buildingArt);
        const bibShape = buildingArt.bibShape ? imageFinder.find(buildingArt.bibShape, buildingArt.useTheaterExtension) : undefined;
        const animationShapes = buildingShpHelper.collectAnimShpFiles(buildingAnimArtProps, buildingArt);
        const frameInfos = buildingShpHelper.getShpFrameInfos(buildingArt, baseShape, bibShape, animationShapes);
        const aggregated = aggregator.aggregate(frameInfos.values(), `agg_${name}.shp`);
        this.buildingImageDataCache.set(name, aggregated);
        I.ShpBuilder.prepareTexture(aggregated.file);
      } catch (error) {
        if (error instanceof P.ImageFinder.MissingImageError) continue;
        throw error;
      }
    }
    for (const name of rules.animationNames) {
      cancelToken?.throwIfCancelled();
      const now = performance.now();
      if (now - lastYield > 1000) {
        lastYield = now;
        onProgress((completed / total) * 100);
        await M.sleep(0);
      }
      completed++;
      if (animationNames.has(name) || !art.hasObject(name, R.ObjectType.Animation)) continue;
      const animationArt = art.getAnimation(name);
      try {
        I.ShpBuilder.prepareTexture(imageFinder.findByObjectArt(animationArt));
      } catch (error) {
        if (error instanceof P.ImageFinder.MissingImageError) continue;
        throw error;
      }
    }
  }
  async prepareVxlGeometries(
    rules: GameLoaderRules,
    art: GameLoaderArt,
    map: GameLoaderMap,
    voxels: GameLoaderVoxels,
    cancelToken: CancellationToken | undefined,
    onProgress: GameLoaderProgress,
  ): Promise<void> {
    const stats = this.vxlEntryStats;
    const collectStarted = performance.now();
    if (stats) stats.phase = 'collect';
    const objectRules = new Set(
      [...rules.vehicleRules.values(), ...rules.aircraftRules.values(), ...rules.buildingRules.values()].filter(
        (rule) => (rule.techLevel !== -1 || rule.spawned) && art.hasObject(rule.name, rule.type),
      ),
    );
    for (const rule of rules.buildingRules.values()) {
      if (rule.freeUnit && rules.hasObject(rule.freeUnit, R.ObjectType.Vehicle)) objectRules.add(rules.getObject(rule.freeUnit, R.ObjectType.Vehicle));
      if (rule.undeploysInto && rules.hasObject(rule.undeploysInto, R.ObjectType.Vehicle)) objectRules.add(rules.getObject(rule.undeploysInto, R.ObjectType.Vehicle));
    }
    for (const techno of map.getInitialMapObjects().technos) {
      if ((techno.isVehicle() || techno.isAircraft()) && rules.hasObject(techno.name, techno.type)) objectRules.add(rules.getObject(techno.name, techno.type));
    }
    const vxlFiles = new Map<string, import('../../../data/VxlFile').VxlFile>();
    for (const rule of objectRules) {
      const objectArt = art.getObject(rule.name, rule.type);
      if (!objectArt.isVoxel && !(rule.type === R.ObjectType.Building && rule.turretAnimIsVoxel)) continue;
      const imageName = objectArt.imageName.toLowerCase();
      const fileNames: string[] = [];
      if (rule.type !== R.ObjectType.Building) {
        fileNames.push(imageName + '.vxl');
        if (imageName === 'trucka') fileNames.push('truckb.vxl');
        else if (imageName === 'truckb') fileNames.push('trucka.vxl');
        if (rule.spawns && rule.noSpawnAlt) fileNames.push(imageName + 'wo.vxl');
        const unloadingImage = rule.unloadingClass && (rule.harvester || rule.deployToLand) && rules.hasObject(rule.unloadingClass, R.ObjectType.Vehicle)
          ? rules.getObject(rule.unloadingClass, R.ObjectType.Vehicle).imageName.toLowerCase() : undefined;
        if (unloadingImage) fileNames.push(unloadingImage + '.vxl');
        if (rule.turret) {
          const turretBase = rule.deployToLand && unloadingImage ? unloadingImage : imageName;
          for (let index = 0; index < rule.turretCount; ++index) fileNames.push(turretBase + `tur${index || ''}.vxl`);
          const barrelFile = turretBase + 'barl.vxl';
          if (voxels.has(barrelFile)) fileNames.push(barrelFile);
        }
      } else if (rule.turretAnimIsVoxel) {
        const turretFile = rule.turretAnim.toLowerCase() + '.vxl';
        fileNames.push(turretFile);
        const barrelFile = turretFile.replace('tur', 'barl');
        if (voxels.has(barrelFile)) fileNames.push(barrelFile);
      }
      for (const fileName of fileNames) {
        const file = voxels.get(fileName);
        if (file) vxlFiles.set(fileName, file);
      }
    }
    let completed = 0;
    if (stats) {
      stats.totalFiles = vxlFiles.size;
      stats.durationsMs.collect = performance.now() - collectStarted;
      stats.phase = 'cache-load';
    }
    const cacheLoadStarted = performance.now();
    const pending: Array<[string, import('../../../data/VxlFile').VxlFile]> = [];
    const cacheReadCancellation = new AbortController();
    cancelToken?.register(() => cacheReadCancellation.abort());
    try {
      for (const [fileName, file] of vxlFiles) {
        cancelToken?.throwIfCancelled();
        if (await this.vxlGeometryPool.loadFromStorage(file, fileName, cacheReadCancellation.signal)) {
          if (stats) stats.cacheHits++;
          completed++;
          onProgress((completed / vxlFiles.size) * 100);
        } else {
          pending.push([fileName, file]);
        }
      }
    } catch (error) {
      cancelToken?.throwIfCancelled();
      throw error;
    }
    if (stats) stats.durationsMs.cacheLoad = performance.now() - cacheLoadStarted;
    if (!pending.length) return;
    pending.sort((first, second) => second[1].voxelCount - first[1].voxelCount);
    const modelQuality = this.vxlGeometryPool.getModelQuality();
    if (stats) stats.phase = 'generate-persist';
    if (this.vxlEntryProfile === 'streaming') {
      await this.vxlGeometryPool.clearOtherModStorage();
      await this.workerHostApi.runIsolatedVxlTask(async (worker) => {
        while (pending.length) {
          cancelToken?.throwIfCancelled();
          const [fileName, file] = pending.pop()!;
          const sourceIdentity = this.vxlGeometryPool.captureGenerationIdentity?.(file, fileName, modelQuality, false);
          const recovery = this.vxlGeometryPool.beginCacheRecovery?.(file, 'eager');
          const geometry = await this.generateVxlFile(worker, file, modelQuality, recovery, cacheReadCancellation.signal);
          try {
            cancelToken?.throwIfCancelled();
            await this.persistVxlFile(file, fileName, geometry, modelQuality, cacheReadCancellation.signal, sourceIdentity, recovery);
          } catch (error) {
            recovery?.fail(error, cancelToken?.isCancelled());
            throw error;
          } finally {
            if (stats) stats.serializedLiveBytes -= geometry.reduce((bytes, buffer) => bytes + buffer.byteLength, 0);
          }
          completed++;
          onProgress((completed / vxlFiles.size) * 100);
        }
      });
      cancelToken?.throwIfCancelled();
      return;
    }
    const workerCount = this.workerHostApi.concurrency;
    const storageTasks: Array<() => Promise<void>> = [() => this.vxlGeometryPool.clearOtherModStorage()];
    try {
      try {
        for (let index = 0; index < workerCount; index++) {
          this.workerHostApi.queueTask(async (worker) => {
            for (; pending.length && !cancelToken?.isCancelled(); ) {
              const [fileName, file] = pending.pop()!;
              const sourceIdentity = this.vxlGeometryPool.captureGenerationIdentity?.(file, fileName, modelQuality, false);
              const recovery = this.vxlGeometryPool.beginCacheRecovery?.(file, 'eager');
              const geometry = await this.generateVxlFile(worker, file, modelQuality, recovery, cacheReadCancellation.signal);
              storageTasks.push(() => this.persistVxlFile(file, fileName, geometry, modelQuality, cacheReadCancellation.signal, sourceIdentity, recovery));
              completed++;
              onProgress((completed / vxlFiles.size) * 100);
            }
          });
        }
        await this.workerHostApi.waitForTasks();
        cancelToken?.throwIfCancelled();
      } catch (error) {
        if (stats) stats.phase = 'failed';
        if (error instanceof b.OperationCanceledError) throw error;
        console.error(error);
        console.warn('Failed to pre-load VXL geometries. Skipping.');
      }
      await Promise.all(storageTasks.map((task) => task())).catch((error) => {
        if (stats) stats.phase = 'failed';
        console.warn('Failed to persist VXL geometry cache', [error]);
      });
    } finally {
      // The baseline closures keep all returned buffers alive until this batch exits.
      if (stats) stats.serializedLiveBytes = 0;
    }
  }
  private async generateVxlFile(worker: GameLoaderVxlWorker, file: import('../../../data/VxlFile').VxlFile, modelQuality: number,
    recovery?: import('../../../diagnostics/ToyGeometryRecovery').ToyGeometryRecoveryAttempt, signal?: AbortSignal): Promise<ArrayBuffer[]> {
    const stats = this.vxlEntryStats;
    const started = performance.now();
    if (stats) {
      stats.inFlightFiles++;
      stats.peakInFlightFiles = Math.max(stats.peakInFlightFiles, stats.inFlightFiles);
    }
    try {
      this.vxlGeometryPool.assertGenerationSource?.(file);
      const geometry = await worker.generateVxlGeometry(file, modelQuality);
      if (stats) {
        const bytes = geometry.reduce((total, buffer) => total + buffer.byteLength, 0);
        stats.generatedFiles++;
        stats.serializedTotalBytes += bytes;
        stats.serializedLiveBytes += bytes;
        stats.serializedPeakBytes = Math.max(stats.serializedPeakBytes, stats.serializedLiveBytes);
      }
      return geometry;
    } catch (error) {
      recovery?.fail(error, signal?.aborted);
      throw error;
    } finally {
      if (stats) {
        stats.inFlightFiles--;
        stats.durationsMs.generate += performance.now() - started;
      }
    }
  }
  private async persistVxlFile(file: import('../../../data/VxlFile').VxlFile, fileName: string, geometry: ArrayBuffer[], modelQuality: number,
    signal?: AbortSignal, expectedIdentity?: string, recovery?: import('../../../diagnostics/ToyGeometryRecovery').ToyGeometryRecoveryAttempt): Promise<void> {
    const started = performance.now();
    try {
      recovery?.beginPublish();
      await this.vxlGeometryPool.persistToStorage(file, fileName, geometry, signal, modelQuality, false, expectedIdentity);
      recovery?.complete();
    } catch (error) {
      recovery?.fail(error, signal?.aborted);
      throw error;
    } finally {
      if (this.vxlEntryStats) this.vxlEntryStats.durationsMs.persist += performance.now() - started;
    }
  }
  clearStaticCaches(): void {
    if (this.generalOptions.memoryCompression.value) DamageSmokeFx.clearTextureCache();
    (i.PipOverlay.clearCaches(),
      I.ShpBuilder.clearCaches(),
      c.DebugRenderable.clearCaches(),
      r.CanvasSpriteBuilder.clearCaches(),
      a.TrailerSmokeFx.clearTextureCache());
  }
}
__export_GameLoader = h;
export { __export_GameLoader as GameLoader };
