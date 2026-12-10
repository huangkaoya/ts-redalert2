import type { GeometryIndexedDbDiagnostic } from '../data/vfs/GeometryIndexedDbObservation';
import { geometryNativeEnums, geometryNativeNumbers, getGeometryIndexedDbNativeDiagnostic,
  type GeometryIndexedDbNativeDiagnostic } from './GeometryIndexedDbNativeDiagnostic';

/** Manual-copy diagnostics only. No File, handle, bytes or Sentry projection. */
export interface CommittedGeometryLocalDiagnostic extends Partial<GeometryIndexedDbDiagnostic>,
  Partial<GeometryIndexedDbNativeDiagnostic> {
  readonly schemaVersion: 1;
  readonly scope: 'geometry-owned-page-local';
  readonly phase: 'read' | 'write' | 'selection-read' | 'selection-publish';
  readonly entryRelation: 'unavailable';
  readonly entryApiRelation?: 'unavailable' | 'api-reported-same' | 'api-reported-different';
  readonly entryRelationObservation?: 'not-attempted' | 'prior-unavailable' | 'scope-unavailable' |
    'weak-reference-unavailable' | 'unsupported' | 'completed' | 'deadline' | 'failed';
  readonly entryRelationScope?: 'same-lineage-indexeddb-wrapper';
  readonly entryComparisonAdditionalApiCalls?: number;
  readonly getFileReturnSize?: number;
  readonly getFileReturnLastModified?: number;
  readonly priorSnapshot: 'recorded-here' | 'unavailable';
  readonly generation?: string;
  readonly memberKind?: 'ready' | 'manifest' | 'section' | 'selection';
  readonly sectionIndex?: number;
  readonly revision?: number;
  readonly priorFileSize?: number;
  readonly priorFileLastModified?: number;
  readonly currentFileSize?: number;
  readonly currentFileLastModified?: number;
  readonly ownedWriteAttemptsAfterVerification?: number;
  readonly ownedWriteCompletionsAfterVerification?: number;
  readonly ownedDeleteAttemptsAfterVerification?: number;
  readonly lastOwnedOperation?: 'write-section' | 'write-manifest' | 'publish-ready' | 'cleanup-delete';
  readonly repairStage?: 'replacement-ready-verified' | 'selection-publication-started' |
    'selection-created-verified' | 'selection-readback-verified' | 'selection-publication-unknown' |
    'preparation-complete' | 'preparation-failed-after-selection';
  readonly repairRevision?: number;
}

const records = new WeakMap<object, Readonly<CommittedGeometryLocalDiagnostic>>();
const numbers = ['sectionIndex', 'revision', 'priorFileSize', 'priorFileLastModified', 'currentFileSize',
  'currentFileLastModified', 'ownedWriteAttemptsAfterVerification', 'ownedWriteCompletionsAfterVerification',
  'ownedDeleteAttemptsAfterVerification', 'getFileReturnSize', 'getFileReturnLastModified',
  'entryComparisonAdditionalApiCalls', 'repairRevision', 'adapterLastSinkSize',
  'adapterWriteCallsAfterVerification', 'adapterWriteFulfilledAfterVerification',
  'adapterCloseCallsAfterVerification', 'adapterCloseFulfilledAfterVerification',
  ...geometryNativeNumbers] as const;

const logicalEnums = {
  logicalRecordRelation: ['same-live-connection-slot', 'different-slot-key', 'unavailable'],
  logicalRecordObservation: ['observed', 'prior-unavailable', 'current-unavailable', 'connection-changed',
    'scope-changed', 'unsupported-shape', 'invalid-shape'],
  adapterWriterObservation: ['observed', 'prior-unavailable', 'current-unavailable', 'connection-changed',
    'scope-changed', 'different-slot-key', 'unsupported-shape', 'invalid-shape', 'evicted', 'invalid', 'limit'],
  adapterLastWriterStage: ['create-writable-invoked', 'create-writable-returned', 'create-writable-rejected', 'write-invoked', 'write-fulfilled', 'write-rejected',
    'close-invoked', 'close-fulfilled', 'close-rejected'],
} as const;

/** Copy only declared own scalar values; malformed/accessor/object values never escape. */
export function copyCommittedGeometryLocalDiagnostic(value: unknown): Readonly<CommittedGeometryLocalDiagnostic> | undefined {
  try {
    if (!value || typeof value !== 'object') return;
    const own = (key: string): unknown => {
      const d = Object.getOwnPropertyDescriptor(value, key);
      return d && 'value' in d ? d.value : undefined;
    };
    const phase = own('phase'), priorSnapshot = own('priorSnapshot');
    if (own('schemaVersion') !== 1 || own('scope') !== 'geometry-owned-page-local' ||
      own('entryRelation') !== 'unavailable' || typeof phase !== 'string' || !['read', 'write', 'selection-read', 'selection-publish'].includes(phase) ||
      (priorSnapshot !== 'recorded-here' && priorSnapshot !== 'unavailable')) return;
    const out: Record<string, unknown> = { schemaVersion: 1, scope: 'geometry-owned-page-local', phase,
      entryRelation: 'unavailable', priorSnapshot };
    const generation = own('generation');
    if (typeof generation === 'string' && /^[0-9a-f]{32}$/.test(generation)) out.generation = generation;
    const kind = own('memberKind');
    if (typeof kind === 'string' && ['ready', 'manifest', 'section', 'selection'].includes(kind)) out.memberKind = kind;
    const operation = own('lastOwnedOperation');
    if (typeof operation === 'string' && ['write-section', 'write-manifest', 'publish-ready', 'cleanup-delete'].includes(operation)) out.lastOwnedOperation = operation;
    const apiRelation = own('entryApiRelation');
    if (typeof apiRelation === 'string' && ['unavailable', 'api-reported-same', 'api-reported-different'].includes(apiRelation)) out.entryApiRelation = apiRelation;
    const observation = own('entryRelationObservation');
    if (typeof observation === 'string' && ['not-attempted', 'prior-unavailable', 'scope-unavailable',
      'weak-reference-unavailable', 'unsupported', 'completed', 'deadline', 'failed'].includes(observation)) out.entryRelationObservation = observation;
    if (own('entryRelationScope') === 'same-lineage-indexeddb-wrapper') out.entryRelationScope = 'same-lineage-indexeddb-wrapper';
    for (const [key, choices] of Object.entries(logicalEnums)) {
      const value = own(key);
      if (typeof value === 'string' && (choices as readonly string[]).includes(value)) out[key] = value;
    }
    for (const [key, choices] of Object.entries(geometryNativeEnums)) {
      const value = own(key);
      if (typeof value === 'string' && (choices as readonly string[]).includes(value)) out[key] = value;
    }
    const repairStage = own('repairStage');
    if (typeof repairStage === 'string' && ['replacement-ready-verified', 'selection-publication-started',
      'selection-created-verified', 'selection-readback-verified', 'selection-publication-unknown',
      'preparation-complete', 'preparation-failed-after-selection'].includes(repairStage)) out.repairStage = repairStage;
    for (const key of numbers) {
      const v = own(key);
      if (typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 &&
        (key !== 'entryComparisonAdditionalApiCalls' || v <= 1)) out[key] = v;
    }
    return Object.freeze(out) as unknown as Readonly<CommittedGeometryLocalDiagnostic>;
  } catch { return; }
}

export function attachCommittedGeometryLocalDiagnostic<T>(error: T, detail: CommittedGeometryLocalDiagnostic): T {
  try {
    if (error && (typeof error === 'object' || typeof error === 'function') && !records.has(error)) {
      const safe = copyCommittedGeometryLocalDiagnostic(detail);
      if (safe) records.set(error, safe);
    }
  } catch { /* Optional diagnostics cannot replace the storage result. */ }
  return error;
}

export function getCommittedGeometryLocalDiagnostic(error: unknown): Readonly<CommittedGeometryLocalDiagnostic> | undefined {
  try {
  const originalError = error;
  const seen = new Set<object>();
  for (let n = 0; n < 8 && error && (typeof error === 'object' || typeof error === 'function') && !seen.has(error); n++) {
    seen.add(error);
    const value = records.get(error);
    if (value) {
      const native = getGeometryIndexedDbNativeDiagnostic(originalError);
      return native ? copyCommittedGeometryLocalDiagnostic({ ...value, ...native }) ?? value : value;
    }
    const d = Object.getOwnPropertyDescriptor(error, 'cause');
    error = d && 'value' in d ? d.value : undefined;
  }
  return;
  } catch { return; }
}
