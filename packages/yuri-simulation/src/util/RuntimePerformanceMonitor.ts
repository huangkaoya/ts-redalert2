import { AiDifficulty, type BotLibraryId } from '../game/gameopts/GameOpts';

export { botLibraryIdForDifficulty, type BotLibraryId } from '../game/gameopts/GameOpts';

export const RUNTIME_PERFORMANCE_STAGES = [
  'frame',
  'frameGap',
  'gameTurn',
  'gameUpdate',
  'botManager',
  'botActionQueue',
  'botDecision',
  'gameObjects',
  'gameTraits',
  'gamePostTick',
  'afterTick',
  'triggers',
  'countdownTimer',
  'visibleUnits',
  'visibleCrates',
  'pathfinding',
  'connectivity',
  'shroud',
  'shroudRender',
  'rendererUpdate',
  'rendererRender',
  'longTask',
] as const;

export type RuntimePerformanceStage = (typeof RUNTIME_PERFORMANCE_STAGES)[number];

export type SimulationUpdateStage =
  | 'botManager'
  | 'gameEndCheck'
  | 'gameObjects'
  | 'gameTraits'
  | 'scenarioTeams'
  | 'gasClouds'
  | 'infantryMutations'
  | 'afterTick'
  | 'triggers'
  | 'countdownTimer';

type SimulationCheckpointListener = (stage: SimulationUpdateStage | undefined, gameTick: number) => void;

export const COMPACT_RUNTIME_STAGES = [
  'frame',
  'gameTurn',
  'botManager',
  'botActionQueue',
  'botDecision',
  'rendererUpdate',
  'rendererRender',
  'pathfinding',
] as const;

export type CompactRuntimeStage = (typeof COMPACT_RUNTIME_STAGES)[number];

export const COMPACT_RUNTIME_COUNTERS = [
  'pathCalls',
  'visibleUnitQueries',
  'visibleWorldObjectsScanned',
  'gameTurnWaits',
  'scheduledGameTurns',
] as const;

export type CompactRuntimeCounter = (typeof COMPACT_RUNTIME_COUNTERS)[number];

export type CompactTimingSnapshot = {
  samples: number;
  p50Ms: number;
  p95Ms: number;
  p99Ms: number;
  maxMs: number;
};

export type CompactRuntimeWindow = {
  stages: Record<CompactRuntimeStage, CompactTimingSnapshot>;
  counters: Record<CompactRuntimeCounter, number>;
  slowestBotDecision?: BotDecisionBreakdown;
};

export type RuntimeTimingSnapshot = {
  samples: number;
  retainedSamples: number;
  lastMs: number;
  meanMs: number;
  maxMs: number;
  p50Ms: number;
  p95Ms: number;
  p99Ms: number;
  p999Ms: number;
  over16_7Ms: number;
  over33Ms: number;
  over50Ms: number;
};

export type RuntimePerformanceSnapshot = {
  schemaVersion: 1;
  enabled: boolean;
  elapsedMs: number;
  ringCapacity: number;
  counters: Record<string, number>;
  heap: null | {
    usedJsHeapSize: number;
    totalJsHeapSize: number;
    jsHeapSizeLimit: number;
  };
  stages: Record<RuntimePerformanceStage, RuntimeTimingSnapshot>;
};

export type RuntimePerformanceControl = {
  readonly schemaVersion: 1;
  isEnabled(): boolean;
  setEnabled(enabled: boolean, persist?: boolean): void;
  reset(): void;
  snapshot(): RuntimePerformanceSnapshot;
};

const PARENT_STAGES = new Set<RuntimePerformanceStage>([
  'frame',
  'frameGap',
  'gameTurn',
  'gameUpdate',
  'gamePostTick',
  'longTask',
]);

export type WatchdogBotDifficulty = 'easy' | 'medium' | 'mediumSea' | 'advanced';

export type WatchdogBotMix = {
  dummy: number;
  lib1: number;
  lib2: number;
  lib3: number;
};

export type WatchdogBot3MissionStages = {
  maintenanceMs: number;
  missionPollingMs: number;
  disbandReleaseMs: number;
  specificAssignmentsMs: number;
  requestPlanningMs: number;
  freeAssignmentsMs: number;
  structureBatchMs: number;
  statsMs: number;
};

export type WatchdogBot3MissionFamily = {
  calls: number;
  totalMs: number;
  maxMs: number;
};

export type WatchdogBot3DecisionStages = {
  awarenessMs: number;
  missionControllerMs: number;
  strategyMs: number;
  productionMs: number;
  totalMs: number;
  /** Observer work after `totalMs`. Included in BotManager `decisionMs`, not in `totalMs`. */
  telemetryMs?: number;
  missionControllerStages?: WatchdogBot3MissionStages;
  strategyStages?: Record<string, number>;
  observerStages?: Record<string, number>;
  missionPollingByFamily?: Record<string, WatchdogBot3MissionFamily>;
};

export type WatchdogBotTickCost = {
  library: BotLibraryId;
  difficulty: WatchdogBotDifficulty;
  decisionMs: number;
  visibleUnitQueries: number;
  visibleWorldObjectsScanned: number;
  pathCalls: number;
};

export type BotDecisionBreakdown = {
  mix: WatchdogBotMix;
  bots: readonly WatchdogBotTickCost[];
  slowestLib3Decision?: WatchdogBot3DecisionStages;
};

export type LastTurnBreakdown = {
  gameTurnMs: number;
  dominantStage: RuntimePerformanceStage | 'unknown';
  stageMs: Partial<Record<RuntimePerformanceStage, number>>;
  counters: Record<string, number>;
  botDecisionBreakdown?: BotDecisionBreakdown;
};

export type LastFrameBreakdown = LastTurnBreakdown & {
  frameMs: number;
};

export function emptyWatchdogBotMix(): WatchdogBotMix {
  return { dummy: 0, lib1: 0, lib2: 0, lib3: 0 };
}

export function watchdogBotDifficultyOf(difficulty: unknown): WatchdogBotDifficulty | undefined {
  if (difficulty === AiDifficulty.GameApiTrainingDummy) return 'easy';
  return undefined;
}

export function emptyLastTurnBreakdown(): LastTurnBreakdown {
  return { gameTurnMs: 0, dominantStage: 'unknown', stageMs: {}, counters: {} };
}

export function emptyLastFrameBreakdown(): LastFrameBreakdown {
  return { ...emptyLastTurnBreakdown(), frameMs: 0 };
}

function emptyCompactCounters(): Record<CompactRuntimeCounter, number> {
  return {
    pathCalls: 0,
    visibleUnitQueries: 0,
    visibleWorldObjectsScanned: 0,
    gameTurnWaits: 0,
    scheduledGameTurns: 0,
  };
}

export function botDecisionBreakdownCostMs(breakdown: BotDecisionBreakdown, fallbackMs = 0): number {
  let maxMs = fallbackMs;
  for (const bot of breakdown.bots) {
    if (bot.decisionMs > maxMs) maxMs = bot.decisionMs;
  }
  if ((breakdown.slowestLib3Decision?.totalMs ?? 0) > maxMs) {
    maxMs = breakdown.slowestLib3Decision!.totalMs;
  }
  return maxMs;
}

function copyBotDecisionBreakdown(breakdown: BotDecisionBreakdown): BotDecisionBreakdown {
  return {
    mix: { ...breakdown.mix },
    bots: breakdown.bots.map((cost) => ({ ...cost })),
    ...(breakdown.slowestLib3Decision
      ? {
          slowestLib3Decision: {
            ...breakdown.slowestLib3Decision,
            ...(breakdown.slowestLib3Decision.missionControllerStages
              ? { missionControllerStages: { ...breakdown.slowestLib3Decision.missionControllerStages } }
              : {}),
            ...(breakdown.slowestLib3Decision.strategyStages
              ? { strategyStages: { ...breakdown.slowestLib3Decision.strategyStages } }
              : {}),
            ...(breakdown.slowestLib3Decision.observerStages
              ? { observerStages: { ...breakdown.slowestLib3Decision.observerStages } }
              : {}),
            ...(breakdown.slowestLib3Decision.missionPollingByFamily
              ? {
                  missionPollingByFamily: Object.fromEntries(
                    Object.entries(breakdown.slowestLib3Decision.missionPollingByFamily).map(([family, stats]) => [
                      family,
                      { ...stats },
                    ]),
                  ),
                }
              : {}),
          },
        }
      : {}),
  };
}

function snapshotSample(
  stageMs: Partial<Record<RuntimePerformanceStage, number>>,
  counters: Record<string, number>,
  botDecisionBreakdown?: BotDecisionBreakdown,
): LastTurnBreakdown {
  let dominantStage: RuntimePerformanceStage | 'unknown' = 'unknown';
  let maxMs = -1;
  for (const [stage, duration] of Object.entries(stageMs) as Array<[RuntimePerformanceStage, number]>) {
    if (PARENT_STAGES.has(stage) || duration <= maxMs) continue;
    maxMs = duration;
    dominantStage = stage;
  }
  if (dominantStage === 'unknown' && (stageMs.gameTurn ?? 0) > 0) dominantStage = 'gameTurn';
  return {
    gameTurnMs: stageMs.gameTurn ?? 0,
    dominantStage,
    stageMs: { ...stageMs },
    counters: { ...counters },
    ...(botDecisionBreakdown ? { botDecisionBreakdown } : {}),
  };
}

type RuntimePerformanceWindow = Window & {
  __ra2webRuntimePerformance?: RuntimePerformanceControl;
};

const RING_CAPACITY = 4096;
const COMPACT_RING_CAPACITY = 256;
const STORAGE_KEY = 'ra2web.runtimePerformance.enabled';
const DISABLED_START = -1;
const COMPACT_STAGE_SET = new Set<RuntimePerformanceStage>(COMPACT_RUNTIME_STAGES);
const COMPACT_COUNTER_SET = new Set<string>(COMPACT_RUNTIME_COUNTERS);

const now = () => globalThis.performance?.now?.() ?? Date.now();

class TimingSeries {
  private readonly values: Float64Array;
  private writeIndex = 0;
  private retainedSamples = 0;
  private samples = 0;
  private totalMs = 0;
  private maxMs = 0;
  private lastMs = 0;
  private over16_7Ms = 0;
  private over33Ms = 0;
  private over50Ms = 0;

  constructor(private readonly capacity: number) {
    this.values = new Float64Array(capacity);
  }

  record(durationMs: number) {
    if (!Number.isFinite(durationMs) || durationMs < 0) return;
    this.values[this.writeIndex] = durationMs;
    this.writeIndex = (this.writeIndex + 1) % this.capacity;
    this.retainedSamples = Math.min(this.capacity, this.retainedSamples + 1);
    this.samples++;
    this.totalMs += durationMs;
    this.maxMs = Math.max(this.maxMs, durationMs);
    this.lastMs = durationMs;
    if (durationMs > 16.7) this.over16_7Ms++;
    if (durationMs > 33) this.over33Ms++;
    if (durationMs > 50) this.over50Ms++;
  }

  reset() {
    this.writeIndex = 0;
    this.retainedSamples = 0;
    this.samples = 0;
    this.totalMs = 0;
    this.maxMs = 0;
    this.lastMs = 0;
    this.over16_7Ms = 0;
    this.over33Ms = 0;
    this.over50Ms = 0;
  }

  snapshot(): RuntimeTimingSnapshot {
    const sorted = Array.from(this.values.subarray(0, this.retainedSamples)).sort((left, right) => left - right);
    const percentile = (quantile: number) => {
      if (sorted.length === 0) return 0;
      const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil(sorted.length * quantile) - 1));
      return sorted[index];
    };
    return {
      samples: this.samples,
      retainedSamples: this.retainedSamples,
      lastMs: this.lastMs,
      meanMs: this.samples > 0 ? this.totalMs / this.samples : 0,
      maxMs: this.maxMs,
      p50Ms: percentile(0.5),
      p95Ms: percentile(0.95),
      p99Ms: percentile(0.99),
      p999Ms: percentile(0.999),
      over16_7Ms: this.over16_7Ms,
      over33Ms: this.over33Ms,
      over50Ms: this.over50Ms,
    };
  }
}

class RuntimePerformanceMonitor {
  private enabled = false;
  private startedAt = now();
  private readonly counters: Record<string, number> = {};
  private readonly timings = Object.fromEntries(
    RUNTIME_PERFORMANCE_STAGES.map((stage) => [stage, new TimingSeries(RING_CAPACITY)]),
  ) as Record<RuntimePerformanceStage, TimingSeries>;
  private readonly compactTimings = Object.fromEntries(
    COMPACT_RUNTIME_STAGES.map((stage) => [stage, new TimingSeries(COMPACT_RING_CAPACITY)]),
  ) as Record<CompactRuntimeStage, TimingSeries>;
  private readonly compactCounters = emptyCompactCounters();
  private compactSlowestBotDecision: BotDecisionBreakdown | undefined;
  private compactSlowestBotDecisionMs = 0;
  private longTaskObserver?: PerformanceObserver;
  private turnStageMs: Partial<Record<RuntimePerformanceStage, number>> = {};
  private turnCounters: Record<string, number> = {};
  private turnBotDecisionBreakdown: BotDecisionBreakdown | undefined;
  private lastTurnBreakdown: LastTurnBreakdown = emptyLastTurnBreakdown();
  private frameSampling = false;
  private frameStageMs: Partial<Record<RuntimePerformanceStage, number>> = {};
  private frameCounters: Record<string, number> = {};
  private frameBotDecisionBreakdown: BotDecisionBreakdown | undefined;
  private frameBotDecisionBestMs = 0;
  private slowestComputeGameTurnMs = 0;
  private lastFrameBreakdown: LastFrameBreakdown = emptyLastFrameBreakdown();
  private simulationCheckpointListener?: SimulationCheckpointListener;

  constructor() {
    this.enabled = this.readInitialEnabled();
    this.updateLongTaskObserver();
    this.installGlobalControl();
  }

  isEnabled() {
    return this.enabled;
  }

  listenForSimulationCheckpoints(listener: SimulationCheckpointListener): () => void {
    this.simulationCheckpointListener = listener;
    return () => {
      if (this.simulationCheckpointListener === listener) this.simulationCheckpointListener = undefined;
    };
  }

  checkpointSimulation(stage: SimulationUpdateStage | undefined, gameTick: number): void {
    this.simulationCheckpointListener?.(stage, gameTick);
  }

  begin(_stage: RuntimePerformanceStage): number {
    try {
      return now();
    } catch {
      return DISABLED_START;
    }
  }

  end(stage: RuntimePerformanceStage, startedAt: number) {
    if (startedAt === DISABLED_START) return;
    try {
      this.record(stage, now() - startedAt);
    } catch {
      // Sampling failures must not become simulation or rendering failures.
    }
  }

  record(stage: RuntimePerformanceStage, durationMs: number) {
    if (!Number.isFinite(durationMs) || durationMs < 0) return;
    try {
      this.turnStageMs[stage] = (this.turnStageMs[stage] ?? 0) + durationMs;
      if (this.frameSampling) this.frameStageMs[stage] = (this.frameStageMs[stage] ?? 0) + durationMs;
      if (this.enabled) this.timings[stage].record(durationMs);
      if (COMPACT_STAGE_SET.has(stage)) this.compactTimings[stage as CompactRuntimeStage].record(durationMs);
    } catch {
      // This collector is also called inside game.update and bot API methods.
    }
  }

  increment(counter: string, amount = 1) {
    try {
      this.turnCounters[counter] = (this.turnCounters[counter] ?? 0) + amount;
      if (this.frameSampling) this.frameCounters[counter] = (this.frameCounters[counter] ?? 0) + amount;
      if (this.enabled) this.counters[counter] = (this.counters[counter] ?? 0) + amount;
      if (COMPACT_COUNTER_SET.has(counter)) {
        const compactCounter = counter as CompactRuntimeCounter;
        this.compactCounters[compactCounter] = (this.compactCounters[compactCounter] ?? 0) + amount;
      }
    } catch {
      // Counters are diagnostic state and cannot prevent the caller's work.
    }
  }

  snapshotTurnCounters(): Record<string, number> {
    return { ...this.turnCounters };
  }

  recordBotDecisionBreakdown(breakdown: BotDecisionBreakdown): void {
    this.turnBotDecisionBreakdown = copyBotDecisionBreakdown(breakdown);
    const decisionMs = botDecisionBreakdownCostMs(breakdown, this.turnStageMs.botDecision ?? 0);
    if (!this.compactSlowestBotDecision || decisionMs >= this.compactSlowestBotDecisionMs) {
      this.compactSlowestBotDecision = copyBotDecisionBreakdown(breakdown);
      this.compactSlowestBotDecisionMs = decisionMs;
    }
    if (!this.frameSampling) return;
    const currentMs = this.turnStageMs.botDecision ?? 0;
    if (!this.frameBotDecisionBreakdown || currentMs >= this.frameBotDecisionBestMs) {
      this.frameBotDecisionBreakdown = copyBotDecisionBreakdown(breakdown);
      this.frameBotDecisionBestMs = currentMs;
    }
  }

  beginTurnSample(): void {
    this.turnStageMs = {};
    this.turnCounters = {};
    this.turnBotDecisionBreakdown = undefined;
  }

  finishTurnSample(options?: { compute?: boolean }): LastTurnBreakdown {
    this.lastTurnBreakdown = snapshotSample(this.turnStageMs, this.turnCounters, this.turnBotDecisionBreakdown);
    if (this.frameSampling && options?.compute) {
      this.slowestComputeGameTurnMs = Math.max(this.slowestComputeGameTurnMs, this.lastTurnBreakdown.gameTurnMs);
    }
    return this.lastTurnBreakdown;
  }

  beginFrameSample(): void {
    this.frameSampling = true;
    this.frameStageMs = {};
    this.frameCounters = {};
    this.frameBotDecisionBreakdown = undefined;
    this.frameBotDecisionBestMs = 0;
    this.slowestComputeGameTurnMs = 0;
  }

  finishFrameSample(): LastFrameBreakdown {
    this.lastFrameBreakdown = {
      ...snapshotSample(this.frameStageMs, this.frameCounters, this.frameBotDecisionBreakdown),
      gameTurnMs: this.slowestComputeGameTurnMs,
      frameMs: this.frameStageMs.frame ?? 0,
    };
    this.frameSampling = false;
    this.frameStageMs = {};
    this.frameCounters = {};
    this.frameBotDecisionBreakdown = undefined;
    this.frameBotDecisionBestMs = 0;
    this.slowestComputeGameTurnMs = 0;
    return this.lastFrameBreakdown;
  }

  getLastTurnBreakdown(): LastTurnBreakdown {
    return this.lastTurnBreakdown;
  }

  getLastFrameBreakdown(): LastFrameBreakdown {
    return this.lastFrameBreakdown;
  }

  consumeCompactWindow(): CompactRuntimeWindow {
    const window = this.snapshotCompactWindow();
    this.resetCompactWindow();
    return window;
  }

  resetCompactWindow(): void {
    for (const stage of COMPACT_RUNTIME_STAGES) this.compactTimings[stage].reset();
    const zeros = emptyCompactCounters();
    for (const counter of COMPACT_RUNTIME_COUNTERS) this.compactCounters[counter] = zeros[counter];
    this.compactSlowestBotDecision = undefined;
    this.compactSlowestBotDecisionMs = 0;
  }

  snapshotCompactWindow(): CompactRuntimeWindow {
    return {
      stages: Object.fromEntries(
        COMPACT_RUNTIME_STAGES.map((stage) => {
          const snapshot = this.compactTimings[stage].snapshot();
          return [
            stage,
            {
              samples: snapshot.samples,
              p50Ms: snapshot.p50Ms,
              p95Ms: snapshot.p95Ms,
              p99Ms: snapshot.p99Ms,
              maxMs: snapshot.maxMs,
            },
          ];
        }),
      ) as Record<CompactRuntimeStage, CompactTimingSnapshot>,
      counters: { ...this.compactCounters },
      ...(this.compactSlowestBotDecision ? { slowestBotDecision: copyBotDecisionBreakdown(this.compactSlowestBotDecision) } : {}),
    };
  }

  setEnabled(enabled: boolean, persist = true) {
    if (this.enabled === enabled) return;
    this.enabled = enabled;
    if (persist && typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(STORAGE_KEY, enabled ? '1' : '0');
      } catch {
        // Storage can be unavailable in privacy mode. Monitoring remains enabled for this page.
      }
    }
    this.reset();
    this.updateLongTaskObserver();
  }

  reset() {
    this.startedAt = now();
    for (const stage of RUNTIME_PERFORMANCE_STAGES) this.timings[stage].reset();
    for (const counter of Object.keys(this.counters)) delete this.counters[counter];
    this.turnStageMs = {};
    this.turnCounters = {};
    this.turnBotDecisionBreakdown = undefined;
    this.lastTurnBreakdown = emptyLastTurnBreakdown();
    this.lastFrameBreakdown = emptyLastFrameBreakdown();
    this.frameSampling = false;
    this.frameStageMs = {};
    this.frameCounters = {};
    this.frameBotDecisionBreakdown = undefined;
    this.frameBotDecisionBestMs = 0;
    this.slowestComputeGameTurnMs = 0;
    this.resetCompactWindow();
  }

  snapshot(): RuntimePerformanceSnapshot {
    const memory = (
      globalThis.performance as Performance & {
        memory?: {
          usedJSHeapSize: number;
          totalJSHeapSize: number;
          jsHeapSizeLimit: number;
        };
      }
    )?.memory;
    return {
      schemaVersion: 1,
      enabled: this.enabled,
      elapsedMs: now() - this.startedAt,
      ringCapacity: RING_CAPACITY,
      counters: { ...this.counters },
      heap: memory
        ? {
            usedJsHeapSize: memory.usedJSHeapSize,
            totalJsHeapSize: memory.totalJSHeapSize,
            jsHeapSizeLimit: memory.jsHeapSizeLimit,
          }
        : null,
      stages: Object.fromEntries(
        RUNTIME_PERFORMANCE_STAGES.map((stage) => [stage, this.timings[stage].snapshot()]),
      ) as Record<RuntimePerformanceStage, RuntimeTimingSnapshot>,
    };
  }

  private readInitialEnabled(): boolean {
    if (typeof window === 'undefined') return false;
    try {
      const queryValue = new URL(window.location.href).searchParams.get('runtimePerf');
      if (queryValue === '1') return true;
      if (queryValue === '0') return false;
      return window.localStorage.getItem(STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  }

  private updateLongTaskObserver() {
    this.longTaskObserver?.disconnect();
    this.longTaskObserver = undefined;
    if (!this.enabled || typeof window === 'undefined' || typeof PerformanceObserver === 'undefined') return;
    if (!PerformanceObserver.supportedEntryTypes?.includes('longtask')) return;
    this.longTaskObserver = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) this.record('longTask', entry.duration);
    });
    this.longTaskObserver.observe({ entryTypes: ['longtask'] });
  }

  private installGlobalControl() {
    if (typeof window === 'undefined') return;
    const control: RuntimePerformanceControl = {
      schemaVersion: 1,
      isEnabled: () => this.isEnabled(),
      setEnabled: (enabled, persist) => this.setEnabled(enabled, persist),
      reset: () => this.reset(),
      snapshot: () => this.snapshot(),
    };
    (window as RuntimePerformanceWindow).__ra2webRuntimePerformance = control;
  }
}

export const runtimePerformanceMonitor = new RuntimePerformanceMonitor();
