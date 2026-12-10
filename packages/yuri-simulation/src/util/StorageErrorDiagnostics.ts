import { IOError } from '../data/vfs/IOError';
import { getNativeDiskWriteContext } from '../data/vfs/NativeDiskWriterProtocol';
import { StorageOperationError, StorageCleanupError } from '../data/vfs/StorageOperationError';
import { getStorageRuntimeDiagnostic } from '../data/vfs/StorageRuntimeDiagnostic';
import { getToyStorageOperationDiagnostic } from '../data/vfs/ToyStorageOperationDiagnostic';
import { getResourceLoadContext } from '../engine/gameRes/ResourceLoadContext';
import { isToyDiagnosticBuild } from '../diagnostics/ToyDiagnosticBuild';

export function getToyResourceStorageDiagnostic(error: unknown) {
  if (!isToyDiagnosticBuild()) return;
  const operation = getToyStorageOperationDiagnostic(error);
  if (operation && (operation.namespace === 'werhd-streaming-resources' || getResourceLoadContext(error))) return operation;
}

function field(value: unknown, key: string): unknown {
  try { return value !== null && typeof value === 'object' ? Reflect.get(value, key) : undefined; }
  catch { return undefined; }
}

function text(value: unknown, limit = 1024): string | undefined {
  return typeof value === 'string' ? value.slice(0, limit) : undefined;
}

/** Follow the primary failure only; aggregate siblings can be cleanup failures. */
export function primaryErrorChain(error: unknown): object[] {
  const chain: object[] = [];
  let current = error;
  while (current !== null && typeof current === 'object' && chain.length < 8 && !chain.includes(current)) {
    chain.push(current);
    current = current instanceof StorageCleanupError ? current.primaryFailure : field(current, 'cause');
  }
  return chain;
}

function errorSummary(error: unknown): Record<string, unknown> {
  return {
    name: text(field(error, 'name'), 128),
    message: text(field(error, 'message')) ?? (typeof error === 'string' ? error.slice(0, 1024) : undefined),
    stack: text(field(error, 'stack'), 2048),
  };
}

/** Only explicitly typed cleanup owners participate, never arbitrary aggregate siblings. */
function cleanupSummaries(chain: readonly object[]): {
  cleanupFailures: string[];
  cleanupFailuresTruncated: boolean;
  cleanupFailureEntryCount: number;
} | undefined {
  const layers = chain.filter((entry): entry is StorageCleanupError => entry instanceof StorageCleanupError);
  if (!layers.length) return undefined;
  const seen = new Set<unknown>();
  const summaries: string[] = [];
  let inspected = 0;
  let truncated = false;
  let entries = 0;
  for (const layer of layers) entries += layer.cleanupFailures.length;
  for (const layer of layers) {
    for (const failure of layer.cleanupFailures) {
      if (inspected++ >= 32) { truncated = true; break; }
      if (seen.has(failure)) continue;
      seen.add(failure);
      if (summaries.length >= 4) { truncated = true; continue; }
      const causes = primaryErrorChain(failure).slice(0, 3);
      summaries.push(JSON.stringify((causes.length ? causes : [failure]).map(errorSummary)));
    }
    if (inspected > 32) break;
  }
  return { cleanupFailures: summaries, cleanupFailuresTruncated: truncated, cleanupFailureEntryCount: entries };
}

/** Bounded scalar copies; resource names are basenames, never native handles or buffers. */
export function getStorageErrorDiagnostics(error: unknown): Record<string, unknown> | undefined {
  try {
    const chain = primaryErrorChain(error);
    const primary = chain.find((entry): entry is StorageOperationError => entry instanceof StorageOperationError);
    const runtimeLayers = chain.map(getStorageRuntimeDiagnostic).filter(entry => entry !== undefined);
    const runtime = runtimeLayers.length ? Object.assign({}, ...runtimeLayers.slice().reverse()) : undefined;
    if (!primary && !runtime && !chain.some(entry => entry instanceof IOError || entry instanceof StorageCleanupError)) return undefined;
    const worker = chain.map(getNativeDiskWriteContext).find(context => context !== undefined);
    const cleanup = cleanupSummaries(chain);
    return {
      schemaVersion: 1,
      primaryFailure: primary ? {
        ...errorSummary(primary),
        code: primary.code,
        operation: primary.operation,
        nativeName: text(primary.nativeName, 128),
        backend: primary.backend,
        resourceName: text(primary.resourceName?.split(/[\\/]/).pop()?.split(/[?#]/)[0], 256),
      } : undefined,
      nativeDiskWriteContext: worker,
      storageRuntimeDiagnostic: runtime,
      // Sentry normalizes extras to depth 3. Encode the bounded nested summaries
      // as strings so native causes/stacks survive the actual envelope.
      errorChain: chain.map(entry => JSON.stringify(errorSummary(entry))),
      ...cleanup,
    };
  } catch { return undefined; }
}
