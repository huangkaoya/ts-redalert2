let readEnabled: () => boolean = () => false;

/** Bound once to the user's option; no platform detection or implicit fallback. */
export function configureMemoryCompressionRuntime(read: () => boolean): void {
  readEnabled = read;
}

export function isMemoryCompressionEnabled(): boolean {
  return readEnabled();
}
