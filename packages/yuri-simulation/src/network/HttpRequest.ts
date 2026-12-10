import { OperationCanceledError, type CancellationToken } from '@puzzl/core/lib/async/cancellation';
import { createDownloadGroup, DownloadStallError, watchDownloadActivity, type DownloadActivity, type DownloadStateListener } from './downloadActivity';

export type FetchResultType = 'binary' | 'json' | 'text';

export type FetchRequest<T extends FetchResultType = FetchResultType> = {
  url: string;
  type: T;
};

export type HttpRetryPolicy = {
  /** Additional attempts after the first one. */
  retries?: number;
  /** Base delay before each additional attempt; the last value repeats. */
  delaysMs?: readonly number[];
};

export type HttpRequestOptions = {
  allowHtmlMimeType?: boolean;
  body?: BodyInit | null;
  /** HTTP cache mode of the request, for example 'reload' to bypass a cached body. */
  cache?: RequestCache;
  headers?: HeadersInit;
  method?: string;
  /** Idle activity budget for bodiless GETs; an entire active transfer has no deadline. */
  idleTimeoutMs?: number;
  /**
   * A retried attempt first reports the bytes of the abandoned attempt as a
   * negative amount, so accumulated progress stays consistent.
   */
  onProgress?: (bytes: number, totalBytes?: number) => void;
  /** Observes a live response attempt, excluding retry delays and body parsing. */
  onDownloadStateChange?: DownloadStateListener;
  /** Opt-in retry for idempotent GET requests. Off unless requested. */
  retry?: boolean | HttpRetryPolicy;
};

export type DownloadFailureKind = 'network' | 'stream' | 'status' | 'mime' | 'digest' | 'stall';

export type DownloadAttemptFailure = {
  attempt: number;
  kind: DownloadFailureKind;
  message: string;
  statusCode?: number;
  bytesRead: number;
};

export const DEFAULT_HTTP_RETRY_POLICY: Required<HttpRetryPolicy> = {
  retries: 3,
  delaysMs: [500, 1500, 4000],
};

const RETRYABLE_STATUS_CODES = new Set([408, 429]);
const recoveredDownloadAttempts = new WeakMap<Uint8Array, readonly DownloadAttemptFailure[]>();

/** Earlier failed HTTP attempts of these successfully received bytes, if any. */
export function getRecoveredDownloadAttempts(bytes: Uint8Array): readonly DownloadAttemptFailure[] {
  return recoveredDownloadAttempts.get(bytes) ?? [];
}

function isBodilessGet(options?: HttpRequestOptions): boolean {
  return options?.body == null && (!options?.method || options.method.toUpperCase() === 'GET');
}

// @puzzl's public registration API has no unregister. Releasing this slot leaves
// only an inert wrapper on the token, without retaining the finished transfer.
function registerCancellation(cancelToken: CancellationToken | undefined, callback: () => void): () => void {
  let current: (() => void) | undefined = callback;
  cancelToken?.register(() => current?.());
  return () => { current = undefined; };
}

export function isRetryableDownloadError(error: unknown): error is DownloadError {
  if (!(error instanceof DownloadError)) return false;
  if (error.kind === 'network' || error.kind === 'stream' || error.kind === 'stall') return true;
  if (error.kind !== 'status' || error.statusCode === undefined) return false;
  return RETRYABLE_STATUS_CODES.has(error.statusCode) || error.statusCode >= 500;
}

function resolveRetryPolicy(options?: HttpRequestOptions): Required<HttpRetryPolicy> | undefined {
  const retry = options?.retry;
  if (!retry) return undefined;
  // Only a bodiless GET is safe to repeat without knowing the endpoint.
  if (!isBodilessGet(options)) return undefined;
  if (retry === true) return DEFAULT_HTTP_RETRY_POLICY;
  const retries = Number.isFinite(retry.retries) ? Math.max(0, Math.floor(retry.retries as number)) : DEFAULT_HTTP_RETRY_POLICY.retries;
  const delaysMs = retry.delaysMs?.length ? retry.delaysMs : DEFAULT_HTTP_RETRY_POLICY.delaysMs;
  return { retries, delaysMs };
}

function retryDelayMs(policy: Required<HttpRetryPolicy>, retryIndex: number): number {
  const base = policy.delaysMs[Math.min(retryIndex, policy.delaysMs.length - 1)] ?? 0;
  // Spread simultaneous clients that failed together (for example at a release).
  return Math.round(base * (0.8 + Math.random() * 0.4));
}

function reportRetryRecovered(url: string, failures: DownloadAttemptFailure[]): void {
  if (typeof window === 'undefined') return;
  const last = failures[failures.length - 1];
  const summary = `Recovered after ${failures.length} failed attempt(s); last: ${last.message}`;
  try {
    // Before the client UI is ready the startup check records this as an
    // observation; afterwards the incident reporter keeps it as a breadcrumb.
    window.__ra2webStartupLoadCheck?.observe?.('retry-recovered', summary, url, 'client-recovery');
    window.__ra2webClientIncidentReporter?.addBreadcrumb?.('http_retry', 'Fetch recovered by retry', {
      url,
      failedAttempts: failures.length,
      lastKind: last.kind,
      lastStatusCode: last.statusCode,
      lastBytesRead: last.bytesRead,
    });
    // For diagnostics tools and browser tests; nothing in the client listens.
    if (typeof CustomEvent === 'function') {
      window.dispatchEvent?.(
        new CustomEvent('ra2web:http-retry-recovered', {
          detail: { url, failedAttempts: failures.length, lastKind: last.kind },
        }),
      );
    }
  } catch (e) {}
}

type ErrorLike = {
  name?: string;
  message?: string;
};

type ParsedFetchResult<T extends FetchResultType> = T extends 'binary' ? Uint8Array : T extends 'json' ? unknown : string;

type FetchLifecycle = 'awaiting-response' | 'streaming-body' | 'body-complete';

function reportFetchAbort(url: string, lifecycle: FetchLifecycle): void {
  if (typeof window === 'undefined') return;
  window.__ra2webClientIncidentReporter?.addBreadcrumb?.('http_abort', 'Fetch aborted by cancellation', {
    lifecycle,
    url,
  });
}

export interface FetchStreamResponse {
  readonly body: ReadableStream<Uint8Array>;
  readonly totalBytes: number | undefined;
}

export class HttpRequest {
  /** The disk writer owns consumption/cancellation; no retry can replace bytes already handed to it. */
  async fetchStream(
    url: string,
    cancelToken?: CancellationToken,
    options?: HttpRequestOptions,
  ): Promise<FetchStreamResponse> {
    if (cancelToken?.isCancelled()) throw new OperationCanceledError(cancelToken);
    const setDownloading = createDownloadGroup(options?.onDownloadStateChange)();
    const abortController = new AbortController();
    let lifecycle: FetchLifecycle = 'awaiting-response';
    let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
    let output: ReadableStreamDefaultController<Uint8Array> | undefined;
    let activity: DownloadActivity | undefined;
    let bytesRead = 0;
    let finished = false;
    let stopping: Promise<void> | undefined;
    let releaseCancellation = () => {};
    let rejectCancellation: ((error: OperationCanceledError) => void) | undefined;
    const cancellation = cancelToken ? new Promise<never>((_, reject) => { rejectCancellation = reject; }) : undefined;
    void cancellation?.catch(() => {});
    const disposeActivity = () => { activity?.dispose(); activity = undefined; };
    const release = () => {
      disposeActivity();
      releaseCancellation();
      rejectCancellation = undefined;
      setDownloading(false);
    };
    const releaseReader = () => { try { reader?.releaseLock(); } catch (e) {} };
    const stopTransfer = (reason?: unknown): Promise<void> => {
      if (stopping) return stopping;
      // Claim one cleanup promise before entering a source's cancellation
      // callback. Cancel its reader before aborting fetch: aborting first errors
      // the body with AbortError, which would look like a second disk failure.
      stopping = Promise.resolve().then(() => {
        let cancelled: Promise<void> | undefined;
        try { cancelled = reader?.cancel(reason); }
        finally { try { abortController.abort(); } catch (e) {} }
        return cancelled;
      }).then(() => {}).finally(releaseReader);
      void stopping.catch(() => {});
      return stopping;
    };
    const beginActivity = () => {
      if (isBodilessGet(options)) {
        activity = watchDownloadActivity(() => { void stopTransfer().catch(() => {}); }, options?.idleTimeoutMs);
      }
    };
    const wait = <T>(work: Promise<T>): Promise<T> => {
      const cancellable = cancellation ? Promise.race([cancellation, work]) : work;
      return activity ? activity.wait(cancellable) : cancellable;
    };
    const failure = (error: unknown, kind: 'network' | 'stream'): unknown => {
      if (cancelToken?.isCancelled() || error instanceof OperationCanceledError) {
        return new OperationCanceledError(cancelToken as CancellationToken);
      }
      if (activity?.stalled || error instanceof DownloadStallError) {
        return new DownloadError(error instanceof DownloadStallError ? error.message : 'Download stopped making progress',
          undefined, undefined, 'stall', bytesRead, url);
      }
      if (error instanceof DownloadError) return error;
      const details = error as ErrorLike;
      if (abortController.signal.aborted || details.name === 'AbortError' ||
          (error instanceof DOMException && error.code === DOMException.ABORT_ERR)) {
        return new OperationCanceledError(cancelToken as CancellationToken);
      }
      return new DownloadError(kind === 'network' ? `Streaming fetch failed for "${url}"` : details.message,
        { cause: error }, undefined, kind, bytesRead, url);
    };
    releaseCancellation = registerCancellation(cancelToken, () => {
      const error = new OperationCanceledError(cancelToken as CancellationToken);
      rejectCancellation?.(error);
      try { output?.error(error); } catch (e) {}
      finished = true;
      reportFetchAbort(url, lifecycle);
      release();
      void stopTransfer(error).finally(release).catch(() => {});
    });
    if (finished) releaseCancellation();
    try {
      if (cancelToken?.isCancelled()) throw new OperationCanceledError(cancelToken);
      beginActivity();
      setDownloading(true);
      const response = await wait(fetch(url, {
        signal: abortController.signal,
        ...(options?.cache ? { cache: options.cache } : {}),
        body: options?.body,
        method: options?.method,
        headers: options?.headers,
      }));
      disposeActivity();
      reader = response.body?.getReader();
      if (!response.ok) {
        throw new DownloadError(`Fetch failed with status ${response.status}: ${response.statusText}`,
          undefined, response.status, 'status', 0, url);
      }
      if (response.headers.get('Content-Type')?.split(';')[0].trim() === 'text/html' && !options?.allowHtmlMimeType) {
        throw new DownloadError('Fetch failed with invalid mime type "text/html"', undefined, undefined, 'mime', 0, url);
      }
      if (!reader) throw new DownloadError(`Streaming response body is missing for "${url}"`, undefined, undefined, 'stream', 0, url);
      lifecycle = 'streaming-body';
      const length = response.headers.get('Content-Length');
      const totalBytes = !response.headers.get('Content-Encoding') && length !== null ? Number(length) : undefined;
      const body = new ReadableStream<Uint8Array>({
        start(controller) { output = controller; },
        async pull(controller) {
          if (finished) return;
          // The watchdog runs only while the consumer waits for network bytes.
          // Disk writes and backpressure between pulls must not spend its budget.
          beginActivity();
          try {
            for (;;) {
              const chunk = await wait(reader!.read());
              if (finished) return;
              if (chunk.done) {
                lifecycle = 'body-complete';
                finished = true;
                controller.close();
                return;
              }
              if (!chunk.value.length) continue;
              bytesRead += chunk.value.length;
              disposeActivity();
              controller.enqueue(chunk.value);
              return;
            }
          } catch (error) {
            const reason = failure(error, 'stream');
            finished = true;
            setDownloading(false);
            try { controller.error(reason); } catch (e) {}
            await stopTransfer(reason).catch(() => {});
          } finally {
            disposeActivity();
            if (finished) { release(); releaseReader(); }
          }
        },
        async cancel(reason) {
          finished = true;
          release();
          try { await stopTransfer(reason); }
          finally { release(); }
        },
      }, { highWaterMark: 0 });
      return { body, totalBytes };
    } catch (error) {
      const reason = failure(error, 'network');
      finished = true;
      release();
      try { await stopTransfer(reason); } catch (e) {}
      release();
      throw reason;
    }
  }

  async fetchText(url: string, cancelToken?: CancellationToken, options?: HttpRequestOptions) {
    return await this.fetchAndParse(
      {
        url,
        type: 'text',
      },
      cancelToken,
      options,
    );
  }

  async fetchBinary(url: string, cancelToken?: CancellationToken, options?: HttpRequestOptions) {
    return await this.fetchAndParse(
      {
        url,
        type: 'binary',
      },
      cancelToken,
      options,
    );
  }

  async fetchJson(url: string, cancelToken?: CancellationToken, options?: HttpRequestOptions) {
    return await this.fetchAndParse(
      {
        url,
        type: 'json',
      },
      cancelToken,
      options,
    );
  }

  async fetchHtml(url: string, cancelToken?: CancellationToken, options?: HttpRequestOptions) {
    return await this.fetchAndParse(
      {
        url,
        type: 'text',
      },
      cancelToken,
      {
        ...options,
        allowHtmlMimeType: true,
      },
    );
  }

  async fetchAndParse<T extends FetchResultType>(
    request: FetchRequest<T>,
    cancelToken?: CancellationToken,
    options?: HttpRequestOptions,
  ): Promise<ParsedFetchResult<T>> {
    const raw = await this.fetchRaw(request.url, cancelToken, options);
    return this.parseResult(request.type, raw) as ParsedFetchResult<T>;
  }

  async fetchRaw(url: string, cancelToken?: CancellationToken, options?: HttpRequestOptions) {
    const policy = resolveRetryPolicy(options);
    if (!policy) return await this.fetchRawOnce(url, cancelToken, options);

    const failures: DownloadAttemptFailure[] = [];
    let wake: (() => void) | undefined;
    const releaseCancellation = registerCancellation(cancelToken, () => wake?.());
    try {
      for (let attempt = 1; ; attempt++) {
        let reportedBytes = 0;
        try {
          const result = await this.fetchRawOnce(url, cancelToken, {
            ...options,
            onProgress: (bytes, totalBytes) => {
              reportedBytes += bytes;
              options?.onProgress?.(bytes, totalBytes);
            },
          });
          if (failures.length) {
            recoveredDownloadAttempts.set(result, failures.slice());
            reportRetryRecovered(url, failures);
          }
          return result;
        } catch (e: unknown) {
          if (!(e instanceof DownloadError)) throw e;
          failures.push({
            attempt,
            kind: e.kind ?? 'network',
            message: e.message,
            statusCode: e.statusCode,
            bytesRead: e.bytesRead ?? 0,
          });
          e.attempts = failures.slice();
          // No abandoned attempt, including the last one, counts as loaded data.
          if (reportedBytes) options?.onProgress?.(-reportedBytes);
          if (!isRetryableDownloadError(e) || attempt > policy.retries) throw e;
          if (cancelToken?.isCancelled()) throw new OperationCanceledError(cancelToken);
          await new Promise<void>((resolve) => {
            const timer = setTimeout(resolve, retryDelayMs(policy, attempt - 1));
            wake = () => {
              clearTimeout(timer);
              resolve();
            };
          });
          wake = undefined;
          if (cancelToken?.isCancelled()) throw new OperationCanceledError(cancelToken);
        }
      }
    } finally {
      wake = undefined;
      releaseCancellation();
    }
  }

  private async fetchRawOnce(url: string, cancelToken?: CancellationToken, options?: HttpRequestOptions) {
    if (cancelToken?.isCancelled()) throw new OperationCanceledError(cancelToken);
    const setDownloading = createDownloadGroup(options?.onDownloadStateChange)();
    const abortController = new AbortController();
    let lifecycle: FetchLifecycle = 'awaiting-response';
    let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
    const stopTransfer = () => {
      try { abortController.abort(); } catch (e) {}
      try { void reader?.cancel().catch(() => {}); } catch (e) {}
    };
    let activity: DownloadActivity | undefined = isBodilessGet(options)
      ? watchDownloadActivity(stopTransfer, options?.idleTimeoutMs)
      : undefined;
    let rejectCancellation: ((error: OperationCanceledError) => void) | undefined;
    const cancellation = cancelToken ? new Promise<never>((_, reject) => { rejectCancellation = reject; }) : undefined;
    // An already-cancelled token can invoke its callback during registration.
    void cancellation?.catch(() => {});
    const releaseCancellation = registerCancellation(cancelToken, () => {
      rejectCancellation?.(new OperationCanceledError(cancelToken as CancellationToken));
      activity?.dispose();
      stopTransfer();
      reportFetchAbort(url, lifecycle);
      setDownloading(false);
    });
    const wait = <T>(work: Promise<T>): Promise<T> => {
      const cancellable = cancellation ? Promise.race([cancellation, work]) : work;
      return activity ? activity.wait(cancellable) : cancellable;
    };
    const fail = (error: unknown, kind: 'network' | 'stream', bytesRead?: number): never => {
      const details = error as ErrorLike;
      if (cancelToken?.isCancelled() || error instanceof OperationCanceledError) {
        throw new OperationCanceledError(cancelToken as CancellationToken);
      }
      if (activity?.stalled || error instanceof DownloadStallError) {
        throw new DownloadError(
          error instanceof DownloadStallError ? error.message : 'Download stopped making progress',
          undefined,
          undefined,
          'stall',
          bytesRead ?? 0,
          url,
        );
      }
      if (abortController.signal.aborted || details.name === 'AbortError' ||
          (error instanceof DOMException && error.code === DOMException.ABORT_ERR)) {
        throw new OperationCanceledError(cancelToken as CancellationToken);
      }
      console.error(error);
      throw new DownloadError(
        kind === 'network' ? `Fetch failed with error: ${details.name}:` + details.message : details.message,
        { cause: error },
        undefined,
        kind,
        bytesRead,
        url,
      );
    };
    try {
      let response: Response;
      try {
        if (cancelToken?.isCancelled()) throw new OperationCanceledError(cancelToken);
        setDownloading(true);
        response = await wait(fetch(url, {
          signal: abortController.signal,
          ...(options?.cache ? { cache: options.cache } : {}),
          body: options?.body,
          method: options?.method,
          headers: options?.headers,
        }));
      } catch (error) {
        return fail(error, 'network', 0);
      }
      activity?.touch();
      if (!response.ok) {
        throw new DownloadError(`Fetch failed with status ${response.status}:` + response.statusText, undefined, response.status, 'status', undefined, url);
      }
      if (response.headers.get('Content-Type') === 'text/html' && !options?.allowHtmlMimeType) {
        throw new DownloadError(
          `Fetch failed with invalid mime type "text/html" (HTTP status ${response.status})`,
          undefined,
          undefined,
          'mime',
          undefined,
          url,
        );
      }
      lifecycle = 'streaming-body';
      const totalBytes = response.headers.get('Content-Encoding') ? undefined : Number(response.headers.get('Content-Length') || 0);
      if (typeof response.body?.getReader !== 'function') {
        // WebKit's buffered API exposes no byte activity. Keep the header budget,
        // but do not turn a slow full-file read into an unobservable body timeout.
        activity?.dispose();
        activity = undefined;
        let buffered: Uint8Array<ArrayBuffer>;
        try {
          buffered = new Uint8Array(await wait(response.arrayBuffer()));
        } catch (error) {
          return fail(error, 'stream');
        }
        setDownloading(false);
        options?.onProgress?.(buffered.length, totalBytes);
        if (cancelToken?.isCancelled()) throw new OperationCanceledError(cancelToken);
        lifecycle = 'body-complete';
        return buffered;
      }
      reader = response.body.getReader();
      let bytesRead = 0;
      const chunks: Uint8Array[] = [];
      for (;;) {
        try {
          const { done, value } = await wait(reader.read());
          if (done) break;
          if (!value.length) continue;
          activity?.touch();
          chunks.push(value);
          bytesRead += value.length;
          options?.onProgress?.(value.length, totalBytes);
        } catch (error) {
          return fail(error, 'stream', bytesRead);
        }
      }
      if (cancelToken?.isCancelled()) throw new OperationCanceledError(cancelToken);
      lifecycle = 'body-complete';
      setDownloading(false);
      const result = new Uint8Array(bytesRead);
      let offset = 0;
      for (const chunk of chunks) {
        result.set(chunk, offset);
        offset += chunk.length;
      }
      return result;
    } finally {
      activity?.dispose();
      if (isBodilessGet(options) && lifecycle !== 'body-complete') stopTransfer();
      releaseCancellation();
      rejectCancellation = undefined;
      try { reader?.releaseLock(); } catch (e) {}
      reader = undefined;
      setDownloading(false);
    }
  }

  parseResult(type: FetchResultType, raw: Uint8Array) {
    if (type === 'binary') return raw;
    const text = new TextDecoder('utf-8').decode(raw);
    return type === 'json' ? JSON.parse(text) : text;
  }
}

export class DownloadError extends Error {
  statusCode?: number;
  kind?: DownloadFailureKind;
  /** Body bytes received before the failure. */
  bytesRead?: number;
  /** Every failed attempt of a retried request, the last one being this error. */
  attempts?: DownloadAttemptFailure[];

  constructor(message?: string, options?: ErrorOptions, statusCode?: number, kind?: DownloadFailureKind, bytesRead?: number, readonly requestUrl?: string) {
    super(message, options);
    this.statusCode = statusCode;
    this.kind = kind;
    this.bytesRead = bytesRead;
  }
}
