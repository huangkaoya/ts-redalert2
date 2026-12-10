import { IOError } from './IOError';

export type StorageFailureCode =
  | 'quota-exceeded' | 'entry-not-found' | 'permission-denied' | 'invalid-state'
  | 'locked' | 'unsupported' | 'native-unknown' | 'native-operation-failed';

export type StorageOperation =
  | 'enumerate-directory' | 'create-directory' | 'create-file' | 'open-writer'
  | 'read-file' | 'write-stream' | 'close-writer' | 'abort-writer' | 'delete-file'
  | 'worker-operation' | 'parse-request' | 'validate-state' | 'get-root'
  | 'get-directory' | 'get-file' | 'create-sync-access-handle' | 'truncate'
  | 'write' | 'flush' | 'close' | 'abort-close' | 'cleanup-close' | 'messageerror';

export function getNativeErrorName(reason: unknown): string {
  try {
    if (reason !== null && typeof reason === 'object' && 'name' in reason) {
      const name: unknown = Reflect.get(reason, 'name');
      if (typeof name === 'string') return name;
    }
  } catch { /* The operation error remains reportable when a property is inaccessible. */ }
  return '';
}

function failureCode(nativeName: string): StorageFailureCode {
  switch (nativeName) {
    case 'QuotaExceededError': case 'StorageQuotaError': return 'quota-exceeded';
    case 'NotFoundError': case 'FileNotFoundError': return 'entry-not-found';
    case 'NotAllowedError': case 'SecurityError': return 'permission-denied';
    case 'InvalidStateError': case 'InvalidAccessError': return 'invalid-state';
    case 'NoModificationAllowedError': return 'locked';
    case 'NotSupportedError': return 'unsupported';
    case 'UnknownError': return 'native-unknown';
    default: return 'native-operation-failed';
  }
}

export interface StorageOperationErrorOptions {
  readonly operation: StorageOperation;
  readonly resourceName?: string;
  /** Set only at a boundary that knows the selected backend. */
  readonly backend?: 'native-opfs';
  readonly nativeName?: string;
  readonly message?: string;
  readonly cause: unknown;
}

/** An actual filesystem operation failed. This type makes no claim that a cache is corrupt. */
export class StorageOperationError extends IOError {
  readonly code: StorageFailureCode;
  readonly operation: StorageOperation;
  readonly resourceName?: string;
  readonly backend?: 'native-opfs';
  readonly nativeName: string;

  constructor(options: StorageOperationErrorOptions) {
    const nativeName = options.nativeName ?? getNativeErrorName(options.cause);
    super(options.message ?? `Storage operation "${options.operation}" failed${nativeName ? ` (${nativeName})` : ''}`, { cause: options.cause });
    this.code = failureCode(nativeName);
    this.operation = options.operation;
    this.resourceName = options.resourceName;
    this.backend = options.backend;
    this.nativeName = nativeName;
  }
}

/** The input stream failed before a disk write was attempted for that chunk. */
export class StreamReadError extends Error {
  override name = 'StreamReadError';
  readonly operation = 'read-stream' as const;
  constructor(readonly resourceName: string, cause: unknown) {
    super(`Resource stream could not be read for "${resourceName}"`, { cause });
  }
}

/** Preserve cleanup failures without allowing them to replace the primary operation. */
export class StorageCleanupError extends AggregateError {
  readonly cleanupFailures: readonly unknown[];
  constructor(readonly primaryFailure: unknown, cleanupFailures: readonly unknown[], message: string) {
    super([primaryFailure, ...cleanupFailures], message, { cause: primaryFailure });
    this.cleanupFailures = Object.freeze([...cleanupFailures]);
  }
}

/** Follow only explicit primary/cause links. Aggregate siblings may be cleanup errors. */
export function getPrimaryStorageFailure(reason: unknown): StorageOperationError | undefined {
  const seen = new Set<object>();
  let current = reason;
  while (current !== null && typeof current === 'object' && !seen.has(current)) {
    if (current instanceof StorageOperationError) return current;
    seen.add(current);
    if (current instanceof StorageCleanupError) current = current.primaryFailure;
    else if (current instanceof Error) current = current.cause;
    else return undefined;
  }
}

/** Preserve a lower layer's precise operation and native backend when it already has one. */
export function storageOperationError(reason: unknown, operation: StorageOperation, resourceName?: string): unknown {
  if (getPrimaryStorageFailure(reason)) return reason;
  return new StorageOperationError({ operation, resourceName, cause: reason });
}
