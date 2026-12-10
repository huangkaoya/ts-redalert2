import type { AiDifficulty } from "../../../../game/gameopts/GameOpts";
import type { SideType } from "../../../../game/SideType";
import type { CampaignDifficulty } from "../../../../game/campaign/CampaignMission";
import type { CampaignCinemaMode } from "../../../../game/campaign/CampaignCinemaPreference";
import type { WolGameReport } from "../../../../network/WolGameReport";
import type { ScreenRoute } from "../../ScreenRoute";
import type { ScreenType } from "../ScreenType";
import type { MainMenuScreenParams, MainMenuStrings } from "../MainMenuScreenTypes";
import type { RaceSession } from "../../../../game/race/RaceSession";

export interface ScoreCountry {
  name: string;
  side: SideType;
}

export interface ScorePlayer {
  country?: ScoreCountry;
  defeated: boolean;
  isAi: boolean;
  isObserver: boolean;
  name: string;
  getUnitsKilled?(): number;
}

export interface ScoreIniSection {
  getBool(key: string, defaultValue?: boolean): boolean;
  getString(key: string, defaultValue?: string): string;
}

export interface ScoreTablePlayer extends ScorePlayer {
  aiDifficulty: AiDifficulty;
  color: { asHexString(): string };
  country: ScoreCountry;
  getUnitsBuilt(): number;
  getUnitsKilled(): number;
  getUnitsLost(): number;
  score: number;
}

export interface ScoreGame {
  raceTrait?: { session?: RaceSession };
  alliances: {
    getAllies(player: ScorePlayer): ScorePlayer[];
  };
  currentTime: number;
  gameOpts: {
    campaignCinemaMode?: CampaignCinemaMode;
    campaignDifficulty?: CampaignDifficulty;
    campaignId?: string;
    gameMode?: number;
    humanPlayers?: Array<unknown>;
    mapTitle: string;
    ranked?: boolean;
  };
  id: string;
  map: {
    mapFile: {
      getSection(name: string): ScoreIniSection | undefined;
    };
  };
  getNonNeutralPlayers(): ScoreTablePlayer[];
  stalemateDetectTrait?: {
    getCountdownTicks(): number;
    isStale(): boolean;
  };
}

export interface ScoreScreenParams {
  game: ScoreGame;
  isQuit: boolean;
  localPlayer: ScorePlayer;
  returnTo: ScreenRoute<ScreenType, MainMenuScreenParams>;
  singlePlayer: boolean;
  tournament: boolean;
  won?: boolean;
}

export interface ScoreTableProps {
  game: ScoreGame;
  gameReport?: WolGameReport;
  isQuit: boolean;
  localPlayer: ScorePlayer;
  singlePlayer: boolean;
  strings: MainMenuStrings;
  tournament: boolean;
}
