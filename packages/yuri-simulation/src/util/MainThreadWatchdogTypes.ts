import type {
  BotDecisionBreakdown,
  CompactRuntimeWindow,
  RuntimePerformanceStage,
  SimulationUpdateStage,
  WatchdogBotMix,
} from './RuntimePerformanceMonitor';
import type { ProtocolSessionIds } from '../network/ProtocolDiagnostics';
import type { BattleInputSnapshot } from './ClientIncidentReporter';
import {
  botLibraryIdForDifficulty,
  emptyWatchdogBotMix,
} from './RuntimePerformanceMonitor';

export type {
  BotDecisionBreakdown,
  BotLibraryId,
  WatchdogBot3DecisionStages,
  WatchdogBot3MissionFamily,
  WatchdogBot3MissionStages,
  WatchdogBotDifficulty,
  WatchdogBotMix,
  WatchdogBotTickCost,
} from './RuntimePerformanceMonitor';
export {
  botLibraryIdForDifficulty,
  emptyWatchdogBotMix,
  watchdogBotDifficultyOf,
} from './RuntimePerformanceMonitor';

export type WatchdogScreen = 'Game' | 'Replay';

export type WatchdogSessionKind = 'campaign' | 'skirmish' | 'multiplayer' | 'replay';

export type WatchdogTurnKind = 'compute' | 'wait';

export type WatchdogFrameStage = 'frameSetup' | 'gameTurn' | 'rendererUpdate' | 'rendererRender' | 'frameFinalize';

export type WatchdogSuspendReason = 'game_menu' | 'replay_pause';

export type WatchdogSessionContext = {
  buildVersion: string;
  memoryCompression?: boolean;
  compactPathfinding?: boolean;
  gameId?: string;
  mapName?: string;
  officialMap?: boolean;
  screen?: WatchdogScreen;
  sessionKind?: WatchdogSessionKind;
  tournament?: boolean;
  humanPlayers?: number;
  botPlayers?: number;
  botMix?: WatchdogBotMix;
  playerName?: string;
  pageUrl?: string;
  incidentUrl?: string;
};

export type WatchdogBeatPayload = {
  buildVersion: string;
  memoryCompression?: boolean;
  compactPathfinding?: boolean;
  gameId?: string;
  mapName?: string;
  officialMap?: boolean;
  screen?: WatchdogScreen;
  sessionKind?: WatchdogSessionKind;
  tournament?: boolean;
  humanPlayers?: number;
  botPlayers?: number;
  botMix?: WatchdogBotMix;
  playerName?: string;
  pageUrl?: string;
  gameTick?: number;
  gameTurnMs?: number;
  frameMs?: number;
  dominantStage?: RuntimePerformanceStage | 'unknown';
  stageMs?: Partial<Record<RuntimePerformanceStage, number>>;
  counters?: Record<string, number>;
  turnKind?: WatchdogTurnKind;
  currentNetworkTurn?: number;
};

type WatchdogStallDetails = WatchdogBeatPayload & {
  hangId: string;
  stallKind: 'main_thread' | 'game_loop';
  inFlightStage?: WatchdogFrameStage;
  inFlightSimulationStage?: SimulationUpdateStage;
  inFlightGameTick?: number;
  inFlightStartedMs?: number;
  durationMs: number;
  lastBeatMs: number;
};

export type MainThreadHangIncident = WatchdogStallDetails & { kind: 'hang' };

export type MainThreadHangRecoveredIncident = WatchdogStallDetails & { kind: 'recovered' };

export type MainThreadJankIncident = {
  reason: 'single' | 'streak';
  gameId?: string;
  gameTick?: number;
  gameTurnMs: number;
  frameMs: number;
  recentGameTurnMs: number[];
  dominantStage: RuntimePerformanceStage | 'unknown';
  stageMs: Partial<Record<RuntimePerformanceStage, number>>;
  counters: Record<string, number>;
  requestedGameTurns?: number;
  scheduledGameTurns?: number;
  mapName?: string;
  officialMap?: boolean;
  screen?: WatchdogScreen;
  sessionKind?: WatchdogSessionKind;
  tournament?: boolean;
  humanPlayers?: number;
  botPlayers?: number;
  botMix?: WatchdogBotMix;
  botDecisionBreakdown?: BotDecisionBreakdown;
  turnKind: 'compute';
  currentNetworkTurn?: number;
};

export type LockstepSessionContext = {
  gameId: string;
  mapName?: string;
  officialMap?: boolean;
  tournament?: boolean;
  humanPlayers?: number;
  botPlayers?: number;
  botMix?: WatchdogBotMix;
};

export type LockstepLastCompute = {
  gameTurnMs: number;
  dominantStage: RuntimePerformanceStage | 'unknown';
  gameTick: number;
  networkTurn: number;
  botDecisionMs?: number;
};

export type LockstepDurationBucket = '1-2s' | '2-5s' | '5s+';

export type LockstepSendLateBucket = '80-200ms' | '200-1000ms' | '1s+';

export type LockstepWaitIncident = {
  sessionKind: 'multiplayer';
  gameId: string;
  mapName?: string;
  officialMap?: boolean;
  tournament?: boolean;
  humanPlayers?: number;
  botPlayers?: number;
  botMix?: WatchdogBotMix;
  currentNetworkTurn: number;
  durationMs: number;
  durationBucket: LockstepDurationBucket;
  waitStatus: 'ongoing' | 'recovered';
  gameTick: number;
  lagState: boolean;
  passiveMode: boolean;
  pendingTurnGap: number;
  receivedActionTurns: number;
  receivedNetworkTurn: number;
  latestReceivedNetworkTurn?: number;
  socketOpen?: boolean;
  waitedTurn: number;
  lastComputeGameTurnMs?: number;
  lastComputeDominantStage?: RuntimePerformanceStage | 'unknown';
  lastComputeBotDecisionMs?: number;
  lastComputeGameTick?: number;
  lastComputeNetworkTurn?: number;
};

export type LockstepSendLateIncident = {
  sessionKind: 'multiplayer';
  gameId: string;
  mapName?: string;
  officialMap?: boolean;
  tournament?: boolean;
  humanPlayers?: number;
  botPlayers?: number;
  botMix?: WatchdogBotMix;
  currentNetworkTurn: number;
  lateMs: number;
  lateBucket: LockstepSendLateBucket;
  expectedIntervalMs: number;
  gameTick: number;
  lastComputeGameTurnMs?: number;
  lastComputeDominantStage?: RuntimePerformanceStage | 'unknown';
  lastComputeBotDecisionMs?: number;
  lastComputeGameTick?: number;
  lastComputeNetworkTurn?: number;
};

export type RuntimePerfHeartbeatReason = 'healthy' | 'unhealthy';

export type RuntimePerfHeartbeatWorstFrame = {
  frameMs: number;
  dominantStage: RuntimePerformanceStage | 'unknown';
  stageMs: Partial<Record<RuntimePerformanceStage, number>>;
  gameTick?: number;
};

export type RuntimePerfHeartbeatIncident = {
  windowMs: number;
  samples: number;
  reason: RuntimePerfHeartbeatReason;
  stages: CompactRuntimeWindow['stages'];
  counters: CompactRuntimeWindow['counters'];
  buildVersion: string;
  memoryCompression?: boolean;
  compactPathfinding?: boolean;
  gameId?: string;
  gameTick?: number;
  mapName?: string;
  officialMap?: boolean;
  screen?: WatchdogScreen;
  sessionKind?: WatchdogSessionKind;
  tournament?: boolean;
  humanPlayers?: number;
  botPlayers?: number;
  botMix?: WatchdogBotMix;
  slowestBotDecision?: CompactRuntimeWindow['slowestBotDecision'];
  worstFrame?: RuntimePerfHeartbeatWorstFrame;
  battleInput?: BattleInputSnapshot;
};

export type MainThreadClientEventType =
  | 'main_thread_hang'
  | 'main_thread_hang_recovered'
  | 'main_thread_jank'
  | 'lockstep_wait'
  | 'lockstep_send_late'
  | 'runtime_perf_heartbeat';

export type MainThreadClientEventDetails =
  | MainThreadHangIncident
  | MainThreadHangRecoveredIncident
  | MainThreadJankIncident
  | LockstepWaitIncident
  | LockstepSendLateIncident
  | RuntimePerfHeartbeatIncident;

/** Heartbeats are a 30s health curve. They must not go to Sentry even at 100% telemetry sampling. */
export function shouldSendRuntimePerfHeartbeatToSentry(): boolean {
  return false;
}

export type WatchdogWorkerInbound =
  | { type: 'start'; hangThresholdMs: number; incidentUrl?: string; sessionIds: ProtocolSessionIds; payload: WatchdogBeatPayload }
  | { type: 'arm' }
  | { type: 'beat'; lastBeatMs: number; payload: WatchdogBeatPayload }
  | { type: 'checkpoint'; startedMs: number; stage: WatchdogFrameStage; simulationStage?: SimulationUpdateStage; gameTick?: number }
  | { type: 'pageHeartbeat' }
  | { type: 'updateContext'; payload: WatchdogBeatPayload }
  | { type: 'disarm' };

export type WatchdogWorkerOutbound =
  | { type: 'hangUploadFailed'; incident: MainThreadHangIncident }
  | { type: 'hangRecovered'; incident: MainThreadHangRecoveredIncident };

export function resolveWatchdogSessionKind(input: {
  screen?: WatchdogScreen;
  campaignId?: string;
  singlePlayer?: boolean;
}): WatchdogSessionKind {
  if (input.screen === 'Replay') return 'replay';
  if (input.campaignId) return 'campaign';
  if (input.singlePlayer) return 'skirmish';
  return 'multiplayer';
}

export function countWatchdogPlayers(gameOpts: {
  humanPlayers?: readonly unknown[];
  aiPlayers?: readonly unknown[];
}): { humanPlayers: number; botPlayers: number } {
  return {
    humanPlayers: gameOpts.humanPlayers?.length ?? 0,
    botPlayers: (gameOpts.aiPlayers ?? []).filter((player) => player != null).length,
  };
}

export function countWatchdogBotMix(gameOpts: {
  aiPlayers?: readonly unknown[];
}): WatchdogBotMix {
  const mix = emptyWatchdogBotMix();
  for (const player of gameOpts.aiPlayers ?? []) {
    const library = botLibraryIdForDifficulty(aiPlayerDifficulty(player));
    if (library) mix[library] += 1;
  }
  return mix;
}

function aiPlayerDifficulty(player: unknown): unknown {
  if (player == null || typeof player !== 'object' || !('difficulty' in player)) return undefined;
  return player.difficulty;
}

export function shouldEvaluateJank(turnKind?: WatchdogTurnKind): boolean {
  return turnKind !== 'wait';
}

export function lockstepDurationBucket(durationMs: number): LockstepDurationBucket {
  if (durationMs < 2000) return '1-2s';
  if (durationMs < 5000) return '2-5s';
  return '5s+';
}

export function lockstepSendLateBucket(lateMs: number): LockstepSendLateBucket {
  if (lateMs < 200) return '80-200ms';
  if (lateMs < 1000) return '200-1000ms';
  return '1s+';
}

export function lockstepHasBots(botPlayers: number | undefined): boolean {
  return (botPlayers ?? 0) > 0;
}

export function lockstepWaitSentryTags(data: LockstepWaitIncident): Record<string, string | number | undefined> {
  return {
    clientIncident: 'lockstep_wait',
    sessionKind: data.sessionKind,
    botPlayers: data.botPlayers,
    botMixLib3: data.botMix?.lib3,
    durationBucket: data.durationBucket,
    lastComputeDominantStage: data.lastComputeDominantStage ?? 'unknown',
    pendingTurnGap: data.pendingTurnGap,
  };
}

export function lockstepWaitFingerprint(data: LockstepWaitIncident): string[] {
  return [
    'lockstep-wait',
    data.durationBucket,
    lockstepHasBots(data.botPlayers) ? 'bots' : 'nobots',
  ];
}

export function lockstepSendLateSentryTags(data: LockstepSendLateIncident): Record<string, string | number | undefined> {
  return {
    clientIncident: 'lockstep_send_late',
    sessionKind: data.sessionKind,
    botPlayers: data.botPlayers,
    botMixLib3: data.botMix?.lib3,
    lateBucket: data.lateBucket,
    lastComputeDominantStage: data.lastComputeDominantStage ?? 'unknown',
  };
}

export function lockstepSendLateFingerprint(data: LockstepSendLateIncident): string[] {
  return [
    'lockstep-send-late',
    data.lateBucket,
    lockstepHasBots(data.botPlayers) ? 'bots' : 'nobots',
  ];
}
