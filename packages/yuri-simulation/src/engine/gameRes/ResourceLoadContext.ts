import type { DownloadAttemptFailure } from '../../network/HttpRequest';

export type ResourceLoadFamily = 'werhd' | 'cdn' | 'local';
export type ResourceSourceRole = 'main-site' | 'resource-site' | 'browser-storage';

export interface ResourceSourceAttempt {
  readonly sourceUrl: string;
  readonly outcome: 'succeeded' | 'failed' | 'cancelled';
  /** Last attempt's body bytes, including an incomplete body. */
  readonly bytesReceived: number;
  readonly attempts?: ReadonlyArray<Omit<DownloadAttemptFailure, 'message' | 'kind'> & { kind: DownloadAttemptFailure['kind'] | 'unknown' }>;
}

/** Scalar identity of the verified immutable root file, never a native handle or path. */
export interface ResourceDiskSourceContext {
  readonly cacheNamespace?: 'werhd-streaming-resources';
  readonly cacheName: string;
  readonly cacheStatus: 'hit' | 'miss';
  readonly dataBasename: string;
  readonly checksum: number;
  readonly storedBytes: number;
  /** Start of the current backing Blob within the immutable root file. */
  readonly rootOffset: number;
  readonly parentArchive?: string;
}

export interface ResourceLoadContext {
  family: ResourceLoadFamily;
  sourceRole: ResourceSourceRole;
  stage: string;
  baseUrl?: string;
  path?: string;
  fileName?: string;
  kind?: string;
  releaseId?: string;
  cacheStatus?: string;
  p2pFallback?: string;
  candidates?: readonly string[];
  sourceAttempts?: readonly ResourceSourceAttempt[];
  checksum?: number;
  actualChecksum?: number;
  receivedBytes?: number;
  storedBytes?: number;
  cacheName?: string;
  sourceUrl?: string;
  memoryCompression?: boolean;
  memoryCompressionAtMount?: boolean;
  /** Requested byte range relative to the retained archive Blob. */
  readOffset?: number;
  readLength?: number;
  diskSource?: Readonly<ResourceDiskSourceContext>;
  /** Requests made for this file, including the failed last one. */
  attempts?: number;
  /** Body bytes received by the last attempt before it failed. */
  bytesReceived?: number;
  /** One line per failed attempt: kind, HTTP status and received bytes. */
  attemptHistory?: readonly string[];
  /** Message of the last failed attempt. */
  lastError?: string;
}

type AttemptCarrier = {
  message?: string;
  bytesRead?: number;
  attempts?: readonly DownloadAttemptFailure[];
  kind?: DownloadAttemptFailure['kind'];
  statusCode?: number;
  cause?: unknown;
};

/** What a failed (and possibly retried) download reports about its attempts. */
export function describeDownloadAttempts(
  error: unknown,
): Pick<ResourceLoadContext, 'attempts' | 'bytesReceived' | 'attemptHistory' | 'lastError'> {
  if (typeof error !== 'object' || error === null) return {};
  const { attempts, bytesRead, message } = error as AttemptCarrier;
  const bytesReceived = attempts?.length ? attempts[attempts.length - 1].bytesRead : bytesRead;
  return {
    attempts: attempts?.length ?? 1,
    ...(typeof bytesReceived === 'number' ? { bytesReceived } : {}),
    ...(attempts?.length
      ? {
          attemptHistory: attempts.map(
            (item) => `#${item.attempt} ${item.kind}${item.statusCode ? ' ' + item.statusCode : ''} ${item.bytesRead}B`,
          ),
        }
      : {}),
    ...(typeof message === 'string' ? { lastError: message.slice(0, 300) } : {}),
  };
}

export function describeResourceSourceAttempt(
  sourceUrl: string,
  outcome: ResourceSourceAttempt['outcome'],
  bytesReceived: number,
  error?: unknown,
  recoveredAttempts: readonly DownloadAttemptFailure[] = [],
): ResourceSourceAttempt {
  let cause = error;
  let downloadError: AttemptCarrier | undefined;
  for (let depth = 0; depth < 6 && cause && typeof cause === 'object'; depth++) {
    const candidate = cause as AttemptCarrier;
    if (candidate.kind || candidate.statusCode !== undefined || candidate.bytesRead !== undefined || candidate.attempts?.length) {
      downloadError = candidate;
      break;
    }
    cause = candidate.cause;
  }
  bytesReceived = downloadError?.bytesRead ?? bytesReceived;
  const failedAttempts = downloadError?.attempts ?? recoveredAttempts;
  const attempts: NonNullable<ResourceSourceAttempt['attempts']>[number][] = failedAttempts
    .map(({ attempt, kind, statusCode, bytesRead }) => ({ attempt, kind, ...(statusCode === undefined ? {} : { statusCode }), bytesRead }));
  if (outcome === 'failed' && !downloadError?.attempts?.length) {
    const statusCode = downloadError?.statusCode;
    attempts.push({
      attempt: attempts.length + 1,
      kind: downloadError?.kind ?? 'unknown',
      ...(statusCode === undefined ? {} : { statusCode }),
      bytesRead: bytesReceived,
    });
  }
  return { sourceUrl, outcome, bytesReceived, ...(attempts.length ? { attempts } : {}) };
}

const resourceLoadContextSymbol = Symbol.for('ra2web.resourceLoadContext');
const contextsByError = new WeakMap<object, ResourceLoadContext>();
const diskSourcesByBlob = new WeakMap<Blob, Readonly<ResourceDiskSourceContext>>();
const diskNamespaces = new WeakMap<object, 'werhd-streaming-resources'>();

export function registerDiskResourceCacheNamespace(directory: object, namespace: 'werhd-streaming-resources'): void {
  diskNamespaces.set(directory, namespace);
}

export function getDiskResourceCacheNamespace(directory: object): 'werhd-streaming-resources' | undefined {
  return diskNamespaces.get(directory);
}

/** Copy only bounded primitives. Invalid optional diagnostics never change a resource read. */
export function copyResourceDiskSourceContext(source: Readonly<ResourceDiskSourceContext>): Readonly<ResourceDiskSourceContext> | undefined {
  try {
    const { cacheName, cacheStatus, dataBasename, checksum, storedBytes, rootOffset, cacheNamespace, parentArchive } = source;
    if (typeof cacheName !== 'string' || typeof dataBasename !== 'string' ||
      !/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(cacheName) ||
      !dataBasename.startsWith(cacheName) || dataBasename.length > 256 ||
      !/^_committed1_e(?:none|[0-9a-f]{8})_[0-9a-f]{32}\.data$/.test(dataBasename.slice(cacheName.length)) ||
      (cacheStatus !== 'hit' && cacheStatus !== 'miss') ||
      !Number.isSafeInteger(checksum) || checksum < 0 || checksum > 0xffffffff ||
      !Number.isSafeInteger(storedBytes) || storedBytes < 0 ||
      !Number.isSafeInteger(rootOffset) || rootOffset < 0 || rootOffset > storedBytes ||
      (cacheNamespace !== undefined && cacheNamespace !== 'werhd-streaming-resources') ||
      (parentArchive !== undefined && (typeof parentArchive !== 'string' ||
        !/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(parentArchive)))) return;
    return Object.freeze({ cacheName, cacheStatus, dataBasename, checksum, storedBytes, rootOffset,
      ...(cacheNamespace === undefined ? {} : { cacheNamespace }),
      ...(parentArchive === undefined ? {} : { parentArchive }),
    });
  } catch { return undefined; }
}

export function registerBlobDiskResourceSource(blob: Blob, source: Readonly<ResourceDiskSourceContext>): void {
  const copy = copyResourceDiskSourceContext(source);
  if (copy) diskSourcesByBlob.set(blob, copy);
}

export function getBlobDiskResourceSource(blob: Blob): Readonly<ResourceDiskSourceContext> | undefined {
  return diskSourcesByBlob.get(blob);
}

type ResourceLoadContextCarrier = {
  readonly [resourceLoadContextSymbol]?: ResourceLoadContext;
  readonly cause?: unknown;
};

function isContextCarrier(value: unknown): value is ResourceLoadContextCarrier {
  return typeof value === 'object' && value !== null;
}

export function attachResourceLoadContext<T extends object>(error: T, context: ResourceLoadContext): T {
  // Native errors may be sealed. Diagnostic enrichment must preserve their identity.
  contextsByError.set(error, context);
  const descriptor = Object.getOwnPropertyDescriptor(error, resourceLoadContextSymbol);
  if ((!descriptor && Object.isExtensible(error)) || descriptor?.configurable) {
    Object.defineProperty(error, resourceLoadContextSymbol, {
      configurable: true,
      enumerable: false,
      value: context,
      writable: false,
    });
  }
  return error;
}

export function getResourceLoadContext(error: unknown): ResourceLoadContext | undefined {
  let current = error;
  for (let depth = 0; depth < 8 && isContextCarrier(current); depth += 1) {
    const context = contextsByError.get(current) ?? current[resourceLoadContextSymbol];
    if (context) return context;
    current = current.cause;
  }
}
