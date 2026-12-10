/**
 * Worker-only structural bridge for Transfer / dynamic import / WaveFile shapes.
 */
export function asWorkerFacade<T>(value: unknown): T {
  return value as never as T;
}
