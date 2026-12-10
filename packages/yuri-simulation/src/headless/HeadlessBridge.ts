/**
 * Headless / Node polyfill structural bridge.
 * Keeps DOM / undici / GameRes facade mismatches at a single entry.
 */
export function asHeadlessFacade<T>(value: unknown): T {
  return value as never as T;
}
