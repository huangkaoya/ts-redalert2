import { StorageOperationError } from './StorageOperationError';
import {
  attachToyStorageOperationDiagnostic, getToyStorageOperationDiagnostic, isToyStorageOperationDiagnosticsEnabled,
  readToyStorageOperationDiagnostic, type ToyStorageOperationDiagnostic,
} from './ToyStorageOperationDiagnostic';

export type NativeDiskWriteStage =
  | 'parse-request' | 'validate-state' | 'get-root' | 'get-directory' | 'get-file'
  | 'create-sync-access-handle' | 'truncate' | 'write' | 'flush' | 'close'
  | 'abort-close' | 'cleanup-close' | 'messageerror';

export interface NativeDiskWriteContext {
  readonly schemaVersion: 1;
  readonly stage: NativeDiskWriteStage;
  readonly requestType: 'open' | 'write' | 'close' | 'abort' | null;
  readonly requestId: number | null;
  readonly pathDepth: number | null;
  readonly basename: string | null;
  readonly sequence: number | null;
  readonly offset: number;
}

export interface NativeDiskWriterError {
  readonly name: string;
  readonly message: string;
  readonly stack: string;
  readonly nativeDiskWriteContext?: NativeDiskWriteContext;
  readonly toyStorageOperation?: Readonly<ToyStorageOperationDiagnostic>;
}

function isContextRequestType(value: unknown): value is NativeDiskWriteContext['requestType'] {
  return value === null || value === 'open' || value === 'write' || value === 'close' || value === 'abort';
}

function isOptionalContextInteger(value: unknown, minimum: number): value is number | null {
  return value === null || (typeof value === 'number' && Number.isSafeInteger(value) && value >= minimum);
}

function isContextBasename(value: unknown): value is string | null {
  return value === null || (typeof value === 'string' && /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(value));
}

/** Copy only validated scalar metadata; diagnostics never retain a native handle or path. */
export function readNativeDiskWriteContext(value: unknown): NativeDiskWriteContext | undefined {
  try {
    if (value === null || typeof value !== 'object' ||
      Object.keys(value).sort().join(',') !== 'basename,offset,pathDepth,requestId,requestType,schemaVersion,sequence,stage') return undefined;
    const context = value as Record<string, unknown>;
    const { schemaVersion, stage, requestType, requestId, pathDepth, basename, sequence, offset } = context;
    if (schemaVersion !== 1 || typeof stage !== 'string' ||
      !['parse-request', 'validate-state', 'get-root', 'get-directory', 'get-file', 'create-sync-access-handle',
        'truncate', 'write', 'flush', 'close', 'abort-close', 'cleanup-close', 'messageerror'].includes(stage) ||
      !isContextRequestType(requestType) || !isOptionalContextInteger(requestId, 1) ||
      !isOptionalContextInteger(pathDepth, 1) || !isContextBasename(basename) ||
      !isOptionalContextInteger(sequence, 0) || (requestType === null) !== (requestId === null) ||
      (requestType === 'write') !== (sequence !== null) ||
      typeof offset !== 'number' || !Number.isSafeInteger(offset) || offset < 0) return undefined;
    return Object.freeze({ schemaVersion: 1, stage: stage as NativeDiskWriteStage, requestType,
      requestId, pathDepth, basename, sequence, offset });
  } catch { return undefined; /* Invalid diagnostic metadata must not replace the storage error. */ }
}

export function getNativeDiskWriteContext(reason: unknown): NativeDiskWriteContext | undefined {
  try {
    return reason !== null && typeof reason === 'object' && 'nativeDiskWriteContext' in reason
      ? readNativeDiskWriteContext(Reflect.get(reason, 'nativeDiskWriteContext')) : undefined;
  } catch { return undefined; }
}

export interface NativeDiskSyncAccessHandle {
  write(buffer: Uint8Array<ArrayBuffer>, options: { at: number }): number;
  truncate(size: number): void | Promise<void>;
  flush(): void | Promise<void>;
  close(): void | Promise<void>;
}

export interface NativeDiskSyncFileHandle {
  createSyncAccessHandle(): Promise<NativeDiskSyncAccessHandle>;
}

export type NativeDiskWriterRequest =
  | { readonly type: 'open'; readonly requestId: number; readonly path: readonly string[]; readonly toyStorageDiagnostics?: true }
  | { readonly type: 'write'; readonly requestId: number; readonly sequence: number; readonly chunk: ArrayBuffer }
  | { readonly type: 'close'; readonly requestId: number }
  | { readonly type: 'abort'; readonly requestId: number; readonly reason?: NativeDiskWriterError };

export function validateNativeDiskWriterPath(value: unknown): readonly string[] {
  if (!Array.isArray(value) || !value.length || value.some((part: unknown) =>
    typeof part !== 'string' || !part.length || part === '.' || part === '..' || /[\/\\\0]/.test(part)))
    throw new TypeError('Native disk writer requires a verified relative OPFS file path');
  return Object.freeze([...value] as string[]);
}

export function isNativeDiskSyncFileHandle(value: unknown): value is NativeDiskSyncFileHandle {
  return value !== null && typeof value === 'object' &&
    'createSyncAccessHandle' in value && typeof value.createSyncAccessHandle === 'function';
}

export type NativeDiskWriterResponse =
  | { readonly type: 'ready'; readonly requestId: number }
  | { readonly type: 'written'; readonly requestId: number; readonly sequence: number; readonly bytesWritten: number }
  | { readonly type: 'closed'; readonly requestId: number }
  | { readonly type: 'aborted'; readonly requestId: number }
  | { readonly type: 'error'; readonly requestId: number; readonly error: NativeDiskWriterError; readonly cleanupError?: NativeDiskWriterError }
  | { readonly type: 'fatal'; readonly error: NativeDiskWriterError; readonly cleanupError?: NativeDiskWriterError };

export function serializeNativeDiskWriterError(reason: unknown, context?: NativeDiskWriteContext,
  toyDiagnostic?: ToyStorageOperationDiagnostic): NativeDiskWriterError {
  function field(name: 'name' | 'message' | 'stack'): string {
    try {
      if (reason !== null && typeof reason === 'object' && name in reason) {
        const value: unknown = Reflect.get(reason, name);
        if (typeof value === 'string') return value;
      }
    } catch { /* The transport must still report errors with inaccessible properties. */ }
    return '';
  }
  let message = field('message');
  if (!message) {
    try { message = String(reason); }
    catch { message = 'Unreadable native disk writer error'; }
  }
  const detail = readNativeDiskWriteContext(context) ?? getNativeDiskWriteContext(reason);
  const toy = isToyStorageOperationDiagnosticsEnabled()
    ? readToyStorageOperationDiagnostic(toyDiagnostic) ?? getToyStorageOperationDiagnostic(reason) : undefined;
  return { name: field('name') || 'Error', message, stack: field('stack'),
    ...(detail === undefined ? {} : { nativeDiskWriteContext: detail }),
    ...(toy === undefined ? {} : { toyStorageOperation: toy }) };
}

export function restoreNativeDiskWriterError(value: NativeDiskWriterError): StorageOperationError {
  const context = getNativeDiskWriteContext(value);
  const error = new StorageOperationError({
    operation: context?.stage ?? 'worker-operation',
    resourceName: context?.basename ?? undefined,
    backend: 'native-opfs',
    nativeName: value.name,
    message: value.message,
    cause: value,
  });
  error.name = value.name;
  if (value.stack) error.stack = value.stack;
  if (context) Object.defineProperty(error, 'nativeDiskWriteContext', { value: context, enumerable: true });
  try { attachToyStorageOperationDiagnostic(error, Object.getOwnPropertyDescriptor(value, 'toyStorageOperation')?.value); }
  catch { /* Optional diagnostics never alter the restored native error. */ }
  return error;
}

function isError(value: unknown): value is NativeDiskWriterError {
  return value !== null && typeof value === 'object' &&
    'name' in value && typeof value.name === 'string' &&
    'message' in value && typeof value.message === 'string' &&
    'stack' in value && typeof value.stack === 'string';
}

export function isNativeDiskWriterResponse(value: unknown): value is NativeDiskWriterResponse {
  if (!value || typeof value !== 'object' || !('type' in value)) return false;
  if (value.type === 'fatal') return 'error' in value && isError(value.error) &&
    (!('cleanupError' in value) || isError(value.cleanupError));
  if (!('requestId' in value) || !Number.isSafeInteger(value.requestId) || Number(value.requestId) < 1) return false;
  switch (value.type) {
    case 'ready': case 'closed': case 'aborted': return true;
    case 'written': return 'sequence' in value && Number.isSafeInteger(value.sequence) && Number(value.sequence) >= 0 &&
      'bytesWritten' in value && Number.isSafeInteger(value.bytesWritten) && Number(value.bytesWritten) >= 0;
    case 'error': return 'error' in value && isError(value.error) &&
      (!('cleanupError' in value) || isError(value.cleanupError));
    default: return false;
  }
}

export function parseNativeDiskWriterRequest(value: unknown): NativeDiskWriterRequest {
  if (!value || typeof value !== 'object' || !('type' in value) ||
    !('requestId' in value) || !Number.isSafeInteger(value.requestId) || Number(value.requestId) < 1)
    throw new TypeError('Invalid native disk writer request');
  const requestId = Number(value.requestId);
  switch (value.type) {
    case 'open':
      return { type: 'open', requestId, path: validateNativeDiskWriterPath('path' in value ? value.path : undefined),
        ...('toyStorageDiagnostics' in value && value.toyStorageDiagnostics === true ? {toyStorageDiagnostics: true as const} : {}) };
    case 'write':
      if (!('sequence' in value) || !Number.isSafeInteger(value.sequence) || Number(value.sequence) < 0 ||
        !('chunk' in value) || !(value.chunk instanceof ArrayBuffer)) throw new TypeError('Invalid native disk writer chunk');
      return { type: 'write', requestId, sequence: Number(value.sequence), chunk: value.chunk };
    case 'close': return { type: 'close', requestId };
    case 'abort':
      if ('reason' in value && !isError(value.reason)) throw new TypeError('Invalid native disk writer abort reason');
      return { type: 'abort', requestId, ...('reason' in value ? { reason: value.reason as NativeDiskWriterError } : {}) };
    default: throw new TypeError('Unknown native disk writer operation');
  }
}
