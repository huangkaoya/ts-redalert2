export type StorageAdapter = 'native' | 'indexeddb' | 'cache';
export type StorageWriterStrategy = 'async-create-writable' | 'native-sync-worker';

/** Observed storage choices and iterator progress at the failure; never native handles. */
export interface StorageRuntimeDiagnostic {
  readonly schemaVersion: 1;
  readonly adapter?: StorageAdapter;
  readonly writerStrategy?: StorageWriterStrategy;
  readonly directoryMethod?: 'keys' | 'values';
  readonly directoryStage?: 'create-iterator' | 'get-iterator' | 'next' | 'return';
  readonly directoryReturnedEntries?: number;
  readonly directoryYieldedEntries?: number;
}

type DiagnosticUpdate = { -readonly [K in keyof Omit<StorageRuntimeDiagnostic, 'schemaVersion'>]?: StorageRuntimeDiagnostic[K] };
const diagnostics = new WeakMap<object, Readonly<StorageRuntimeDiagnostic>>();

function isObject(value: unknown): value is object {
  return value !== null && (typeof value === 'object' || typeof value === 'function');
}

/** Read own data properties only. Instrumentation must never invoke an optional getter. */
function ownValue(source: object, key: keyof DiagnosticUpdate): unknown {
  const descriptor = Object.getOwnPropertyDescriptor(source, key);
  return descriptor && 'value' in descriptor ? descriptor.value : undefined;
}

/** Side-table metadata preserves the original exception, its cause and frozen objects. */
export function attachStorageRuntimeDiagnostic(target: unknown, diagnostic: Partial<StorageRuntimeDiagnostic> | undefined): void {
  try {
    if (!isObject(target) || !isObject(diagnostic)) return;
    const value: DiagnosticUpdate = {};
    const adapter = ownValue(diagnostic, 'adapter');
    if (adapter === 'native' || adapter === 'indexeddb' || adapter === 'cache') value.adapter = adapter;
    const writer = ownValue(diagnostic, 'writerStrategy');
    if (writer === 'async-create-writable' || writer === 'native-sync-worker') value.writerStrategy = writer;
    const method = ownValue(diagnostic, 'directoryMethod');
    if (method === 'keys' || method === 'values') value.directoryMethod = method;
    const stage = ownValue(diagnostic, 'directoryStage');
    if (stage === 'create-iterator' || stage === 'get-iterator' || stage === 'next' || stage === 'return') value.directoryStage = stage;
    for (const key of ['directoryReturnedEntries', 'directoryYieldedEntries'] as const) {
      const count = ownValue(diagnostic, key);
      if (typeof count === 'number' && Number.isSafeInteger(count) && count >= 0) value[key] = count;
    }
    if (!Object.keys(value).length) return;
    diagnostics.set(target, Object.freeze({ ...diagnostics.get(target), ...value, schemaVersion: 1 }));
  } catch { /* Diagnostics cannot replace the operation's original error. */ }
}

export function getStorageRuntimeDiagnostic(target: unknown): Readonly<StorageRuntimeDiagnostic> | undefined {
  try { return isObject(target) ? diagnostics.get(target) : undefined; }
  catch { return undefined; }
}
