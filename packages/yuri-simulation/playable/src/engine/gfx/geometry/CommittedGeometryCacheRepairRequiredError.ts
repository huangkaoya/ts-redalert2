import type { CommittedVxlGeometryRepairTarget } from './CommittedVxlGeometryStore';

export interface CommittedGeometryCacheRepairRequest {
  readonly fileName: string;
  readonly sectionNames: readonly string[];
  readonly reason: 'committed-integrity';
}

/** An observed, source-bound failed generation; approval never means a cache miss. */
export class CommittedGeometryCacheRepairRequiredError extends Error {
  override readonly name = 'CommittedGeometryCacheRepairRequiredError';
  readonly request: CommittedGeometryCacheRepairRequest;

  constructor(fileName: string, sectionNames: readonly string[],
    readonly target: CommittedVxlGeometryRepairTarget, cause: unknown) {
    super(`Committed geometry cache requires explicit repair: ${fileName}`, { cause });
    this.request = Object.freeze({ fileName, sectionNames: Object.freeze([...sectionNames]), reason: 'committed-integrity' });
  }
}
