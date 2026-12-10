import { OBS_COLOR_ID, OBS_COUNTRY_ID, RANDOM_COLOR_ID, RANDOM_COUNTRY_ID, RANDOM_START_POS, NO_TEAM_ID } from '../game/gameopts/constants';
import { AiDifficulty } from '../game/gameopts/GameOpts';
import type { GameOptions } from '../network/gameopt/Parser';
import { SlotType, type SlotInfo } from '../network/gameopt/SlotInfo';
import type { HeadlessRoomOptions, HeadlessSwarmOptions } from './types';

export const defaultHeadlessRoomOptions: HeadlessRoomOptions = {
  description: 'headless batch',
  mapName: 'mp08t2.map',
  mapTitle: 'Headless Duel (2)',
  mapDigest: 'headless-mp08t2',
  mapSizeBytes: 0,
  mapOfficial: true,
  maxSlots: 2,
  gameMode: 1,
  modHash: 2975825489,
  privateGame: false,
  turnIntervalMillis: 200,
  aiPlayerCount: 1,
  aiDifficulty: AiDifficulty.NativeMedium,
};

export const defaultHeadlessHoldRoomOptions: HeadlessRoomOptions = {
  ...defaultHeadlessRoomOptions,
  description: 'external hold-room',
};

export const defaultHeadlessSwarmOptions: HeadlessSwarmOptions = {
  targetAgents: 20,
  minPlayersPerGame: 2,
  maxPlayersPerGame: 4,
  preferredGameSizes: [2, 4],
  maxTurnsPerGame: 30000,
  lobbyScanIntervalMillis: 5000,
  roomCreateIntervalMillis: 3000,
  externalRoomJoinDelayMillis: 6000,
  externalRoomStartTimeoutMillis: 15 * 60 * 1000,
  waitingChatIntervalMillis: 15000,
  preferExternalRooms: true,
  botRoomDescriptionPrefix: 'headless',
};

export const officialHeadlessMapPool: Array<Pick<HeadlessRoomOptions, 'mapName' | 'mapTitle' | 'mapDigest' | 'mapSizeBytes' | 'mapOfficial' | 'maxSlots'>> = [
  {
    mapName: 'mp08t2.map',
    mapTitle: 'Headless Duel (2)',
    mapDigest: 'headless-mp08t2',
    mapSizeBytes: 0,
    mapOfficial: true,
    maxSlots: 2,
  },
  {
    mapName: 'mp03t4.map',
    mapTitle: 'Country Swing (4)',
    mapDigest: 'headless-mp03t4',
    mapSizeBytes: 0,
    mapOfficial: true,
    maxSlots: 4,
  },
];

export function createRandomHeadlessRoomOptions(seed: number, playerCount: number, description: string): HeadlessRoomOptions {
  const candidates = officialHeadlessMapPool.filter((map) => map.maxSlots >= playerCount);
  const map = candidates[Math.abs(seed) % candidates.length] ?? officialHeadlessMapPool[0];
  return {
    ...defaultHeadlessRoomOptions,
    ...map,
    maxSlots: playerCount,
    aiPlayerCount: 0,
    matchResolveAfterTurns: 2400,
    description,
  };
}

export function createHeadlessGameOptions(playerNames: string[], room: HeadlessRoomOptions): GameOptions {
  if (playerNames.length < 1) throw new Error('At least one player is required');
  const aiPlayers = new Array(8).fill(undefined);
  const aiPlayerCount = Math.max(0, Math.min(room.aiPlayerCount, Math.max(0, room.maxSlots - playerNames.length)));
  // Keep GAMEOPT AI rows indexed by the same room slot as createHeadlessSlotInfo.
  for (let index = playerNames.length; index < playerNames.length + aiPlayerCount; index++) {
    aiPlayers[index] = {
      difficulty: room.aiDifficulty,
      countryId: RANDOM_COUNTRY_ID,
      colorId: RANDOM_COLOR_ID,
      startPos: RANDOM_START_POS,
      teamId: NO_TEAM_ID,
    };
  }

  const hostTeams = room.maxSlots >= 4 && playerNames.length >= 4;
  return {
    gameMode: room.gameMode,
    shortGame: true,
    mcvRepacks: true,
    cratesAppear: true,
    superWeapons: false,
    gameSpeed: 5,
    credits: 10000,
    unitCount: 10,
    buildOffAlly: true,
    hostTeams,
    destroyableBridges: true,
    multiEngineer: false,
    noDogEngiKills: false,
    instantCapture: true,
    delayedOils: false,
    humanPlayers: playerNames.map((name, index) => ({
      name,
      countryId: index === 0 ? 0 : RANDOM_COUNTRY_ID,
      colorId: index === 0 ? 0 : RANDOM_COLOR_ID,
      startPos: RANDOM_START_POS,
      teamId: hostTeams ? index % 2 : NO_TEAM_ID,
    })),
    aiPlayers,
    mapName: room.mapName,
    mapDigest: room.mapDigest,
    mapSizeBytes: room.mapSizeBytes,
    mapTitle: room.mapTitle,
    maxSlots: Math.max(room.maxSlots, playerNames.length),
    mapOfficial: room.mapOfficial,
  };
}

export function createHeadlessSlotInfo(playerNames: string[], room: HeadlessRoomOptions): SlotInfo[] {
  const maxSlots = Math.max(room.maxSlots, playerNames.length);
  const slots: SlotInfo[] = playerNames.map((name) => ({
    type: SlotType.Player,
    name,
  }));
  const aiPlayerCount = Math.max(0, Math.min(room.aiPlayerCount, Math.max(0, maxSlots - slots.length)));
  for (let index = 0; index < aiPlayerCount; index++) {
    slots.push({
      type: SlotType.Ai,
      difficulty: room.aiDifficulty,
    });
  }

  while (slots.length < maxSlots) {
    slots.push({ type: SlotType.Open });
  }
  while (slots.length < 8) {
    slots.push({ type: SlotType.Closed });
  }

  slots.push({
    type: SlotType.OpenObserver,
  });

  return slots;
}

export function markAsObserver(options: GameOptions, playerName: string): void {
  const player = options.humanPlayers.find((candidate) => candidate.name === playerName);
  if (!player) throw new Error(`Unknown player "${playerName}"`);
  player.countryId = OBS_COUNTRY_ID;
  player.colorId = OBS_COLOR_ID;
}
