export type CdnEntryProfile = 'baseline' | 'skip-mounted';
export type CdnEntryPhase = 'loading' | 'complete' | 'failed';

export interface CdnEntryBatchStats {
  /** Read/identity-validation lifecycle; mounting follows in GameLoader. */
  phase: CdnEntryPhase;
  readonly requestedFileNames: readonly string[];
  readonly skippedMountedFileNames: readonly string[];
}

export interface CdnEntryStats {
  readonly profile: CdnEntryProfile;
  /** Complete means doLoad returned, not that a frame rendered or workers disposed. */
  phase: CdnEntryPhase;
  readonly batches: CdnEntryBatchStats[];
}

export interface CdnEntryStatsSnapshot {
  readonly profile: CdnEntryProfile;
  readonly phase: CdnEntryPhase;
  readonly batches: readonly Readonly<CdnEntryBatchStats>[];
}

let latestStats: CdnEntryStats | undefined;

export function parseCdnEntryProfile(search: string, diagnosticBuild: boolean, memoryCompressionEnabled = false): CdnEntryProfile {
  const values = new URLSearchParams(search).getAll('iosCdnEntry');
  if (values.length > 1) throw new Error('iosCdnEntry must be specified only once');
  const value = values[0];
  if (value === undefined) return memoryCompressionEnabled ? 'skip-mounted' : 'baseline';
  if (value === 'baseline') return 'baseline';
  if (value !== 'skip-mounted') throw new Error(`Unknown iosCdnEntry profile "${value}"`);
  if (!diagnosticBuild) throw new Error('iosCdnEntry=skip-mounted requires a memory-probe build');
  return 'skip-mounted';
}

export function readCdnEntryProfile(memoryCompressionEnabled = false): CdnEntryProfile {
  return parseCdnEntryProfile(window.location.search, import.meta.env.VITE_RA2WEB_MEMORY_PROBE === '1', memoryCompressionEnabled);
}

export function beginCdnEntryStats(profile: CdnEntryProfile): CdnEntryStats | undefined {
  if (import.meta.env.VITE_RA2WEB_MEMORY_PROBE !== '1') return undefined;
  latestStats = { profile, phase: 'loading', batches: [] };
  return latestStats;
}

export function beginCdnEntryBatch(
  stats: CdnEntryStats,
  requestedFileNames: readonly string[],
  skippedMountedFileNames: readonly string[],
): CdnEntryBatchStats {
  const batch: CdnEntryBatchStats = {
    phase: 'loading', requestedFileNames: [...requestedFileNames], skippedMountedFileNames: [...skippedMountedFileNames],
  };
  stats.batches.push(batch);
  if (stats.batches.length > 4) stats.batches.shift();
  return batch;
}

/** Names and phases only: this observer never owns archives or resource buffers. */
export function getCdnEntryStats(): CdnEntryStatsSnapshot | undefined {
  return latestStats && {
    profile: latestStats.profile,
    phase: latestStats.phase,
    batches: latestStats.batches.map((batch) => ({
      phase: batch.phase,
      requestedFileNames: [...batch.requestedFileNames],
      skippedMountedFileNames: [...batch.skippedMountedFileNames],
    })),
  };
}
