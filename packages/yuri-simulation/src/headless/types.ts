import type { GameOptions } from '../network/gameopt/Parser';
import type { ServerRegion } from '../network/ServerRegions';
import type { WolConfig } from '../network/WolConfig';
import type { WolGameListEntry } from '../network/WolConnection';

export type HeadlessLogLevel = 'debug' | 'info' | 'warn' | 'error';

export type HeadlessScenarioMode = 'idle' | 'lobby' | 'hold-room' | 'room' | 'swarm';
export type HeadlessGameRunnerKind = 'engine';

export type HeadlessAgentRole = 'idle' | 'host' | 'joiner' | 'external-joiner';

export type HeadlessAgentPhase =
  | 'idle'
  | 'connecting-wol'
  | 'lobby'
  | 'creating-wol-room'
  | 'joining-wol-room'
  | 'waiting-startg'
  | 'connecting-gserv'
  | 'loading'
  | 'in-game'
  | 'stopping'
  | 'stopped'
  | 'error';

export interface HeadlessAccount {
  user: string;
  pass: string;
}

export interface HeadlessRuntime {
  siteUrl: string;
  resourceRoot?: string;
  replayOutputDir?: string;
  gameResBaseUrl?: string;
  mapsBaseUrl?: string;
  region: ServerRegion;
  wolConfig: WolConfig;
  engineVersion: string;
  gameRunner: HeadlessGameRunnerKind;
}

export interface HeadlessRoomOptions {
  description: string;
  mapName: string;
  mapTitle: string;
  mapDigest: string;
  mapSizeBytes: number;
  mapOfficial: boolean;
  maxSlots: number;
  gameMode: number;
  modHash: number;
  privateGame: boolean;
  turnIntervalMillis: number;
  aiPlayerCount: number;
  aiDifficulty: number;
  matchResolveAfterTurns?: number;
}

export interface HeadlessEngineGameSnapshot {
  phase: string;
  currentTick: number;
  actionsSent?: number;
  actionsReceived?: number;
  actionsProcessed?: number;
  localResignActionsQueued?: number;
  matchResolutionActionsQueued?: number;
  gameEnded?: boolean;
  lagState?: boolean;
  lastError?: string;
  headlessBuildId?: string;
  gameResult?: {
    finished: boolean;
    players: Array<{
      name: string;
      completionStatus: number;
      defeated: boolean;
      resigned: boolean;
      dropped: boolean;
    }>;
  };
  sync?: {
    currentNetworkTurn: number;
    currentSubTurn: number;
    receivedNetworkTurn: number;
    receivedActionTurns: number;
    hashCheckTurnInterval: number;
    lastGameStateHash?: { turnNo: number; hash: number };
    gameStateHashHistory: Array<{ turnNo: number; hash: number }>;
  };
  replayPath?: string;
  replayError?: string;
}

export interface HeadlessAgentSnapshot {
  id: string;
  user: string;
  role: HeadlessAgentRole;
  phase: HeadlessAgentPhase;
  wolOpen: boolean;
  gservOpen: boolean;
  wolChannel?: string;
  gservUrl?: string;
  gameId?: string;
  gameTimestamp?: number;
  sentTurns: number;
  receivedActionFrames: number;
  targetTurns?: number;
  engine?: HeadlessEngineGameSnapshot;
  chatMessagesSent: number;
  activity: string;
  lastError?: string;
  updatedAt: string;
}

export interface HeadlessSwarmRoomSnapshot {
  id: string;
  kind: 'bot-room' | 'external-room';
  phase: 'forming' | 'waiting-start' | 'in-game' | 'finished' | 'error';
  channelName: string;
  hostName: string;
  playerNames: string[];
  desiredPlayers: number;
  gameId?: string;
  gservUrl?: string;
  mapName: string;
  description: string;
  startedAt: string;
  updatedAt: string;
  lastError?: string;
}

export interface HeadlessSwarmSnapshot {
  targetAgents: number;
  idleAgents: number;
  activeRooms: number;
  completedGames: number;
  joinedExternalRooms: number;
  chatNudgesSent: number;
  lastScanAt?: string;
  rooms: HeadlessSwarmRoomSnapshot[];
  visibleGames: WolGameListEntry[];
}

export interface HeadlessBatchSnapshot {
  mode: HeadlessScenarioMode;
  running: boolean;
  startedAt?: string;
  configuredAccounts: number;
  runtime: {
    siteUrl: string;
    resourceRoot?: string;
    gameResBaseUrl?: string;
    mapsBaseUrl?: string;
    regionId: string;
    regionLabel: string;
    wolUrl: string;
    engineVersion: string;
    gameRunner: HeadlessGameRunnerKind;
  };
  roomChannel?: string;
  gameId?: string;
  gameTimestamp?: number;
  gservUrl?: string;
  swarm?: HeadlessSwarmSnapshot;
  agents: HeadlessAgentSnapshot[];
}

export interface HeadlessStartRequest {
  mode?: HeadlessScenarioMode;
  count?: number;
  room?: Partial<HeadlessRoomOptions>;
  swarm?: Partial<HeadlessSwarmOptions>;
}

export interface HeadlessBatchStartOptions {
  mode: HeadlessScenarioMode;
  count: number;
  room: HeadlessRoomOptions;
  swarm: HeadlessSwarmOptions;
}

export interface HeadlessGameStartInfo {
  gameId: string;
  timestamp: number;
  gservUrl: string;
}

export interface HeadlessRoomPlan {
  channelName: string;
  playerNames: string[];
  gameOptions: GameOptions;
}

export interface HeadlessSwarmOptions {
  targetAgents: number;
  minPlayersPerGame: number;
  maxPlayersPerGame: number;
  preferredGameSizes: number[];
  maxTurnsPerGame: number;
  lobbyScanIntervalMillis: number;
  roomCreateIntervalMillis: number;
  externalRoomJoinDelayMillis: number;
  externalRoomStartTimeoutMillis: number;
  waitingChatIntervalMillis: number;
  preferExternalRooms: boolean;
  botRoomDescriptionPrefix: string;
}
