export type LegacyGeometryCacheRepairReason = 'zero-byte' | 'invalid-format' | 'requires-quality-rebuild';

export interface LegacyGeometryCacheRepairRequest {
  readonly fileName: string;
  readonly sectionNames: readonly string[];
  readonly reason: LegacyGeometryCacheRepairReason;
}

/** Invalid legacy bytes are a visible maintenance request, never a cache miss. */
export class LegacyGeometryCacheRepairRequiredError extends Error {
  override readonly name = 'LegacyGeometryCacheRepairRequiredError';
  readonly request: LegacyGeometryCacheRepairRequest;

  constructor(fileName: string, sectionNames: readonly string[], reason: LegacyGeometryCacheRepairReason, cause?: unknown) {
    super(`Legacy geometry cache requires explicit repair: ${fileName} (${reason})`, { cause });
    this.request = Object.freeze({ fileName, sectionNames: Object.freeze([...sectionNames]), reason });
  }
}
