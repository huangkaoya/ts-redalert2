/**
 * Tools / smoke-tester structural bridge.
 * Production modules must not import this — keep producer surfaces honest.
 */
export function asTesterFacade<T>(value: unknown): T {
  return value as never as T;
}
