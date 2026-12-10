import { IrcConnection } from '../network/IrcConnection';
import { mainThreadWatchdog, type WatchdogSessionContext, type WatchdogTurnKind } from '../util/MainThreadWatchdog';
import { runtimePerformanceMonitor, type LastFrameBreakdown, type LastTurnBreakdown } from '../util/RuntimePerformanceMonitor';
import type { BattleInputSnapshot } from '../util/ClientIncidentReporter';

export interface GameAnimationRenderer {
  flush(): void;
  getStats(): {
    begin(): void;
    end(): void;
  } | undefined;
  render(): void;
  update(timestamp: number, gameFrameDelta: number): void;
}

export interface GameAnimationSound {
  audioSystem: {
    setMuted(muted: boolean): void;
  };
}

export interface GameTurnManager {
  doGameTurn(timestamp: number): boolean | void;
  getTurnMillis(): number;
  setErrorState(): void;
  setPassiveMode?(passive: boolean | undefined): void;
  getSyncSnapshot?(): { currentNetworkTurn: number };
  noteComputeTurn?(breakdown: LastTurnBreakdown): void;
}

export interface GameAnimationLocalPlayer {
  isObserver: boolean;
}

export interface GameAnimationLoopOptions {
  onAfterTurn?: () => void;
  onError?: (error: unknown, duringRender?: boolean) => void;
  simulationPaused?: () => boolean;
  skipBudgetMillis?: number;
  skipFrames?: boolean;
  watchdog?: {
    context: WatchdogSessionContext;
    getTick?: () => number;
    getBattleInput?: () => BattleInputSnapshot | undefined;
  };
}

export class GameAnimationLoop {
  backgroundIntervalId: ReturnType<typeof setInterval> | undefined;
  doBackgroundFrame: (timestamp: number) => void;
  doFrame: (timestamp: number) => void;
  handleVisibilityChange: () => void;
  isStarted: boolean;
  lastGameFrame: number | undefined;
  lastGameTurnMillis: number | undefined;
  lastPerformanceFrameTimestamp: number | undefined;
  lastRequestedGameTurns: number;
  lastScheduledGameTurns: number;
  lastFrameTurnKind: WatchdogTurnKind | undefined;
  paused: boolean | undefined;
  rafId: number | undefined;
  rendererErrorState: boolean;
  startTime: number | undefined;
  turnMgrIsWaiting: boolean | undefined;

  constructor(
    readonly localPlayer: GameAnimationLocalPlayer | undefined,
    readonly renderer: GameAnimationRenderer,
    readonly sound: GameAnimationSound,
    readonly gameTurnMgr: GameTurnManager,
    readonly options: GameAnimationLoopOptions = {},
  ) {
    this.isStarted = false;
    this.rendererErrorState = false;
    this.lastRequestedGameTurns = 0;
    this.lastScheduledGameTurns = 0;
    this.lastFrameTurnKind = undefined;
    this.doBackgroundFrame = (timestamp) => {
      if (this.isStarted && this.paused) {
        let frames = this.updateDeltaGameFrames(timestamp);
        if (this.turnMgrIsWaiting) frames = 1;
        while (frames > 0 && !this.options.simulationPaused?.()) {
          this.turnMgrIsWaiting = this.tickGame(timestamp) === false;
          frames--;
        }
      }
    };
    this.doFrame = (timestamp) => {
      if (this.isStarted && !this.paused) {
        const watch = !!this.options.watchdog;
        if (watch) mainThreadWatchdog.noteCheckpoint('frameSetup');
        this.lastFrameTurnKind = undefined;
        let frameStartedAt: number | undefined;
        try {
          runtimePerformanceMonitor.beginFrameSample();
          if (this.lastPerformanceFrameTimestamp !== undefined) runtimePerformanceMonitor.record('frameGap', timestamp - this.lastPerformanceFrameTimestamp);
          frameStartedAt = runtimePerformanceMonitor.begin('frame');
        } catch {
          // Performance collection is independent of rendering and simulation.
        }
        this.lastPerformanceFrameTimestamp = timestamp;
        let frames = this.updateDeltaGameFrames(timestamp);
        this.lastRequestedGameTurns = frames;
        if (this.options.simulationPaused?.()) frames = 0;
        else if (this.turnMgrIsWaiting || (!this.options.skipFrames && frames > 1)) frames = 1;
        this.lastScheduledGameTurns = frames;
        try {
          runtimePerformanceMonitor.increment('requestedGameTurns', this.lastRequestedGameTurns);
          runtimePerformanceMonitor.increment('scheduledGameTurns', frames);
        } catch {
          // Counter collection must not prevent a frame from running.
        }
        const stats = this.renderer.getStats();
        if (stats) stats.begin();
        if (this.options.skipBudgetMillis) {
          let budget = this.options.skipBudgetMillis;
          while (frames > 0 && !this.options.simulationPaused?.()) {
            const gameTurnStartedAt = performance.now();
            this.turnMgrIsWaiting = this.tickGame(timestamp) === false;
            frames--;
            budget = Math.max(0, budget - (performance.now() - gameTurnStartedAt));
            if (budget <= 0) break;
          }
        } else
          while (frames > 0 && !this.options.simulationPaused?.()) {
            this.turnMgrIsWaiting = this.tickGame(timestamp) === false;
            frames--;
          }
        const turnMillis = this.gameTurnMgr.getTurnMillis();
        const gameFrameDelta = this.options.simulationPaused?.() ? 0 :
          Math.max(0, (timestamp - (this.startTime! + this.lastGameFrame! * turnMillis)) / turnMillis);
        if (watch) mainThreadWatchdog.noteCheckpoint('rendererUpdate');
        let rendererUpdateStartedAt: number | undefined;
        try { rendererUpdateStartedAt = runtimePerformanceMonitor.begin('rendererUpdate'); } catch { /* Diagnostic only. */ }
        this.updateRenderer(timestamp, gameFrameDelta);
        let rendererRenderStartedAt: number | undefined;
        try {
          if (rendererUpdateStartedAt !== undefined) runtimePerformanceMonitor.end('rendererUpdate', rendererUpdateStartedAt);
          rendererRenderStartedAt = runtimePerformanceMonitor.begin('rendererRender');
        } catch { /* Diagnostic only. */ }
        if (watch) mainThreadWatchdog.noteCheckpoint('rendererRender');
        if (!this.render()) {
          this.stop();
          return;
        }
        if (watch) mainThreadWatchdog.noteCheckpoint('frameFinalize');
        let frameBreakdown: LastFrameBreakdown | undefined;
        try {
          if (rendererRenderStartedAt !== undefined) runtimePerformanceMonitor.end('rendererRender', rendererRenderStartedAt);
          if (frameStartedAt !== undefined) runtimePerformanceMonitor.end('frame', frameStartedAt);
          frameBreakdown = runtimePerformanceMonitor.finishFrameSample();
        } catch { /* Diagnostic only. */ }
        if (stats) stats.end();
        if (watch) {
          let currentNetworkTurn: number | undefined;
          try { currentNetworkTurn = this.gameTurnMgr.getSyncSnapshot?.()?.currentNetworkTurn; }
          catch { /* A missing network sample must not prevent the frame heartbeat. */ }
          try {
            mainThreadWatchdog.noteFrame(frameBreakdown, {
              requestedGameTurns: this.lastRequestedGameTurns,
              scheduledGameTurns: this.lastScheduledGameTurns,
              turnKind: this.lastFrameTurnKind,
              currentNetworkTurn,
            });
          } catch { /* Diagnostic only. */ }
        }
        this.rafId = requestAnimationFrame(this.doFrame);
      }
    };
    this.handleVisibilityChange = () => {
      const hidden = document.hidden;
      if (this.paused !== hidden) {
        if (this.localPlayer && !this.localPlayer.isObserver && this.paused) this.doBackgroundFrame(performance.now());
        this.paused = hidden;
        if (!this.paused) {
          this.startTime = undefined;
          this.lastGameFrame = 0;
          this.lastPerformanceFrameTimestamp = undefined;
        }
        if (this.localPlayer && !this.localPlayer.isObserver)
          try {
            this.gameTurnMgr.setPassiveMode?.(this.paused);
          } catch (error) {
            if (!(error instanceof IrcConnection.SocketError)) throw error;
          }
        if (this.paused) {
          if (this.rafId) {
            cancelAnimationFrame(this.rafId);
            this.rafId = undefined;
          }
          this.backgroundIntervalId = setInterval(() => this.doBackgroundFrame(performance.now()), 1000);
        } else {
          if (this.backgroundIntervalId) {
            clearInterval(this.backgroundIntervalId);
            this.backgroundIntervalId = undefined;
          }
          this.rafId = requestAnimationFrame(this.doFrame);
        }
        this.sound.audioSystem.setMuted(this.paused);
      }
    };
  }

  start(): void {
    if (!this.isStarted) {
      this.isStarted = true;
      this.paused = false;
      this.lastPerformanceFrameTimestamp = undefined;
      this.startTime = undefined;
      this.lastGameFrame = 0;
      if (this.options.watchdog) {
        try {
          mainThreadWatchdog.startSession(
            this.options.watchdog.context,
            this.options.watchdog.getTick,
            this.options.watchdog.getBattleInput,
          );
        } catch { /* Diagnostic only. */ }
      }
      if (document.hidden) this.handleVisibilityChange();
      else this.rafId = requestAnimationFrame(this.doFrame);
      document.addEventListener('visibilitychange', this.handleVisibilityChange);
    }
  }

  updateDeltaGameFrames(timestamp: number): number {
    const turnMillis = this.gameTurnMgr.getTurnMillis();
    const turnMillisChanged = turnMillis !== this.lastGameTurnMillis;
    this.lastGameTurnMillis = turnMillis;
    if (turnMillisChanged) {
      this.lastGameFrame = 0;
      this.startTime = timestamp;
    }
    let deltaFrames = 0;
    if (this.startTime) {
      const elapsed = timestamp - this.startTime;
      const frame = Math.round(elapsed / turnMillis);
      deltaFrames = frame - this.lastGameFrame!;
      this.lastGameFrame = frame;
    } else this.startTime = timestamp;
    return deltaFrames;
  }

  tickGame(timestamp: number): boolean | void {
    if (this.options.watchdog && !this.paused) mainThreadWatchdog.noteCheckpoint('gameTurn');
    let gameTurnStartedAt: number | undefined;
    try {
      runtimePerformanceMonitor.beginTurnSample();
      gameTurnStartedAt = runtimePerformanceMonitor.begin('gameTurn');
      runtimePerformanceMonitor.increment('gameTurnAttempts');
    } catch {
      // Only the actual game turn below participates in the game's error policy.
    }
    let result: boolean | void = undefined;
    let failed = false;
    try {
      if (!this.options.onError) {
        result = this.gameTurnMgr.doGameTurn(timestamp);
      } else {
        try {
          result = this.gameTurnMgr.doGameTurn(timestamp);
        } catch (error) {
          failed = true;
          this.gameTurnMgr.setErrorState();
          this.options.onError(error);
          result = undefined;
        }
      }
    } finally {
      const turnKind: WatchdogTurnKind = result === false ? 'wait' : 'compute';
      if (turnKind === 'compute') this.lastFrameTurnKind = 'compute';
      else if (this.lastFrameTurnKind !== 'compute') this.lastFrameTurnKind = 'wait';
      try {
        if (result === false) runtimePerformanceMonitor.increment('gameTurnWaits');
        if (gameTurnStartedAt !== undefined) runtimePerformanceMonitor.end('gameTurn', gameTurnStartedAt);
        const breakdown = runtimePerformanceMonitor.finishTurnSample({ compute: turnKind === 'compute' });
        if (turnKind === 'compute') this.gameTurnMgr.noteComputeTurn?.(breakdown);
      } catch { /* Diagnostic only. */ }
    }
    if (!failed && result !== false) {
      try {
        this.options.onAfterTurn?.();
      } catch (error) {
        console.warn(error);
      }
    }
    return result;
  }

  updateRenderer(timestamp: number, gameFrameDelta: number): void {
    if (this.options.onError) {
      if (!this.rendererErrorState)
        try {
          this.renderer.update(timestamp, gameFrameDelta);
        } catch (error) {
          this.gameTurnMgr.setErrorState();
          this.rendererErrorState = true;
          this.options.onError(error);
        }
    } else this.renderer.update(timestamp, gameFrameDelta);
  }

  render(): boolean {
    if (this.options.onError)
      try {
        this.renderer.render();
      } catch (error) {
        this.gameTurnMgr.setErrorState();
        this.rendererErrorState = true;
        this.options.onError(error, true);
        return false;
      }
    else this.renderer.render();
    return true;
  }

  stop(): void {
    if (this.isStarted) {
      this.isStarted = false;
      if (this.options.watchdog) {
        try { mainThreadWatchdog.stopSession(); } catch { /* Diagnostic only. */ }
      }
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = undefined;
      }
      if (this.backgroundIntervalId) {
        clearInterval(this.backgroundIntervalId);
        this.backgroundIntervalId = undefined;
      }
      document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    }
  }

  destroy(): void {
    const wasPaused = this.paused;
    this.stop();
    if (wasPaused) this.sound.audioSystem.setMuted(!1);
    this.renderer.flush();
  }
}
