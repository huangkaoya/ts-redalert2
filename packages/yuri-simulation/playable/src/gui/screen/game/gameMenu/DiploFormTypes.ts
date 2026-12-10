import type { Alliance, AlliancePlayer } from '../../../../game/Alliances';
import type { GameModes } from '../../../../game/ini/GameModes';
import type { ChatDisplayMessage } from '../../../component/Chat';
import type { ChatInputSubmission } from '../../../component/ChatInput';
import type { ChatHistory } from '../../../chat/ChatHistory';
import type { LoadInfo } from '../../../../network/gameopt/LoadInfoParser';
import type { GameOptions } from '../../../../network/gameopt/Parser';

export interface DiplomacyPlayer extends AlliancePlayer {
  aiDifficulty: number;
  color: { asHexString(): string };
  country: { name: string } | undefined;
  getUnitsKilled(): number;
}

export interface DiploPlayerInfo {
  player: DiplomacyPlayer;
  muted: boolean;
  allianceToggleable: boolean;
  alliance: Alliance<DiplomacyPlayer> | undefined;
}

export interface DiploFormProps {
  strings: StringLookup;
  playerInfos: DiploPlayerInfo[];
  localPlayer: DiplomacyPlayer | undefined;
  taunts: boolean | undefined;
  singlePlayer: boolean;
  alliancesAllowed: boolean | undefined;
  gameModes: GameModes;
  gameOpts: GameOptions;
  skirmishOptions?: { testMode?: boolean; testModeNormalSettlement?: boolean; repeatCapture?: boolean };
  mapName: string;
  messages: ChatDisplayMessage[] | undefined;
  chatHistory: InstanceType<typeof ChatHistory> | undefined;
  conInfos: LoadInfo[] | undefined;
  onToggleTaunts(enabled: boolean): void;
  onToggleAlliance(player: DiplomacyPlayer, enabled: boolean): void;
  onToggleChat(player: DiplomacyPlayer, enabled: boolean): void;
  onSendMessage(message: ChatInputSubmission): void;
  onCancelMessage(isEmpty: boolean): void;
}
