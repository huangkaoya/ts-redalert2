import type { ResourceLoadContext } from '../engine/gameRes/ResourceLoadContext';
import type { NativeDiskWriteContext } from '../data/vfs/NativeDiskWriterProtocol';
import type { StorageFailureCode, StorageOperation } from '../data/vfs/StorageOperationError';
import type { VxlCacheDiagnostic } from './VxlCacheDiagnostic';

/** Shared contract of the independent, inline ES5 diagnostic layer. */
export type RuntimeFailureKind =
  | 'javascript'
  | 'promise'
  | 'webgl-context-lost'
  | 'webgl-context-creation'
  | 'renderer'
  | 'resource'
  | 'frame-stalled';

export interface RuntimeDiagnosticCause {
  readonly name: string;
  readonly message: string;
  readonly stack: string;
}

/** Validated operation facts only; no handle, absolute path or arbitrary error properties. */
export interface RuntimeDiagnosticStorageOperation {
  readonly code: StorageFailureCode;
  readonly operation: StorageOperation;
  readonly nativeName: string;
  readonly backend?: 'native-opfs';
  readonly resourceName?: string;
}

export interface RuntimeDiagnosticStorageIssue {
  readonly name: string;
  readonly message: string;
  readonly storageOperation?: RuntimeDiagnosticStorageOperation;
}

export interface RuntimeDiagnosticStorageCleanup {
  readonly primaryFailure: RuntimeDiagnosticStorageIssue;
  /** At most four bounded scalar summaries; totalCleanupFailures preserves the original count. */
  readonly cleanupFailures: readonly RuntimeDiagnosticStorageIssue[];
  readonly totalCleanupFailures: number;
}

export interface RuntimeDiagnosticReason {
  readonly name: string;
  readonly message: string;
  readonly stack: string;
  /** Valid JSON of bounded metadata or an explicitly truncated preview; no original resource/error graph. */
  readonly denial: string | null;
  /** Allowlisted, bounded resource metadata; no original error or resource graph is retained. */
  readonly resourceContext?: Readonly<ResourceLoadContext>;
  readonly requestUrl?: string;
  readonly nativeDiskWriteContext?: NativeDiskWriteContext;
  readonly storageOperation?: RuntimeDiagnosticStorageOperation;
  readonly storageCleanup?: RuntimeDiagnosticStorageCleanup;
  /** Failure-local scalar identity; no VXL bytes, cache buffers or file handles. */
  readonly vxlCacheDiagnostic?: Readonly<VxlCacheDiagnostic>;
  /** At most four scalar copies; never retains an error, native handle or recursive graph. */
  readonly causes?: readonly RuntimeDiagnosticCause[];
}

export interface RuntimeDiagnosticFailure {
  readonly kind: RuntimeFailureKind;
  readonly at: string;
  readonly phase: string;
  readonly message: string;
  readonly reason: RuntimeDiagnosticReason;
  readonly sourceUrl: string;
  readonly line: number | null;
  readonly column: number | null;
}

/** Independent copy of the error that caused this particular upload. */
interface RuntimeDiagnosticTriggerFailureBase {
  readonly kind: RuntimeFailureKind;
  readonly at: string;
  readonly phase: string;
  /** May be omitted under pressure when the native message is nonempty or identityReference is explicit. */
  readonly failureMessage?: string;
  readonly reason: RuntimeDiagnosticReason;
  readonly sourceUrl: string;
  readonly line: number | null;
  readonly column: number | null;
}

export type RuntimeDiagnosticTriggerFailure = RuntimeDiagnosticTriggerFailureBase & (
  | {
    readonly name: string;
    /** Legacy identity: reason.message, or failureMessage when the native message is empty. */
    readonly message: string;
    readonly identityReference?: never;
  }
  | {
    /** Extreme transport pressure: use this trigger's complete reason, never retained history. */
    readonly identityReference: 'reason';
    readonly name?: never;
    readonly message?: never;
  }
);

export interface RuntimeDiagnosticTransportFailure extends RuntimeDiagnosticFailure {
  /** Same first/current error: the complete original reason is carried once at this path. */
  readonly reasonReference?: 'runtimeDiagnosticTelemetry.triggerFailure.reason';
}

export interface RuntimeDiagnosticTransportTruncation {
  readonly schemaVersion: 2;
  readonly originalBytes: number;
  readonly transportBytes: number;
  /** Paths relative to runtimeDiagnostic. */
  readonly omittedPaths: readonly string[];
  /** Paths relative to runtimeDiagnosticTelemetry.triggerFailure. */
  readonly triggerFailureOmittedPaths: readonly string[];
  /** Paths relative to the upload envelope. */
  readonly envelopeOmittedPaths: readonly string[];
}

export interface RuntimeDiagnosticTelemetryMetadata {
  readonly schemaVersion: 1;
  readonly eventId: string;
  readonly recordType: 'session-start' | 'milestone' | 'failure' | 'previous-session-failure' | 'previous-session-unfinished';
  readonly milestone: string;
  readonly battleCycle: number;
  readonly confirmedFailure: boolean;
  readonly previousDiagnosticId?: string;
  readonly triggerFailure?: RuntimeDiagnosticTriggerFailure;
  readonly truncation?: RuntimeDiagnosticTransportTruncation;
}

export interface RuntimeDiagnosticObservation {
  readonly kind: 'javascript' | 'promise' | 'resource';
  readonly attribution: 'external' | 'unattributed' | 'noncritical-resource';
  readonly at: string;
  readonly phase: string;
  readonly reason: RuntimeDiagnosticReason;
  readonly sourceUrl: string;
}

export interface RuntimeDiagnosticSession {
  readonly schemaVersion: 1;
  readonly diagnosticId: string;
  readonly assetVersion: string;
  readonly phase: string;
  readonly updatedAt: string;
  readonly visibilityState: string;
  readonly lifecycle: 'running' | 'hidden' | 'pagehide' | 'stopped';
  readonly active: boolean;
  readonly failure: RuntimeDiagnosticFailure | null;
  /** Optional for history written before automatic runtime reporting existed. */
  readonly failureEventId?: string | null;
  readonly failureReceiptId?: number | null;
  /** False for report-only handled errors; absent historical values retain the original UI behavior. */
  readonly failureUiRequested?: boolean;
}

export type RuntimeDiagnosticUploadStatus = 'disabled' | 'blocked' | 'idle' | 'queued' | 'sending' | 'sent' | 'failed';
export type RuntimeDiagnosticFailureUploadStatus = Exclude<RuntimeDiagnosticUploadStatus, 'idle'> | 'none';

export interface RuntimeDiagnosticReporting {
  readonly enabled: boolean;
  readonly status: RuntimeDiagnosticUploadStatus;
  /** Controlled transport description; response bodies and authentication values are never displayed. */
  readonly error: string | null;
  readonly primaryFailureStatus: RuntimeDiagnosticFailureUploadStatus;
  readonly primaryFailureEventId: string | null;
  /** A positive receiver acknowledgement, not a claim that an asynchronous collector has persisted it. */
  readonly primaryFailureReceiptId: number | null;
  readonly historicalEventId: string | null;
  readonly historicalStatus: RuntimeDiagnosticFailureUploadStatus;
  readonly historicalReceiptId: number | null;
  readonly pendingCount: number;
  readonly pendingBytes: number;
  readonly maxPayloadBytes: number;
  readonly maxOutboxBytes: number;
  readonly maxOutboxEntries: number;
  readonly outboxPersisted: boolean;
  readonly lastAttemptAt: string | null;
  readonly lastAcceptedAt: string | null;
  readonly lastReceiptId: number | null;
  readonly droppedMilestones: number;
  readonly unqueuedFailures: number;
}

export interface RuntimeDiagnosticSnapshot {
  readonly schemaVersion: 1;
  readonly diagnosticId: string;
  readonly assetVersion: string;
  readonly startedAt: string;
  readonly phase: string;
  readonly visibilityState: string;
  readonly firstFailure: RuntimeDiagnosticFailure | null;
  readonly latestFailure: RuntimeDiagnosticFailure | null;
  readonly failures: readonly RuntimeDiagnosticFailure[];
  readonly totalFailures: number;
  readonly observations: readonly RuntimeDiagnosticObservation[];
  readonly frames: {
    readonly expected: boolean;
    readonly lastSuccessfulFrameAt: string | null;
    readonly foregroundWaitMs: number;
    readonly stallThresholdMs: number;
    readonly stalled: boolean;
  };
  readonly storageError: string | null;
  readonly previousSession: RuntimeDiagnosticSession | null;
  readonly environment: {
    readonly userAgent: string;
    readonly platform: string;
    readonly maxTouchPoints: number | null;
    readonly devicePixelRatio: number | null;
    readonly viewport: { readonly width: number | null; readonly height: number | null };
  };
  readonly capabilities: {
    readonly isSecureContext: boolean | null;
    readonly storageGetDirectory: boolean | null;
    readonly fileCreateWritable: boolean | null;
    readonly checkError: string | null;
  };
  /** Only serialized general-option fields 8, 9 and 10; no account/game fields. */
  readonly storedBattlePreferences: {
    readonly memoryCompression: string | null;
    readonly compactPathfinding: string | null;
    readonly schema: string | null;
    readonly readError: string | null;
  };
  readonly reporting: RuntimeDiagnosticReporting;
}

export interface RuntimeDiagnosticControl {
  setPhase(phase: string): void;
  fail(kind: RuntimeFailureKind, message: string, reason?: unknown): void;
  /** Retain and upload an error already presented by its caller, without adding diagnostic UI. */
  recordHandled(message: string, reason?: unknown): void;
  startFrames(): void;
  frame(): void;
  stopFrames(): void;
  snapshot(): RuntimeDiagnosticSnapshot;
}

export interface RuntimeDiagnosticWindow {
  __ra2webRuntimeDiagnostic?: RuntimeDiagnosticControl;
}

/** Read at call time: early bootstrap installation is not a module dependency. */
export function getRuntimeDiagnostic(): RuntimeDiagnosticControl | undefined {
  if (typeof window === 'undefined') return undefined;
  return (window as Window & RuntimeDiagnosticWindow).__ra2webRuntimeDiagnostic;
}
