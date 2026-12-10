import * as DataStreamModule from '../../data/DataStream';
import * as EventModule from '../../util/event';
import type { EventLike } from '../../util/event';
import * as GameModule from '../../game/Game';
import * as GameSpeedModule from '../../game/GameSpeed';
import * as NoActionModule from '../../game/action/NoAction';
import type { GameAction, GameActionPlayer } from '../../game/action/GameAction';
import type { LastTurnBreakdown } from '../../util/RuntimePerformanceMonitor';
import type { ClientIncidentReporter } from '../../util/ClientIncidentReporter';
import {
  lockstepDurationBucket,
  lockstepSendLateBucket,
  type LockstepLastCompute,
  type LockstepSendLateIncident,
  type LockstepSessionContext,
  type LockstepWaitIncident,
} from '../../util/MainThreadWatchdogTypes';
import { LAG_STATE_THRESH_MILLIS, STALL_RECONNECT_MILLIS } from '../gservConfig';
import type { Parser } from '../gameopt/Parser';
import type { Serializer } from '../gameopt/Serializer';
import { ActionSerializer } from './ActionSerializer';
import type { PlayerActionPayload } from './PlayerActionPayload';
import type { ReplayRecorder } from './ReplayRecorder';
import type { GameActionFactory, GameActionLogger, GameActionQueue } from './TurnManagerContracts';
import { computeNetworkTurnMillis } from './lockstepUtil';

type DataStreamLike = {
  readUint8(): number;
  readUint16(endian?: number): number;
  readUint32(endian?: number): number;
  readUint8Array(byteLength: number): Uint8Array;
};

const DataStream: {
  new (data?: Uint8Array): DataStreamLike;
} = DataStreamModule.DataStream;

const EventDispatcher: typeof EventModule.EventDispatcher = EventModule.EventDispatcher;

type GameLike = {
  currentTick: number;
  status: number;
  desiredSpeed: { value: number };
  update(): void;
  getHash(): number;
  getPlayer(playerId: number): GameActionPlayer;
  debugGetState(): unknown;
};

type GservConnectionLike = {
  onGameActions: EventLike<Uint8Array>;
  onGameDesync: EventLike<GameDesyncInfo>;
  sendPlayerActive(active: boolean): void;
  sendPlayerActions(turnNo: number, payload: Uint8Array): void;
  sendGameStateHash(turnNo: number, hash: number): void;
  isOpen?(): boolean;
};

export type StallReconnectRequest = {
  lastReceivedTurn: number;
  hasReceivedTurn: boolean;
  currentNetworkTurn: number;
};

export function shouldRequestStallReconnect(input: {
  enabled?: boolean;
  waitedMs: number;
  socketOpen: boolean;
  passive: boolean;
  gameEnded: boolean;
  alreadyTried: boolean;
}): boolean {
  return (
    input.enabled === true &&
    input.waitedMs >= STALL_RECONNECT_MILLIS &&
    input.socketOpen &&
    !input.passive &&
    !input.gameEnded &&
    !input.alreadyTried
  );
}

type GameDesyncInfo = {
  rawMessage: string;
  detail?: string;
};

type NetRate = {
  turnNo: number;
  rate: number;
};

const GameStatus: {
  Ended: number;
} = GameModule.GameStatus;
const GameSpeed: {
  BASE_TICKS_PER_SECOND: number;
} = GameSpeedModule.GameSpeed;
const NoAction: {
  new (): GameAction;
} = NoActionModule.NoAction;

const LOCKSTEP_WAIT_BREADCRUMB_MILLIS = 250;
const LOCKSTEP_WAIT_INCIDENT_MILLIS = 1000;
const LOCKSTEP_ONGOING_WAIT_INCIDENT_MILLIS = 3000;
const LOCKSTEP_WAIT_INCIDENT_COOLDOWN_MILLIS = 15_000;
const LOCKSTEP_SEND_LATE_MILLIS = 80;
const LOCKSTEP_SEND_LATE_COOLDOWN_MILLIS = 15_000;
const GAME_STATE_HASH_HISTORY_LIMIT = 64;

export type GameStateHashSample = { turnNo: number; hash: number };

function lockstepSessionFields(session: LockstepSessionContext): Pick<
  LockstepWaitIncident,
  'gameId' | 'mapName' | 'officialMap' | 'tournament' | 'humanPlayers' | 'botPlayers' | 'botMix'
> {
  return {
    gameId: session.gameId,
    ...(session.mapName ? { mapName: session.mapName } : {}),
    ...(session.officialMap !== undefined ? { officialMap: session.officialMap } : {}),
    ...(session.tournament !== undefined ? { tournament: session.tournament } : {}),
    ...(session.humanPlayers !== undefined ? { humanPlayers: session.humanPlayers } : {}),
    ...(session.botPlayers !== undefined ? { botPlayers: session.botPlayers } : {}),
    ...(session.botMix ? { botMix: session.botMix } : {}),
  };
}

function lockstepLastComputeFields(lastCompute: LockstepLastCompute): Pick<
  LockstepWaitIncident,
  | 'lastComputeGameTurnMs'
  | 'lastComputeDominantStage'
  | 'lastComputeBotDecisionMs'
  | 'lastComputeGameTick'
  | 'lastComputeNetworkTurn'
> {
  return {
    lastComputeGameTurnMs: lastCompute.gameTurnMs,
    lastComputeDominantStage: lastCompute.dominantStage,
    lastComputeGameTick: lastCompute.gameTick,
    lastComputeNetworkTurn: lastCompute.networkTurn,
    ...(lastCompute.botDecisionMs !== undefined ? { lastComputeBotDecisionMs: lastCompute.botDecisionMs } : {}),
  };
}

export function buildLockstepWaitIncident(input: {
  session: LockstepSessionContext;
  currentNetworkTurn: number;
  durationMs: number;
  gameTick: number;
  lagState: boolean;
  passiveMode: boolean;
  receivedActionTurns: number;
  receivedNetworkTurn: number;
  waitedTurn: number;
  waitStatus?: LockstepWaitIncident['waitStatus'];
  latestReceivedNetworkTurn?: number;
  socketOpen?: boolean;
  lastCompute?: LockstepLastCompute;
}): LockstepWaitIncident {
  return {
    sessionKind: 'multiplayer',
    ...lockstepSessionFields(input.session),
    currentNetworkTurn: input.currentNetworkTurn,
    durationMs: input.durationMs,
    durationBucket: lockstepDurationBucket(input.durationMs),
    waitStatus: input.waitStatus ?? 'recovered',
    gameTick: input.gameTick,
    lagState: input.lagState,
    passiveMode: input.passiveMode,
    pendingTurnGap: Math.max(0, input.waitedTurn - input.receivedNetworkTurn),
    receivedActionTurns: input.receivedActionTurns,
    receivedNetworkTurn: input.receivedNetworkTurn,
    latestReceivedNetworkTurn: input.latestReceivedNetworkTurn,
    socketOpen: input.socketOpen,
    waitedTurn: input.waitedTurn,
    ...(input.lastCompute ? lockstepLastComputeFields(input.lastCompute) : {}),
  };
}

export function buildLockstepSendLateIncident(input: {
  session: LockstepSessionContext;
  currentNetworkTurn: number;
  lateMs: number;
  expectedIntervalMs: number;
  gameTick: number;
  lastCompute?: LockstepLastCompute;
}): LockstepSendLateIncident {
  return {
    sessionKind: 'multiplayer',
    ...lockstepSessionFields(input.session),
    currentNetworkTurn: input.currentNetworkTurn,
    lateMs: input.lateMs,
    lateBucket: lockstepSendLateBucket(input.lateMs),
    expectedIntervalMs: input.expectedIntervalMs,
    gameTick: input.gameTick,
    ...(input.lastCompute ? lockstepLastComputeFields(input.lastCompute) : {}),
  };
}

export class LockstepManager {
  static PREFERRED_HASH_CHECK_MILLIS = 1000;

  private debugGameStateHistory: unknown[] = [];
  private queuedRateChanges: NetRate[] = [];
  private errorState = false;
  private passiveMode = false;
  private receivedActions = new Map<number, Map<number, PlayerActionPayload[]>>();
  private receivedNetworkTurn = 0;
  private lagState = false;
  private gameTurnMillis = 0;
  private networkTurnMillis?: number;
  private hashCheckTurnInterval = 0;
  private lastGameStateHash?: GameStateHashSample;
  private gameStateHashHistory: GameStateHashSample[] = [];
  private currentNetworkTurn = 0;
  private currentSubTurn = 0;
  private commsLagStartTime?: number;
  private commsLagStartTurn?: number;
  private commsLagStartReceivedTurn?: number;
  private ongoingWaitReported = false;
  private lastLockstepWaitIncidentTime = -LOCKSTEP_WAIT_INCIDENT_COOLDOWN_MILLIS;
  private lastLockstepSendLateIncidentTime = -LOCKSTEP_SEND_LATE_COOLDOWN_MILLIS;
  private lastSendAt: number | undefined;
  private lastCompute: LockstepLastCompute | undefined;
  private hasReceivedTurn = false;
  private stallReconnectRequested = false;

  private _onLagStateChange = new EventDispatcher<boolean>();
  private _onStallReconnect = new EventDispatcher<StallReconnectRequest>();
  private _onActionsSent = new EventDispatcher<number>();
  private _onActionsProcessed = new EventDispatcher<number>();
  private _onActionsReceived = new EventDispatcher<number>();

  get onLagStateChange(): EventLike<boolean> {
    return this._onLagStateChange.asEvent();
  }

  get onStallReconnect(): EventLike<StallReconnectRequest> {
    return this._onStallReconnect.asEvent();
  }

  get onActionsSent(): EventLike<number> {
    return this._onActionsSent.asEvent();
  }

  get onActionsProcessed(): EventLike<number> {
    return this._onActionsProcessed.asEvent();
  }

  get onActionsReceived(): EventLike<number> {
    return this._onActionsReceived.asEvent();
  }

  private receiveActions = (data: Uint8Array): void => {
    const stream = new DataStream(data);
    const turnNo = stream.readUint32();
    const actions = this.gameoptParser.parseAllPlayerActions(stream as Parameters<Parser['parseAllPlayerActions']>[0]);
    this.receivedNetworkTurn = turnNo;
    this.hasReceivedTurn = true;
    this.receivedActions.set(turnNo, actions);
    this._onActionsReceived.dispatch(undefined, turnNo);
  };

  private handleGameDesync = (info: GameDesyncInfo): void => {
    this.setErrorState();
    this.onDesync(info);
  };

  constructor(
    private game: GameLike,
    private gservCon: GservConnectionLike,
    private gameoptParser: Parser,
    private gameoptSerializer: Serializer,
    private actionSerializer: ActionSerializer,
    private actionFactory: GameActionFactory,
    private inputActions: GameActionQueue,
    private onDesync: (info: GameDesyncInfo) => void,
    private actionLogger?: GameActionLogger,
    private netLogger?: GameActionLogger,
    private debugLogger?: (message: string) => void,
    private replayRecorder?: ReplayRecorder,
    private debugGameState?: boolean,
    private sessionContext?: LockstepSessionContext,
    private stallReconnectEnabled = false,
  ) {}

  init(): void {
    this.gameTurnMillis = 1000 / (this.game.desiredSpeed.value * GameSpeed.BASE_TICKS_PER_SECOND);
    this.currentNetworkTurn = 0;
    this.currentSubTurn = 0;
    this.gservCon.onGameActions.subscribe(this.receiveActions);
    this.gservCon.onGameDesync.subscribe(this.handleGameDesync);
    this.debug('Init: gameTurnMillis = ' + this.gameTurnMillis);
  }

  canAdvanceNetworkTurn(): boolean {
    return this.currentNetworkTurn < 2 || this.receivedActions.has(this.currentNetworkTurn - 2);
  }

  setErrorState(): void {
    this.errorState = true;
  }

  getErrorState(): boolean {
    return this.errorState;
  }

  setRate(rateChange: NetRate): void {
    this.debug(`Recv rate: ${rateChange.rate} (turn ${rateChange.turnNo})`);
    if (this.currentSubTurn === 0 && this.currentNetworkTurn === 0 && rateChange.turnNo === 0) {
      this.updateRate(rateChange.rate);
    } else {
      if (rateChange.turnNo < this.currentNetworkTurn - 2) throw new Error('Rate change has turn number more than two turns in the past.');
      this.queuedRateChanges.push(rateChange);
    }
  }

  updateRate(rate: number): void {
    this.networkTurnMillis = computeNetworkTurnMillis(rate, this.gameTurnMillis);
    this.hashCheckTurnInterval = Math.ceil(LockstepManager.PREFERRED_HASH_CHECK_MILLIS / this.networkTurnMillis);
    this.netLogger?.debug(`Rate set to ${rate} (${this.networkTurnMillis}ms) @ ` + this.currentNetworkTurn);
  }

  setPassiveMode(passiveMode: boolean): void {
    this.debug('Send passive: ' + passiveMode);
    this.passiveMode = passiveMode;
    this.gservCon.sendPlayerActive(!passiveMode);
  }

  getTurnMillis(): number {
    return this.gameTurnMillis;
  }

  getSyncSnapshot(): {
    currentNetworkTurn: number;
    currentSubTurn: number;
    receivedNetworkTurn: number;
    receivedActionTurns: number;
    hashCheckTurnInterval: number;
    lastGameStateHash?: GameStateHashSample;
    gameStateHashHistory: GameStateHashSample[];
  } {
    return {
      currentNetworkTurn: this.currentNetworkTurn,
      currentSubTurn: this.currentSubTurn,
      receivedNetworkTurn: this.receivedNetworkTurn,
      receivedActionTurns: this.receivedActions.size,
      hashCheckTurnInterval: this.hashCheckTurnInterval,
      lastGameStateHash: this.lastGameStateHash,
      gameStateHashHistory: [...this.gameStateHashHistory],
    };
  }

  getDebugGameStateHistory(): readonly unknown[] {
    return this.debugGameStateHistory;
  }

  noteComputeTurn(breakdown: LastTurnBreakdown): void {
    this.lastCompute = {
      gameTurnMs: breakdown.gameTurnMs,
      dominantStage: breakdown.dominantStage,
      gameTick: this.game.currentTick,
      networkTurn: this.currentNetworkTurn,
      ...(breakdown.stageMs.botDecision !== undefined ? { botDecisionMs: breakdown.stageMs.botDecision } : {}),
    };
  }

  doGameTurn(timestamp: number): boolean | void {
    if (this.errorState) return;
    if (!this.networkTurnMillis) throw new Error('Network turn rate should be set by now.');

    if (this.game.status !== GameStatus.Ended) {
      if (this.currentSubTurn === 0) {
        const rateChange = this.queuedRateChanges[0];
        if (rateChange && rateChange.turnNo + 2 === this.currentNetworkTurn) {
          this.debug(`Process rate ${rateChange.rate} (turn ${rateChange.turnNo})`);
          this.updateRate(rateChange.rate);
          this.queuedRateChanges.shift();
        }

        if (!this.canAdvanceNetworkTurn()) {
          this.handleCommsLag(true, timestamp);
          this.debug('Lag state: ' + this.lagState);
          return false;
        }

        this.debug('Advance turn');
        if (this.commsLagStartTime !== undefined && timestamp - this.commsLagStartTime > 0) {
          this.netLogger?.debug(`Waited ${Math.round(timestamp - this.commsLagStartTime)}ms ` + 'for other clients to catch up.');
        }

        const endedWaitThisTurn = this.commsLagStartTime !== undefined;
        this.handleCommsLag(false, timestamp);
        if (!this.passiveMode && this.currentNetworkTurn >= this.receivedNetworkTurn) {
          this.sendActions(timestamp, endedWaitThisTurn);
        } else if (endedWaitThisTurn) {
          this.lastSendAt = timestamp;
        }

        if (this.currentNetworkTurn >= 2) {
          const actions = this.receivedActions.get(this.currentNetworkTurn - 2);
          if (!actions) throw new Error('Missing actions for network turn ' + (this.currentNetworkTurn - 2));
          this.replayRecorder?.recordActions(this.game.currentTick, actions);
          this.processActions(actions);
          this.receivedActions.delete(this.currentNetworkTurn - 2);
          this._onActionsProcessed.dispatch(undefined, this.currentNetworkTurn - 2);
        }

        this.game.update();
        if (!this.passiveMode && this.currentNetworkTurn % this.hashCheckTurnInterval === 0) {
          const hash = this.game.getHash();
          this.lastGameStateHash = { turnNo: this.currentNetworkTurn, hash };
          this.gameStateHashHistory.push(this.lastGameStateHash);
          if (this.gameStateHashHistory.length > GAME_STATE_HASH_HISTORY_LIMIT) this.gameStateHashHistory.shift();
          this.gservCon.sendGameStateHash(this.currentNetworkTurn, hash);
        }

        if (this.networkTurnMillis > this.gameTurnMillis) this.currentSubTurn++;
        else this.currentNetworkTurn++;
      } else {
        this.debug('Update');
        this.game.update();
        this.currentSubTurn++;
        if (this.currentSubTurn >= this.networkTurnMillis / this.gameTurnMillis) {
          this.currentSubTurn = 0;
          this.currentNetworkTurn++;
        }
      }

      if (this.debugGameState) {
        const historyLimit = (this.networkTurnMillis / this.gameTurnMillis) * this.hashCheckTurnInterval;
        if (this.debugGameStateHistory.length > historyLimit) this.debugGameStateHistory.shift();
        this.debugGameStateHistory.push(this.game.debugGetState());
      }
    } else {
      this.game.update();
    }
  }

  handleCommsLag(isLagging: boolean, timestamp: number): void {
    if (isLagging) {
      if (this.commsLagStartTime === undefined) {
        this.commsLagStartTime = timestamp;
        this.commsLagStartTurn = this.currentNetworkTurn;
        this.commsLagStartReceivedTurn = this.receivedNetworkTurn;
        try {
          const started = this.buildLockstepWaitIncident(0, 'ongoing');
          if (started) this.getIncidentReporter()?.addBreadcrumb?.('lockstep_wait', 'lockstep wait started', started);
        } catch {
          // Diagnostic failures must not stop an otherwise valid game turn.
        }
      }
      if (timestamp - this.commsLagStartTime > LAG_STATE_THRESH_MILLIS) this.updateLagState(true);
      this.reportOngoingLockstepWait(timestamp);
      this.maybeRequestStallReconnect(timestamp);
    } else {
      this.reportLockstepWaitEnd(timestamp);
      this.commsLagStartTime = undefined;
      this.commsLagStartTurn = undefined;
      this.commsLagStartReceivedTurn = undefined;
      this.ongoingWaitReported = false;
      this.updateLagState(false);
    }
  }

  private reportOngoingLockstepWait(timestamp: number): void {
    if (this.ongoingWaitReported || this.commsLagStartTime === undefined) return;
    const durationMs = Math.round(timestamp - this.commsLagStartTime);
    if (durationMs < LOCKSTEP_ONGOING_WAIT_INCIDENT_MILLIS) return;
    if (timestamp - this.lastLockstepWaitIncidentTime < LOCKSTEP_WAIT_INCIDENT_COOLDOWN_MILLIS) return;

    try {
      const incident = this.buildLockstepWaitIncident(durationMs, 'ongoing');
      const report = this.getIncidentReporter()?.reportLockstepWait;
      if (!incident || !report) return;
      this.ongoingWaitReported = true;
      this.lastLockstepWaitIncidentTime = timestamp;
      report(incident);
    } catch {
      // Diagnostic failures must not affect lockstep progress.
    }
  }

  private reportLockstepWaitEnd(timestamp: number): void {
    try {
      if (this.commsLagStartTime === undefined) return;

      const durationMs = Math.round(timestamp - this.commsLagStartTime);
      if (durationMs < LOCKSTEP_WAIT_BREADCRUMB_MILLIS) return;

      const incident = this.buildLockstepWaitIncident(durationMs, 'recovered');
      if (!incident) return;
      const reporter = this.getIncidentReporter();
      reporter?.addBreadcrumb?.('lockstep_wait', 'lockstep wait ended', incident);

      if (
        durationMs >= LOCKSTEP_WAIT_INCIDENT_MILLIS &&
        (this.ongoingWaitReported || timestamp - this.lastLockstepWaitIncidentTime >= LOCKSTEP_WAIT_INCIDENT_COOLDOWN_MILLIS)
      ) {
        this.lastLockstepWaitIncidentTime = timestamp;
        reporter?.reportLockstepWait?.(incident);
      }
    } catch {
      // Keep wait reporting independent of the lockstep state transition.
    }
  }

  private buildLockstepWaitIncident(durationMs: number, waitStatus: LockstepWaitIncident['waitStatus']): LockstepWaitIncident | undefined {
    if (!this.sessionContext) return undefined;
    const waitedTurn = Math.max(0, (this.commsLagStartTurn ?? this.currentNetworkTurn) - 2);
    const receivedNetworkTurn = this.commsLagStartReceivedTurn ?? this.receivedNetworkTurn;
    return buildLockstepWaitIncident({
      session: this.sessionContext,
      currentNetworkTurn: this.currentNetworkTurn,
      durationMs,
      gameTick: this.game.currentTick,
      lagState: this.lagState,
      passiveMode: this.passiveMode,
      receivedActionTurns: this.receivedActions.size,
      receivedNetworkTurn,
      latestReceivedNetworkTurn: this.hasReceivedTurn ? this.receivedNetworkTurn : undefined,
      socketOpen: this.gservCon.isOpen?.(),
      waitedTurn,
      waitStatus,
      ...(this.lastCompute ? { lastCompute: this.lastCompute } : {}),
    });
  }

  private getIncidentReporter(): ClientIncidentReporter | undefined {
    return window.__ra2webClientIncidentReporter;
  }

  private maybeRequestStallReconnect(timestamp: number): void {
    const waitedMs = this.commsLagStartTime === undefined ? 0 : timestamp - this.commsLagStartTime;
    if (
      !shouldRequestStallReconnect({
        enabled: this.stallReconnectEnabled,
        waitedMs,
        socketOpen: this.gservCon.isOpen?.() ?? false,
        passive: this.passiveMode,
        gameEnded: this.game.status === GameStatus.Ended,
        alreadyTried: this.stallReconnectRequested,
      })
    ) {
      return;
    }
    this.stallReconnectRequested = true;
    this._onStallReconnect.dispatch(undefined, {
      lastReceivedTurn: this.receivedNetworkTurn,
      hasReceivedTurn: this.hasReceivedTurn,
      currentNetworkTurn: this.currentNetworkTurn,
    });
  }

  updateLagState(lagState: boolean): void {
    if (lagState !== this.lagState) {
      this.lagState = lagState;
      this._onLagStateChange.dispatch(undefined, lagState);
    }
  }

  sendActions(timestamp: number, skipLateReport = false): void {
    const actions = this.inputActions.dequeueAll();
    if (!actions.length) actions.push(new NoAction());

    const payload = this.gameoptSerializer.serializePlayerActions(actions.map((action) => this.actionSerializer.getActionPayload(action)));
    this.debug('Send actions: ' + payload);
    this.gservCon.sendPlayerActions(this.currentNetworkTurn, payload);
    this._onActionsSent.dispatch(undefined, this.currentNetworkTurn);
    this.maybeReportSendLate(timestamp, skipLateReport);
  }

  private maybeReportSendLate(timestamp: number, skipLateReport: boolean): void {
    try {
      const previousSendAt = this.lastSendAt;
      const interval = this.networkTurnMillis;
      this.lastSendAt = timestamp;
      if (skipLateReport || previousSendAt === undefined || interval === undefined) return;

      const lateMs = Math.round(timestamp - (previousSendAt + interval));
      if (lateMs < LOCKSTEP_SEND_LATE_MILLIS) return;
      if (timestamp - this.lastLockstepSendLateIncidentTime < LOCKSTEP_SEND_LATE_COOLDOWN_MILLIS) return;
      if (!this.sessionContext) return;

      const incident = buildLockstepSendLateIncident({
        session: this.sessionContext,
        currentNetworkTurn: this.currentNetworkTurn,
        lateMs,
        expectedIntervalMs: interval,
        gameTick: this.game.currentTick,
        ...(this.lastCompute ? { lastCompute: this.lastCompute } : {}),
      });
      this.lastLockstepSendLateIncidentTime = timestamp;
      this.getIncidentReporter()?.reportLockstepSendLate?.(incident);
    } catch {
      // Reporting runs after the input send and cannot turn it into a game error.
    }
  }

  processActions(actions: Map<number, PlayerActionPayload[]>): void {
    [...actions].forEach(([playerId, actions]) =>
      actions.forEach((payload) => {
        const action = this.actionFactory.create(payload.id);
        action.player = this.game.getPlayer(playerId);
        action.unserialize(payload.params);
        action.process();
        const message = action.print();
        if (message) this.actionLogger?.debug(`(${action.player.name})@${this.game.currentTick}: ` + message);
      }),
    );
  }

  debug(message: string): void {
    this.debugLogger?.(`${this.currentNetworkTurn}-${this.currentSubTurn}-${this.game.currentTick}: ` + message);
  }

  dispose(): void {
    this.setErrorState();
    this.gservCon.onGameActions.unsubscribe(this.receiveActions);
    this.gservCon.onGameDesync.unsubscribe(this.handleGameDesync);
  }
}
