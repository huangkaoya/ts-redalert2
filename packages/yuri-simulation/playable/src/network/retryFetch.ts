import { watchDownloadActivity } from './downloadActivity';

export type RetryFetchOptions = {
  /** Additional attempts after the first one. */
  retries?: number;
  /** Base delay before each additional attempt; the last value repeats. */
  delaysMs?: readonly number[];
  /** Called once when an attempt succeeds after earlier ones failed. */
  onRecovered?: (failures: string[]) => void;
  /** Starts observing one transfer and returns its completion callback. */
  beginDownload?: () => () => void;
  /** Inactivity limit; receiving body bytes restarts the activity clock. */
  idleTimeoutMs?: number;
};

const DEFAULT_RETRIES = 3;
const DEFAULT_DELAYS_MS = [500, 1500, 4000] as const;

function isTransientStatus(status: number): boolean {
  return status === 408 || status === 429 || status >= 500;
}

/**
 * Repeats a small GET request after a transport failure or a transient HTTP
 * status. The final outcome is returned or thrown unchanged, so callers keep
 * their existing handling of `response.ok` and of rejected fetches.
 *
 * The body of a successful answer is read inside the attempt and returned as
 * a buffered response (without `url` and `redirected`): a connection that
 * breaks after the headers arrived is then retried like one that never
 * answered, instead of failing later in the caller's `response.json()`.
 */
export async function fetchWithRetry(
  request: (attempt: number, signal: AbortSignal) => Promise<Response>,
  options: RetryFetchOptions = {},
): Promise<Response> {
  const retries = options.retries ?? DEFAULT_RETRIES;
  const delaysMs = options.delaysMs?.length ? options.delaysMs : DEFAULT_DELAYS_MS;
  const failures: string[] = [];
  for (let attempt = 1; ; attempt++) {
    let response: Response | undefined;
    let failure: unknown;
    const controller = new AbortController();
    let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
    const activity = watchDownloadActivity(() => {
      controller.abort();
      void reader?.cancel().catch(() => {});
    }, options.idleTimeoutMs);
    const finishDownload = options.beginDownload?.();
    try {
      response = await activity.wait(request(attempt, controller.signal));
      activity.touch();
      if (response.ok && response.body) {
        let body: ArrayBuffer;
        if (typeof response.body.getReader === 'function') {
          reader = response.body.getReader();
          const chunks: Uint8Array[] = [];
          let size = 0;
          for (;;) {
            const { done, value } = await activity.wait(reader.read());
            if (done) break;
            if (value.byteLength) {
              activity.touch();
              chunks.push(value);
              size += value.byteLength;
            }
          }
          activity.dispose();
          const bytes = new Uint8Array(size);
          let offset = 0;
          for (const chunk of chunks) {
            bytes.set(chunk, offset);
            offset += chunk.byteLength;
          }
          body = bytes.buffer;
        } else {
          // Some WebKit responses expose no byte stream. Preserve their
          // buffered read: elapsed total time cannot prove inactivity.
          activity.dispose();
          body = await response.arrayBuffer();
        }
        response = new Response(body, {
          status: response.status,
          statusText: response.statusText,
          headers: response.headers,
        });
      }
    } catch (error) {
      controller.abort();
      void reader?.cancel().catch(() => {});
      response = undefined;
      failure = error;
    } finally {
      finishDownload?.();
      activity.dispose();
      reader?.releaseLock();
    }
    if (response && !isTransientStatus(response.status)) {
      if (failures.length && response.ok) options.onRecovered?.(failures);
      return response;
    }
    if (attempt > retries) {
      if (response) return response;
      throw failure;
    }
    // A transient status is abandoned before the existing next attempt.
    if (response) {
      controller.abort();
      void response.body?.cancel().catch(() => {});
    }
    failures.push(response ? `HTTP ${response.status}` : String((failure as { message?: string } | undefined)?.message ?? failure));
    const base = delaysMs[Math.min(attempt - 1, delaysMs.length - 1)] ?? 0;
    await new Promise((resolve) => setTimeout(resolve, Math.round(base * (0.8 + Math.random() * 0.4))));
  }
}
