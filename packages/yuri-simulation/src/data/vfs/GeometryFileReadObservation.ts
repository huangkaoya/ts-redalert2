import {
  captureGeometryIndexedDbVerification, compareGeometryIndexedDbVerification,
  type GeometryIndexedDbDiagnostic, type GeometryIndexedDbVerification,
} from './GeometryIndexedDbObservation';

/** Manual geometry diagnostics only. Never serializes handles, files, IDs or bytes. */
export interface GeometryFileReadWitness {
  readonly scope: object;
  readonly handle?: WeakRef<FileSystemFileHandle>;
  readonly size: number;
  readonly modified: number;
  readonly indexedDbVerification?: GeometryIndexedDbVerification;
}

export interface GeometryEntryComparison extends Partial<GeometryIndexedDbDiagnostic> {
  readonly entryApiRelation: 'unavailable' | 'api-reported-same' | 'api-reported-different';
  readonly entryRelationObservation: 'not-attempted' | 'prior-unavailable' | 'scope-unavailable' |
    'weak-reference-unavailable' | 'unsupported' | 'completed' | 'deadline' | 'failed';
  readonly entryComparisonAdditionalApiCalls: 0 | 1;
  readonly entryRelationScope?: 'same-lineage-indexeddb-wrapper';
  readonly getFileReturnSize?: number;
  readonly getFileReturnLastModified?: number;
}

const scopes = new WeakMap<object, object>();
const reads = new WeakMap<object, GeometryFileReadWitness>();
const witnesses = new WeakSet<object>();
const manifestName = /^g2_[0-9a-f]{64}_[0-9a-f]{32}\.manifest$/;
const comparisonDeadlineMs = 50;

function scopeOf(directory: object): object {
  let scope = scopes.get(directory);
  if (!scope) { scope = {}; scopes.set(directory, scope); }
  return scope;
}

/** A descendant borrows the immutable parent's adapter/session lineage, not its identity. */
export function inheritGeometryFileReadScope(child: object, parent: object): void {
  try { scopes.set(child, scopeOf(parent)); } catch { /* Observations never change I/O. */ }
}

/** Observe only the File already returned by the selected IndexedDB getFile call. */
export function observeGeometryManifestFileRead(file: File, handle: FileSystemFileHandle,
  directory: object, adapter: unknown): void {
  try {
    if (adapter !== 'indexeddb' || !manifestName.test(handle.name)) return;
    const size = file.size, modified = file.lastModified;
    if (!Number.isSafeInteger(size) || size < 0 || !Number.isSafeInteger(modified) || modified < 0) return;
    const value = Object.freeze({ scope: scopeOf(directory), size, modified,
      ...(typeof WeakRef === 'function' ? { handle: new WeakRef(handle) } : {}) });
    reads.set(file, value);
  } catch { /* No read, write or strong handle retention is introduced. */ }
}

export function captureGeometryFileReadWitness(file: File): GeometryFileReadWitness | undefined {
  try {
    const read = reads.get(file);
    if (!read) return;
    // Store calls this only after the existing full verification succeeded.
    // An ordinary getFile observation must not establish counter baselines.
    const indexedDbVerification = captureGeometryIndexedDbVerification(file);
    const verified = Object.freeze({ ...read,
      ...(indexedDbVerification ? { indexedDbVerification } : {}),
    });
    witnesses.add(verified);
    return verified;
  } catch { return; }
}

/**
 * At an existing failure only: at most one extra, deadline-bounded isSameEntry call.
 * The current IndexedDB adapter implements this as an ID comparison. Its result is
 * API-reported logical relation, never physical entry/Blob identity or durability.
 * No database/content read, handle reacquisition, retry or fallback is performed.
 */
export async function compareGeometryFileReadWitness(prior: GeometryFileReadWitness | undefined,
  file: File): Promise<GeometryEntryComparison> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let calls: 0 | 1 = 0;
  let metadata: Pick<GeometryEntryComparison, 'getFileReturnSize' | 'getFileReturnLastModified'> &
    Partial<GeometryIndexedDbDiagnostic> = {};
  try {
    const current = reads.get(file);
    if (current) metadata = { getFileReturnSize: current.size, getFileReturnLastModified: current.modified };
    const verifiedPrior = prior && witnesses.has(prior) ? prior : undefined;
    // Slot observations do not depend on whether either weak API handle is
    // still reachable. Native/nonmanifest paths keep these fields absent.
    if (current || verifiedPrior) {
      try {
        metadata = { ...metadata, ...compareGeometryIndexedDbVerification(
          verifiedPrior?.indexedDbVerification, file,
          verifiedPrior !== undefined && current !== undefined && current.scope === verifiedPrior.scope,
        ) };
      } catch {
        metadata = { ...metadata, logicalRecordRelation: 'unavailable',
          logicalRecordObservation: 'invalid-shape', adapterWriterObservation: 'invalid' };
      }
    }
    const unavailable = (reason: GeometryEntryComparison['entryRelationObservation']): GeometryEntryComparison => ({
      ...metadata, entryApiRelation: 'unavailable', entryRelationObservation: reason,
      entryComparisonAdditionalApiCalls: calls,
    });
    if (!verifiedPrior) return unavailable('prior-unavailable');
    if (!current || current.scope !== verifiedPrior.scope) return unavailable('scope-unavailable');
    if (!verifiedPrior.handle || !current.handle) return unavailable('unsupported');
    const previousHandle = verifiedPrior.handle.deref(), currentHandle = current.handle.deref();
    if (!previousHandle || !currentHandle) return unavailable('weak-reference-unavailable');
    if (typeof currentHandle.isSameEntry !== 'function') return unavailable('unsupported');
    const deadline = new Promise<'deadline'>(resolve => {
      timer = setTimeout(() => resolve('deadline'), comparisonDeadlineMs);
    });
    calls = 1;
    const answer = await Promise.race([
      Promise.resolve().then(() => currentHandle.isSameEntry(previousHandle)).then(
        value => value === true ? 'same' as const : value === false ? 'different' as const : 'failed' as const,
        () => 'failed' as const,
      ), deadline,
    ]);
    if (answer === 'deadline' || answer === 'failed') return unavailable(answer);
    return { ...metadata, entryApiRelation: answer === 'same' ? 'api-reported-same' : 'api-reported-different',
      entryRelationObservation: 'completed', entryComparisonAdditionalApiCalls: 1,
      entryRelationScope: 'same-lineage-indexeddb-wrapper' };
  } catch {
    return { ...metadata, entryApiRelation: 'unavailable', entryRelationObservation: 'failed',
      entryComparisonAdditionalApiCalls: calls };
  } finally { if (timer !== undefined) clearTimeout(timer); }
}
