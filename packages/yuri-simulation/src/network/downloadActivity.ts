/** No response headers or body bytes for this long ends a download attempt. */
export const DOWNLOAD_IDLE_TIMEOUT_MS = 30_000;

/** This optional bootstrap lookup must not hold up the script retry loop. */
export const VERSION_PROBE_TIMEOUT_MS = 5_000;

export class DownloadStallError extends Error {
  constructor(readonly timeoutMs: number) {
    super('No download activity for ' + timeoutMs + ' ms');
    this.name = 'DownloadStallError';
  }
}

export interface DownloadActivity {
  readonly stalled: boolean;
  touch(): void;
  wait<T>(work: Promise<T>): Promise<T>;
  dispose(): void;
}

export type DownloadStateListener = (downloading: boolean) => void;

const ignoreDownloadState = () => {};
const ignoreDownloadGroup = () => ignoreDownloadState;

/** Combine independent transfers without hiding a mirror that is still running. */
export function createDownloadGroup(onChange?: DownloadStateListener): () => DownloadStateListener {
  if (!onChange) return ignoreDownloadGroup;
  let count = 0;
  return () => {
    let active = false;
    return downloading => {
      if (active === downloading) return;
      const wasDownloading = count > 0;
      active = downloading;
      count += downloading ? 1 : -1;
      if (wasDownloading !== (count > 0)) onChange(count > 0);
    };
  };
}

/**
 * Tracks inactivity, not total transfer time. Receiving a chunk only updates a
 * timestamp; a single timer checks that timestamp instead of allocating a new
 * timer for every chunk. Callers own aborting the request and cancelling its
 * reader so no abandoned transfer overlaps the next attempt.
 */
export function watchDownloadActivity(
  onStall: () => void,
  timeoutMs = DOWNLOAD_IDLE_TIMEOUT_MS,
): DownloadActivity {
  const clock = () => typeof performance !== 'undefined' ? performance.now() : Date.now();
  let lastActivity = clock();
  let stopped = false;
  let stalled = false;
  let rejectStall: (reason: DownloadStallError) => void;
  const failure = new Promise<never>((_, reject) => { rejectStall = reject; });
  // A caller may be between two awaited operations when the timer fires.
  // Keep the original promise for wait(), while marking its rejection handled.
  void failure.catch(() => {});
  let timer: ReturnType<typeof setTimeout>;
  const check = () => {
    if (stopped) return;
    const remaining = timeoutMs - (clock() - lastActivity);
    if (remaining > 0) {
      timer = setTimeout(check, Math.max(1, remaining));
      return;
    }
    stalled = true;
    stopped = true;
    rejectStall(new DownloadStallError(timeoutMs));
    onStall();
  };
  timer = setTimeout(check, timeoutMs);
  return {
    get stalled() { return stalled; },
    touch() { if (!stopped) lastActivity = clock(); },
    wait<T>(work: Promise<T>) { return Promise.race([work, failure]); },
    dispose() {
      stopped = true;
      clearTimeout(timer);
    },
  };
}
