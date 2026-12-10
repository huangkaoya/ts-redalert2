/**
 * Game-session main-thread hang / jank reporter.
 *
 * Manual checks (do not treat backgrounding as a hang):
 * - Foreground: `__ra2webHangMainThread(12000)` during a match → one `main_thread_hang`; after it returns → `main_thread_hang_recovered`.
 * - iOS Safari: background the tab for 20s and return → zero hang reports.
 * - Cover with Control Center / an incoming call and return → zero hang reports.
 * - If Worker creation is blocked: hang reports stay silent; jank sampling still runs.
 * - Single-player game menu / replay pause: hang detection is suspended.
 * - Every 30s a compact window is settled; healthy `runtime_perf_heartbeat`s
 *   go to the incident store at most every 2 minutes, unhealthy windows immediately.
 *   Heartbeats never go to Sentry.
 */
import { getProtocolSessionIds } from '../network/ProtocolDiagnostics';
import type { BattleInputSnapshot, ClientIncidentReporter } from './ClientIncidentReporter';
import { BattleInputMonitor } from './BattleInputMonitor';
import { setRuntimeBattleSnapshotProvider } from './RuntimeErrorSnapshot';
import {
  runtimePerformanceMonitor,
  type CompactRuntimeWindow,
  type LastFrameBreakdown,
  type LastTurnBreakdown,
  type SimulationUpdateStage,
} from './RuntimePerformanceMonitor';
import {
  shouldEvaluateJank,
  type MainThreadJankIncident,
  type RuntimePerfHeartbeatIncident,
  type RuntimePerfHeartbeatReason,
  type RuntimePerfHeartbeatWorstFrame,
  type WatchdogBeatPayload,
  type WatchdogFrameStage,
  type WatchdogSessionContext,
  type WatchdogSuspendReason,
  type WatchdogTurnKind,
  type WatchdogWorkerInbound,
  type WatchdogWorkerOutbound,
} from './MainThreadWatchdogTypes';
import watchdogWorkerUrl from './mainThreadWatchdog.worker.ts?worker&url';

export type {
  WatchdogScreen,
  WatchdogSessionContext,
  WatchdogSessionKind,
  WatchdogSuspendReason,
  WatchdogTurnKind,
} from './MainThreadWatchdogTypes';
export {
  countWatchdogBotMix,
  countWatchdogPlayers,
  resolveWatchdogSessionKind,
  shouldEvaluateJank,
  shouldSendRuntimePerfHeartbeatToSentry,
} from './MainThreadWatchdogTypes';

export const HANG_THRESHOLD_MS = 8000;
export const JANK_SINGLE_MS = 200;
export const JANK_STREAK_MS = 80;
export const JANK_STREAK_COUNT = 3;
export const JANK_COOLDOWN_MS = 60_000;
export const JANK_MAX_PER_SESSION = 3;
export const HEARTBEAT_INTERVAL_MS = 30_000;
export const HEARTBEAT_HEALTHY_UPLOAD_INTERVAL_MS = 120_000;
const RECENT_TURN_LIMIT = 8;
const PAGE_HEARTBEAT_INTERVAL_MS = 1000;

export function isUnhealthyRuntimePerfWindow(stages: CompactRuntimeWindow['stages']): boolean {
  const frame = stages.frame;
  return frame.p95Ms >= JANK_STREAK_MS || frame.maxMs >= JANK_SINGLE_MS;
}

export function shouldUploadRuntimePerfHeartbeat(input: {
  unhealthy: boolean;
  hasUploaded: boolean;
  elapsedSinceLastUploadMs: number;
  healthyUploadIntervalMs?: number;
}): { upload: boolean; reason: RuntimePerfHeartbeatReason } {
  if (input.unhealthy) return { upload: true, reason: 'unhealthy' };
  const interval = input.healthyUploadIntervalMs ?? HEARTBEAT_HEALTHY_UPLOAD_INTERVAL_MS;
  if (!input.hasUploaded || input.elapsedSinceLastUploadMs >= interval) {
    return { upload: true, reason: 'healthy' };
  }
  return { upload: false, reason: 'healthy' };
}

export function evaluateJank(recentFrameMs: number[]): 'single' | 'streak' | undefined {
  const latest = recentFrameMs[recentFrameMs.length - 1];
  if (latest !== undefined && latest >= JANK_SINGLE_MS) return 'single';
  if (recentFrameMs.length >= JANK_STREAK_COUNT) {
    const streak = recentFrameMs.slice(-JANK_STREAK_COUNT);
    if (streak.every((duration) => duration >= JANK_STREAK_MS)) return 'streak';
  }
  return undefined;
}

type WatchdogWindow = Window & {
  __ra2webHangMainThread?: (durationMs?: number) => void;
  __ra2webClientIncidentReporter?: ClientIncidentReporter;
};

function watchdogPageUrl(rawUrl: string | undefined): string | undefined {
  if (!rawUrl) return undefined;
  try {
    const url = new URL(rawUrl);
    return url.origin + url.pathname;
  } catch {
    return undefined;
  }
}

export class MainThreadWatchdog {
  private worker: Worker | undefined;
  private sessionActive = false;
  private frozen = false;
  private pageHidden = false;
  private inFlightStage: WatchdogFrameStage | undefined;
  private inFlightSimulationStage: SimulationUpdateStage | undefined;
  private removeSimulationCheckpointListener?: () => void;
  private suspendReasons = new Set<WatchdogSuspendReason>();
  private jankReports = 0;
  private lastJankAt = Number.NEGATIVE_INFINITY;
  private recentFrameMs: number[] = [];
  private context: WatchdogSessionContext = { buildVersion: '' };
  private getTick: (() => number) | undefined;
  private getBattleInput?: () => BattleInputSnapshot | undefined;
  private battleInputMonitor?: BattleInputMonitor;
  private heartbeatTimer: ReturnType<typeof setInterval> | undefined;
  private pageHeartbeatTimer: ReturnType<typeof setInterval> | undefined;
  private lastHeartbeatAt = 0;
  private lastHeartbeatUploadedAt: number | undefined;
  private windowWorstFrame: RuntimePerfHeartbeatWorstFrame | undefined;

  startSession(
    context: WatchdogSessionContext,
    getTick?: () => number,
    getBattleInput?: () => BattleInputSnapshot | undefined,
  ): void {
    this.stopSession();
    this.sessionActive = true;
    this.suspendReasons.clear();
    this.jankReports = 0;
    this.lastJankAt = Number.NEGATIVE_INFINITY;
    this.recentFrameMs = [];
    this.frozen = false;
    this.pageHidden = false;
    const pageUrl = watchdogPageUrl(context.pageUrl ?? (typeof window !== 'undefined' ? window.location.href : undefined));
    this.context = { ...context, pageUrl };
    this.getTick = getTick;
    this.getBattleInput = getBattleInput;
    if (getBattleInput) this.battleInputMonitor = new BattleInputMonitor();
    this.removeSimulationCheckpointListener = runtimePerformanceMonitor.listenForSimulationCheckpoints(
      this.noteSimulationCheckpoint,
    );
    runtimePerformanceMonitor.resetCompactWindow();
    this.lastHeartbeatAt = Date.now();
    this.lastHeartbeatUploadedAt = undefined;
    this.windowWorstFrame = undefined;
    this.startHeartbeatTimer();
    this.ensureWorker();
    this.post({
      type: 'start',
      hangThresholdMs: HANG_THRESHOLD_MS,
      incidentUrl: this.context.incidentUrl,
      sessionIds: getProtocolSessionIds(),
      payload: this.payload(),
    });
    this.bindLifecycle();
    this.installHangHelper();
    if (this.canArm()) this.arm();
  }

  updateContext(context: Partial<WatchdogSessionContext>): void {
    this.context = { ...this.context, ...context };
    this.context.pageUrl = watchdogPageUrl(this.context.pageUrl);
    this.post({ type: 'updateContext', payload: this.payload() });
  }

  getDiagnosticSnapshot() {
    if (!this.sessionActive) return undefined;
    const battleInput = this.readBattleInput();
    return {
      gameId: this.context.gameId,
      mapName: this.context.mapName,
      officialMap: this.context.officialMap,
      screen: this.context.screen,
      sessionKind: this.context.sessionKind,
      gameTick: this.getTick?.(),
      inFlightStage: this.inFlightStage,
      inFlightSimulationStage: this.inFlightSimulationStage,
      memoryCompression: this.context.memoryCompression,
      compactPathfinding: this.context.compactPathfinding,
      ...(battleInput ? { battleInput } : {}),
    };
  }

  noteCheckpoint(stage: WatchdogFrameStage): void {
    if (!this.sessionActive) return;
    this.inFlightStage = stage;
    this.inFlightSimulationStage = undefined;
    if (!this.canArm() || !this.worker) return;
    try {
      this.post({ type: 'checkpoint', startedMs: Date.now(), stage, gameTick: this.getTick?.() });
    } catch {
      // Reading diagnostics must not interrupt gameplay.
    }
  }

  private readonly noteSimulationCheckpoint = (stage: SimulationUpdateStage | undefined, gameTick: number): void => {
    if (this.inFlightStage !== 'gameTurn') return;
    this.inFlightSimulationStage = stage;
    if (this.canArm() && this.worker) {
      this.post({
        type: 'checkpoint',
        stage: 'gameTurn',
        simulationStage: stage,
        startedMs: Date.now(),
        gameTick,
      });
    }
  };

  noteGameTurn(
    breakdown: LastTurnBreakdown,
    extras?: {
      requestedGameTurns?: number;
      scheduledGameTurns?: number;
      turnKind?: WatchdogTurnKind;
      currentNetworkTurn?: number;
    },
  ): void {
    this.noteSample({ ...breakdown, frameMs: breakdown.gameTurnMs }, extras);
  }

  noteFrame(
    breakdown: LastFrameBreakdown | undefined,
    extras?: {
      requestedGameTurns?: number;
      scheduledGameTurns?: number;
      turnKind?: WatchdogTurnKind;
      currentNetworkTurn?: number;
    },
  ): void {
    this.inFlightStage = undefined;
    this.inFlightSimulationStage = undefined;
    if (breakdown) this.rememberWorstFrame(breakdown, extras?.turnKind);
    this.noteSample(breakdown, extras);
  }

  suspend(reason: WatchdogSuspendReason): void {
    this.suspendReasons.add(reason);
    this.disarm();
  }

  resume(reason: WatchdogSuspendReason): void {
    this.suspendReasons.delete(reason);
    this.syncArmedState();
  }

  stopSession(): void {
    this.sessionActive = false;
    this.suspendReasons.clear();
    this.inFlightStage = undefined;
    this.inFlightSimulationStage = undefined;
    this.removeSimulationCheckpointListener?.();
    this.removeSimulationCheckpointListener = undefined;
    this.stopHeartbeatTimer();
    this.unbindLifecycle();
    this.post({ type: 'disarm' });
    this.worker?.terminate();
    this.worker = undefined;
    this.getTick = undefined;
    this.getBattleInput = undefined;
    this.battleInputMonitor = undefined;
    this.lastHeartbeatUploadedAt = undefined;
    this.windowWorstFrame = undefined;
  }

  private noteSample(
    breakdown: LastFrameBreakdown | undefined,
    extras?: {
      requestedGameTurns?: number;
      scheduledGameTurns?: number;
      turnKind?: WatchdogTurnKind;
      currentNetworkTurn?: number;
    },
  ): void {
    if (!this.sessionActive) return;
    if (breakdown && shouldEvaluateJank(extras?.turnKind)) {
      this.recentFrameMs.push(breakdown.frameMs);
      if (this.recentFrameMs.length > RECENT_TURN_LIMIT) this.recentFrameMs.shift();
    }
    if (this.canArm() && this.worker) {
      this.post({
        type: 'beat',
        lastBeatMs: Date.now(),
        payload: {
          ...this.payload(),
          gameTick: this.getTick?.(),
          ...(breakdown && {
            gameTurnMs: breakdown.gameTurnMs,
            frameMs: breakdown.frameMs,
            dominantStage: breakdown.dominantStage,
            stageMs: breakdown.stageMs,
            counters: breakdown.counters,
          }),
          ...(extras?.turnKind ? { turnKind: extras.turnKind } : {}),
          ...(extras?.currentNetworkTurn !== undefined ? { currentNetworkTurn: extras.currentNetworkTurn } : {}),
        },
      });
    }
    if (breakdown) this.maybeReportJank(breakdown, extras);
  }

  private maybeReportJank(
    breakdown: LastFrameBreakdown,
    extras?: {
      requestedGameTurns?: number;
      scheduledGameTurns?: number;
      turnKind?: WatchdogTurnKind;
      currentNetworkTurn?: number;
    },
  ): void {
    if (!this.canArm() || !shouldEvaluateJank(extras?.turnKind)) return;
    const reason = evaluateJank(this.recentFrameMs);
    if (!reason) return;
    const now = Date.now();
    if (this.jankReports >= JANK_MAX_PER_SESSION || now - this.lastJankAt < JANK_COOLDOWN_MS) return;
    this.jankReports += 1;
    this.lastJankAt = now;
    const incident: MainThreadJankIncident = {
      reason,
      gameTurnMs: breakdown.gameTurnMs,
      frameMs: breakdown.frameMs,
      recentGameTurnMs: [...this.recentFrameMs],
      dominantStage: breakdown.dominantStage,
      stageMs: { ...breakdown.stageMs },
      counters: { ...breakdown.counters },
      turnKind: 'compute',
      ...(this.context.gameId ? { gameId: this.context.gameId } : {}),
      ...(this.getTick ? { gameTick: this.getTick() } : {}),
      ...(extras?.requestedGameTurns !== undefined ? { requestedGameTurns: extras.requestedGameTurns } : {}),
      ...(extras?.scheduledGameTurns !== undefined ? { scheduledGameTurns: extras.scheduledGameTurns } : {}),
      ...(this.context.mapName ? { mapName: this.context.mapName } : {}),
      ...(this.context.officialMap !== undefined ? { officialMap: this.context.officialMap } : {}),
      ...(this.context.screen ? { screen: this.context.screen } : {}),
      ...(this.context.sessionKind ? { sessionKind: this.context.sessionKind } : {}),
      ...(this.context.tournament !== undefined ? { tournament: this.context.tournament } : {}),
      ...(this.context.humanPlayers !== undefined ? { humanPlayers: this.context.humanPlayers } : {}),
      ...(this.context.botPlayers !== undefined ? { botPlayers: this.context.botPlayers } : {}),
      ...(this.context.botMix ? { botMix: this.context.botMix } : {}),
      ...(breakdown.botDecisionBreakdown ? { botDecisionBreakdown: breakdown.botDecisionBreakdown } : {}),
      ...(extras?.currentNetworkTurn !== undefined ? { currentNetworkTurn: extras.currentNetworkTurn } : {}),
    };
    this.getReporter()?.reportMainThreadJank?.(incident);
  }

  private startHeartbeatTimer(): void {
    this.stopHeartbeatTimer();
    if (typeof setInterval === 'undefined') return;
    const timer = setInterval(() => this.onHeartbeatTick(), HEARTBEAT_INTERVAL_MS) as ReturnType<typeof setInterval> & {
      unref?: () => void;
    };
    timer.unref?.();
    this.heartbeatTimer = timer;
    this.pageHeartbeatTimer = setInterval(() => {
      this.checkBattleInput();
      if (this.canArm()) this.post({ type: 'pageHeartbeat' });
    }, PAGE_HEARTBEAT_INTERVAL_MS);
  }

  private stopHeartbeatTimer(): void {
    if (this.heartbeatTimer === undefined) return;
    clearInterval(this.heartbeatTimer);
    this.heartbeatTimer = undefined;
    clearInterval(this.pageHeartbeatTimer);
    this.pageHeartbeatTimer = undefined;
  }

  private rememberWorstFrame(breakdown: LastFrameBreakdown, turnKind?: WatchdogTurnKind): void {
    if (!this.sessionActive || !shouldEvaluateJank(turnKind)) return;
    if (this.windowWorstFrame && breakdown.frameMs <= this.windowWorstFrame.frameMs) return;
    this.windowWorstFrame = {
      frameMs: breakdown.frameMs,
      dominantStage: breakdown.dominantStage,
      stageMs: { ...breakdown.stageMs },
      ...(this.getTick ? { gameTick: this.getTick() } : {}),
    };
  }

  private takeWindowWorstFrame(): RuntimePerfHeartbeatWorstFrame | undefined {
    const worst = this.windowWorstFrame;
    this.windowWorstFrame = undefined;
    return worst;
  }

  private onHeartbeatTick(): void {
    if (!this.sessionActive) return;
    const now = Date.now();
    const windowMs = now - this.lastHeartbeatAt;
    this.lastHeartbeatAt = now;
    const armed = this.canArm();
    const battleInput = this.isBattleInForeground() ? this.readBattleInput() : undefined;
    if (!armed && !battleInput?.blockers.includes('pause')) {
      runtimePerformanceMonitor.resetCompactWindow();
      this.windowWorstFrame = undefined;
      return;
    }
    const compact = runtimePerformanceMonitor.consumeCompactWindow();
    const worstFrame = this.takeWindowWorstFrame();
    const decision = shouldUploadRuntimePerfHeartbeat({
      unhealthy: armed && isUnhealthyRuntimePerfWindow(compact.stages),
      hasUploaded: this.lastHeartbeatUploadedAt !== undefined,
      elapsedSinceLastUploadMs:
        this.lastHeartbeatUploadedAt === undefined ? 0 : now - this.lastHeartbeatUploadedAt,
    });
    if (!decision.upload) return;
    this.lastHeartbeatUploadedAt = now;
    const gameTick = this.getTick?.();
    const mapName = battleInput && this.context.officialMap === false ? 'custom-map' : this.context.mapName;
    const incident: RuntimePerfHeartbeatIncident = {
      windowMs,
      samples: compact.stages.frame.samples,
      reason: decision.reason,
      stages: compact.stages,
      counters: compact.counters,
      buildVersion: this.context.buildVersion,
      ...(this.context.memoryCompression !== undefined ? { memoryCompression: this.context.memoryCompression } : {}),
      ...(this.context.compactPathfinding !== undefined ? { compactPathfinding: this.context.compactPathfinding } : {}),
      ...(this.context.gameId ? { gameId: this.context.gameId } : {}),
      ...(gameTick !== undefined ? { gameTick } : {}),
      ...(mapName ? { mapName } : {}),
      ...(this.context.officialMap !== undefined ? { officialMap: this.context.officialMap } : {}),
      ...(this.context.screen ? { screen: this.context.screen } : {}),
      ...(this.context.sessionKind ? { sessionKind: this.context.sessionKind } : {}),
      ...(this.context.tournament !== undefined ? { tournament: this.context.tournament } : {}),
      ...(this.context.humanPlayers !== undefined ? { humanPlayers: this.context.humanPlayers } : {}),
      ...(this.context.botPlayers !== undefined ? { botPlayers: this.context.botPlayers } : {}),
      ...(this.context.botMix ? { botMix: this.context.botMix } : {}),
      ...(compact.slowestBotDecision ? { slowestBotDecision: compact.slowestBotDecision } : {}),
      ...(worstFrame ? { worstFrame } : {}),
      ...(battleInput ? { battleInput } : {}),
    };
    this.getReporter()?.reportRuntimePerfHeartbeat?.(incident);
  }

  private readBattleInput(): BattleInputSnapshot | undefined {
    try { return this.getBattleInput?.(); }
    catch { return undefined; }
  }

  private checkBattleInput(): void {
    const report = this.getReporter()?.reportBattleInputIncident;
    if (!this.battleInputMonitor || !report) return;
    const snapshot = this.isBattleInForeground() ? this.readBattleInput() : undefined;
    const signal = this.battleInputMonitor.observe(snapshot, Date.now());
    if (!snapshot || !signal) return;
    const { gameId, mapName, officialMap, sessionKind } = this.context;
    const gameTick = snapshot.observedAtTick;
    if (!gameId || !mapName || gameTick === undefined ||
      (sessionKind !== 'campaign' && sessionKind !== 'skirmish')) return;
    try {
      report({ ...snapshot, gameId, mapName: officialMap ? mapName : 'custom-map', sessionKind, gameTick, signal });
    } catch { /* Diagnostics cannot interrupt gameplay. */ }
  }

  private isBattleInForeground(): boolean {
    return this.sessionActive && !this.frozen && !this.pageHidden &&
      typeof document !== 'undefined' && document.visibilityState === 'visible';
  }

  private canArm(): boolean {
    return this.suspendReasons.size === 0 && this.isBattleInForeground();
  }

  private arm(): void {
    this.post({ type: 'arm' });
    this.post({ type: 'beat', lastBeatMs: Date.now(), payload: this.payload() });
  }

  private disarm(): void {
    this.post({ type: 'disarm' });
  }

  private syncArmedState(): void {
    if (this.canArm()) this.arm();
    else this.disarm();
  }

  private payload(): WatchdogBeatPayload {
    return {
      buildVersion: this.context.buildVersion,
      ...(this.context.memoryCompression !== undefined ? { memoryCompression: this.context.memoryCompression } : {}),
      ...(this.context.compactPathfinding !== undefined ? { compactPathfinding: this.context.compactPathfinding } : {}),
      gameId: this.context.gameId,
      mapName: this.context.mapName,
      officialMap: this.context.officialMap,
      screen: this.context.screen,
      sessionKind: this.context.sessionKind,
      tournament: this.context.tournament,
      humanPlayers: this.context.humanPlayers,
      botPlayers: this.context.botPlayers,
      botMix: this.context.botMix,
      playerName: this.context.playerName,
      pageUrl: this.context.pageUrl,
    };
  }

  private ensureWorker(): void {
    if (this.worker || typeof Worker === 'undefined') return;
    try {
      const worker = new Worker(watchdogWorkerUrl, { type: 'module', name: 'ra2web-main-thread-watchdog' });
      this.worker = worker;
      worker.addEventListener('message', (event: MessageEvent<WatchdogWorkerOutbound>) => {
        if (this.worker !== worker) return;
        if (event.data?.type === 'hangUploadFailed') this.getReporter()?.reportMainThreadHang?.(event.data.incident);
        if (event.data?.type === 'hangRecovered') this.getReporter()?.reportMainThreadHangRecovered?.(event.data.incident);
      });
      worker.addEventListener('error', () => {
        if (this.worker !== worker) return;
        worker.terminate();
        this.worker = undefined;
      });
    } catch {
      this.worker = undefined;
    }
  }

  private post(message: WatchdogWorkerInbound): void {
    try {
      this.worker?.postMessage(message);
    } catch {
      // Worker may have been terminated by the browser.
    }
  }

  private bindLifecycle(): void {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    document.addEventListener('freeze', this.onFreeze);
    document.addEventListener('resume', this.onResume);
    window.addEventListener('pagehide', this.onPageHide);
    window.addEventListener('pageshow', this.onPageShow);
  }

  private unbindLifecycle(): void {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    document.removeEventListener('freeze', this.onFreeze);
    document.removeEventListener('resume', this.onResume);
    window.removeEventListener('pagehide', this.onPageHide);
    window.removeEventListener('pageshow', this.onPageShow);
  }

  private readonly onVisibilityChange = (): void => {
    this.syncArmedState();
  };

  private readonly onFreeze = (): void => {
    this.frozen = true;
    this.disarm();
  };

  private readonly onResume = (): void => {
    this.frozen = false;
    this.syncArmedState();
  };

  private readonly onPageHide = (): void => {
    this.pageHidden = true;
    this.disarm();
  };

  private readonly onPageShow = (): void => {
    this.pageHidden = false;
    this.syncArmedState();
  };

  private installHangHelper(): void {
    if (typeof window === 'undefined') return;
    (window as WatchdogWindow).__ra2webHangMainThread = (durationMs = 12_000) => {
      const until = performance.now() + durationMs;
      while (performance.now() < until) {
        // Intentional foreground stall for hang-report verification.
      }
    };
  }

  private getReporter(): WatchdogWindow['__ra2webClientIncidentReporter'] {
    if (typeof window === 'undefined') return undefined;
    return (window as WatchdogWindow).__ra2webClientIncidentReporter;
  }
}

export const mainThreadWatchdog = new MainThreadWatchdog();
setRuntimeBattleSnapshotProvider(() => mainThreadWatchdog.getDiagnosticSnapshot());
