export type AudioLoopProfile = 'baseline' | 'timeline';

export function parseAudioLoopProfile(search: string, diagnosticBuild: boolean, memoryCompressionEnabled = false): AudioLoopProfile {
  const values = new URLSearchParams(search).getAll('iosAudioLoop');
  if (values.length > 1) throw new Error('iosAudioLoop must be specified only once');
  const value = values[0];
  if (value === undefined) return memoryCompressionEnabled ? 'timeline' : 'baseline';
  if (value === 'baseline') return 'baseline';
  if (value !== 'timeline') throw new Error(`Unknown iosAudioLoop profile "${value}"`);
  if (!diagnosticBuild) throw new Error('iosAudioLoop=timeline requires a memory-probe build');
  return 'timeline';
}

export function readAudioLoopProfile(memoryCompressionEnabled = false): AudioLoopProfile {
  return parseAudioLoopProfile(window.location.search, import.meta.env.VITE_RA2WEB_MEMORY_PROBE === '1', memoryCompressionEnabled);
}
