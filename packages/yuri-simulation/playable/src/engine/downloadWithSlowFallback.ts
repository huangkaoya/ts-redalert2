import {
  CancellationTokenSource,
  OperationCanceledError,
  type CancellationToken,
} from '@puzzl/core/lib/async/cancellation';
import { ResourceLoader, type ResourceProgressHandler } from './ResourceLoader';
import { createDownloadGroup, type DownloadStateListener } from '../network/downloadActivity';
import { getRecoveredDownloadAttempts, type DownloadAttemptFailure } from '../network/HttpRequest';
import { describeResourceSourceAttempt, type ResourceSourceAttempt } from './gameRes/ResourceLoadContext';

export const SLOW_FALLBACK_WAIT_MS = 8_000;
export const SLOW_FALLBACK_MIN_BYTES = 1_048_576;

export type SlowFallbackDownload = {
  url: string;
  bytes: Uint8Array;
};

export type SlowFallbackFetchBinary = (
  url: string,
  cancelToken?: CancellationToken,
  progress?: ResourceProgressHandler,
) => Promise<Uint8Array>;

export type SlowFallbackValidate = (bytes: Uint8Array, url: string) => Promise<void>;

export type DownloadWithSlowFallbackOptions = {
  urls: readonly string[];
  cancelToken?: CancellationToken;
  onProgress?: (loadedBytes: number, totalBytes?: number) => void;
  onDownloadStateChange?: DownloadStateListener;
  onSourceAttempt?: (attempt: ResourceSourceAttempt) => void;
  slowAfterMs?: number;
  minBytesBeforeSlow?: number;
  fetchBinary?: SlowFallbackFetchBinary;
  validate?: SlowFallbackValidate;
  logLabel?: string;
};

export async function downloadWithSlowFallback(
  options: DownloadWithSlowFallbackOptions,
): Promise<SlowFallbackDownload> {
  const urls = uniqueUrls(options.urls);
  if (!urls.length) throw new Error('No download URL is configured');
  options.cancelToken?.throwIfCancelled();

  const fetchBinary = options.fetchBinary ?? defaultFetchBinary;
  const logLabel = options.logLabel ?? 'cdn';
  const trackDownload = createDownloadGroup(options.onDownloadStateChange);
  const loadedByUrl = new Map<string, number>();
  const childSources = new Map<string, CancellationTokenSource>();
  const reportedSources = new Set<string>();
  const attempts = new Map<string, Promise<void>>();
  let reportedBytes = 0;
  let winner: SlowFallbackDownload | undefined;
  let firstError: unknown;
  let primaryFinished = false;
  let fallbackDecided = false;
  let active = 0;
  let settleOutcome: () => void = () => {};
  const outcome = new Promise<void>((resolve) => {
    settleOutcome = resolve;
  });
  // A fast primary failure finishes before the fallback decision. Keep the
  // outcome open until that decision, otherwise backups are started too late to win.
  const noteOutcome = () => {
    if (winner || (fallbackDecided && active === 0 && attempts.size > 0)) settleOutcome();
  };

  const reportProgress = (totalBytes?: number) => {
    const loadedBytes = Math.max(0, ...loadedByUrl.values());
    if (loadedBytes < reportedBytes) return;
    reportedBytes = loadedBytes;
    options.onProgress?.(loadedBytes, totalBytes);
  };

  options.cancelToken?.register(() => {
    for (const source of childSources.values()) source.cancel();
  });

  const reportSource = (url: string, outcome: ResourceSourceAttempt['outcome'], bytes: number,
    error?: unknown, recovered?: readonly DownloadAttemptFailure[]) => {
    if (!options.onSourceAttempt || reportedSources.has(url)) return;
    reportedSources.add(url);
    options.onSourceAttempt(describeResourceSourceAttempt(url, outcome, bytes, error, recovered));
  };

  const start = (url: string) => {
    if (attempts.has(url) || winner || options.cancelToken?.isCancelled()) return;
    const source = new CancellationTokenSource();
    childSources.set(url, source);
    if (options.cancelToken?.isCancelled()) source.cancel();
    loadedByUrl.set(url, 0);
    const setDownloading = trackDownload();
    active += 1;
    attempts.set(
      url,
      (async () => {
        let recovered: readonly DownloadAttemptFailure[] | undefined;
        let receivedBytes: number | undefined;
        try {
          const bytes = await fetchBinary(url, source.token, {
            onDownloadStateChange: setDownloading,
            onProgress: (increment, totalBytes) => {
              loadedByUrl.set(url, (loadedByUrl.get(url) ?? 0) + increment);
              reportProgress(totalBytes);
            },
          });
          receivedBytes = bytes.byteLength;
          if (options.onSourceAttempt) recovered = getRecoveredDownloadAttempts(bytes);
          if (winner || options.cancelToken?.isCancelled()) return;
          if (options.validate) await options.validate(bytes, url);
          if (winner || options.cancelToken?.isCancelled()) return;
          winner = { url, bytes };
          reportSource(url, 'succeeded', bytes.byteLength, undefined, recovered);
          for (const [otherUrl, other] of childSources) {
            if (other === source) continue;
            reportSource(otherUrl, 'cancelled', loadedByUrl.get(otherUrl) ?? 0);
            other.cancel();
          }
        } catch (error) {
          if (error instanceof OperationCanceledError) return;
          if (!firstError) firstError = error;
          reportSource(url, 'failed', receivedBytes ?? loadedByUrl.get(url) ?? 0, error, recovered);
        } finally {
          reportSource(url, 'cancelled', receivedBytes ?? loadedByUrl.get(url) ?? 0);
          setDownloading(false);
          if (url === urls[0]) {
            primaryFinished = true;
            if (fallbackDecided && !winner && firstError) startFallbacks();
          }
          active -= 1;
          noteOutcome();
        }
      })(),
    );
  };

  const startFallbacks = () => {
    if (winner || options.cancelToken?.isCancelled()) return;
    for (const url of urls.slice(1)) {
      if (attempts.has(url)) continue;
      console.info(`[${logLabel}] Primary source is slow or failed, starting fallback`, url);
      start(url);
    }
  };

  start(urls[0]);
  const primaryAttempt = attempts.get(urls[0]);
  const windowSource = new CancellationTokenSource();
  options.cancelToken?.register(() => windowSource.cancel());
  void primaryAttempt?.finally(() => windowSource.cancel());

  try {
    if (urls.length > 1) {
      const slow = waitForSlowDownload(
        () => loadedByUrl.get(urls[0]) ?? 0,
        windowSource.token,
        options.slowAfterMs,
        options.minBytesBeforeSlow,
      ).then(startFallbacks);
      await Promise.race([slow, primaryAttempt]);
    }
  } catch (error) {
    if (options.cancelToken?.isCancelled()) throw new OperationCanceledError(options.cancelToken);
    if (!(error instanceof OperationCanceledError)) throw error;
  }

  if (primaryFinished && firstError) startFallbacks();

  fallbackDecided = true;
  noteOutcome();
  await outcome;
  if (winner) return winner;
  if (options.cancelToken?.isCancelled()) throw new OperationCanceledError(options.cancelToken);
  throw firstError instanceof Error
    ? firstError
    : new Error('No resource source is available', { cause: firstError });
}

export function waitForSlowDownload(
  getLoadedBytes: () => number,
  cancelToken: CancellationToken,
  windowMs = SLOW_FALLBACK_WAIT_MS,
  minimumBytes = SLOW_FALLBACK_MIN_BYTES,
): Promise<void> {
  return new Promise((resolve, reject) => {
    let previousBytes = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const check = () => {
      const loadedBytes = getLoadedBytes();
      if (loadedBytes - previousBytes < minimumBytes) {
        resolve();
        return;
      }
      previousBytes = loadedBytes;
      timer = setTimeout(check, windowMs);
    };
    // A quick start can hide a later slowdown. Compare the bytes from each window.
    if (minimumBytes > 0) timer = setTimeout(check, windowMs);
    cancelToken.register(() => {
      clearTimeout(timer);
      reject(new OperationCanceledError(cancelToken));
    });
  });
}

export function uniqueUrls(urls: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of urls) {
    const url = raw.trim();
    if (!url || seen.has(url)) continue;
    seen.add(url);
    result.push(url);
  }
  return result;
}

async function defaultFetchBinary(
  url: string,
  cancelToken?: CancellationToken,
  progress?: ResourceProgressHandler,
): Promise<Uint8Array> {
  return await new ResourceLoader('').loadBinary(url, cancelToken, progress);
}
