import type { ServerRegion } from "../../../../network/ServerRegions";
import type { LadderHead } from "../../../../network/ladder/LadderHead";
import type { PlayerLadderRung } from "../../../../network/ladder/PlayerLadderRung";
import type { PlayerProfile } from "../../../../network/ladder/PlayerProfile";
import type { LadderSeason } from "../../../../network/ladder/WLadderService";
import type { LadderType } from "../../../../network/ladder/wladderConfig";
import type { MainMenuStrings } from "../MainMenuScreenTypes";

export interface LadderScreenParams {
  ladderType: LadderType;
  highlightPlayer?: PlayerProfile;
}

export interface LadderViewProps {
  players: PlayerLadderRung[] | undefined;
  highlightPlayer: string | undefined;
  hasPrevPage: boolean;
  hasNextPage: boolean;
  seasons: string[] | undefined;
  selectedSeason: string;
  seasonDetails: LadderSeason | undefined;
  ladders: LadderHead[] | undefined;
  selectedLadder: LadderHead | undefined;
  serverRegion: ServerRegion;
  disabled: boolean;
  strings: MainMenuStrings;
  onFirstPageClick(): void;
  onPrevPageClick(): void;
  onNextPageClick(): void;
  onLastPageClick(): void;
  onPlayerSearch(playerName: string): void;
  onSeasonSelect(season: string): void;
  onLadderSelect(ladder: LadderHead): void;
  onLadderTypeSelect(ladderType: LadderType): void;
}
