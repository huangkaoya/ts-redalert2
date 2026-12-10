import { isRaceGameModeId } from '../../../../game/race/RaceMode';
import { Task } from '@puzzl/core/lib/async/Task';
import { OperationCanceledError, type CancellationToken } from '@puzzl/core/lib/async/cancellation';
import { ErrorHandler } from '../../../../ErrorHandler';
import { LocalPrefs, StorageKey } from '../../../../LocalPrefs';
import { MapFile } from '../../../../data/MapFile';
import { VirtualFile } from '../../../../data/vfs/VirtualFile';
import { MapDigest } from '../../../../engine/MapDigest';
import { MapManifest } from '../../../../engine/MapManifest';
import { DownloadError } from '../../../../engine/ResourceLoader';
import { MusicType } from '../../../../engine/sound/Music';
import { AiDifficulty } from '../../../../game/gameopts/GameOpts';
import { canUseRepeatCapture } from '../../../../game/gameopts/RepeatCaptureOption';
import { canUseSkirmishTestMode, getSkirmishComputerSlots, type ManualPlayerOptions } from '../../../../game/gameopts/SkirmishTestMode';
import * as GameOptionConstants from '../../../../game/gameopts/constants';
import type { GameModeEntry } from '../../../../game/ini/GameModes';
import { MessageBoxApi } from '../../../component/MessageBoxApi';
import type { HtmlReactElement } from '../../../HtmlReactElement';
import { HtmlViewComponent } from '../../../jsx/HtmlView';
import { jsx } from '../../../jsx/jsx';
import { RootController } from '../../RootController';
import { MainMenuRoute } from '../MainMenuRoute';
import { MainMenuScreen } from '../MainMenuScreen';
import type {
  MainMenuJsxRenderer,
  MainMenuScreenController,
  MainMenuSidebarButton,
  MainMenuStrings,
} from '../MainMenuScreenTypes';
import { ScreenType } from '../ScreenType';
import type { MapSelScreenParams, MapSelScreenResult } from '../mapSel/MapSelScreen';
import { findIndexReverse } from '../../../../util/array';
import { CompositeDisposable } from '../../../../util/disposable/CompositeDisposable';
import { Parser, type AiPlayerOptions, type GameOptions } from '../../../../network/gameopt/Parser';
import { SlotType as GameSlotType, type MutableSlotInfo } from '../../../../network/gameopt/SlotInfo';
import { Serializer } from '../../../../network/gameopt/Serializer';
import { LobbyForm } from './component/LobbyForm';
import {
  LobbyType,
  PlayerStatus,
  SlotOccupation,
  SlotType as LobbySlotType,
  type LobbyFormProps,
  type LobbyMpDialogSettings,
  type LobbyPlayerSlot,
} from './component/viewmodel/lobby';
import { MapPreviewRenderer } from './MapPreviewRenderer';
import { PreferredHostOpts } from './PreferredHostOpts';
import { readSkirmishLocalPreferences } from './SkirmishLocalPreferences';
import { isSpecialMissionGameModeId } from '../../../../game/scenario/SpecialMission';
import { applySpecialMissionRoom } from './specialMissionRoom';
import { getSafeMapTitle } from '../../../../util/contentSafety';

type SkirmishMapManifest = InstanceType<typeof MapManifest>;
type SkirmishGameOptions = Omit<GameOptions, 'hostTeams'> & { hostTeams?: boolean };

interface SkirmishCountry {
  name: string;
  uiName: string;
  uiTooltip: string | undefined;
}

interface SkirmishColor {
  asHexString(): string;
}

type SkirmishMpDialogSettings = LobbyMpDialogSettings;

interface SkirmishRules {
  general: {
    engineerCaptureLevel: number;
    engineerDamage: number;
  };
  mpDialogSettings: SkirmishMpDialogSettings;
  getMultiplayerCountries(): SkirmishCountry[];
  getMultiplayerColors(): ReadonlyMap<string, SkirmishColor>;
}

interface SkirmishMapFileLoader {
  load(name: string, cancellation?: CancellationToken): Promise<VirtualFile>;
}

interface SkirmishMapList {
  getAll(): SkirmishMapManifest[];
  getByName(name: string): SkirmishMapManifest | undefined;
}

interface SkirmishGameModes {
  getById(id: number): GameModeEntry;
  hasId(id: number): boolean;
}

type SkirmishMapSelection = Omit<MapSelScreenResult, 'changedMapFile' | 'gameMode' | 'mapName'> & {
  changedMapFile: VirtualFile | undefined;
  gameMode: GameModeEntry;
  mapName: string;
};
type LoadedSkirmishMapSelection = SkirmishMapSelection & { changedMapFile: VirtualFile };

export class SkirmishScreen extends MainMenuScreen<MainMenuScreenController> {
  title: string;
  musicType: unknown;
  private readonly playerName = 'Player 1';
  private readonly disposables = new CompositeDisposable();
  private currentMapFile: VirtualFile | undefined;
  private formModel: LobbyFormProps | undefined;
  private gameOpts: SkirmishGameOptions | undefined;
  private lobbyForm: HtmlReactElement<LobbyFormProps> | undefined;
  private mapTask: Task<void> | undefined;
  private slotsInfo: MutableSlotInfo[] | undefined;
  private testPreferences = readSkirmishLocalPreferences(undefined);
  private normalAiPlayers: SkirmishGameOptions['aiPlayers'] | undefined;
  private specialMissionLock = false;
  private specialMissionBriefing: string | undefined;
  private active = false;
  private lifecycleGeneration = 0;
  private initialMapSelection: { gameMode: number; mapName: string } | undefined;
  private recoveringInitialMap = false;

  constructor(
    private readonly rootController: InstanceType<typeof RootController>,
    private readonly errorHandler: InstanceType<typeof ErrorHandler>,
    private readonly messageBoxApi: InstanceType<typeof MessageBoxApi>,
    private readonly strings: MainMenuStrings,
    private readonly rules: SkirmishRules,
    private readonly jsxRenderer: MainMenuJsxRenderer,
    private readonly mapFileLoader: SkirmishMapFileLoader,
    private readonly mapList: SkirmishMapList,
    private readonly gameModes: SkirmishGameModes,
    private readonly localPrefs: InstanceType<typeof LocalPrefs>,
  ) {
    super();
    this.title = this.strings.get('GUI:SkirmishGame');
    this.musicType = MusicType.Intro;
  }

  onEnter(): void {
    this.active = true;
    this.lifecycleGeneration++;
    this.testPreferences = readSkirmishLocalPreferences(this.localPrefs.getItem(StorageKey.SkirmishLocalPreferences));
    this.normalAiPlayers = undefined;
    this.initialMapSelection = undefined;
    this.recoveringInitialMap = false;
    this.controller!.toggleMainVideo(false);
    this.lobbyForm = undefined;
    this.initFormModel();
    void this.createGame();
  }

  private isCurrentVisit(generation: number): boolean {
    return this.active && generation === this.lifecycleGeneration && !!this.controller;
  }

  private async createGame(selection?: LoadedSkirmishMapSelection, generation = this.lifecycleGeneration): Promise<void> {
    try {
      if (!await this.initOptions(selection, generation)) return;
    } catch (error) {
      if (!this.isCurrentVisit(generation)) return;
      if (error instanceof DownloadError && this.initialMapSelection) {
        const failedSelection = this.initialMapSelection;
        this.recoveringInitialMap = true;
        this.errorHandler.handle(error, this.strings.get('TXT_DOWNLOAD_FAILED'), () => {
          if (this.isCurrentVisit(generation) && this.recoveringInitialMap && this.initialMapSelection === failedSelection) {
            this.openRecoveryMapSelection(generation);
          }
        });
        return;
      }
      this.handleError(
        error,
        error instanceof DownloadError
          ? this.strings.get('TXT_DOWNLOAD_FAILED')
          : this.strings.get('WOL:MatchErrorCreatingGame'),
      );
      return;
    }
    if (!this.isCurrentVisit(generation)) return;
    if (selection) {
      this.localPrefs.setItem(StorageKey.LastMap, selection.mapName);
      this.localPrefs.setItem(StorageKey.LastMode, String(selection.gameMode.id));
    }
    this.initialMapSelection = undefined;
    this.recoveringInitialMap = false;
    this.updateMapPreview();
    this.updateFormModel();
    this.controller!.toggleSidebarPreview(true);
    this.initView();
    const launchUrl = new URL(window.location.href);
    if (launchUrl.searchParams.get('start') === 'skirmish') {
      launchUrl.searchParams.delete('start');
      history.replaceState(history.state, '', launchUrl);
      this.startPlayableSkirmish();
    }
  }

  private openRecoveryMapSelection(generation: number): void {
    if (!this.isCurrentVisit(generation) || !this.initialMapSelection) return;
    this.controller!.pushScreen(ScreenType.MapSelection, {
      lobbyType: LobbyType.Singleplayer,
      gameOpts: this.initialMapSelection,
      initialMapLoaded: false,
      usedSlots: () => 1,
    } satisfies MapSelScreenParams);
  }

  onViewportChange(): void {}

  onUnstack(result?: SkirmishMapSelection): void {
    if (!this.active) return;
    if (this.recoveringInitialMap) {
      if (!result) {
        this.recoveringInitialMap = false;
        this.initialMapSelection = undefined;
        this.controller?.goToScreen(ScreenType.SinglePlayer);
      } else if (result.changedMapFile) {
        void this.createGame({ ...result, changedMapFile: result.changedMapFile });
      } else {
        this.openRecoveryMapSelection(this.lifecycleGeneration);
      }
      return;
    }
    if (result) {
      this.disableTestMode();
      const gameOpts = this.gameOpts!;
      const slotsInfo = this.slotsInfo!;
      const gameModeChanged = result.gameMode.id !== gameOpts.gameMode;
      gameOpts.gameMode = result.gameMode.id;
      const map = this.mapList.getByName(result.mapName)!;
      const mapFile = result.changedMapFile ?? this.currentMapFile!;
      this.currentMapFile = mapFile;
      const lastUsedSlot = findIndexReverse(
        slotsInfo,
        (slot) => slot.type === GameSlotType.Ai || slot.type === GameSlotType.Player || slot.type === GameSlotType.Open,
      );
      const slotsToClose = Math.max(0, lastUsedSlot + 1 - map.maxSlots);
      for (let index = 0; index < slotsToClose; index++) {
        slotsInfo[lastUsedSlot - index].type = GameSlotType.Closed;
        gameOpts.aiPlayers[lastUsedSlot - index] = undefined;
      }
      if (isRaceGameModeId(gameOpts.gameMode)) {
        for (const [index, bot] of gameOpts.aiPlayers.entries()) {
          if (!bot) continue;
          gameOpts.aiPlayers[index] = undefined;
          slotsInfo[index]!.type = GameSlotType.Closed;
          slotsInfo[index]!.difficulty = undefined;
        }
      }
      const settings = this.getSettings(gameOpts.gameMode);
      for (const player of [...gameOpts.humanPlayers, ...gameOpts.aiPlayers]) {
        if (!player) continue;
        if (player.startPos > map.maxSlots - 1) player.startPos = GameOptionConstants.RANDOM_START_POS;
        if (gameModeChanged) player.teamId = settings.alliesAllowed && settings.mustAlly ? 0 : GameOptionConstants.NO_TEAM_ID;
      }
      this.syncSpecialMissionRoom();
      this.applyGameOption((options) => {
        options.mapName = map.fileName;
        options.mapDigest = MapDigest.compute(mapFile);
        options.mapSizeBytes = mapFile.getSize();
        options.mapTitle = getSafeMapTitle(map.getFullMapTitle(this.strings), map.official);
        options.maxSlots = this.specialMissionLock ? 1 : map.maxSlots;
        options.mapOfficial = map.official;
        this.applyLocalPreferences();
      });
      this.localPrefs.setItem(StorageKey.LastMap, map.fileName);
      this.localPrefs.setItem(StorageKey.LastMode, String(result.gameMode.id));
      if (!gameOpts.testMode) this.saveBotSettings();
    }
    this.updateMapPreview();
    this.initView();
  }

  async onStack(): Promise<void> {
    await this.unrender();
  }

  private initView(): void {
    this.initLobbyForm();
    this.refreshSidebarButtons();
    this.refreshSidebarMpText();
    this.controller!.showSidebarButtons();
  }

  private async initOptions(selection: LoadedSkirmishMapSelection | undefined, generation: number): Promise<boolean> {
    const directSkirmish = new URLSearchParams(window.location.search).get('start') === 'skirmish';
    const preferredOptions = directSkirmish ? undefined : this.localPrefs.getItem(StorageKey.PreferredGameOpts);
    const lastCountry = directSkirmish ? '9' : this.localPrefs.getItem(StorageKey.LastPlayerCountry);
    const lastColor = this.localPrefs.getItem(StorageKey.LastPlayerColor);
    const lastStartPosition = directSkirmish ? '0' : this.localPrefs.getItem(StorageKey.LastPlayerStartPos);
    const lastTeam = this.localPrefs.getItem(StorageKey.LastPlayerTeam);
    const lastMap = directSkirmish ? 'xmp03t4.map' : this.localPrefs.getItem(StorageKey.LastMap);
    const lastMode = directSkirmish ? '1' : this.localPrefs.getItem(StorageKey.LastMode);
    const lastBots = directSkirmish ? undefined : this.localPrefs.getItem(StorageKey.LastBots);
    const rememberedMap = selection ? this.mapList.getByName(selection.mapName) : lastMap ? this.mapList.getByName(lastMap) : undefined;
    let gameModeId = selection ? selection.gameMode.id : rememberedMap && lastMode && this.gameModes.hasId(Number(lastMode)) ? Number(lastMode) : 1;
    let gameMode = this.gameModes.getById(gameModeId);
    if (selection && !rememberedMap?.gameModes.some((entry) => entry.mapFilter === gameMode.mapFilter)) {
      throw new Error('The selected skirmish map does not support the selected game mode');
    }
    const map = rememberedMap?.gameModes.find((entry) => entry.mapFilter === gameMode.mapFilter)
      ? rememberedMap
      : (() => {
          gameModeId = 1;
          gameMode = this.gameModes.getById(gameModeId);
          return this.mapList.getAll().find((entry) => entry.gameModes.find((mode) => mode.mapFilter === gameMode.mapFilter))!;
        })();
    this.initialMapSelection = { gameMode: gameModeId, mapName: map.fileName };
    const mapFile = selection?.changedMapFile ?? await this.mapFileLoader.load(map.fileName);
    if (!this.isCurrentVisit(generation)) return false;
    this.currentMapFile = mapFile;
    const hostOptions = new PreferredHostOpts();
    if (preferredOptions) hostOptions.unserialize(preferredOptions);
    else hostOptions.applyMpDialogSettings(this.rules.mpDialogSettings);
    const settings = this.getSettings(gameModeId);
    const defaultDifficulty = isRaceGameModeId(gameModeId) ? undefined : AiDifficulty.NativeMedium;
    const savedAiOptions = lastBots ? new Parser().parseAiOpts(lastBots) : undefined;
    if (savedAiOptions && defaultDifficulty === undefined) savedAiOptions.fill(undefined);
    if (savedAiOptions) this.sanitizeLastBotSettings(savedAiOptions, lastColor, lastStartPosition, map.maxSlots, settings, gameModeId);
    const aiPlayers: Array<AiPlayerOptions | undefined> = new Array(8).fill(undefined).map((_value, index) => {
      if (index && !(index > map.maxSlots - 1)) {
        const difficulty = 1 < index || savedAiOptions ? savedAiOptions?.[index]?.difficulty : defaultDifficulty;
        if (difficulty !== undefined) {
          return {
            countryId: savedAiOptions?.[index]?.countryId ?? GameOptionConstants.RANDOM_COUNTRY_ID,
            colorId: savedAiOptions?.[index]?.colorId ?? GameOptionConstants.RANDOM_COLOR_ID,
            startPos: savedAiOptions?.[index]?.startPos ?? GameOptionConstants.RANDOM_START_POS,
            teamId: savedAiOptions?.[index]?.teamId ?? (settings.mustAlly ? 3 : GameOptionConstants.NO_TEAM_ID),
            difficulty,
          };
        }
      }
      return undefined;
    });
    this.gameOpts = {
      gameMode: gameModeId,
      shortGame: hostOptions.shortGame,
      mcvRepacks: hostOptions.mcvRepacks,
      cratesAppear: hostOptions.cratesAppear,
      superWeapons: hostOptions.superWeapons,
      gameSpeed: hostOptions.gameSpeed,
      credits: hostOptions.credits,
      raceSettings: hostOptions.raceSettings,
      unitCount: hostOptions.unitCount,
      buildOffAlly: hostOptions.buildOffAlly,
      destroyableBridges: hostOptions.destroyableBridges,
      multiEngineer: hostOptions.multiEngineer,
      noDogEngiKills: hostOptions.noDogEngiKills,
      instantCapture: hostOptions.instantCapture,
      repeatCapture: false,
      delayedOils: hostOptions.delayedOils,
      humanPlayers: [
        {
          name: this.playerName,
          countryId:
            lastCountry !== undefined && Number(lastCountry) < this.getAvailablePlayerCountries().length
              ? Number(lastCountry)
              : GameOptionConstants.RANDOM_COUNTRY_ID,
          colorId:
            lastColor !== undefined && Number(lastColor) < this.getAvailablePlayerColors().length
              ? Number(lastColor)
              : GameOptionConstants.RANDOM_COLOR_ID,
          startPos:
            lastStartPosition !== undefined && Number(lastStartPosition) < this.getAvailableStartPositions(map.maxSlots).length
              ? Number(lastStartPosition)
              : GameOptionConstants.RANDOM_START_POS,
          teamId:
            lastTeam !== undefined && settings.alliesAllowed && Number(lastTeam) < 4
              ? Number(lastTeam)
              : settings.mustAlly
                ? 0
                : GameOptionConstants.NO_TEAM_ID,
        },
      ],
      aiPlayers,
      mapName: map.fileName,
      mapDigest: MapDigest.compute(mapFile),
      mapSizeBytes: mapFile.getSize(),
      mapTitle: getSafeMapTitle(map.getFullMapTitle(this.strings), map.official),
      maxSlots: map.maxSlots,
      mapOfficial: map.official,
    };
    this.updateOpponentSlots();
    this.syncSpecialMissionRoom();
    this.applyLocalPreferences();
    return true;
  }

  private syncSpecialMissionRoom(): void {
    const gameOpts = this.gameOpts;
    const slotsInfo = this.slotsInfo;
    if (!gameOpts || !slotsInfo) {
      this.specialMissionLock = false;
      this.specialMissionBriefing = undefined;
      return;
    }
    let map: MapFile | undefined;
    if (isSpecialMissionGameModeId(gameOpts.gameMode) && this.currentMapFile) {
      try {
        map = new MapFile(this.currentMapFile);
      } catch {
        map = undefined;
      }
    }
    const result = applySpecialMissionRoom({
      gameOpts,
      slotsInfo,
      map,
      countryNames: this.getAvailablePlayerCountries(),
      colorNames: [...this.rules.getMultiplayerColors().keys()],
      strings: this.strings,
    });
    this.specialMissionLock = result.lockScenarioSlots;
    this.specialMissionBriefing = result.briefing;
  }

  private sanitizeLastBotSettings(
    bots: Array<AiPlayerOptions | ManualPlayerOptions | undefined>,
    lastColor: string | undefined,
    lastStartPosition: string | undefined,
    maxSlots: number,
    settings: SkirmishMpDialogSettings,
    gameModeId: number,
  ): void {
    let botCount = 0;
    for (let index = 0; index < bots.length; index++) {
      if (bots[index]) {
        botCount++;
        if (botCount > maxSlots - 1) bots[index] = undefined;
      }
    }
    const usedColors = lastColor !== undefined ? [Number(lastColor)] : [];
    const usedStartPositions = lastStartPosition !== undefined ? [Number(lastStartPosition)] : [];
    const availableAiNames = this.getAvailableAiNames(gameModeId);
    for (const bot of bots) {
      if (!bot) continue;
      if ('difficulty' in bot && !availableAiNames.has(bot.difficulty as AiDifficulty))
        bot.difficulty = AiDifficulty.NativeMedium;
      if (bot.countryId !== GameOptionConstants.RANDOM_COUNTRY_ID &&
          (bot.countryId < 0 || bot.countryId >= this.getAvailablePlayerCountries().length)) {
        bot.countryId = GameOptionConstants.RANDOM_COUNTRY_ID;
      }
      if (bot.colorId !== undefined && bot.colorId !== GameOptionConstants.RANDOM_COUNTRY_ID) {
        if (bot.colorId < 0 || bot.colorId >= this.getAvailablePlayerColors().length || usedColors.includes(bot.colorId)) {
          bot.colorId = GameOptionConstants.RANDOM_COLOR_ID;
        } else {
          usedColors.push(bot.colorId);
        }
      }
      if (bot.startPos !== undefined && bot.startPos !== GameOptionConstants.RANDOM_START_POS) {
        if (bot.startPos < 0 || bot.startPos >= this.getAvailableStartPositions(maxSlots).length || usedStartPositions.includes(bot.startPos)) {
          bot.startPos = GameOptionConstants.RANDOM_START_POS;
        } else {
          usedStartPositions.push(bot.startPos);
        }
      }
      if (bot.teamId !== GameOptionConstants.NO_TEAM_ID) {
        if (bot.teamId < 0 || 4 <= bot.teamId || !settings.alliesAllowed) bot.teamId = settings.mustAlly ? 3 : GameOptionConstants.NO_TEAM_ID;
      } else if (settings.mustAlly) {
        bot.teamId = 3;
      }
    }
  }

  private handleError(error: unknown, message: string): void {
    const generation = this.lifecycleGeneration;
    if (!this.isCurrentVisit(generation)) return;
    this.errorHandler.handle(error, message, () => {
      if (this.isCurrentVisit(generation)) this.controller?.goToScreen(ScreenType.SinglePlayer);
    });
  }

  private getSettings(gameModeId: number): SkirmishMpDialogSettings {
    return this.gameModes.getById(gameModeId).mpDialogSettings as SkirmishMpDialogSettings;
  }

  private getAvailableAiNames(gameModeId: number): ReadonlyMap<AiDifficulty, string> {
    return isRaceGameModeId(gameModeId) ? new Map() : GameOptionConstants.aiUiNames;
  }

  private getAvailablePlayerCountryRules(): SkirmishCountry[] {
    return this.rules.getMultiplayerCountries();
  }

  private getAvailablePlayerCountries(): string[] {
    return this.getAvailablePlayerCountryRules().map((country) => country.name);
  }

  private getAvailablePlayerColors(): string[] {
    return [...this.rules.getMultiplayerColors().values()].map((color) => color.asHexString());
  }

  private getAvailableStartPositions(maxSlots: number): number[] {
    return new Array(maxSlots).fill(0).map((_value, index) => index);
  }

  private getSelectablePlayerColors(playerSlots: ReadonlyArray<LobbyPlayerSlot | undefined>): string[] {
    const usedColors: string[] = [];
    playerSlots.forEach((slot) => {
      if (slot) usedColors.push(slot.color);
    });
    return [GameOptionConstants.RANDOM_COLOR_NAME].concat(
      this.getAvailablePlayerColors().filter((color) => color && !usedColors.includes(color)),
    );
  }

  private getSelectableStartPositions(
    playerSlots: ReadonlyArray<LobbyPlayerSlot | undefined>,
    maxSlots: number,
  ): number[] {
    const usedStartPositions: number[] = [];
    playerSlots.forEach((slot) => {
      if (slot) usedStartPositions.push(slot.startPos);
    });
    return [GameOptionConstants.RANDOM_START_POS].concat(
      this.getAvailableStartPositions(maxSlots).filter((position) => !usedStartPositions.includes(position)),
    );
  }

  private initFormModel(): void {
    const settings = this.rules.mpDialogSettings;
    const countries = this.getAvailablePlayerCountryRules();
    this.formModel = {
      strings: this.strings,
      countryUiNames: new Map<string, string>([
        [GameOptionConstants.RANDOM_COUNTRY_NAME, GameOptionConstants.RANDOM_COUNTRY_UI_NAME],
        [GameOptionConstants.OBS_COUNTRY_NAME, GameOptionConstants.OBS_COUNTRY_UI_NAME],
        ...countries.map((country) => [country.name, country.uiName] as const),
      ]),
      countryUiTooltips: new Map<string, string>([
        [GameOptionConstants.RANDOM_COUNTRY_NAME, GameOptionConstants.RANDOM_COUNTRY_UI_TOOLTIP],
        [GameOptionConstants.OBS_COUNTRY_NAME, GameOptionConstants.OBS_COUNTRY_UI_TOOLTIP],
        ...countries.flatMap((country) => (country.uiTooltip ? [[country.name, country.uiTooltip] as const] : [])),
      ]),
      availablePlayerCountries: [GameOptionConstants.RANDOM_COUNTRY_NAME].concat(this.getAvailablePlayerCountries()),
      availablePlayerColors: [],
      availableStartPositions: [],
      maxTeams: 4,
      availableAiNames: GameOptionConstants.aiUiNames,
      lobbyType: LobbyType.Singleplayer,
      mpDialogSettings: settings,
      onCountrySelect: (country, slotIndex) => {
        const slot = this.formModel!.playerSlots[slotIndex]!;
        this.updatePlayerInfo(this.getCountryIdByName(country), this.getColorIdByName(slot.color), slot.startPos, slot.team, slotIndex);
        this.updateFormModel();
      },
      onColorSelect: (color, slotIndex) => {
        const slot = this.formModel!.playerSlots[slotIndex]!;
        this.updatePlayerInfo(this.getCountryIdByName(slot.country), this.getColorIdByName(color), slot.startPos, slot.team, slotIndex);
        this.updateFormModel();
      },
      onStartPosSelect: (startPosition, slotIndex) => {
        const slot = this.formModel!.playerSlots[slotIndex]!;
        this.updatePlayerInfo(
          this.getCountryIdByName(slot.country),
          this.getColorIdByName(slot.color),
          startPosition,
          slot.team,
          slotIndex,
        );
      },
      onTeamSelect: (teamId, slotIndex) => {
        const slot = this.formModel!.playerSlots[slotIndex]!;
        this.updatePlayerInfo(
          this.getCountryIdByName(slot.country),
          this.getColorIdByName(slot.color),
          slot.startPos,
          teamId,
          slotIndex,
        );
      },
      onSlotChange: (occupation, slotIndex, difficulty) => {
        this.changeSlotType(occupation, slotIndex, difficulty);
        this.saveBotSettings();
      },
      onToggleShortGame: (enabled) => this.applyGameOption((options) => (options.shortGame = enabled)),
      onToggleMcvRepacks: (enabled) => this.applyGameOption((options) => (options.mcvRepacks = enabled)),
      onToggleCratesAppear: (enabled) => this.applyGameOption((options) => (options.cratesAppear = enabled)),
      onToggleSuperWeapons: (enabled) => this.applyGameOption((options) => (options.superWeapons = enabled)),
      onToggleBuildOffAlly: (enabled) => this.applyGameOption((options) => (options.buildOffAlly = enabled)),
      onToggleDestroyableBridges: (enabled) => this.applyGameOption((options) => (options.destroyableBridges = enabled)),
      onToggleMultiEngineer: (enabled) =>
        this.applyGameOption((options) => {
          options.multiEngineer = enabled;
          if (enabled) options.instantCapture = true;
        }),
      onToggleNoDogEngiKills: (enabled) => this.applyGameOption((options) => (options.noDogEngiKills = enabled)),
      onToggleInstantCapture: (enabled) => this.applyGameOption((options) => (options.instantCapture = enabled)),
      onToggleRepeatCapture: (enabled) => {
        const options = this.gameOpts!;
        if (!canUseRepeatCapture(options)) return;
        this.testPreferences.repeatCapture = enabled;
        this.saveLocalPreferences();
        this.applyLocalPreferences();
        this.updateFormModel();
      },
      onToggleTestMode: (enabled) => {
        const options = this.gameOpts!;
        if (!canUseSkirmishTestMode(options)) return;
        this.testPreferences.testMode = enabled;
        this.saveLocalPreferences();
        this.applyLocalPreferences();
        this.updateFormModel();
      },
      onToggleTestModeNormalSettlement: (enabled) => {
        const testMode = this.gameOpts!.testMode;
        if (!testMode) return;
        testMode.normalSettlement = enabled;
        this.testPreferences.normalSettlement = enabled;
        this.saveLocalPreferences();
        this.updateFormModel();
      },
      onToggleDelayedOils: (enabled) => this.applyGameOption((options) => (options.delayedOils = enabled)),
      onChangeGameSpeed: (value) => this.applyGameOption((options) => (options.gameSpeed = value)),
      onChangeRaceSettings: (value) => this.applyGameOption((options) => (options.raceSettings = value)),
      onChangeCredits: (value) => this.applyGameOption((options) => (options.credits = value)),
      onChangeUnitCount: (value) => this.applyGameOption((options) => (options.unitCount = value)),
      activeSlotIndex: 0,
      teamsAllowed: true,
      teamsRequired: false,
      playerSlots: [],
      shortGame: true,
      mcvRepacks: true,
      cratesAppear: true,
      superWeapons: true,
      buildOffAlly: true,
      destroyableBridges: true,
      multiEngineer: false,
      multiEngineerCount: Math.ceil((1 - this.rules.general.engineerCaptureLevel) / this.rules.general.engineerDamage) + 1,
      noDogEngiKills: false,
      instantCapture: true,
      delayedOils: false,
      gameSpeed: 6,
      credits: settings.money,
      unitCount: settings.unitCount,
      lockScenarioSlots: false,
    };
  }

  private applyGameOption(mutator: (options: SkirmishGameOptions) => void): void {
    const gameOpts = this.gameOpts!;
    mutator(gameOpts);
    this.updateFormModel();
    this.localPrefs.setItem(StorageKey.PreferredGameOpts, new PreferredHostOpts().applyGameOpts(gameOpts).serialize());
  }

  private updateOpponentSlots(): void {
    this.slotsInfo = [
      { type: GameSlotType.Player, name: this.playerName },
      ...this.gameOpts!.aiPlayers.slice(1).map(player =>
        player ? { type: GameSlotType.Ai, difficulty: player.difficulty } : { type: GameSlotType.Closed },
      ),
    ];
  }

  private applyLocalPreferences(): void {
    const gameOpts = this.gameOpts!;
    const preferences = this.testPreferences;
    gameOpts.repeatCapture = preferences.repeatCapture && canUseRepeatCapture(gameOpts);
    if (!preferences.testMode || !canUseSkirmishTestMode(gameOpts)) {
      this.disableTestMode();
      return;
    }
    if (gameOpts.testMode) return;

    this.normalAiPlayers = gameOpts.aiPlayers;
    const roster = preferences.testRoster;
    const copyVisibleSeats = <T extends ManualPlayerOptions>(seats: Array<T | undefined>): Array<T | undefined> =>
      Array.from({ length: 8 }, (_, slot) => {
        const seat = slot > 0 && slot < gameOpts.maxSlots ? seats[slot] : undefined;
        return seat && { ...seat };
      });
    gameOpts.aiPlayers = copyVisibleSeats(roster?.aiPlayers ?? gameOpts.aiPlayers);
    const manualPlayers = copyVisibleSeats(roster?.manualPlayers ?? []);
    if (roster && roster.gameMode !== gameOpts.gameMode) {
      for (const player of [...gameOpts.aiPlayers, ...manualPlayers]) {
        if (player) player.teamId = GameOptionConstants.NO_TEAM_ID;
      }
    }
    const human = gameOpts.humanPlayers[0];
    this.sanitizeLastBotSettings(
      gameOpts.aiPlayers.map((ai, slot) => manualPlayers[slot] ?? ai),
      String(human.colorId),
      String(human.startPos),
      gameOpts.maxSlots,
      this.getSettings(gameOpts.gameMode),
      gameOpts.gameMode,
    );
    gameOpts.testMode = { normalSettlement: preferences.normalSettlement, manualPlayers };
    this.updateOpponentSlots();
  }

  private disableTestMode(): void {
    const gameOpts = this.gameOpts!;
    if (!gameOpts.testMode) return;
    if (this.normalAiPlayers) {
      gameOpts.aiPlayers = this.normalAiPlayers;
      this.normalAiPlayers = undefined;
      this.updateOpponentSlots();
    }
    gameOpts.testMode = undefined;
  }

  private changeSlotType(occupation: SlotOccupation, slotIndex: number, difficulty: AiDifficulty | undefined): void {
    const gameOpts = this.gameOpts!;
    if (slotIndex === 0) throw new Error('Change slot type of host');
    const slot = this.slotsInfo![slotIndex]!;
    const manualPlayers = gameOpts.testMode?.manualPlayers;
    const existingPlayer = manualPlayers?.[slotIndex] ?? gameOpts.aiPlayers[slotIndex];
    if (occupation === SlotOccupation.Manual) {
      if (!manualPlayers || !canUseSkirmishTestMode(gameOpts) || slotIndex >= gameOpts.maxSlots) return;
      const settings = this.getSettings(gameOpts.gameMode);
      const player: ManualPlayerOptions = {
        countryId: existingPlayer?.countryId ?? GameOptionConstants.RANDOM_COUNTRY_ID,
        colorId: existingPlayer?.colorId ?? GameOptionConstants.RANDOM_COLOR_ID,
        startPos: existingPlayer?.startPos ?? GameOptionConstants.RANDOM_START_POS,
        teamId: existingPlayer?.teamId ?? (settings.mustAlly ? 3 : GameOptionConstants.NO_TEAM_ID),
      };
      manualPlayers[slotIndex] = player;
      gameOpts.aiPlayers[slotIndex] = undefined;
      slot.type = GameSlotType.Closed; // The local test roster owns this seat, never the network/AI slots.
      slot.difficulty = undefined;
    }
    if (occupation === SlotOccupation.Occupied && difficulty !== undefined) {
      if (!this.getAvailableAiNames(gameOpts.gameMode).has(difficulty)) return;
      const settings = this.getSettings(gameOpts.gameMode);
      if (manualPlayers) manualPlayers[slotIndex] = undefined;
      slot.type = GameSlotType.Ai;
      slot.difficulty = difficulty;
      gameOpts.aiPlayers[slotIndex] ??= {
        difficulty,
        countryId: existingPlayer?.countryId ?? GameOptionConstants.RANDOM_COUNTRY_ID,
        colorId: existingPlayer?.colorId ?? GameOptionConstants.RANDOM_COLOR_ID,
        startPos: existingPlayer?.startPos ?? GameOptionConstants.RANDOM_START_POS,
        teamId: existingPlayer?.teamId ?? (settings.mustAlly ? 3 : GameOptionConstants.NO_TEAM_ID),
      };
      gameOpts.aiPlayers[slotIndex]!.difficulty = difficulty;
    }
    if (occupation === SlotOccupation.Closed) {
      slot.type = GameSlotType.Closed;
      gameOpts.aiPlayers[slotIndex] = undefined;
      if (manualPlayers) manualPlayers[slotIndex] = undefined;
    }
    this.updateFormModel();
  }

  private saveBotSettings(): void {
    const gameOpts = this.gameOpts!;
    const testMode = gameOpts.testMode;
    if (!testMode) {
      this.localPrefs.setItem(StorageKey.LastBots, new Serializer().serializeAiOpts(gameOpts.aiPlayers));
      return;
    }
    const previous = this.testPreferences.testRoster;
    const keepOtherSeats = <T extends ManualPlayerOptions>(current: Array<T | undefined>, saved?: Array<T | undefined>) =>
      Array.from({ length: 8 }, (_, slot) => slot < gameOpts.maxSlots ? current[slot] : saved?.[slot]);
    this.testPreferences.testRoster = {
      gameMode: gameOpts.gameMode,
      aiPlayers: keepOtherSeats(gameOpts.aiPlayers, previous?.aiPlayers),
      manualPlayers: keepOtherSeats(testMode.manualPlayers, previous?.manualPlayers),
    };
    this.saveLocalPreferences();
  }

  private saveLocalPreferences(): void {
    this.localPrefs.setItem(StorageKey.SkirmishLocalPreferences, JSON.stringify(this.testPreferences));
  }

  private getCountryNameById(countryId: number): string {
    if (countryId === GameOptionConstants.RANDOM_COUNTRY_ID) return GameOptionConstants.RANDOM_COUNTRY_NAME;
    if (countryId === GameOptionConstants.OBS_COUNTRY_ID) return GameOptionConstants.OBS_COUNTRY_NAME;
    return this.getAvailablePlayerCountries()[countryId];
  }

  private getCountryIdByName(country: string): number {
    if (country === GameOptionConstants.RANDOM_COUNTRY_NAME) return GameOptionConstants.RANDOM_COUNTRY_ID;
    if (country === GameOptionConstants.OBS_COUNTRY_NAME) return GameOptionConstants.OBS_COUNTRY_ID;
    return this.getAvailablePlayerCountries().indexOf(country);
  }

  private getColorNameById(colorId: number): string {
    return colorId === GameOptionConstants.RANDOM_COLOR_ID
      ? GameOptionConstants.RANDOM_COLOR_NAME
      : this.getAvailablePlayerColors()[colorId];
  }

  private getColorIdByName(color: string): number {
    if (color === GameOptionConstants.RANDOM_COLOR_NAME) return GameOptionConstants.RANDOM_COLOR_ID;
    const colorId = this.getAvailablePlayerColors().indexOf(color);
    if (colorId === -1) throw new Error(`Color ${color} not found in available player colors`);
    return colorId;
  }

  private updatePlayerInfo(countryId: number, colorId: number, startPos: number, teamId: number, slotIndex: number): void {
    const gameOpts = this.gameOpts!;
    const slot = this.slotsInfo![slotIndex]!;
    const manualPlayer = gameOpts.testMode?.manualPlayers[slotIndex];
    if (manualPlayer) {
      Object.assign(manualPlayer, { countryId, colorId, startPos, teamId });
      this.saveBotSettings();
    } else if (slot.type === GameSlotType.Ai) {
      const aiPlayer = gameOpts.aiPlayers[slotIndex];
      if (!aiPlayer) throw new Error('No AI found on slot ' + slotIndex);
      aiPlayer.countryId = countryId;
      aiPlayer.colorId = colorId;
      aiPlayer.startPos = startPos;
      aiPlayer.teamId = teamId;
      this.saveBotSettings();
    } else {
      if (slot.type !== GameSlotType.Player) throw new Error('Unexpected slot type ' + slot.type);
      const humanPlayer = gameOpts.humanPlayers.find((player) => player.name === slot.name);
      if (!humanPlayer) throw new Error('No player found on slot ' + slotIndex);
      humanPlayer.countryId = countryId;
      humanPlayer.colorId = colorId;
      humanPlayer.startPos = startPos;
      humanPlayer.teamId = teamId;
      if (countryId !== GameOptionConstants.RANDOM_COUNTRY_ID) {
        this.localPrefs.setItem(StorageKey.LastPlayerCountry, String(countryId));
      } else {
        this.localPrefs.removeItem(StorageKey.LastPlayerCountry);
      }
      if (colorId !== GameOptionConstants.RANDOM_COLOR_ID) {
        this.localPrefs.setItem(StorageKey.LastPlayerColor, String(colorId));
      } else {
        this.localPrefs.removeItem(StorageKey.LastPlayerColor);
      }
      if (startPos !== GameOptionConstants.RANDOM_START_POS) {
        this.localPrefs.setItem(StorageKey.LastPlayerStartPos, String(startPos));
      } else {
        this.localPrefs.removeItem(StorageKey.LastPlayerStartPos);
      }
      if (teamId !== GameOptionConstants.NO_TEAM_ID) {
        this.localPrefs.setItem(StorageKey.LastPlayerTeam, String(teamId));
      } else {
        this.localPrefs.removeItem(StorageKey.LastPlayerTeam);
      }
      this.applyLocalPreferences();
    }
    this.updateFormModel();
  }

  private updateFormModel(): void {
    const gameOpts = this.gameOpts!;
    const form = this.formModel!;
    const slotsInfo = this.slotsInfo!;
    form.gameSpeed = gameOpts.gameSpeed;
    form.credits = gameOpts.credits;
    form.raceSettings = gameOpts.raceSettings;
    form.unitCount = gameOpts.unitCount;
    form.shortGame = gameOpts.shortGame;
    form.superWeapons = gameOpts.superWeapons;
    form.buildOffAlly = gameOpts.buildOffAlly;
    form.mcvRepacks = gameOpts.mcvRepacks;
    form.cratesAppear = gameOpts.cratesAppear;
    form.destroyableBridges = gameOpts.destroyableBridges;
    form.multiEngineer = gameOpts.multiEngineer;
    form.noDogEngiKills = gameOpts.noDogEngiKills;
    form.instantCapture = gameOpts.instantCapture;
    form.showRepeatCapture = canUseRepeatCapture(gameOpts);
    form.repeatCapture = gameOpts.repeatCapture === true;
    form.showTestMode = canUseSkirmishTestMode(gameOpts);
    form.testMode = form.showTestMode && !!gameOpts.testMode;
    form.testModeNormalSettlement = gameOpts.testMode?.normalSettlement;
    form.delayedOils = gameOpts.delayedOils;
    let remainingSlots = gameOpts.maxSlots;
    slotsInfo.forEach((_slotInfo, index) => {
      if (remainingSlots) {
        remainingSlots--;
        form.playerSlots[index] = {
          country: GameOptionConstants.RANDOM_COUNTRY_NAME,
          color: GameOptionConstants.RANDOM_COLOR_NAME,
          startPos: GameOptionConstants.RANDOM_START_POS,
          team: GameOptionConstants.NO_TEAM_ID,
        };
      } else {
        form.playerSlots[index] = undefined;
      }
    });
    slotsInfo.forEach((slotInfo, index) => {
      const formSlot = form.playerSlots[index];
      if (!formSlot) return;
      if (gameOpts.testMode?.manualPlayers[index]) {
        formSlot.occupation = SlotOccupation.Occupied;
        formSlot.type = LobbySlotType.Manual;
        formSlot.status = PlayerStatus.NotReady;
        return;
      }
      formSlot.occupation =
        slotInfo.type === GameSlotType.Closed
          ? SlotOccupation.Closed
          : slotInfo.type === GameSlotType.Open || slotInfo.type === GameSlotType.OpenObserver
            ? SlotOccupation.Open
            : SlotOccupation.Occupied;
      if (slotInfo.type === GameSlotType.Ai) {
        formSlot.aiDifficulty = slotInfo.difficulty;
        formSlot.type = LobbySlotType.Ai;
      } else if (slotInfo.type === GameSlotType.Player) {
        formSlot.name = slotInfo.name;
        formSlot.type = LobbySlotType.Player;
      }
      formSlot.status = PlayerStatus.NotReady;
    });
    form.raceMode = isRaceGameModeId(gameOpts.gameMode);
    form.availableAiNames = this.getAvailableAiNames(gameOpts.gameMode);
    const humanPlayers = gameOpts.humanPlayers;
    const aiPlayers = gameOpts.aiPlayers;
    const settings = this.getSettings(gameOpts.gameMode);
    form.playerSlots.forEach((formSlot, index) => {
      if (!formSlot || !humanPlayers.length) return;
      if (formSlot.occupation === SlotOccupation.Occupied) {
        const humanPlayer = humanPlayers.find((player) => player.name === formSlot.name);
        if (humanPlayer) {
          formSlot.country = this.getCountryNameById(humanPlayer.countryId);
          formSlot.color = this.getColorNameById(humanPlayer.colorId);
          formSlot.startPos = humanPlayer.startPos;
          formSlot.team = humanPlayer.teamId;
        } else {
          const opponent = gameOpts.testMode?.manualPlayers[index] ?? aiPlayers[index];
          if (opponent) {
            formSlot.country = this.getCountryNameById(opponent.countryId);
            formSlot.color = this.getColorNameById(opponent.colorId);
            formSlot.startPos = opponent.startPos;
            formSlot.team = opponent.teamId;
          }
        }
      } else {
        formSlot.country = GameOptionConstants.RANDOM_COUNTRY_NAME;
        formSlot.team = settings.mustAlly ? 3 : GameOptionConstants.NO_TEAM_ID;
      }
    });
    form.availablePlayerColors = this.getSelectablePlayerColors(form.playerSlots);
    form.availableStartPositions = this.getSelectableStartPositions(form.playerSlots, gameOpts.maxSlots);
    form.teamsAllowed = settings.alliesAllowed;
    form.teamsRequired = settings.mustAlly;
    form.lockScenarioSlots = this.specialMissionLock;
    if (this.lobbyForm && humanPlayers.length) this.lobbyForm.refresh();
  }

  private updateMapPreview(): void {
    this.mapTask?.cancel();
    const generation = this.lifecycleGeneration;
    const controller = this.controller;
    const currentMapFile = this.currentMapFile;
    const mapName = this.gameOpts!.mapName;
    const task: Task<void> = this.mapTask = new Task<void>(async (cancellation) => {
      if (controller && this.isCurrentVisit(generation) && this.mapTask === task) {
        controller.setSidebarPreview();
        let map: MapFile;
        let file: VirtualFile;
        try {
          file = currentMapFile ?? await this.mapFileLoader.load(mapName, cancellation);
          cancellation.throwIfCancelled();
          if (!this.isCurrentVisit(generation) || this.mapTask !== task) return;
          map = new MapFile(file);
        } catch (error) {
          if (cancellation.isCancelled() || !this.isCurrentVisit(generation) || this.mapTask !== task) return;
          if (error instanceof DownloadError) {
            this.handleError(error, this.strings.get('TXT_DOWNLOAD_FAILED'));
            return;
          }
          throw error;
        }
        const preview = new MapPreviewRenderer(this.strings).render(
          map,
          LobbyType.Singleplayer,
          controller.getSidebarPreviewSize(),
          file.filename,
        );
        controller.setSidebarPreview(preview);
      }
    });
    task.start().catch((error) => {
      if (!(error instanceof OperationCanceledError) && this.isCurrentVisit(generation) && this.mapTask === task) {
        console.error('Failed to render map preview');
        console.error(error);
      }
    });
    this.disposables.add(
      () => task.cancel(),
      () => { if (this.mapTask === task) this.mapTask = undefined; },
    );
  }

  private initLobbyForm(): void {
    const [element] = this.jsxRenderer.render(
      jsx(HtmlViewComponent, {
        innerRef: (form: HtmlReactElement<LobbyFormProps>) => (this.lobbyForm = form),
        component: LobbyForm,
        props: this.formModel!,
      }),
    );
    this.controller!.setMainComponent(element);
  }

  private startPlayableSkirmish(): void {
    const gameOpts = this.gameOpts!;
    if (!isSpecialMissionGameModeId(gameOpts.gameMode) && !isRaceGameModeId(gameOpts.gameMode) &&
        getSkirmishComputerSlots(gameOpts, gameOpts.testMode).length < 1) {
      this.messageBoxApi.show(this.strings.get('TXT_NEED_AT_LEAST_TWO_PLAYERS'), this.strings.get('GUI:Ok'));
    } else if (this.meetsMinimumTeams()) {
      this.rootController.createGame(
        GameOptionConstants.LOCAL_SKIRMISH_GAME_ID,
        Date.now(),
        undefined,
        this.playerName,
        {
          ...(gameOpts as GameOptions),
          repeatCapture: gameOpts.repeatCapture === true && canUseRepeatCapture(gameOpts),
          testMode: canUseSkirmishTestMode(gameOpts) ? gameOpts.testMode : undefined,
        },
        true,
        false,
        false,
        false,
        new MainMenuRoute(ScreenType.Skirmish),
      );
    } else {
      this.messageBoxApi.show(this.strings.get('TXT_CANNOT_ALLY'), this.strings.get('GUI:Ok'));
    }
  }

  private refreshSidebarButtons(): void {
    const buttons: MainMenuSidebarButton[] = [
      {
        label: this.strings.get('GUI:StartGame'),
        tooltip: this.strings.get('STT:SkirmishButtonStartGame'),
        disabled: false,
        onClick: () => this.startPlayableSkirmish(),
      },
      {
        label: this.strings.get('GUI:ChooseMap'),
        tooltip: this.strings.get('STT:SkirmishButtonChooseMap'),
        onClick: () => {
          const gameOpts = this.gameOpts!;
          const params: MapSelScreenParams = {
            lobbyType: LobbyType.Singleplayer,
            gameOpts,
            usedSlots: () =>
              1 +
              findIndexReverse(
                this.slotsInfo!,
                (slot, index) => !!gameOpts.testMode?.manualPlayers[index] ||
                  slot.type === GameSlotType.Ai || slot.type === GameSlotType.Player,
              ),
          };
          this.controller?.pushScreen(ScreenType.MapSelection, params);
        },
      },
      {
        label: this.strings.get('GUI:Back'),
        tooltip: this.strings.get('STT:SkirmishButtonBack'),
        isBottom: true,
        onClick: () => this.controller?.goToScreen(ScreenType.SinglePlayer),
      },
    ];
    this.controller!.setSidebarButtons(buttons, true);
    this.refreshSidebarMpText();
  }

  private meetsMinimumTeams(): boolean {
    const gameOpts = this.gameOpts!;
    const opponents = getSkirmishComputerSlots(gameOpts, gameOpts.testMode);
    const players = [...gameOpts.humanPlayers, ...opponents.map((slot) => slot.options)]
      .filter((player) => player.countryId !== GameOptionConstants.OBS_COUNTRY_ID);
    const firstTeam = players[0].teamId;
    return firstTeam === GameOptionConstants.NO_TEAM_ID || players.some((player) => player.teamId !== firstTeam);
  }

  private refreshSidebarMpText(): void {
    const gameOpts = this.gameOpts;
    this.controller?.setSidebarMpContent({
      text: gameOpts
        ? this.strings.get(this.gameModes.getById(gameOpts.gameMode).label) +
          '\n\n' +
          getSafeMapTitle(gameOpts.mapTitle, gameOpts.mapOfficial) +
          (this.specialMissionBriefing ? '\n\n' + this.specialMissionBriefing : '')
        : '',
    });
  }

  async onLeave(): Promise<void> {
    this.active = false;
    this.lifecycleGeneration++;
    this.initialMapSelection = undefined;
    this.recoveringInitialMap = false;
    this.disposables.dispose();
    this.gameOpts = undefined;
    this.normalAiPlayers = undefined;
    this.slotsInfo = undefined;
    this.currentMapFile = undefined;
    this.controller!.toggleSidebarPreview(false);
    await this.unrender();
  }

  private async unrender(): Promise<void> {
    await this.controller!.hideSidebarButtons();
    if (this.lobbyForm) this.lobbyForm = undefined;
  }
}
