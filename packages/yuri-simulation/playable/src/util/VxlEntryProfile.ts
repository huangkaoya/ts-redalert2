export type VxlEntryProfile = 'baseline' | 'streaming';

export type VxlEntryPhase =
  | 'resources'
  | 'collect'
  | 'cache-load'
  | 'generate-persist'
  | 'complete'
  | 'failed';

/** Logical allocations owned by this entry, not an estimate of WebContent RSS. */
export interface VxlEntryStats {
  profile: VxlEntryProfile;
  /** Complete means GameLoader.load returned; it does not assert a first rendered frame. */
  phase: VxlEntryPhase;
  totalFiles: number;
  cacheHits: number;
  generatedFiles: number;
  serializedTotalBytes: number;
  serializedLiveBytes: number;
  serializedPeakBytes: number;
  /** Generation RPCs currently awaiting a result; persistence is counted separately. */
  inFlightFiles: number;
  peakInFlightFiles: number;
  workersCreated: number;
  activeWorkers: number;
  peakActiveWorkers: number;
  durationsMs: {
    collect: number;
    cacheLoad: number;
    /** Sum of individual RPC durations; parallel baseline calls can overlap. */
    generate: number;
    /** Sum of individual persistence durations; baseline writes can overlap. */
    persist: number;
    /** Complete GameLoader.load wall time, including resource loading. */
    total: number;
  };
}

let latestStats: VxlEntryStats | undefined;

export function parseVxlEntryProfile(search: string, diagnosticBuild: boolean, memoryCompressionEnabled = false): VxlEntryProfile {
  const values = new URLSearchParams(search).getAll('iosVxlEntry');
  if (values.length > 1) throw new Error('iosVxlEntry must be specified only once');
  const value = values[0];
  if (value === undefined) return memoryCompressionEnabled ? 'streaming' : 'baseline';
  if (value === 'baseline') return 'baseline';
  if (value !== 'streaming') throw new Error(`Unknown iosVxlEntry profile "${value}"`);
  if (!diagnosticBuild) throw new Error('iosVxlEntry=streaming requires a memory-probe build');
  return 'streaming';
}

export function readVxlEntryProfile(memoryCompressionEnabled = false): VxlEntryProfile {
  return parseVxlEntryProfile(window.location.search, import.meta.env.VITE_RA2WEB_MEMORY_PROBE === '1', memoryCompressionEnabled);
}

export function beginVxlEntryStats(profile: VxlEntryProfile): VxlEntryStats | undefined {
  if (import.meta.env.VITE_RA2WEB_MEMORY_PROBE !== '1') return undefined;
  latestStats = {
    profile, phase: 'resources', totalFiles: 0, cacheHits: 0, generatedFiles: 0,
    serializedTotalBytes: 0, serializedLiveBytes: 0, serializedPeakBytes: 0,
    inFlightFiles: 0, peakInFlightFiles: 0, workersCreated: 0,
    activeWorkers: 0, peakActiveWorkers: 0,
    durationsMs: { collect: 0, cacheLoad: 0, generate: 0, persist: 0, total: 0 },
  };
  return latestStats;
}

export function getVxlEntryStats(): Readonly<VxlEntryStats> | undefined {
  return latestStats && { ...latestStats, durationsMs: { ...latestStats.durationsMs } };
}
