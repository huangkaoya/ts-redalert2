/** Extra storage observations are enabled explicitly by the Toy host only. */
export type ToyStorageOperationPhase = 'window-open' | 'worker-operation' | 'directory-enumeration' | 'stream-write';
export type ToyStorageOperationStep =
  | 'initial' | 'get-root' | 'resolve-path' | 'create-worker' | 'worker-open' | 'get-directory' | 'get-file'
  | 'check-sync-access-method' | 'create-sync-access-handle' | 'truncate' | 'write' | 'flush' | 'close'
  | 'abort-close' | 'cleanup-close' | 'create-iterator' | 'get-async-iterator-method' | 'call-async-iterator'
  | 'get-sync-iterator-method' | 'call-sync-iterator' | 'get-next-method' | 'call-next' | 'await-next'
  | 'get-return-method' | 'call-return' | 'await-return' | 'filter-entry-kind' | 'yield-entry'
  | 'resolve-target-name' | 'create-target' | 'open-writer' | 'read-source' | 'write-chunk' | 'close-writer' | 'readback-file';
export interface ToyStorageOperationDiagnostic {
  readonly schemaVersion: 1;
  readonly phase: ToyStorageOperationPhase;
  readonly step: ToyStorageOperationStep;
  readonly lastCompletedStep: ToyStorageOperationStep | null;
  readonly namespace?: 'werhd-streaming-resources' | 'geometry-cache-v2' | 'other';
  readonly inputName?: string | null;
  readonly targetName?: string | null;
  readonly targetKind?: 'committed-resource-data' | 'ready-marker' | 'geometry-member' | 'temporary' | 'other';
  readonly pathDepth?: number;
  readonly completedDirectories?: number;
  readonly fileHandleReturned?: boolean;
  readonly syncAccessAvailable?: boolean;
  readonly iteratorMethod?: 'keys' | 'values';
  readonly nextCalls?: number;
  readonly fulfilledNextCalls?: number;
  readonly returnedEntries?: number;
  readonly yieldedEntries?: number;
  readonly emptySoFar?: boolean;
}
export type ToyStorageOperationState = { -readonly [K in keyof ToyStorageOperationDiagnostic]: ToyStorageOperationDiagnostic[K] };

let enabled = false;
const observations = new WeakMap<object, Readonly<ToyStorageOperationDiagnostic>>();
const phases = ['window-open', 'worker-operation', 'directory-enumeration', 'stream-write'];
const steps: readonly ToyStorageOperationStep[] = ['initial', 'get-root', 'resolve-path', 'create-worker', 'worker-open', 'get-directory', 'get-file',
  'check-sync-access-method', 'create-sync-access-handle', 'truncate', 'write', 'flush', 'close', 'abort-close', 'cleanup-close',
  'create-iterator', 'get-async-iterator-method', 'call-async-iterator', 'get-sync-iterator-method', 'call-sync-iterator', 'get-next-method',
  'call-next', 'await-next', 'get-return-method', 'call-return', 'await-return', 'filter-entry-kind', 'yield-entry',
  'resolve-target-name', 'create-target', 'open-writer', 'read-source', 'write-chunk', 'close-writer', 'readback-file'];
const safeName = (name: unknown): string | null => typeof name === 'string' && /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(name) ? name : null;
const own = (value: object, key: string): unknown => {
  const descriptor = Object.getOwnPropertyDescriptor(value, key);
  return descriptor && 'value' in descriptor ? descriptor.value : undefined;
};

export function configureToyStorageOperationDiagnostics(value: boolean): void { enabled = value === true; }
export function isToyStorageOperationDiagnosticsEnabled(): boolean { return enabled; }
export function toyStorageNamespace(name: unknown): ToyStorageOperationDiagnostic['namespace'] {
  return name === 'werhd-streaming-resources' || name === 'geometry-cache-v2' ? name : 'other';
}
export function toyStorageTarget(name: unknown): Pick<ToyStorageOperationDiagnostic, 'targetName' | 'targetKind'> {
  const targetName = safeName(name);
  const targetKind = typeof name !== 'string' ? 'other' : /_committed1_[A-Za-z0-9_]+\.data$/.test(name) ? 'committed-resource-data'
    : /\.ready$/.test(name) ? 'ready-marker' : /^g2_[a-f0-9]{64}_/.test(name) ? 'geometry-member'
      : /(?:^\.|^tmp[-_.]|\.tmp$|\.partial$)/i.test(name) ? 'temporary' : 'other';
  return {targetName, targetKind};
}

/** No accessors, handles, buffers, arbitrary paths or unknown properties cross this boundary. */
export function readToyStorageOperationDiagnostic(value: unknown): Readonly<ToyStorageOperationDiagnostic> | undefined {
  try {
    if (!value || typeof value !== 'object') return;
    const phase = own(value, 'phase'), step = own(value, 'step'), last = own(value, 'lastCompletedStep');
    if (own(value, 'schemaVersion') !== 1 || !phases.includes(phase as string) || !steps.includes(step as ToyStorageOperationStep) ||
      !(last === null || steps.includes(last as ToyStorageOperationStep))) return;
    const out: ToyStorageOperationState = {schemaVersion: 1, phase: phase as ToyStorageOperationPhase,
      step: step as ToyStorageOperationStep, lastCompletedStep: last as ToyStorageOperationStep | null};
    for (const key of ['inputName', 'targetName'] as const) {
      const name = own(value, key);
      if (name !== undefined) { if (name !== null && safeName(name) !== name) return; out[key] = name as string | null; }
    }
    const namespace = own(value, 'namespace');
    if (namespace !== undefined) { if (!['werhd-streaming-resources', 'geometry-cache-v2', 'other'].includes(namespace as string)) return; out.namespace = namespace as ToyStorageOperationDiagnostic['namespace']; }
    const kind = own(value, 'targetKind');
    if (kind !== undefined) { if (!['committed-resource-data', 'ready-marker', 'geometry-member', 'temporary', 'other'].includes(kind as string)) return; out.targetKind = kind as ToyStorageOperationDiagnostic['targetKind']; }
    const method = own(value, 'iteratorMethod');
    if (method !== undefined) { if (method !== 'keys' && method !== 'values') return; out.iteratorMethod = method; }
    for (const key of ['pathDepth', 'completedDirectories', 'nextCalls', 'fulfilledNextCalls', 'returnedEntries', 'yieldedEntries'] as const) {
      const count = own(value, key);
      if (count !== undefined) { if (typeof count !== 'number' || !Number.isSafeInteger(count) || count < 0) return; out[key] = count; }
    }
    for (const key of ['fileHandleReturned', 'syncAccessAvailable', 'emptySoFar'] as const) {
      const flag = own(value, key);
      if (flag !== undefined) { if (typeof flag !== 'boolean') return; out[key] = flag; }
    }
    return Object.freeze(out);
  } catch { return; }
}

/** Side-table only: frozen native errors and their original own properties are retained. */
export function attachToyStorageOperationDiagnostic(error: unknown, value: unknown): void {
  if (!enabled) return;
  try {
    if (!error || typeof error !== 'object') return;
    const diagnostic = readToyStorageOperationDiagnostic(value);
    if (diagnostic) observations.set(error, diagnostic);
  } catch { /* A diagnostic must never replace the original operation result. */ }
}

/** Read the explicit primary/cause chain only, never cleanup siblings or foreign getters. */
export function getToyStorageOperationDiagnostic(error: unknown): Readonly<ToyStorageOperationDiagnostic> | undefined {
  if (!enabled) return;
  try {
    const seen = new Set<object>();
    for (let current = error, depth = 0; current && typeof current === 'object' && depth < 8 && !seen.has(current); depth++) {
      seen.add(current);
      const found = observations.get(current); if (found) return found;
      current = own(current, 'primaryFailure') ?? own(current, 'cause');
    }
  } catch { /* Unknown diagnostic shapes remain unavailable. */ }
}

export function attachToyStorageTarget(error: unknown, inputName: string, targetName?: string): void {
  if (!enabled) return;
  const existing = getToyStorageOperationDiagnostic(error);
  if (existing) attachToyStorageOperationDiagnostic(error, {...existing, inputName: safeName(inputName), ...toyStorageTarget(targetName ?? inputName)});
}
