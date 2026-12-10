import * as GameOptionConstants from '../../../../game/gameopts/constants';
import {
  isSpecialMissionGameModeId,
  readSpecialMissionLayout,
  resolveSpecialMissionBriefing,
  type SpecialMissionIniFile,
} from '../../../../game/scenario/SpecialMission';
import { SlotType as GameSlotType } from '../../../../network/gameopt/SlotInfo';

export type SpecialMissionRoomGameOpts = {
  gameMode: number;
  maxSlots: number;
  humanPlayers: Array<{
    countryId: number;
    colorId: number;
    startPos: number;
    teamId: number;
  }>;
  aiPlayers: Array<unknown>;
};

export type SpecialMissionRoomSlot = {
  type: number;
  name?: string;
  difficulty?: number;
};

export function describeSpecialMissionRoom(options: {
  gameMode: number;
  map: (SpecialMissionIniFile & { getSection?: SpecialMissionIniFile['getSection'] }) | undefined;
  strings: { get(key: string): string };
}): { lockScenarioSlots: boolean; briefing?: string } {
  if (!isSpecialMissionGameModeId(options.gameMode)) return { lockScenarioSlots: false };
  let briefing: string | undefined;
  if (options.map && typeof options.map.getSection === 'function') {
    briefing = resolveSpecialMissionBriefing(readSpecialMissionLayout(options.map).briefing, options.strings);
  }
  return { lockScenarioSlots: true, briefing };
}

export function applySpecialMissionRoom(options: {
  gameOpts: SpecialMissionRoomGameOpts;
  slotsInfo: SpecialMissionRoomSlot[];
  map: (SpecialMissionIniFile & { getSection?: SpecialMissionIniFile['getSection'] }) | undefined;
  countryNames: readonly string[];
  colorNames: readonly string[];
  strings: { get(key: string): string };
}): { lockScenarioSlots: boolean; briefing?: string } {
  const described = describeSpecialMissionRoom({
    gameMode: options.gameOpts.gameMode,
    map: options.map,
    strings: options.strings,
  });
  if (!described.lockScenarioSlots) return described;
  const gameOpts = options.gameOpts;
  gameOpts.maxSlots = 1;
  for (let index = 0; index < gameOpts.aiPlayers.length; index++) gameOpts.aiPlayers[index] = undefined;
  for (let index = 0; index < options.slotsInfo.length; index++) {
    const slot = options.slotsInfo[index];
    if (index === 0) {
      slot.type = GameSlotType.Player;
      continue;
    }
    slot.type = GameSlotType.Closed;
    delete slot.name;
    delete slot.difficulty;
  }
  const human = gameOpts.humanPlayers[0];
  if (human) {
    human.startPos = GameOptionConstants.RANDOM_START_POS;
    human.teamId = GameOptionConstants.NO_TEAM_ID;
    if (options.map && typeof options.map.getSection === 'function') {
      const layout = readSpecialMissionLayout(options.map);
      const countryIndex = layout.countryName ? options.countryNames.indexOf(layout.countryName) : -1;
      if (countryIndex >= 0) human.countryId = countryIndex;
      const colorName = layout.playerHouseName
        ? nonempty(options.map.getSection(layout.playerHouseName)?.getString('Color'))
        : undefined;
      const colorIndex = colorName ? options.colorNames.indexOf(colorName) : -1;
      if (colorIndex >= 0) human.colorId = colorIndex;
    }
  }
  return described;
}

function nonempty(value: string | undefined): string | undefined {
  return value && value.length > 0 ? value : undefined;
}
