/** Explicit resource lifetime and render-cache limits; original artwork and models remain in use. */
export interface MemoryCompressionOptions {
  readonly memoryCompression: Readonly<{ value: boolean }>;
}

export const COMPRESSED_AUDIO_CACHE_BUDGET_BYTES = 8 * 1024 * 1024;

export function parseMemoryCompressionPreference(value: string | undefined): boolean {
  if (value === undefined || value === '0') return false;
  if (value === '1') return true;
  throw new Error(`Invalid memory compression preference "${value}"`);
}
