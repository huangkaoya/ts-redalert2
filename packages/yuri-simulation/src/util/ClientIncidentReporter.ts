import type { ProtocolIncidentReport } from '../network/ProtocolDiagnostics';
import type {
  LockstepSendLateIncident,
  LockstepWaitIncident,
  MainThreadHangIncident,
  MainThreadHangRecoveredIncident,
  MainThreadJankIncident,
  RuntimePerfHeartbeatIncident,
  WatchdogSessionKind,
} from './MainThreadWatchdogTypes';

export type {
  LockstepLastCompute,
  LockstepSendLateIncident,
  LockstepSessionContext,
  LockstepWaitIncident,
  MainThreadClientEventDetails,
  MainThreadClientEventType,
  MainThreadHangIncident,
  MainThreadHangRecoveredIncident,
  MainThreadJankIncident,
  RuntimePerfHeartbeatIncident,
  WatchdogScreen,
  WatchdogSessionKind,
} from './MainThreadWatchdogTypes';

export type ClientIncidentDetails = Record<string, unknown>;

const battleInputBlockers = ['menu', 'pause', 'movie', 'scenario', 'race_driver', 'leaving'] as const;
export type BattleInputBlocker = typeof battleInputBlockers[number];

export interface BattleInputSnapshot {
  expectedEnabled: boolean;
  worldInteractionEnabled?: boolean;
  controlApiConnected?: boolean;
  pointerHandlersAttached?: boolean;
  /** Tick where the handlers were sampled. A worker may attach an older observation. */
  observedAtTick?: number;
  blockers: readonly BattleInputBlocker[];
}

export interface BattleInputIncident extends BattleInputSnapshot {
  gameId: string;
  /** Official map key, or the literal `custom-map` for player-provided maps. */
  mapName: string;
  sessionKind: Exclude<WatchdogSessionKind, 'replay'>;
  gameTick: number;
  signal: 'gate_mismatch' | 'control_binding_missing';
}

/** Only ship the known gate state, without input events or caller metadata. */
export function copyBattleInputSnapshot(data: BattleInputSnapshot): BattleInputSnapshot {
  const { observedAtTick } = data;
  return {
    expectedEnabled: data.expectedEnabled,
    ...(typeof data.worldInteractionEnabled === 'boolean' ? { worldInteractionEnabled: data.worldInteractionEnabled } : {}),
    ...(typeof data.controlApiConnected === 'boolean' ? { controlApiConnected: data.controlApiConnected } : {}),
    ...(typeof data.pointerHandlersAttached === 'boolean' ? { pointerHandlersAttached: data.pointerHandlersAttached } : {}),
    ...(observedAtTick !== undefined && Number.isSafeInteger(observedAtTick) && observedAtTick >= 0 ? { observedAtTick } : {}),
    blockers: battleInputBlockers.filter(blocker => data.blockers.includes(blocker)),
  };
}

/**
 * A custom map that was rejected or failed to load.
 *
 * `reason` must stay a short, translation-independent code: it is the grouping key,
 * and the localized player-facing text would otherwise split one cause into a separate
 * issue per language and per interpolated map/unit name.
 */
export type MapIncidentReport = {
  reason: string;
  details: ClientIncidentDetails;
  /** Present for parse and IO failures; absent for rule-based rejections. */
  error?: unknown;
  /** Only supplied where the bytes are needed to reproduce, i.e. parse failures. */
  attachment?: { data: Uint8Array; filename: string };
};

export type ClientIncidentReporter = {
  addBreadcrumb?: (
    category: string,
    message: string,
    data?: ClientIncidentDetails,
  ) => void;
  reportLockstepWait?: (data: LockstepWaitIncident) => void;
  reportLockstepSendLate?: (data: LockstepSendLateIncident) => void;
  reportWorkerError?: (error: unknown, data?: ClientIncidentDetails) => void;
  reportWorkerInitTimeout?: (
    error: unknown,
    data?: ClientIncidentDetails,
  ) => void;
  reportProtocolError?: (error: unknown, data: ProtocolIncidentReport) => void;
  /** Recoverable protocol deviation: the offending message was dropped and the
   * connection kept running. `kind` must stay free of payload text so one deviation
   * does not fan out into a separate issue per message. */
  reportProtocolWarning?: (
    message: string,
    kind: string,
    data?: ClientIncidentDetails,
  ) => void;
  reportMapIncident?: (report: MapIncidentReport) => void;
  /** A palette reached the batch renderer without being registered in the batch list.
   * `phase` is the grouping key and must stay a short enum-like string; palette hashes
   * vary per colour and would fan one cause out into an issue per map. */
  reportPaletteMismatch?: (phase: string, data: ClientIncidentDetails) => void;
  reportMainThreadHang?: (data: MainThreadHangIncident) => void;
  reportMainThreadHangRecovered?: (data: MainThreadHangRecoveredIncident) => void;
  reportMainThreadJank?: (data: MainThreadJankIncident) => void;
  reportRuntimePerfHeartbeat?: (data: RuntimePerfHeartbeatIncident) => void;
  reportBattleInputIncident?: (data: BattleInputIncident) => void;
};
