import * as __dep0 from './ConstructionWorker';
import { assignAuthoredWallOwners } from './gameobject/nativeWalls';
import * as __dep1 from './gameopts/GameOpts';
import * as __dep2 from '../engine/type/ObjectType';
import * as __dep3 from '../util/event';
import * as __dep4 from './map/OreSpread';
import * as __dep5 from './gameobject/Infantry';
import * as __dep6 from './Alliances';
import * as __dep7 from '../util/BoxedVar';
import * as __dep8 from './StartingUnitsGenerator';
import * as __dep9 from './map/tileFinder/CardinalTileFinder';
import * as __dep10 from './type/SpeedType';
import * as __dep11 from './Target';
import * as __dep12 from './map/BridgeOverlayTypes';
import * as __dep13 from '../util/math';
import * as __dep14 from './GameEventBus';
import * as __dep15 from './event/ObjectDestroyEvent';
import * as __dep16 from './event/PlayerDefeatedEvent';
import * as __dep17 from './ini/GameModeType';
import * as __dep18 from './Traits';
import * as __dep19 from './trait/interface/NotifyTick';
import * as __dep20 from './trait/interface/NotifyDestroy';
import * as __dep21 from './trait/interface/NotifySpawn';
import * as __dep22 from './trait/interface/NotifyUnspawn';
import * as __dep23 from './trait/interface/NotifyOwnerChange';
import * as __dep24 from './event/ObjectOwnerChangeEvent';
import * as __dep25 from './event/ObjectUnspawnEvent';
import * as __dep26 from './trait/interface/NotifyTargetDestroy';
import * as __dep27 from './gameobject/unit/VeteranLevel';
import * as __dep28 from './event/ObjectSpawnEvent';
import * as __dep29 from './map/OreOverlayTypes';
import * as __dep30 from './Weapon';
import * as __dep31 from './GameSpeed';
import * as __dep32 from './gameobject/common/DeathType';
import * as __dep33 from './map/Bridges';
import * as __dep34 from './SuperWeapon';
import * as __dep35 from './event/AllianceChangeEvent';
import * as __dep36 from './trait/interface/NotifyAllianceChange';
import * as __dep37 from './gameopts/constants';
import * as __dep38 from './gameobject/unit/ZoneType';
import * as __dep39 from './Prng';
import * as __dep40 from './trigger/TriggerManager';
import * as __dep41 from './CountdownTimer';
import * as __dep42 from './WeaponType';
import * as __dep43 from './Warhead';
import * as __dep44 from './trait/interface/NotifyObjectTraitAdd';
import * as __dep45 from './event/RadarOnOffEvent';
import * as __dep46 from '../util/geometry';
import { EnterTileEvent } from './event/EnterTileEvent';
import { runtimePerformanceMonitor } from '../util/RuntimePerformanceMonitor';
import { getRankedAiName } from './gameopts/RankedAiNames';
import { getSkirmishComputerSlots, getSkirmishManualPlayerName, getSkirmishTestMode } from './gameopts/SkirmishTestMode';
import type { GameActionPlayer } from './action/GameAction';
import { isScenarioSessionFromGameOpts } from './ai/AiControlPolicy';
import { nativeOpeningGrant } from './ai/NativeSkirmishEconomy';
import { nativeDifficultyValue } from './ai/NativeSkirmishBasePlan';
import { assignStockSecretProduction } from './player/production/StockSecretLab';
import { isRaceGameModeId } from './race/RaceMode';
import { isBaseStructure } from './gameobject/tickTank';
import { BuildStatus } from './gameobject/BuildStatus';
import { GasCloudSystem, type GasCloudGame } from './particle/GasCloudSystem';
import type { DominatorAnimationTiming } from './superweapon/prepareBattleDominatorAnimations';
import type { DeploymentAnimation } from './art/prepareBattleDeploymentAnimations';
import { InfDeathType } from './gameobject/infantry/InfDeathType';
import { getZoneType, ZoneType } from './gameobject/unit/ZoneType';
import { InfantryMutationSystem } from './gameobject/infantry/InfantryMutationSystem';
import type { BoxedVar } from '../util/BoxedVar';
import type { ScenarioTeamRuntime } from './ScenarioTeamRuntime';
import type { TiberiumGrowthTrait } from './trait/TiberiumGrowthTrait';
import type { ObjectType } from '../engine/type/ObjectType';
import type { AiPlayerOptions, GameOptions } from '../network/gameopt/Parser';
import type {
  GameAlliances,
  GameAttacker,
  GameArt,
  GameBotManager,
  GameBuildingObject,
  GameCountdownTimer,
  GameConstructionWorker,
  GameCrateGeneratorTrait,
  GameEventDispatcher,
  GameEvents,
  GameMap,
  GameMapInitialObjects,
  GameMapShroudTrait,
  GameObject,
  GameObjectFactory,
  GameObjectLimboData,
  GamePlayer,
  GamePlayerList,
  GameProjectileObject,
  GamePrng,
  GameRules,
  GameRulesObject,
  GameSellTrait,
  GameStalemateDetectTrait,
  GameStatus,
  GameStatusMap,
  GameTechnoObject,
  GameTile,
  GameTraits,
  GameTriggerManager,
  GameUnitSelection,
  GameWorld,
} from './GameContracts';

const startingUnitDirections = [
  [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1],
] as const;

/**
 * Decode the veterancy field used by preplaced map objects.
 *
 * RA2 stores hundredths of a promotion threshold (100 = Veteran), while
 * RA2Web-authored official maps may use the direct threshold values 1, 2, or
 * 3. Keep that extension scoped to its map namespace so imported RA2 maps and
 * mods retain native meanings such as 3 = 3% of a promotion threshold.
 */
function decodeMapVeterancy(value: number, allowRa2WebDirectValues: boolean): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return allowRa2WebDirectValues && Number.isInteger(value) && value <= 3 ? value : value / 100;
}

let __export_GameStatus: GameStatusMap;
let __export_Game;
var i: typeof __dep0,
  a: typeof __dep1,
  S: typeof __dep2,
  m: typeof __dep3,
  w: typeof __dep4,
  y: typeof __dep5,
  n: typeof __dep6,
  f: typeof __dep7,
  T: typeof __dep8,
  v: typeof __dep9,
  b: typeof __dep10,
  r: typeof __dep11,
  E: typeof __dep12,
  s: typeof __dep13,
  C: typeof __dep14,
  o: typeof __dep15,
  l: typeof __dep16,
  x: typeof __dep17,
  O: typeof __dep18,
  c: typeof __dep19,
  h: typeof __dep20,
  u: typeof __dep21,
  d: typeof __dep22,
  g: typeof __dep23,
  p: typeof __dep24,
  A: typeof __dep25,
  M: typeof __dep26,
  R: typeof __dep27,
  P: typeof __dep28,
  I: typeof __dep29,
  k: typeof __dep30,
  B: typeof __dep31,
  N: typeof __dep32,
  j: typeof __dep33,
  L: typeof __dep34,
  D: typeof __dep35,
  F: typeof __dep36,
  _: typeof __dep37,
  U: typeof __dep38,
  H: typeof __dep39,
  G: typeof __dep40,
  V: typeof __dep41,
  W: typeof __dep42,
  z: typeof __dep43,
  K: typeof __dep44,
  q: typeof __dep45,
  $: typeof __dep46,
  /** Must stay uninitialized: `Q || (__export_GameStatus = Q = {})` assigns the export. */
  Q: GameStatusMap | undefined,
  Y;
(function (e) {
  i = e;
})(__dep0);
(function (e) {
  a = e;
})(__dep1);
(function (e) {
  S = e;
})(__dep2);
(function (e) {
  m = e;
})(__dep3);
(function (e) {
  w = e;
})(__dep4);
(function (e) {
  y = e;
})(__dep5);
(function (e) {
  n = e;
})(__dep6);
(function (e) {
  f = e;
})(__dep7);
(function (e) {
  T = e;
})(__dep8);
(function (e) {
  v = e;
})(__dep9);
(function (e) {
  b = e;
})(__dep10);
(function (e) {
  r = e;
})(__dep11);
(function (e) {
  E = e;
})(__dep12);
(function (e) {
  s = e;
})(__dep13);
(function (e) {
  C = e;
})(__dep14);
(function (e) {
  o = e;
})(__dep15);
(function (e) {
  l = e;
})(__dep16);
(function (e) {
  x = e;
})(__dep17);
(function (e) {
  O = e;
})(__dep18);
(function (e) {
  c = e;
})(__dep19);
(function (e) {
  h = e;
})(__dep20);
(function (e) {
  u = e;
})(__dep21);
(function (e) {
  d = e;
})(__dep22);
(function (e) {
  g = e;
})(__dep23);
(function (e) {
  p = e;
})(__dep24);
(function (e) {
  A = e;
})(__dep25);
(function (e) {
  M = e;
})(__dep26);
(function (e) {
  R = e;
})(__dep27);
(function (e) {
  P = e;
})(__dep28);
(function (e) {
  I = e;
})(__dep29);
(function (e) {
  k = e;
})(__dep30);
(function (e) {
  B = e;
})(__dep31);
(function (e) {
  N = e;
})(__dep32);
(function (e) {
  j = e;
})(__dep33);
(function (e) {
  L = e;
})(__dep34);
(function (e) {
  D = e;
})(__dep35);
(function (e) {
  F = e;
})(__dep36);
(function (e) {
  _ = e;
})(__dep37);
(function (e) {
  U = e;
})(__dep38);
(function (e) {
  H = e;
})(__dep39);
(function (e) {
  G = e;
})(__dep40);
(function (e) {
  V = e;
})(__dep41);
(function (e) {
  W = e;
})(__dep42);
(function (e) {
  z = e;
})(__dep43);
(function (e) {
  K = e;
})(__dep44);
(function (e) {
  q = e;
})(__dep45);
(function (e) {
  $ = e;
})(__dep46);
var e: GameStatusMap;
(((e = Q || (__export_GameStatus = Q = {} as GameStatusMap))[(e.NotStarted = 0)] = 'NotStarted'),
  (e[(e.Started = 1)] = 'Started'),
  (e[(e.Ended = 2)] = 'Ended'),
  (__export_Game = Y =
    class {
      readonly gasClouds = new GasCloudSystem();
      readonly dominatorAnimations = new Map<string, DominatorAnimationTiming>();
      readonly deploymentAnimations = new Map<string, DeploymentAnimation>();
      readonly infantryMutations = new InfantryMutationSystem();
      usesStockResourceEconomy = false;
      private readonly nativeOpeningGrants = new WeakMap<GamePlayer, number>();
      declare afterTickCallbacks: Array<() => void>;
      declare currentTick: number;
      declare currentTime: number;
      declare constructionWorkers: Map<GamePlayer, GameConstructionWorker>;
      declare countdownTimer: GameCountdownTimer;
      declare crateGeneratorTrait: GameCrateGeneratorTrait;
      declare tiberiumGrowthTrait: TiberiumGrowthTrait;
      declare debugText: BoxedVar<string>;
      declare desiredSpeed: BoxedVar<number>;
      declare gameOpts: GameOptions;
      declare id: string | number;
      declare lastGameEndCheck: number | undefined;
      declare localPlayer: GamePlayer | undefined;
      private skirmishTestInputPlayer?: GamePlayer;
      private skirmishTestFullMap = false;
      private skirmishTestFullMapPreview?: boolean;
      declare map: GameMap;
      declare mapShroudTrait: GameMapShroudTrait;
      declare nextObjectId: BoxedVar<number>;
      declare speed: BoxedVar<number>;
      declare startTimestamp: string | number;
      declare status: GameStatus;
      declare updatableObjects: Set<GameObject>;
      declare playerList: GamePlayerList;
      declare alliances: GameAlliances;
      declare unitSelection: GameUnitSelection;
      declare art: GameArt;
      declare objectFactory: GameObjectFactory;
      declare rules: GameRules;
      declare _onEnd: GameEventDispatcher;
      declare ai: unknown;
      declare botManager: GameBotManager;
      declare events: GameEvents;
      declare gameModeType: number;
      declare prng: GamePrng;
      declare sellTrait: GameSellTrait;
      declare stalemateDetectTrait: GameStalemateDetectTrait | undefined;
      declare raceTrait: import('./race/RaceTrait').RaceTrait | undefined;
      declare traits: GameTraits;
      declare triggers: GameTriggerManager;
      declare world: GameWorld;
      declare scenarioTeamRuntime: ScenarioTeamRuntime | undefined;

      get onEnd() {
        return this._onEnd.asEvent();
      }
      constructor(e: GameWorld, t: GameMap, i: GameRules, r: GameArt, s: unknown, a: string | number, n: string | number, o: GameOptions, l: number, c: GamePlayerList, h: GameUnitSelection, u: GameAlliances, d: BoxedVar<number>, g: GameObjectFactory, p: GameBotManager) {
        ((this.updatableObjects = new Set()),
          (this.constructionWorkers = new Map()),
          (this.currentTick = 0),
          (this.currentTime = 0),
          (this.countdownTimer = new V.CountdownTimer()),
          (this._onEnd = new m.EventDispatcher()),
          (this.afterTickCallbacks = []),
          (this.events = new C.GameEventBus()),
          (this.traits = new O.Traits()),
          (this.debugText = new f.BoxedVar('')),
          (this.world = e),
          (this.map = t),
          (this.rules = i),
          (this.art = r),
          (this.ai = s),
          (this.id = a),
          (this.startTimestamp = n),
          (this.prng = H.Prng.factory(a, n)),
          (this.gameOpts = o),
          (this.gameModeType = l),
          (this.playerList = c),
          (this.unitSelection = h),
          (this.alliances = u),
          // Driving, drift charge and skill timing use real-time 15 Hz simulation.
          // The RTS speed preference must not accelerate a race fourfold.
          (this.desiredSpeed = new f.BoxedVar(isRaceGameModeId(o.gameMode) ? 1 : B.GameSpeed.computeGameSpeed(o.gameSpeed))),
          (this.speed = new f.BoxedVar(this.desiredSpeed.value)),
          (this.nextObjectId = d),
          (this.objectFactory = g),
          (this.botManager = p),
          (this.triggers = new G.TriggerManager()));
      }
      addPlayer(e: GamePlayer) {
        (this.playerList.addPlayer(e), this.constructionWorkers.set(e, this.createConstructionWorker(e)));
      }
      getPlayer(e: number) {
        return this.playerList.getPlayerAt(e);
      }
      getPlayerByName(e: string) {
        return this.playerList.getPlayerByName(e);
      }
      getAiPlayerName(e: number | AiPlayerOptions) {
        const index = 'number' == typeof e ? e : this.gameOpts.aiPlayers.indexOf(e);
        if (this.gameOpts.ranked && index >= 0) return getRankedAiName(this.id, this.startTimestamp, index);
        return `@@AI${index + 1}@@`;
      }
      getPlayerNumber(e: GamePlayer) {
        return this.playerList.getPlayerNumber(e);
      }
      private getSkirmishTestPrimaryHouse(): GamePlayer | undefined {
        const name = this.gameOpts.humanPlayers[0]?.name;
        return this.playerList.getAll().find(player => player.name === name && player.skirmishManualSlot === undefined);
      }
      getSkirmishTestCommandHouses(): GamePlayer[] {
        const testMode = getSkirmishTestMode(this.id, this.gameOpts);
        if (!testMode) return [];
        const primaryHouse = this.getSkirmishTestPrimaryHouse();
        return this.playerList.getCombatants().filter(player =>
          !player.isAi && !player.resigned &&
          (player === primaryHouse ||
            (player.skirmishManualSlot !== undefined && Boolean(testMode.manualPlayers[player.skirmishManualSlot]))));
      }
      canCommandSkirmishTestHouse(player: GameActionPlayer): player is GamePlayer {
        return this.getSkirmishTestCommandHouses().some(house => house === player);
      }
      isSkirmishTestMode(): boolean {
        return !!getSkirmishTestMode(this.id, this.gameOpts);
      }
      hasSkirmishTestCommandVision(player: GameActionPlayer): boolean {
        return (this.skirmishTestFullMapPreview ?? this.skirmishTestFullMap) && this.canCommandSkirmishTestHouse(player);
      }
      previewSkirmishTestFullMap(enabled: boolean): void {
        if (this.isSkirmishTestMode()) this.skirmishTestFullMapPreview = enabled;
      }
      clearSkirmishTestFullMapPreview(): void {
        this.skirmishTestFullMapPreview = undefined;
      }
      setSkirmishTestFullMap(player: GameActionPlayer, enabled: boolean): boolean {
        if (!this.canCommandSkirmishTestHouse(player)) return false;
        this.skirmishTestFullMap = enabled;
        return true;
      }
      setSkirmishTestInputPlayer(player: GamePlayer | undefined): boolean {
        if (!getSkirmishTestMode(this.id, this.gameOpts) || (player && !this.canCommandSkirmishTestHouse(player))) {
          return false;
        }
        this.skirmishTestInputPlayer = player;
        return true;
      }
      getCombatants() {
        return this.playerList.getCombatants();
      }
      getCivilianPlayer() {
        return this.playerList.getCivilian();
      }
      getAllPlayers() {
        return this.playerList.getAll();
      }
      getNonNeutralPlayers() {
        return this.playerList.getNonNeutral();
      }
      areFriendly(source: GameTechnoObject, target: GameTechnoObject) {
        return source.owner === target.owner || this.alliances.areAllied(source.owner, target.owner);
      }
      getWorld() {
        return this.world;
      }
      createConstructionWorker(e: GamePlayer): GameConstructionWorker {
        return new i.ConstructionWorker(e, this.rules, this.art, this.map, this);
      }
      getConstructionWorker(e: GamePlayer) {
        var t = this.constructionWorkers.get(e);
        if (!t) throw new Error(`No construction worker found for player "${e.name}"`);
        return t;
      }
      getUnitSelection() {
        return this.unitSelection;
      }
      init(e: GamePlayer) {
        this.localPlayer = e;
        this.createMapObjects();
        const startingUnitRemainders = !isScenarioSessionFromGameOpts(this.gameOpts) && !isRaceGameModeId(this.gameOpts.gameMode)
          ? this.createPlayerInitialUnits() : undefined;
        this.raceTrait?.setup(this);
        if (!isRaceGameModeId(this.gameOpts.gameMode)) this.map.terrain.computeAllPassabilityGraphs();
        this.mapShroudTrait.init(this);
        if (isRaceGameModeId(this.gameOpts.gameMode)) {
          for (const player of this.playerList.getCombatants()) {
            this.mapShroudTrait.getPlayerShroud(player)?.revealAll();
            player.radarTrait.setDisabled(false);
          }
        }
        isRaceGameModeId(this.gameOpts.gameMode) || this.crateGeneratorTrait.init(this);
        const campaign = isScenarioSessionFromGameOpts(this.gameOpts);
        const coefficients = this.rules.ini?.getSection('General')?.getNumberArray('MultiplayerAICM') ?? [];
        for (const player of this.playerList.getAll()) {
          player.credits = campaign ? player.scenarioCredits ?? 0 : this.gameOpts.credits + (startingUnitRemainders?.get(player) ?? 0);
          if (!campaign && player.isAi && player.aiTriggerDifficulty && !player.isNeutral && !player.scenarioMultiplayPassive) {
            const grant = nativeOpeningGrant(nativeDifficultyValue(coefficients, player.aiTriggerDifficulty), player.credits);
            player.credits = Math.max(0, player.credits + grant);
            this.nativeOpeningGrants.set(player, grant);
          }
        }
        !isScenarioSessionFromGameOpts(this.gameOpts) && this.rules.mpDialogSettings.alliesAllowed && this.createInitialTeams();
        if (!campaign && !isRaceGameModeId(this.gameOpts.gameMode)) {
          assignStockSecretProduction(this.world.getAllObjects().filter((object): object is GameBuildingObject => object.isBuilding()),
            this.rules.ini.getSection('General'), (name, type) => this.rules.hasObject(name, type),
            (min, max) => this.generateRandomInt(min, max));
        }
        isRaceGameModeId(this.gameOpts.gameMode) || this.botManager.init(this);
        isRaceGameModeId(this.gameOpts.gameMode) || this.triggers.init(this);
      }

      getNativeOpeningGrant(player: GamePlayer): number {
        return this.nativeOpeningGrants.get(player) ?? 0;
      }
      start() {
        ((this.status = Q.Started),
          (this.currentTick = 0),
          (this.currentTime = 0),
          isRaceGameModeId(this.gameOpts.gameMode) || this.botManager.onGameStart());
      }
      createInitialTeams() {
        const testMode = getSkirmishTestMode(this.id, this.gameOpts);
        const testSlots = testMode && getSkirmishComputerSlots(this.gameOpts, testMode);
        for (let t = 0; t < this.gameOpts.maxSlots; t++) {
          const names = [...this.gameOpts.humanPlayers, ...(testMode ? [] : this.gameOpts.aiPlayers)]
            .filter(
              (player): player is Exclude<typeof player, undefined> =>
                player !== undefined && player.teamId === t && player.countryId !== _.OBS_COUNTRY_ID,
            )
            .map((player) => (a.isHumanPlayerInfo(player) ? player.name : this.getAiPlayerName(player)));
          if (testSlots) {
            for (const { slot, options, manual } of testSlots) {
              if (options.teamId !== t || options.countryId === _.OBS_COUNTRY_ID) continue;
              names.push(manual ? getSkirmishManualPlayerName(slot) : this.getAiPlayerName(slot));
            }
          }
          if (1 < names.length)
            for (let firstIndex = 0; firstIndex < names.length - 1; firstIndex++)
              for (let secondIndex = firstIndex + 1; secondIndex < names.length; secondIndex++) {
                const firstPlayer = this.getPlayerByName(names[firstIndex]);
                const secondPlayer = this.getPlayerByName(names[secondIndex]);
                const alliance = this.alliances.setAlliance(firstPlayer, secondPlayer, n.AllianceStatus.Formed);
                this.onAllianceChange(alliance, firstPlayer, !0);
              }
        }
      }
      createMapObjects() {
        const skipTiberiumTerrains = this.rules.general.harvesterUnit.every(
          (unitName) =>
            !s.isBetween(
              this.rules.getObject(unitName, S.ObjectType.Vehicle).techLevel,
              0,
              this.rules.mpDialogSettings.techLevel,
            ),
        );
        const initialObjects = this.map.getInitialMapObjects();
        this.createInitialMapTerrains(initialObjects.terrains, skipTiberiumTerrains);
        this.map.bridges.loadAuthoredOverlays(() => this.createInitialMapOverlays(initialObjects.overlays, skipTiberiumTerrains));
        this.createInitialMapSmudges(initialObjects.smudges);
        this.createInitialMapTechnos(initialObjects.technos);
        assignAuthoredWallOwners(this.world.getAllObjects(), owner => {
          const countryName = owner.country?.name;
          return !countryName || this.rules.ini?.getSection(countryName)?.getBool('WallOwner', true) !== false;
        });
      }
      createInitialMapTerrains(terrains: GameMapInitialObjects['terrains'], skipTiberiumTerrains: boolean) {
        for (const terrain of terrains) {
          const name = terrain.name;
          if (this.validateMapObjectRulesAndArt(name, S.ObjectType.Terrain)) {
            const tile = this.map.tiles.getByMapCoords(terrain.rx, terrain.ry);
            if (tile) {
              const rules = this.rules.getObject(name, S.ObjectType.Terrain);
              (skipTiberiumTerrains && rules.spawnsTiberium) ||
                this.spawnObject(this.createObject(S.ObjectType.Terrain, name), tile);
            } else console.warn(`Invalid map object location (${terrain.rx},${terrain.ry})`, terrain);
          }
        }
      }
      createInitialMapOverlays(overlays: GameMapInitialObjects['overlays'], skipTiberiumOverlays: boolean) {
        const bridgeValues = new Map<GameTile, number>();
        const bridgeHeads = new Map<GameTile, GameObject>();
        const mapHighBridgeHeadTiles = this.map.bridges.findMapHighBridgeHeadTiles();
        const mapBridgeSpecs = this.map.bridges.findBridgeSpecsForHeadTiles([...mapHighBridgeHeadTiles]);
        for (const overlay of overlays) {
          const name = this.rules.getOverlayName(overlay.id);
          if (!this.validateMapObjectRulesAndArt(name, S.ObjectType.Overlay)) continue;
          let overlayObject = this.createObject(S.ObjectType.Overlay, name);
          ((overlayObject.overlayId = overlay.id), (overlayObject.value = overlay.value));
          let rx = overlay.rx;
          let ry = overlay.ry;
          if (overlayObject.isBridge() && overlayObject.isHighBridge()) {
            overlayObject.position.tileElevation = 4;
            const bridgeSpec = mapBridgeSpecs.find((spec) =>
              $.rectContainsPoint(
                {
                  x: spec.start.rx,
                  y: spec.start.ry,
                  ...this.map.bridges.getBridgeSize(spec),
                },
                { x: rx, y: ry },
              ),
            );
            if (bridgeSpec) {
              const { type: bridgeType, isXBridge, isHigh } = bridgeSpec;
              if (!isHigh) {
                (console.warn(`Expected high bridge but found low bridge overlay at location (${rx},${ry})`),
                  overlayObject.dispose());
                continue;
              }
              if (isXBridge !== overlayObject.isXBridge()) {
                const overlayId = E.BridgeOverlayTypes.calculateHighBridgeOverlayId(bridgeType, isXBridge);
                overlayObject.overlayId = overlayId;
                overlayObject.name = this.rules.getOverlayName(overlayId);
                // The two orientations share the same nine states in consecutive frame groups.
                if (overlayObject.value < 18) overlayObject.value = overlayObject.value % 9 + (isXBridge ? 0 : 9);
              }
            }
            ((rx += overlayObject.isXBridge() ? 0 : -1), (ry += overlayObject.isXBridge() ? -1 : 0));
          }
          const tile = this.map.tiles.getByMapCoords(rx, ry);
          if (!tile) {
            (console.warn(`Invalid map object location (${rx},${ry})`, overlay), overlayObject.dispose());
            continue;
          }
          if (overlayObject.rules.tiberium) {
            const tiberiumType = I.OreOverlayTypes.getOverlayTibType(overlay.id);
            const replacementOverlayId =
              tiberiumType === undefined ? undefined : w.OreSpread.calculateOverlayId(tiberiumType, tile);
            if (replacementOverlayId !== undefined && replacementOverlayId !== overlay.id) {
              (overlayObject.dispose(),
                (overlayObject = this.createObject(S.ObjectType.Overlay, this.rules.getOverlayName(replacementOverlayId))),
                (overlayObject.overlayId = replacementOverlayId),
                (overlayObject.value = overlay.value));
            }
          }
          if (E.BridgeOverlayTypes.isLowBridge(overlay.id)) {
            E.BridgeOverlayTypes.isBridgePlaceholder(overlay.id) ||
              (bridgeValues.set(tile, overlay.value),
              1 === overlay.value ? bridgeHeads.set(tile, overlayObject) : overlayObject.dispose());
          } else {
            if (overlayObject.isTiberium() && this.map.getObjectsOnTile(tile).find((object) => object.isTerrain())) {
              overlayObject.dispose();
              continue;
            }
            skipTiberiumOverlays && overlayObject.isTiberium()
              ? overlayObject.dispose()
              : this.spawnObject(overlayObject, tile);
          }
        }
        for (const [bridgeHeadTile, bridgeHead] of bridgeHeads) {
          const isXBridge = bridgeHead.isXBridge();
          const previousTile = this.map.tiles.getByMapCoords(
            bridgeHeadTile.rx + (isXBridge ? 0 : -1),
            bridgeHeadTile.ry + (isXBridge ? -1 : 0),
          );
          const nextTile = this.map.tiles.getByMapCoords(
            bridgeHeadTile.rx + (isXBridge ? 0 : 1),
            bridgeHeadTile.ry + (isXBridge ? 1 : 0),
          );
          previousTile && nextTile && (0 === bridgeValues.get(previousTile) || 2 === bridgeValues.get(nextTile))
            ? ((bridgeHead.value = 0), this.spawnObject(bridgeHead, previousTile))
            : (bridgeHead.dispose(), console.warn(`Invalid bridge segment @${bridgeHeadTile.rx},${bridgeHeadTile.ry}. Skipping.`));
        }
        const bridgeHeadTiles = [...bridgeHeads.keys()].filter(
          (tile) => this.map.bridges.getPieceAtTile(tile)?.headType !== j.BridgeHeadType.None,
        );
        const bridgeSpecs = [...this.map.bridges.findBridgeSpecsForHeadTiles(bridgeHeadTiles), ...mapBridgeSpecs];
        for (const bridgeSpec of bridgeSpecs)
          for (const bridgePiece of this.map.bridges.findBridgePieces(bridgeSpec))
            bridgePiece.obj.bridgeTrait.bridgeSpec = bridgeSpec;
        const bridgeTiles = bridgeSpecs.map((spec) => this.map.bridges.findAllBridgeTiles(spec)).flat();
        const bridgePlaceholderId = E.BridgeOverlayTypes.bridgePlaceholderIds[0];
        const bridgePlaceholderName = this.rules.getOverlayName(bridgePlaceholderId);
        for (const tile of bridgeTiles) {
          const bridgePlaceholder = this.createObject(S.ObjectType.Overlay, bridgePlaceholderName);
          ((bridgePlaceholder.overlayId = bridgePlaceholderId), this.spawnObject(bridgePlaceholder, tile));
        }
      }
      createInitialMapSmudges(smudges: GameMapInitialObjects['smudges']) {
        for (const smudge of smudges) {
          const tile = this.map.tiles.getByMapCoords(smudge.rx, smudge.ry);
          tile
            ? this.spawnObject(this.createObject(S.ObjectType.Smudge, smudge.name), tile)
            : console.warn(`Invalid map object location (${smudge.rx},${smudge.ry})`, smudge);
        }
      }
      createInitialMapTechnos(technos: GameMapInitialObjects['technos']) {
        const allowRa2WebDirectVeterancy =
          this.gameOpts.mapOfficial && /(?:^|[/\\])ra2web_[^/\\]+\.map$/i.test(this.gameOpts.mapName);
        const playersByCountryName = new Map<string, GamePlayer>();
        const playersByScenarioHouseName = new Map<string, GamePlayer>();
        for (const player of this.playerList.getAll()) {
          if (player.country) playersByCountryName.set(player.country.name, player);
          if (player.scenarioHouseName) playersByScenarioHouseName.set(player.scenarioHouseName, player);
        }
        const tags = this.map.getTags();
        for (const techno of technos) {
          const name = techno.name;
          if (!this.validateMapObjectRulesAndArt(name, techno.type)) continue;
          const tile = this.map.tiles.getByMapCoords(techno.rx, techno.ry);
          if (!tile) {
            console.warn(`Invalid map object location (${techno.rx},${techno.ry})`, techno);
            continue;
          }
          // A map record refers to its named House. A synthetic fallback
          // player can share the same Country name without owning that House.
          const owner = playersByScenarioHouseName.get(techno.owner) ?? playersByCountryName.get(techno.owner);
          if (!owner) {
            console.warn(`Invalid owner "${techno.owner}" for map object`, techno);
            continue;
          }
          if (!isScenarioSessionFromGameOpts(this.gameOpts) && !owner.isNeutral) continue;
          const gameObject = this.createObject(techno.type, name) as GameTechnoObject;
          const direction = ((-techno.direction / 256) * 360 + 360) % 360;
          gameObject.direction = direction;
          if (gameObject.isBuilding()) {
            gameObject.setInitialBuildStatus(BuildStatus.Ready);
            // Retail Building::Unlimbo sets the facing read by the turret draw path.
            const turret = gameObject.turretTrait;
            if (turret) {
              turret.facing = direction;
              turret.desiredFacing = direction;
            }
          }
          if (techno.tag) gameObject.tag = tags.find((tag) => tag.id === techno.tag);
          let destroyAfterSpawn = false;
          if (gameObject.isBuilding()) {
            gameObject.healthTrait.health = (techno.health / 256) * 100;
            if (!gameObject.healthTrait.health && !gameObject.rules.leaveRubble) {
              gameObject.dispose();
              continue;
            }
            destroyAfterSpawn = !gameObject.healthTrait.health;
          }
          if (techno.isInfantry() || techno.isVehicle() || techno.isAircraft()) {
            if (techno.isInfantry()) gameObject.position.subCell = techno.subCell;
            let onBridge = !1;
            if (techno.onBridge) {
              if (tile.onBridgeLandType === undefined)
                console.warn(
                  `Cannot place unit "${techno.name}" on a bridge because ` +
                    `no bridge was found at ${tile.rx}, ` +
                    tile.ry,
                );
              else onBridge = !0;
            }
            const landType = onBridge ? tile.onBridgeLandType! : tile.landType;
            ((gameObject.onBridge = onBridge),
              (gameObject.zone = U.getZoneType(landType)),
              onBridge &&
                (gameObject.position.tileElevation += this.map.tileOccupation.getBridgeOnTile(tile)?.tileElevation ?? 0),
              // Explicit map state may rank a Trainable=no scenario object.
              techno.veterancy &&
                gameObject.veteranTrait?.setScenarioRelativeXP(
                  decodeMapVeterancy(techno.veterancy, allowRa2WebDirectVeterancy),
                ));
          } else gameObject.poweredTrait?.setTurnedOn(techno.poweredOn);
          (this.changeObjectOwner(gameObject, owner),
            this.spawnObject(gameObject, tile));
          if (gameObject.isSpawned && !gameObject.isDestroyed &&
              (techno.isInfantry() || techno.isVehicle() || techno.isAircraft())) {
            gameObject.healthTrait.setMapUnitHealth(techno.health);
            this.scenarioTeamRuntime?.initializeMapUnit(gameObject, techno);
          }
          destroyAfterSpawn && this.destroyObject(gameObject, void 0, !0);
        }
      }
      validateMapObjectRulesAndArt(name: string, type: ObjectType): boolean {
        return this.rules.hasObject(name, type)
          ? !!this.art.hasObject(name, type) || (console.warn(`Map object '${name}' has no art section. Skipping.`), !1)
          : (console.warn(`Map object '${name}' has no rules section. Skipping.`), !1);
      }
      createPlayerInitialUnits(): Map<GamePlayer, number> {
        const combatants = this.playerList.getCombatants();
        const countries = combatants.map((player) => player.country);
        const allUnitRules = [...this.rules.infantryRules.values(), ...this.rules.vehicleRules.values()];
        const native = this.usesStockResourceEconomy && combatants.some((player) => !!player.aiTriggerDifficulty) &&
          this.gameModeType !== x.GameModeType.Unholy;
        const nativeCandidates = native ? T.StartingUnitsGenerator.getNativeStartingTypes(
          allUnitRules, this.rules.general.baseUnit, this.rules.mpDialogSettings.techLevel) : [];
        const budget = native ? T.StartingUnitsGenerator.getNativeBudget(this.gameOpts.unitCount, nativeCandidates, countries) : 0;
        const remainders = new Map<GamePlayer, number>();
        const availableUnitRules = allUnitRules.filter(
          (rules) =>
            rules.allowedToStartInMultiplayer &&
            !rules.naval &&
            -1 !== rules.techLevel &&
            rules.techLevel <= this.rules.mpDialogSettings.techLevel &&
            !this.rules.general.baseUnit.includes(rules.name) &&
            countries.some((country) => rules.isAvailableTo(country) && rules.hasOwner(country)),
        );
        for (const player of combatants) {
          const startingLocation = this.map.startingLocations[player.startLocation];
          const startingTile = this.map.tiles.getByMapCoords(startingLocation.x, startingLocation.y);
          if (!startingTile) throw new Error(`Invalid player starting position (${startingLocation.x},${startingLocation.y})`);
          const baseUnitName = this.rules.general.baseUnit.find((name) => {
            const rules = this.rules.getObject(name, S.ObjectType.Vehicle);
            return rules.isAvailableTo(player.country) && rules.hasOwner(player.country);
          });
          if (!baseUnitName) throw new Error('No suitable MCV found for player country ' + player.country?.name);
          const baseUnitRules = this.rules.getObject(baseUnitName, S.ObjectType.Vehicle);
          const baseUnit = this.createUnitForPlayer(baseUnitRules, player);
          this.spawnObject(baseUnit, startingTile);
          if (native && (!player.isAi || player.aiTriggerDifficulty)) {
            const remainder = T.StartingUnitsGenerator.spawnNativeStartingUnits(
              budget, nativeCandidates, player.country, (min, max) => this.generateRandomInt(min, max),
              (rule) => this.spawnNativeExtraStartingUnit(rule, player, startingTile),
            );
            remainders.set(player, remainder);
            continue;
          }
          const startingUnits = T.StartingUnitsGenerator.generate(
            this.gameOpts.unitCount,
            [...this.rules.vehicleRules.keys()],
            availableUnitRules,
            player.country,
          );
          this.gameModeType === x.GameModeType.Unholy &&
            startingUnits.push(
              ...this.rules.general.baseUnit
                .filter((name) => name !== baseUnitName)
                .map((name) => ({
                  name,
                  type: S.ObjectType.Vehicle,
                  count: 1,
                })),
            );
          const fallbackTiles: GameTile[] = [];
          let primaryTilesExhausted = !1;
          const primaryTileFinder = new v.CardinalTileFinder(
            this.map.tiles,
            this.map.mapBounds,
            startingTile,
            4,
            4,
            (tile) =>
              !this.map.getGroundObjectsOnTile(tile).find((object) => !(object.isSmudge() || (object.isOverlay() && object.isTiberium()))) &&
              0 < this.map.terrain.getPassableSpeed(tile, b.SpeedType.Foot, !1, !1),
          );
          const fallbackTileFinders = new Map<GameTile, { getNextTile(): GameTile | undefined }>();
          let fallbackTileIndex = 0;
          for (const { name, type, count } of startingUnits) {
            let remainingCount = count;
            for (; 0 < remainingCount; ) {
              let placementTile: GameTile | undefined;
              if (!primaryTilesExhausted) {
                placementTile = primaryTileFinder.getNextTile();
                placementTile ? fallbackTiles.push(placementTile) : (primaryTilesExhausted = !0);
              }
              if (primaryTilesExhausted && fallbackTiles.length) {
                const fallbackTile = fallbackTiles[fallbackTileIndex];
                let fallbackTileFinder = fallbackTileFinders.get(fallbackTile);
                if (!fallbackTileFinder) {
                  fallbackTileFinder = new v.CardinalTileFinder(
                    this.map.tiles,
                    this.map.mapBounds,
                    fallbackTile,
                    1,
                    0,
                    (tile) =>
                      !this.map
                        .getGroundObjectsOnTile(tile)
                        .find((object) => !(object.isSmudge() || (object.isOverlay() && object.isTiberium()))) &&
                      0 < this.map.terrain.getPassableSpeed(tile, b.SpeedType.Foot, !1, !1),
                  );
                  fallbackTileFinders.set(fallbackTile, fallbackTileFinder);
                }
                ((fallbackTileIndex = (fallbackTileIndex + 1) % fallbackTiles.length),
                  (placementTile = fallbackTileFinder.getNextTile()));
              }
              if (!placementTile) {
                remainingCount--;
                continue;
              }
              const unitRules = this.rules.getObject(name, type);
              if (type === S.ObjectType.Vehicle) {
                const unit = this.createUnitForPlayer(unitRules, player);
                (this.applyInitialVeteran(unit, player), this.spawnObject(unit, placementTile), remainingCount--);
              } else {
                if (type !== S.ObjectType.Infantry) throw new Error('Should not reach this line');
                for (const subCell of y.Infantry.SUB_CELLS.slice(0, remainingCount)) {
                  const unit = this.createUnitForPlayer(unitRules, player);
                  ((unit.position.subCell = subCell),
                    this.applyInitialVeteran(unit, player),
                    this.spawnObject(unit, placementTile),
                    remainingCount--);
                }
              }
            }
          }
        }
        return remainders;
      }

      private spawnNativeExtraStartingUnit(rule: GameRulesObject, owner: GamePlayer, origin: GameTile): boolean {
        const infantry = rule.type === S.ObjectType.Infantry;
        const unit = this.createUnitForPlayer(rule, owner);
        const tiles = this.map.tiles;
        const { width, height } = tiles.getMapSize();
        const last = width + height - 1;
        const clampCoord = (value: number) => Math.max(1, Math.min(last, value));
        const place = (tile: GameTile | undefined): boolean => {
          if (!tile || !this.map.isWithinBounds(tile)) return false;
          const bridge = tile.onBridgeLandType !== undefined;
          const speed = infantry ? b.SpeedType.Foot : b.SpeedType.Track;
          if ((!bridge && getZoneType(tile.landType) !== ZoneType.Ground) ||
              !this.map.terrain.getPassableSpeed(tile, speed, infantry, bridge)) return false;
          const occupants = this.map.getGroundObjectsOnTile(tile).filter((object) => object.isTechno() && !!object.onBridge === bridge);
          if (occupants.some((object) => !infantry || !object.isInfantry())) return false;
          const subCell = [0, 1, 2, 3, 4].find((slot) => occupants.every((object) => object.position.subCell !== slot));
          if (subCell === undefined) return false;
          if (infantry) unit.position.subCell = subCell;
          if (bridge) {
            unit.onBridge = true;
            unit.zone = ZoneType.Ground;
            unit.position.tileElevation = this.map.tileOccupation.getBridgeOnTile(tile)?.tileElevation ?? 0;
          }
          this.applyInitialVeteran(unit, owner);
          this.spawnObject(unit, tile);
          return true;
        };
        if (place(origin)) return true;
        for (let radius = 4; radius <= 31; radius++) {
          const first = this.generateRandomInt(0, 7);
          for (const jitter of [false, true]) for (let offset = 0; offset < 8; offset++) {
            const [dx, dy] = startingUnitDirections[(first + offset) & 7];
            let rx = clampCoord(origin.rx + radius * dx);
            let ry = clampCoord(origin.ry + radius * dy);
            if (jitter) {
              const x = this.generateRandomInt(0, 1);
              rx = clampCoord(rx + (this.generateRandomInt(0, 99) < 50 ? x : -x));
              const y = this.generateRandomInt(0, 1);
              ry = clampCoord(ry + (this.generateRandomInt(0, 99) < 50 ? y : -y));
            }
            if ((rx !== origin.rx || ry !== origin.ry) && place(tiles.getByMapCoords(rx, ry))) return true;
          }
        }
        owner.removeOwnedObject(unit);
        unit.dispose();
        return false;
      }
      applyInitialVeteran(e: GameTechnoObject, t: GamePlayer) {
        e.rules.trainable !== false &&
          e.veteranTrait &&
          (this.rules.general.veteran.initialVeteran
            ? e.veteranTrait.setVeteranLevel(R.VeteranLevel.Elite)
            : t.country.hasVeteranUnit(e.type, e.name) && e.veteranTrait.setVeteranLevel(R.VeteranLevel.Veteran));
      }
      createObject(type: ObjectType.Building, name: string): GameBuildingObject;
      createObject(type: ObjectType, name: string): GameObject;
      createObject(e: ObjectType, t: string): GameObject {
        return this.objectFactory.create(e, t, this.rules, this.art);
      }
      createUnitForPlayer(e: GameRulesObject, t: GamePlayer): GameTechnoObject {
        if (![S.ObjectType.Aircraft, S.ObjectType.Vehicle, S.ObjectType.Infantry].includes(e.type))
          throw new Error(`Attempted to create an invalid unit type "${e.type}"`);
        const i = this.createObject(e.type, e.name) as GameTechnoObject;
        return (this.changeObjectOwner(i, t), (i.purchaseValue = this.sellTrait.computePurchaseValue(i.rules, t)), i);
      }
      createProjectile(
        e: string,
        t: GameTechnoObject,
        i: import('./GameContracts').GameFromWeapon | object,
        r: import('./GameContracts').GameObject['target'],
        s: boolean,
      ) {
        const a = this.createObject(S.ObjectType.Projectile, e) as GameProjectileObject;
        return (
          (a.fromWeapon = i),
          (a.fromObject = t),
          (a.fromPlayer = t.owner),
          (a.target = r),
          (a.isShrapnel = s),
          a
        );
      }
      createLooseProjectile(
        name: string,
        player: GamePlayer,
        target: import('./GameContracts').GameObject['target'],
      ): GameProjectileObject {
        const weaponRules = this.rules.getWeapon(name);
        const projectileName = weaponRules.projectile;
        const projectileRules = this.rules.getProjectile(projectileName);
        const warheadRules = this.rules.getWarhead(weaponRules.warhead);
        const weapon = {
          minRange: 0,
          projectileRules,
          range: Number.POSITIVE_INFINITY,
          rules: weaponRules,
          speed: k.Weapon.computeSpeed(weaponRules, projectileRules),
          type: W.WeaponType.Primary,
          warhead: new z.Warhead(warheadRules),
        };
        const projectile = this.createObject(S.ObjectType.Projectile, projectileName) as GameProjectileObject;
        return (
          (projectile.fromWeapon = weapon),
          (projectile.fromObject = void 0),
          (projectile.fromPlayer = player),
          (projectile.target = target),
          projectile
        );
      }
      createSuperWeapon(name: string, owner: GamePlayer, oneTimeOnly = !1) {
        return new L.SuperWeapon(name, this.rules.getSuperWeapon(name), owner, oneTimeOnly);
      }
      createTarget(object: GameObject | undefined, tile: GameTile) {
        return new r.Target(object, tile, this.map.tileOccupation);
      }
      isValidTarget(e: GameObject | undefined) {
        if (e) {
          if (!e.isSpawned || e.isCrashing) return !1;
          if (!(e.rules.legalTarget || (e.isBuilding() && e.rules.hospital))) return !1;
          if (e.isBuilding() && e.rules.invisibleInGame) return !1;
        }
        return !0;
      }
      spawnObject(e: GameObject, t: GameTile) {
        if (e.isTechno() && e.limboData)
          throw new Error(`Object ${e.name}#${e.id} is in limbo. Use unlimboObject instead or clear limboData first`);
        this.doSpawnObject(e, t);
      }
      unspawnObject(e: GameObject) {
        (e.isTechno() && e.owner && e.owner.removeOwnedObject(e), this.doUnspawnObject(e));
      }
      limboObject(e: GameTechnoObject, t: GameObjectLimboData) {
        ((e.limboData = t), this.doUnspawnObject(e));
      }
      unlimboObject(e: GameTechnoObject, t: GameTile, i = !1) {
        var r = e.limboData;
        if (!r) throw new Error(`Object ${e.name}#${e.id} has no limboData attached`);
        ((e.limboData = void 0), this.doSpawnObject(e, t));
        let s = this.getUnitSelection();
        (r.selected && !i && s.addToSelection(e),
          void 0 !== r.controlGroup && s.addUnitsToGroup(r.controlGroup, [e], !1));
      }
      doSpawnObject(t: GameObject, e: GameTile) {
        var i, r;
        ((t.position.tile = e),
          t.isBuilding() &&
            ((r = t.art.foundationCenter),
            (i = e.rx + r.x),
            (r = e.ry + r.y),
            (t.centerTile = this.map.tiles.getByMapCoords(i, r) ?? this.map.tiles.getPlaceholderTile(i, r))),
          this.world.spawnObject(t),
          (t.cachedTraits.tick.length || t.isProjectile() || t.isDebris() || t.isTechno()) &&
            this.updatableObjects.add(t),
          t.isTechno() && this.map.technosByTile.add(t),
          t.isProjectile() || t.isDebris() || this.map.tileOccupation.occupyTileRange(e, t),
          t.art.canHideThings && this.map.tileOcclusion.addOccluder(t),
          t.onSpawn(this),
          this.traits.filter(u.NotifySpawn).forEach((e) => {
            e[u.NotifySpawn.onSpawn](t, this);
          }),
          this.events.dispatch(new P.ObjectSpawnEvent(t)),
          // RA2 Unlimbo onto a cell is an EnteredBy source. MoveTrait only
          // notifies tile *changes*, so paradrop/reinforcement occupation of a
          // CellTag never reached the trigger unless the unit later walked.
          t.isUnit() && this.events.dispatch(new EnterTileEvent(e, t)));
      }
      doUnspawnObject(object: GameObject) {
        this.removeObjectPlacement(object);
        this.finishObjectUnspawn(object);
      }
      removeBuildingRubble(building: GameObject): void {
        if (!building.isBuilding() || !building.isDestroyed || building.isSpawned) {
          throw new Error(`Object ${building.name}#${building.id} is not retained building rubble`);
        }
        // Retained rubble still occupies the map and world for rendering.
        // Its former building already went through the live unspawn lifecycle.
        this.removeObjectPlacement(building);
      }
      private removeObjectPlacement(object: GameObject): void {
        if (!object.isProjectile() && !object.isDebris()) {
          this.map.tileOccupation.unoccupyTileRange(object.tile, object);
        }
        if (object.isSpawned) {
          if (object.art.canHideThings) this.map.tileOcclusion.removeOccluder(object);
          if (object.isTechno()) this.unitSelection.cleanupUnit(object);
        }
        if (object.isTechno()) this.map.technosByTile.remove(object);
        this.world.removeObject(object);
      }
      private finishObjectUnspawn(object: GameObject): void {
        this.updatableObjects.delete(object);
        object.onUnspawn(this);
        for (const trait of this.traits.filter(d.NotifyUnspawn)) {
          trait[d.NotifyUnspawn.onUnspawn](object, this);
        }
        this.events.dispatch(new A.ObjectUnspawnEvent(object));
      }
      destroyObject(t: GameObject, i: GameAttacker | undefined, e = !1, r = !1) {
        if (t.isDestroyed) throw new Error(`Object with ID "${t.id}" is already destroyed`);
        const poisonDeathAnim = this.rules.audioVisual?.infantryVirus;
        if (!e && t.isInfantry() && t.infDeathType === InfDeathType.Virus && poisonDeathAnim) {
          const infantryRules = t.rules as typeof t.rules & { isHuman?: boolean };
          this.gasClouds.scheduleAnimation(poisonDeathAnim, t.position.worldPosition, this.currentTick, infantryRules.isHuman === false);
        }
        if (!e && t.isInfantry() && t.infDeathType === InfDeathType.Mutate)
          this.infantryMutations.onInfantryDeath(t, i?.obj?.owner ?? i?.player, this);
        if (t.isTechno()) {
          let e = t.mindControllableTrait?.getOriginalOwner() ?? t.owner;
          (!i ||
            (t.isBuilding() && !e.isCombatant()) ||
            (i.player.addUnitsKilled(t.type, 1),
            i.player === e || this.alliances.areAllied(i.player, e) || (i.player.score += t.rules.points)),
            e.isNeutral || e.addUnitsLost(t.type, 1));
        }
        let rubbleBuilding: GameBuildingObject | undefined;
        if (
          ((t.isDestroyed = !0),
          t.healthTrait && (t.healthTrait.health = 0),
          t.onDestroy(this, i, e),
          this.traits.filter(h.NotifyDestroy).forEach((e) => {
            e[h.NotifyDestroy.onDestroy](t, this, i);
          }),
          (() => {
            const attackerObj = i?.obj;
            const creditObj =
              attackerObj &&
              attackerObj.isBuilding() &&
              !attackerObj.rules.trainable &&
              attackerObj.garrisonTrait?.canYuriOccupyFire?.()
                ? (attackerObj.garrisonTrait.getKillCreditOccupant?.() ?? attackerObj)
                : attackerObj;
            creditObj?.traits.filter(M.NotifyTargetDestroy).forEach((e) => {
              e[M.NotifyTargetDestroy.onDestroy](creditObj, t, i!.weapon, this);
            });
          })(),
          this.events.dispatch(new o.ObjectDestroyEvent(t, i, r)),
          (rubbleBuilding = t.isBuilding() ? t : undefined) &&
            rubbleBuilding.rules.leaveRubble &&
            t.deathType !== N.DeathType.Temporal)
        ) {
          (rubbleBuilding!.owner.removeOwnedObject(rubbleBuilding!), this.unitSelection.cleanupUnit(rubbleBuilding!));
          var s = this.map.tileOccupation.calculateTilesForGameObject(t.tile, t);
          this.map.terrain.invalidateTiles(s);
          if (t.art.canHideThings) this.map.tileOcclusion.removeOccluder(t);
          this.finishObjectUnspawn(t);
        } else if (t.isSpawned) this.unspawnObject(t);
        else if (t.isTechno() && t.owner) {
          if (!t.limboData) throw new Error(`Object with ID "${t.id}" should be in limbo but has no limboData`);
          t.owner.removeOwnedObject(t);
        }
        t.dispose();
      }
      getObjectById(e: number) {
        return this.world.getObjectById(e);
      }
      queueAiHunt(unit: object): void {
        this.scenarioTeamRuntime?.queueAiHunt(unit);
      }
      changeObjectOwner(t: GameTechnoObject, e: GamePlayer, scripted = false) {
        const i = t.owner;
        const inputPlayer = this.skirmishTestInputPlayer ?? this.localPlayer;
        (i && i.removeOwnedObject(t),
          e.addOwnedObject(t),
          i &&
            i !== e &&
            (this.traits.filter(g.NotifyOwnerChange).forEach((e) => {
              e[g.NotifyOwnerChange.onChange](t, i, this);
            }),
            t.onOwnerChange(i, this),
            this.events.dispatch(new p.ObjectOwnerChangeEvent(t, i, scripted)),
            i.isControlledBy(inputPlayer) &&
              !t.owner.isControlledBy(inputPlayer) &&
              (this.unitSelection.removeFromSelection([t]), this.unitSelection.removeUnitsFromGroup([t]))));
      }
      addObjectTrait(t: GameObject, i: unknown) {
        (t.addTrait(i),
          this.traits.filter(K.NotifyObjectTraitAdd).forEach((e) => {
            e[K.NotifyObjectTraitAdd.onAdd](t, i, this);
          }));
      }
      onAllianceChange(t: unknown, e: GamePlayer, i: boolean) {
        (this.events.dispatch(
          new D.AllianceChangeEvent(t, i ? D.AllianceEventType.Formed : D.AllianceEventType.Broken, e),
        ),
          this.traits.filter(F.NotifyAllianceChange).forEach((e) => {
            e[F.NotifyAllianceChange.onChange](t, i, this);
          }));
      }
      update() {
        if (this.status !== Q.NotStarted) {
          const gameUpdateStartedAt = runtimePerformanceMonitor.begin('gameUpdate');
          try {
            runtimePerformanceMonitor.checkpointSimulation('botManager', this.currentTick);
            const botManagerStartedAt = runtimePerformanceMonitor.begin('botManager');
            isRaceGameModeId(this.gameOpts.gameMode) || this.botManager.update(this);
            runtimePerformanceMonitor.end('botManager', botManagerStartedAt);
            if (
              this.status !== Q.Ended &&
              (void 0 === this.lastGameEndCheck || 1e3 <= this.currentTime - this.lastGameEndCheck)
            ) {
              runtimePerformanceMonitor.checkpointSimulation('gameEndCheck', this.currentTick);
              this.checkGameEndConditions();
              this.lastGameEndCheck = this.currentTime;
            }

            runtimePerformanceMonitor.checkpointSimulation('gameObjects', this.currentTick);
            const gameObjectsStartedAt = runtimePerformanceMonitor.begin('gameObjects');
            const updatableObjects = [...this.updatableObjects];
            runtimePerformanceMonitor.increment('updatableObjectsVisited', updatableObjects.length);
            for (const object of updatableObjects) object.isSpawned && object.update(this);
            runtimePerformanceMonitor.end('gameObjects', gameObjectsStartedAt);

            runtimePerformanceMonitor.checkpointSimulation('gameTraits', this.currentTick);
            const gameTraitsStartedAt = runtimePerformanceMonitor.begin('gameTraits');
            this.playerList
              .getCombatants()
              .forEach((player) => (player.cheerCooldownTicks = Math.max(0, player.cheerCooldownTicks - 1)));
            for (const trait of this.traits.filter(c.NotifyTick)) {
              const isScenarioTeamRuntime = Object.is(trait, this.scenarioTeamRuntime);
              if (isScenarioTeamRuntime) runtimePerformanceMonitor.checkpointSimulation('scenarioTeams', this.currentTick);
              trait[c.NotifyTick.onTick](this);
              if (isScenarioTeamRuntime) runtimePerformanceMonitor.checkpointSimulation('gameTraits', this.currentTick);
            }
            runtimePerformanceMonitor.checkpointSimulation('gasClouds', this.currentTick);
            this.gasClouds.update(this as unknown as GasCloudGame);
            runtimePerformanceMonitor.checkpointSimulation('infantryMutations', this.currentTick);
            this.infantryMutations.update(this);
            runtimePerformanceMonitor.checkpointSimulation('gameTraits', this.currentTick);
            const inputPlayer = this.skirmishTestInputPlayer ?? this.localPlayer;
            if (inputPlayer && !inputPlayer.isObserver && !inputPlayer.defeated) {
              const selectedUnits = this.unitSelection.getSelectedUnits();
              if (selectedUnits.length === 1) {
                const selectedUnit = selectedUnits[0];
                if (selectedUnit.isTechno() && !selectedUnit.owner.isControlledBy(inputPlayer)) {
                  const shroud = this.mapShroudTrait.getCommandShroud(inputPlayer);
                  this.map.tileOccupation
                    .calculateTilesForGameObject(selectedUnit.tile, selectedUnit)
                    .find((tile) => shroud && !shroud.isShrouded(tile, selectedUnit.tileElevation)) ||
                    (this.unitSelection.deselectAll(), this.unitSelection.resetUnitState(selectedUnit));
                }
              }
            }
            runtimePerformanceMonitor.end('gameTraits', gameTraitsStartedAt);

            const gamePostTickStartedAt = runtimePerformanceMonitor.begin('gamePostTick');
            runtimePerformanceMonitor.checkpointSimulation('afterTick', this.currentTick);
            const afterTickStartedAt = runtimePerformanceMonitor.begin('afterTick');
            for (const callback of this.afterTickCallbacks) callback();
            this.afterTickCallbacks.length = 0;
            runtimePerformanceMonitor.end('afterTick', afterTickStartedAt);
            runtimePerformanceMonitor.checkpointSimulation('triggers', this.currentTick);
            const triggersStartedAt = runtimePerformanceMonitor.begin('triggers');
            this.triggers.update(this);
            runtimePerformanceMonitor.end('triggers', triggersStartedAt);
            runtimePerformanceMonitor.checkpointSimulation('countdownTimer', this.currentTick);
            const countdownTimerStartedAt = runtimePerformanceMonitor.begin('countdownTimer');
            this.countdownTimer.update(this);
            runtimePerformanceMonitor.end('countdownTimer', countdownTimerStartedAt);
            this.currentTick++;
            this.currentTime += 1e3 / B.GameSpeed.BASE_TICKS_PER_SECOND;
            runtimePerformanceMonitor.end('gamePostTick', gamePostTickStartedAt);
          } finally {
            runtimePerformanceMonitor.end('gameUpdate', gameUpdateStartedAt);
          }
          // Clear a completed stage while keeping the failing stage available to the exception reporter.
          runtimePerformanceMonitor.checkpointSimulation(undefined, this.currentTick);
        }
      }
      afterTick(e: () => void) {
        this.afterTickCallbacks.push(e);
      }
      checkGameEndConditions() {
        if (isScenarioSessionFromGameOpts(this.gameOpts) || isRaceGameModeId(this.gameOpts.gameMode)) return;
        const testMode = getSkirmishTestMode(this.id, this.gameOpts);
        if (testMode) {
          this.updateDefeatedPlayers(this.playerList.getCombatants());
          if (!this.getSkirmishTestCommandHouses().length) this.end();
          else if (testMode.normalSettlement) {
            const primary = this.getSkirmishTestPrimaryHouse();
            const players = this.gameOpts.humanPlayers.length + getSkirmishComputerSlots(this.gameOpts, testMode).length;
            if (primary?.defeated || (players > 1 &&
                !this.alliances.getHostilePlayers().some(pair => !pair.first.isAi || !pair.second.isAi))) {
              this.end();
            }
          }
          return;
        }
        (this.updateDefeatedPlayers(this.playerList.getCombatants()),
          ((this.localPlayer?.defeated && !this.localPlayer.isObserver) ||
            (!this.alliances.getHostilePlayers().some((pair) => !pair.first.isAi || !pair.second.isAi) &&
              1 < this.gameOpts.humanPlayers.length + this.gameOpts.aiPlayers.filter((e) => !!e).length)) &&
            this.end());
      }
      end() {
        this.status !== Q.Ended && ((this.status = Q.Ended), this._onEnd.dispatch(this, void 0));
      }
      endScenario(won: boolean) {
        if (!won && this.localPlayer && !this.localPlayer.defeated) {
          this.localPlayer.defeated = true;
          this.events.dispatch(new l.PlayerDefeatedEvent(this.localPlayer));
        }
        this.end();
      }
      updateDefeatedPlayers(e: GamePlayer[]) {
        let r = this.stalemateDetectTrait?.isStale() && 0 === this.stalemateDetectTrait.getCountdownTicks(),
          s = this.gameOpts.shortGame;
        e.forEach((t) => {
          let i;
          if (r) i = !0;
          else {
            let e;
            ((e = s
              ? ((e = [...t.getOwnedObjectsByType(S.ObjectType.Building, !0)].some((e) => isBaseStructure(e) && !e.rules.insignificant)),
                e || t.getOwnedObjects(!0).some((e) => this.rules.general.baseUnit.includes(e.name)))
              : t.getOwnedObjects(!0).some((e) => !e.rules.insignificant && !e.limboData?.inTransport)),
              (i = !e));
          }
          var e;
          i &&
            ((t.defeated = !0),
            (e = this.alliances.getHostilePlayers().some((e) => !e.first.isAi || !e.second.isAi)) &&
              (t.isObserver = !0),
            this.removeAllPlayerAssets(t),
            this.events.dispatch(new l.PlayerDefeatedEvent(t)),
            e &&
              (this.mapShroudTrait.getPlayerShroud(t)?.revealAll(),
              (e = t.radarTrait.isDisabled()),
              t.radarTrait.setDisabled(!1),
              e && this.events.dispatch(new q.RadarOnOffEvent(t, !0))));
        });
      }
      removeAllPlayerAssets(player: GamePlayer) {
        // Destroying one asset can remove or transfer others from the snapshot.
        for (const asset of player.getOwnedObjects()) {
          if (asset.isDestroyed || player.getOwnedObjectById(asset.id) !== asset) continue;
          if (asset.isBuilding() && asset.rules.returnable && asset.rules.needsEngineer && !asset.garrisonTrait)
            this.changeObjectOwner(asset, this.getCivilianPlayer()!);
          else if (!(asset.isBuilding() && asset.wallTrait)) this.destroyObject(asset, undefined, true);
        }
        for (const asset of player.getOwnedObjects(true)) {
          if (asset.isDestroyed || player.getOwnedObjectById(asset.id) !== asset) continue;
          if (asset.limboData?.inTransport || (asset.isBuilding() && asset.wallTrait))
            this.changeObjectOwner(asset, this.getCivilianPlayer()!);
          else this.destroyObject(asset, undefined, true);
        }
      }
      isAssetRedistributionEnabled() {
        return this.rules.mpDialogSettings.mustAlly && !this.rules.mpDialogSettings.allyChangeAllowed;
      }
      redistributeAllPlayerAssets(e: GamePlayer) {
        if (e.isObserver) return !1;
        if (!this.isAssetRedistributionEnabled()) return !1;
        let t = this.alliances.getAllies(e).filter((e) => !e.isAi && !e.defeated);
        if (0 < t.length) {
          var i,
            r = [...t].sort((e, t) => t.score - e.score)[0];
          for (i of e.getOwnedObjects(!0)) this.changeObjectOwner(i, r);
          var s,
            a = Math.floor(e.credits / t.length),
            n = e.credits % t.length;
          for (s of t) s.credits += a;
          return ((t[0].credits += n), !0);
        }
        return !1;
      }
      generateRandomInt(e: number, t: number) {
        return this.prng.generateRandomInt(e, t);
      }
      generateRandom() {
        return this.prng.generateRandom();
      }
      getHash() {
        const gasHash = this.gasClouds.getHash();
        const mutationHash = this.infantryMutations.getHash();
        return s.fnv32a([
          ...new Uint8Array(new Float64Array([this.prng.getLastRandom() ?? 0]).buffer),
          this.nextObjectId.value,
          ...this.world.getAllObjects().map((object) => object.getHash()),
          ...this.playerList.getAll().map((e) => e.getHash()),
          this.alliances.getHash(),
          ...(gasHash ? [gasHash] : []),
          ...(mutationHash ? [mutationHash] : []),
          ...(this.skirmishTestFullMap ? [1] : []),
          ...this.traits.getAll().map((e) => e.getHash?.() ?? 0),
        ]);
      }
      debugGetState() {
        return {
          currentTick: this.currentTick,
          lastRandom: this.prng.getLastRandom(),
          nextObjectId: this.nextObjectId.value,
          objects: this.world.getAllObjects().map((e) => e.debugGetState()),
          players: this.playerList.getAll().map((e) => e.debugGetState()),
          alliances: this.alliances.debugGetState().map((alliance) => ({
            first: {
              name: alliance.first.name,
              playerNumber: this.playerList.getPlayerNumber(alliance.first),
            },
            second: {
              name: alliance.second.name,
              playerNumber: this.playerList.getPlayerNumber(alliance.second),
            },
            status: alliance.status,
          })),
          traits: this.traits.getAll().reduce<Record<string, unknown>>((state, trait) => {
            const value = trait.debugGetState?.();
            return (void 0 !== value && (state[trait.constructor.name] = value), state);
          }, {}),
        };
      }
      dispose() {
        (this.world.getAllObjects().forEach((e) => e.dispose()),
          this.playerList.getAll().forEach((e) => e.dispose()),
          this.constructionWorkers.forEach((e) => e.dispose()),
          this.botManager.dispose(),
          this.triggers.dispose(),
          this.map.dispose(),
          this.traits.dispose());
      }
    }));
export { __export_GameStatus as GameStatus, __export_Game as Game };
