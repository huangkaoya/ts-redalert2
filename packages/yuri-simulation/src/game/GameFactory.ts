import { Rules } from "./rules/Rules";
import { Engine } from "../engine/Engine";
import { EngineType } from "../engine/EngineType";
import { Art } from "./art/Art";
import { IniFile } from "../data/IniFile";
import type { MapFile } from "../data/MapFile";
import { Country } from "./Country";
import { ObjectFactory } from "./gameobject/ObjectFactory";
import { World } from "./World";
import { GameMap } from "./GameMap";
import { getNativeAiDifficulty, isSupportedAiDifficulty } from "./gameopts/GameOpts";
import { getSkirmishComputerSlots, getSkirmishManualPlayerName, getSkirmishTestMode } from "./gameopts/SkirmishTestMode";
import * as constants from "./gameopts/constants";
import { isNotNullOrUndefined } from "../util/typeGuard";
import { Alliances, AllianceStatus } from "./Alliances";
import { PlayerList } from "./PlayerList";
import { UnitSelection } from "./gameobject/selection/UnitSelection";
import { BoxedVar } from "../util/BoxedVar";
import { PlayerFactory } from "./player/PlayerFactory";
import { PowerTrait } from "./trait/PowerTrait";
import { SellTrait } from "./trait/SellTrait";
import { RadarTrait } from "./trait/RadarTrait";
import { ProductionTrait } from "./trait/ProductionTrait";
import { MapShroudTrait } from "./trait/MapShroudTrait";
import { Game } from "./Game";
import { MapRadiationTrait } from "./trait/MapRadiationTrait";
import { ActionFactory } from "./action/ActionFactory";
import { ActionFactoryReg } from "./action/ActionFactoryReg";
import { SuperWeaponsTrait } from "./trait/SuperWeaponsTrait";
import { SharedDetectDisguiseTrait } from "./trait/SharedDetectDisguiseTrait";
import { SharedDetectCloakTrait } from "./trait/SharedDetectCloakTrait";
import { CrateGeneratorTrait } from "./trait/CrateGeneratorTrait";
import { StalemateDetectTrait } from "./trait/StalemateDetectTrait";
import { GameOptSanitizer } from "./gameopts/GameOptSanitizer";
import { GameOptRandomGen } from "./gameopts/GameOptRandomGen";
import { MapLightingTrait } from "./trait/MapLightingTrait";
import { Prng } from "./Prng";
import { Ai } from "./ai/Ai";
import { assignHouseAiFamily, isCampaignSessionFromGameOpts } from "./ai/AiControlPolicy";
import { BotFactory, type BotsLibraryInput } from "./bot/BotFactory";
import { BotManager } from "./BotManager";
import { SideType } from "./SideType";
import { ScenarioTeamRuntime } from "./ScenarioTeamRuntime";
import { NativeSkirmishHouseAi } from "./ai/NativeSkirmishHouseAi";
import { NativeSkirmishThreat } from "./ai/NativeSkirmishThreat";
import { CampaignHouseStrategy } from "./ai/CampaignHouseStrategy";
import { effectiveNativeAiDifficulty, readNativeHouseDifficulty } from "./ai/NativeHouseDifficulty";
import { MULTIPLAYER_HOUSE_ID_START } from "./trigger/ScenarioHouse";
import { TiberiumGrowthTrait } from "./trait/TiberiumGrowthTrait";
import type { RaceTrait } from "./race/RaceTrait";
import { isRaceGameModeId } from "./race/RaceMode";
import type { GameConstructionRuntime } from "./GameContracts";
import type {
  AiPlayerOptions,
  GameOptions,
  PlayerOptions,
} from "../network/gameopt/Parser";

/** Map file surface required by Rules/Art/GameMap assembly. */
export type GameFactoryMapFile = Pick<
  MapFile,
  | "tiles"
  | "tags"
  | "cellTags"
  | "theaterType"
  | "lighting"
  | "ionLighting"
  | "dominatorLighting"
  | "dominatorAmbientChangeRate"
  | "triggers"
  | "variables"
  | "waypoints"
  | "terrains"
  | "overlays"
  | "smudges"
  | "structures"
  | "infantries"
  | "vehicles"
  | "aircrafts"
  | "homeCell"
  | "startingLocations"
  | "specialFlags"
  | "artOverrides"
  | "fullSize"
  | "localSize"
  | "scenarioScripts"
  | "scenarioTaskForces"
  | "scenarioTeams"
  | "scenarioAiTriggers"
> &
  IniFile & {
    getSection(name: string): ReturnType<IniFile["getSection"]>;
  };

export type GameFactoryPlayerInfo = PlayerOptions | AiPlayerOptions;

export type GameFactoryGameOpts = GameOptions;

export type GameFactoryGame = GameConstructionRuntime<GameFactoryPlayerInfo>;

export interface GameFactoryGameModes {
  getById(id: GameFactoryGameOpts["gameMode"] | number): {
    type: number | unknown;
  };
}

export interface GameFactoryLogger {
  debug(message: string): void;
}

export interface GameFactorySpeedCheat {
  value: boolean;
}

export interface GameFactoryBotDebugIndex {
  value: number;
  onChange: {
    subscribe(listener: (index: number) => void): void;
    unsubscribe(listener: (index: number) => void): void;
  };
}

export interface GameFactoryActionLogger {
  debug(message: string): void;
}

let __export_GameFactory: typeof i;
class i {
  static create(
    mapFile: GameFactoryMapFile,
    tileSets: unknown,
    baseRulesIni: IniFile,
    baseArtIni: IniFile,
    aiRules: unknown,
    rulesOverride: IniFile,
    mixinRules: IniFile[],
    gameId: string | number,
    timestamp: string | number,
    gameOpts: GameFactoryGameOpts,
    gameModes: GameFactoryGameModes,
    disableStalemateDetection: boolean,
    _botConfig: BotsLibraryInput,
    /** Loader/facade boundary — concrete debug/logger bags are asserted below. */
    logger: unknown,
    speedCheat: unknown,
    debugBotIndex: unknown,
    actionLogger: unknown,
    raceTrait?: RaceTrait,
    authoredCampaignRules?: IniFile,
  ): GameFactoryGame {
    if (isRaceGameModeId(gameOpts.gameMode) !== !!raceTrait)
      throw new Error("Race runtime must be supplied only for a race game");
    const rulesIni = baseRulesIni.clone().mergeWith(rulesOverride);
    for (const mixinRule of mixinRules) rulesIni.mergeWith(mixinRule);
    rulesIni.mergeWith(mapFile);
    const artIni = baseArtIni
      .clone()
      .mergeWith(mapFile.artOverrides ?? new IniFile());
    const rulesLogger = logger as GameFactoryLogger | undefined;
    // Waypoint detonation actions store the weapon ordinal from the authored map's rules.
    const authoredWeaponTypes = authoredCampaignRules &&
      new Rules(authoredCampaignRules.clone().mergeWith(mapFile)).weaponTypes;
    const rules = new Rules(
      rulesIni,
      rulesLogger,
      Engine.activeEngine === EngineType.YurisRevenge,
      authoredWeaponTypes,
    );
    const art = new Art(rules, artIni, mapFile, rulesLogger);
    const ai = new Ai(aiRules);
    (rules.applySpecialFlags(mapFile.specialFlags),
      GameOptSanitizer.sanitize(gameOpts, rules));
    const isCampaignSession = isCampaignSessionFromGameOpts(gameOpts);
    // gamemd.exe SpecialFlags reader 0x6B8DA9–0x6B8E39 applies the authored bridge
    // flag in campaign; multiplayer and skirmish take it from the game options.
    if (isCampaignSession) gameOpts.destroyableBridges = mapFile.specialFlags.destroyableBridges;
    const testMode = getSkirmishTestMode(gameId, gameOpts);
    const computerSlots = getSkirmishComputerSlots(gameOpts, testMode);
    const aiSlots = computerSlots.filter((entry) => entry.manual === false &&
      entry.options.countryId !== constants.OBS_COUNTRY_ID);
    if (!isCampaignSession) {
      if (raceTrait && aiSlots.length) throw new Error("AI players are unavailable in race mode");
      for (const entry of aiSlots) {
        if (entry.manual === false && !isSupportedAiDifficulty(entry.options.difficulty)) {
          throw new Error(`Unsupported AI difficulty "${entry.options.difficulty}"`);
        }
      }
    }
    const usesMultiplayerAiTriggerRules = !isCampaignSession && !raceTrait &&
      aiSlots.some((entry) => entry.manual === false && getNativeAiDifficulty(entry.options.difficulty) !== undefined);
    const baseRules = new Rules(baseRulesIni);
    const multiplayerCountries = baseRules.getMultiplayerCountries();
    // Colours must come from the merged rules, not baseRules: renderable entities build
    // their palette remaps from `rules.colors`, and a map that overrides [Colors] would
    // otherwise leave the owner's colour absent from that list, crashing the batch
    // renderer. mpAllowedColors fixes the order, so colorId still maps to the same name.
    const multiplayerColors = [...rules.getMultiplayerColors().values()];
    const prng = Prng.factory(gameId, timestamp);
    const map = new GameMap(
      mapFile,
      tileSets,
      rules,
      prng.generateRandomInt.bind(prng),
      (gameOpts.campaignId || usesMultiplayerAiTriggerRules) && aiRules instanceof IniFile ? aiRules : undefined,
      usesMultiplayerAiTriggerRules,
    );
    const world = new World();
    const gameModeType = gameModes.getById(gameOpts.gameMode).type as number;
    const players = new PlayerList();
    const alliances = new Alliances(players);
    const unitSelection = new UnitSelection();
    const nextObjectId = new BoxedVar(1);
    const objectFactory = new ObjectFactory(
      map.tiles,
      map.tileOccupation,
      map.bridges,
      nextObjectId,
    );
    const actionFactory = new ActionFactory();
    const botFactory = new BotFactory();
    const botManager = BotManager.factory(
      actionFactory,
      botFactory,
      debugBotIndex as GameFactoryBotDebugIndex,
      actionLogger as GameFactoryActionLogger,
    );
    const game = new Game(
      world,
      map,
      rules,
      art,
      ai,
      gameId,
      timestamp,
      gameOpts,
      gameModeType,
      players,
      unitSelection,
      alliances,
      nextObjectId,
      objectFactory,
      botManager,
    );
    game.usesStockResourceEconomy = Engine.activeEngine === EngineType.YurisRevenge;
    (new ActionFactoryReg().register(actionFactory, game, undefined),
      game.traits.add(new PowerTrait()),
      (game.sellTrait = new SellTrait(game, rules.general)),
      game.traits.add(game.sellTrait),
      game.traits.add(new RadarTrait()));
    const productionTrait = new ProductionTrait(
      rules,
      speedCheat as GameFactorySpeedCheat,
    );
    (game.traits.add(productionTrait),
      (game.mapShroudTrait = new MapShroudTrait(map, alliances, game.isSkirmishTestMode()
        ? player => game.hasSkirmishTestCommandVision(player) : undefined)),
      game.traits.add(game.mapShroudTrait),
      (game.mapRadiationTrait = new MapRadiationTrait(map)),
      game.traits.add(game.mapRadiationTrait),
      (game.mapLightingTrait = new MapLightingTrait(
        rules.audioVisual,
        map.getLighting(),
      )),
      game.traits.add(game.mapLightingTrait),
      game.traits.add(new SuperWeaponsTrait()),
      game.traits.add(new SharedDetectDisguiseTrait()),
      game.traits.add(new SharedDetectCloakTrait()),
      (game.crateGeneratorTrait = new CrateGeneratorTrait(
        !isRaceGameModeId(gameOpts.gameMode) && gameOpts.cratesAppear,
      )),
      game.traits.add(game.crateGeneratorTrait),
      (game.tiberiumGrowthTrait = new TiberiumGrowthTrait({
        // Spread starts off in every session. [Basic] TiberiumGrowthEnabled
        // is an FA2 leftover written as yes on official, custom, and campaign
        // maps; it is not the "designer turned on spread" signal. Actions
        // 85/86 are. Ore trees (TiberiumTreeTrait) spawn independently.
        tiberiumGrowthEnabled: false,
        veinGrowthEnabled: false,
      })),
      game.traits.add(game.tiberiumGrowthTrait),
      disableStalemateDetection ||
        isRaceGameModeId(gameOpts.gameMode) ||
        ((game.stalemateDetectTrait = new StalemateDetectTrait()),
        game.traits.add(game.stalemateDetectTrait)));
    if (raceTrait) {
      game.raceTrait = raceTrait;
      game.traits.add(raceTrait);
    }
    const playerFactory = new PlayerFactory(
      rules,
      gameOpts,
      productionTrait.getAvailableObjects(),
    );
    const freeRadar = mapFile.getSection?.("Basic")?.getBool("FreeRadar") ?? false;
    const applyMapRadar = <Player extends ReturnType<typeof playerFactory.createCombatant>>(player: Player): Player => {
      player.freeRadar = freeRadar;
      if (freeRadar) player.radarTrait?.setDisabled(false);
      return player;
    };
    if (isCampaignSession) {
      const playerHouseName = mapFile.getSection("Basic")?.getString("Player");
      const houseNames = [...(mapFile.getSection("Houses")?.entries.values() ?? [])].filter(
        (value): value is string => typeof value === "string",
      );
      const playersByHouseName = new Map<string, ReturnType<typeof playerFactory.createCombatant>>();

      houseNames.forEach((houseName, index) => {
        const house = mapFile.getSection(houseName);
        if (!house) return;
        const countryName = house.getString("Country");
        const country = Country.factory(countryName, rules);
        const player = applyMapRadar(playerFactory.createCombatant(
          houseName === playerHouseName ? (gameOpts.humanPlayers[0]?.name ?? houseName) : houseName,
          country,
          houseName === playerHouseName ? 0 : undefined,
          rules.colors.get(house.getString("Color", "LightGrey")),
          houseName !== playerHouseName,
          undefined,
        ));
        // Campaign production is capped by the owning scenario House, not by
        // the multiplayer lobby's global TechLevel. Map-local object
        // TechLevel/Prerequisite/RequiredHouses/ForbiddenHouses overrides are
        // already merged into `rules` above and remain the other half of the
        // original availability check.
        if (player.production) {
          player.production.maxTechLevel = house.getNumber(
            "TechLevel",
            rules.mpDialogSettings.techLevel,
          );
        }
        player.isObserver = false;
        player.isNeutral = country.side === SideType.Civilian;
        player.scenarioHouseName = houseName;
        player.scenarioHouseId = 13 + index;
        player.scenarioIq = Math.max(0, house.getNumber("IQ"));
        player.scenarioPlayerControl = houseName === playerHouseName || house.getBool("PlayerControl");
        player.scenarioMultiplayPassive = country.rules.multiplayPassive;
        player.scenarioAliases = [
          houseName,
          countryName,
          mapFile.getSection(countryName)?.getString("ParentCountry") ?? "",
        ].filter(Boolean);
        player.scenarioCredits = house.getNumber("Credits") * 100;
        player.credits = player.scenarioCredits;
        assignHouseAiFamily(player, isCampaignSession);
        playersByHouseName.set(houseName, player);
        game.addPlayer(player);
      });

      const playerControlledHouses = [...playersByHouseName.values()].filter(
        (player) => player.scenarioPlayerControl,
      );
      for (const player of playerControlledHouses) player.scenarioControlPeers = playerControlledHouses;

      const campaignNeutral = playerFactory.createNeutral(rules, "@@NEUTRAL@@");
      assignHouseAiFamily(campaignNeutral, isCampaignSession);
      game.addPlayer(campaignNeutral);
      type ScenarioPlayer = ReturnType<typeof playerFactory.createCombatant>;
      const scenarioAlliances = alliances as unknown as {
        areAllied(first: ScenarioPlayer, second: ScenarioPlayer): boolean;
        setAlliance(
          first: ScenarioPlayer,
          second: ScenarioPlayer,
          status: AllianceStatus,
          scenarioDefined?: boolean,
          sharesVision?: boolean,
        ): unknown;
      };
      const declaredAllies = new Map(
        [...playersByHouseName.keys()].map((houseName) => [
          houseName,
          new Set(mapFile.getSection(houseName)?.getArray("Allies") ?? []),
        ]),
      );
      for (const [houseName, player] of playersByHouseName) {
        for (const allyName of declaredAllies.get(houseName) ?? []) {
          const ally = playersByHouseName.get(allyName);
          if (
            ally &&
            ally !== player &&
            !scenarioAlliances.areAllied(player, ally)
          ) {
            // Campaign Houses may deliberately ally neutral/civilian countries.
            // Multiplayer's combatant graph rejects those pairs, but RA2's map
            // `Allies=` relation is authoritative and must still affect targeting.
            // A one-way Allies= entry is frequently only a targeting or future
            // rescue relationship. Only reciprocal map declarations contribute
            // live unit sight; passive/civilian filtering remains in Alliances.
            const sharesVision = declaredAllies.get(allyName)?.has(houseName) === true;
            scenarioAlliances.setAlliance(player, ally, AllianceStatus.Formed, true, sharesVision);
          }
        }
      }
      game.scenarioTeamRuntime = new ScenarioTeamRuntime(game, map);
      // The campaign previously did not draw for its ambient strategy clock.
      // Keep its deterministic cadence independent of existing combat draws.
      game.traits.add(new CampaignHouseStrategy(game, Prng.factory(`house-strategy:${gameId}:${timestamp}`, 0)));
      game.traits.add(game.scenarioTeamRuntime);
      return game;
    }
    const randomGen = GameOptRandomGen.factory(gameId, timestamp);
    const colors = randomGen.generateColors(gameOpts);
    const countries = randomGen.generateCountries(gameOpts, baseRules);
    const startLocations = randomGen.generateStartLocations(
      gameOpts,
      map.startingLocations,
    );
    const playerInfos = [
      ...gameOpts.humanPlayers.filter(isNotNullOrUndefined).map((playerInfo) => ({
        playerInfo,
        name: playerInfo.name,
        isAi: false,
        difficulty: undefined,
        manualSlot: undefined,
      })),
      ...computerSlots.map((entry) => ({
        playerInfo: entry.options,
        name: entry.manual === false ? game.getAiPlayerName(entry.options) : getSkirmishManualPlayerName(entry.slot),
        isAi: !entry.manual,
        difficulty: entry.manual === false ? entry.options.difficulty : undefined,
        manualSlot: entry.manual ? entry.slot : undefined,
      })),
    ];
    const {
      OBS_COUNTRY_ID,
      RANDOM_COLOR_ID,
      RANDOM_COUNTRY_ID,
      RANDOM_START_POS,
    } = constants;
    playerInfos.forEach(({ playerInfo, name, isAi, difficulty, manualSlot }) => {
      if (playerInfo.countryId !== OBS_COUNTRY_ID) {
        let countryId = countries.get(playerInfo) ?? playerInfo.countryId;
        let colorId = colors.get(playerInfo) ?? playerInfo.colorId;
        let startPos = startLocations.get(playerInfo) ?? playerInfo.startPos;
        if (countryId === RANDOM_COUNTRY_ID)
          throw new Error("Random country should have been resolved by now");
        if (colorId === RANDOM_COLOR_ID)
          throw new Error("Random color should have been resolved by now");
        if (startPos === RANDOM_START_POS)
          throw new Error(
            "Random start location should have been resolved by now",
          );
        const country = Country.factory(
          multiplayerCountries[countryId].name,
          rules,
        );
        const color = multiplayerColors[colorId];
        if (!color)
          throw new Error(
            `Color id ${colorId} is out of range (${multiplayerColors.length} multiplayer colors available)`,
          );
        const combatant = applyMapRadar(playerFactory.createCombatant(
          name,
          country,
          startPos,
          color,
          isAi,
          difficulty,
        ));
        if (manualSlot !== undefined) combatant.skirmishManualSlot = manualSlot;
        if (usesMultiplayerAiTriggerRules && isAi) {
          const nativeDifficulty = getNativeAiDifficulty(difficulty);
          if (nativeDifficulty) {
            combatant.aiTriggerDifficulty = effectiveNativeAiDifficulty(nativeDifficulty,
              gameOpts.humanPlayers.filter(Boolean).length, rulesIni.getSection('AI')?.getBool('CompEasyBonus', true) ?? true);
          }
          if (combatant.aiTriggerDifficulty) {
            combatant.scenarioIq = rulesIni.getSection("IQ")?.getNumber("MaxIQLevels", 5) ?? 5;
            combatant.nativeHouseDifficulty = readNativeHouseDifficulty(
              rulesIni, country.name, combatant.aiTriggerDifficulty, [baseRulesIni, rulesOverride, ...mixinRules, mapFile],
            );
          }
        }
        assignHouseAiFamily(combatant, isCampaignSession);
        if (usesMultiplayerAiTriggerRules) {
          const houseName = `<Player @ ${String.fromCharCode(65 + startPos)}>`;
          combatant.scenarioHouseName = houseName;
          combatant.scenarioHouseId = MULTIPLAYER_HOUSE_ID_START + startPos;
          combatant.scenarioAliases = [houseName];
        }
        game.addPlayer(combatant);
      } else {
        const observer = playerFactory.createObserver(name, rules);
        assignHouseAiFamily(observer, isCampaignSession);
        game.addPlayer(observer);
      }
    });
    const skirmishNeutral = playerFactory.createNeutral(rules, "@@NEUTRAL@@");
    assignHouseAiFamily(skirmishNeutral, isCampaignSession);
    game.addPlayer(skirmishNeutral);
    if (usesMultiplayerAiTriggerRules) {
      const threat = new NativeSkirmishThreat(game);
      game.traits.add(threat);
      game.traits.add(new NativeSkirmishHouseAi(game, threat));
      game.scenarioTeamRuntime = new ScenarioTeamRuntime(game, map, threat);
      game.traits.add(game.scenarioTeamRuntime);
    }
    return game;
  }
}
__export_GameFactory = i;
export { __export_GameFactory as GameFactory };
