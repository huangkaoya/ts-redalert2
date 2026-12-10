import { FileNotFoundError } from '../../data/vfs/FileNotFoundError';
import type { VirtualFileSystem } from '../../data/vfs/VirtualFileSystem';

export const campaignSubtitlePath = 'campaign/subtitlemd.txt';
export const campaignSubtitleSha256 = '304b300b96050fdd4e2e3b97b1587de489d251fc6d81ad4d78929316f238d499';
// The deployed campaign manifest and base pack are immutable. Older installs can read this companion asset.
export const campaignSubtitleSidecar = `movies/subtitlemd-${campaignSubtitleSha256.slice(0, 16)}.txt`;
const ticksPerSecond = 60;
// The 1.001 campaign Bink catalogue is 15 fps, preserved in the web transcode.
const framesPerSecond = 15;
const defaultDuration = 20 * ticksPerSecond;

export interface MovieSubtitleCue {
  start: number;
  duration: number;
  line: number;
  align: 'left' | 'center' | 'right';
  color: string;
  text?: string;
}

export type MovieSubtitleCatalog = ReadonlyMap<string, readonly MovieSubtitleCue[]>;

/** Subtitle timecodes are HH:MM:SS:CC, where CC is hundredths of a second. */
function readTimecode(value: string): number {
  if (!/^\d{2}:\d{2}:\d{2}:\d{2}$/.test(value)) return 0;
  const [hours, minutes, seconds, hundredths] = value.split(':').map(Number);
  return ((hours * 60 + minutes) * 60 + seconds) * ticksPerSecond + Math.floor(hundredths * ticksPerSecond / 100);
}

function readCue(row: string): MovieSubtitleCue | undefined {
  const cue: MovieSubtitleCue = { start: 0, duration: defaultDuration, line: 15, align: 'center', color: '#ffffff' };
  const fields = /\s*([a-z]+)\s*=\s*(?:"([^"]*)"|([^,\s]+))\s*(?:,\s*|$)/giy;
  if (!row) return;
  while (fields.lastIndex < row.length) {
    const match = fields.exec(row);
    if (!match) return;
    const value = match[2] ?? match[3];
    switch (match[1].toLowerCase()) {
      case 'time':
        cue.start = readTimecode(value);
        break;
      case 'duration':
        // Native 0x006CA680 keeps the constructor's duration when the value is zero.
        cue.duration = readTimecode(value) || cue.duration;
        break;
      case 'position': {
        const [line, alignment] = value.toLowerCase().split(':');
        const align = alignment ?? line;
        if (alignment !== undefined) cue.line = Number.parseInt(line, 10) || cue.line;
        cue.align = align === 'left' || align === 'right' ? align : 'center';
        break;
      }
      case 'color':
        if (/^\d+:\d+:\d+$/.test(value)) {
          const rgb = value.split(':').map(channel => (Number(channel) & 255).toString(16).padStart(2, '0'));
          cue.color = `#${rgb.join('')}`;
        }
        break;
      case 'text':
        cue.text = value;
        break;
    }
  }
  return cue;
}

/** Native Subtitle_LookupByKey uses the UTF-16 subtitlemd.txt movie blocks. */
export function readMovieSubtitles(bytes: Uint8Array): MovieSubtitleCatalog {
  const catalog = new Map<string, MovieSubtitleCue[]>();
  if (bytes[0] !== 0xff || bytes[1] !== 0xfe) return catalog;
  const source = new TextDecoder('utf-16le').decode(bytes);
  let track: MovieSubtitleCue[] | undefined;
  for (const candidate of source.split('\n')) {
    const line = candidate.trim();
    const start = /^BeginMovie\s+([a-z0-9_-]+)$/i.exec(line);
    if (start) {
      const stem = start[1].toLowerCase();
      track = catalog.has(stem) ? undefined : [];
      if (track) catalog.set(stem, track);
    } else if (/^EndMovie$/i.test(line)) {
      track = undefined;
    } else if (track && line.startsWith('<') && line.endsWith('>')) {
      const cue = readCue(line.slice(1, -1).trim());
      if (cue) track.push(cue);
    }
  }
  for (const [stem, cues] of catalog) if (!cues.length) catalog.delete(stem);
  return catalog;
}

export async function loadMovieSubtitles(
  vfs: Pick<VirtualFileSystem, 'openFileWithRfs'> | undefined,
  baseUrls: readonly string[],
  signal?: AbortSignal,
): Promise<MovieSubtitleCatalog> {
  const catalog = new Map<string, readonly MovieSubtitleCue[]>();
  if (vfs) {
    for (const path of [campaignSubtitlePath, 'subtitlemd.txt']) {
      if (signal?.aborted) return catalog;
      try {
        const source = await vfs.openFileWithRfs(path);
        if (signal?.aborted) return catalog;
        for (const [name, cues] of readMovieSubtitles(source.getBytes())) catalog.set(name, cues);
      } catch (error) {
        if (!(error instanceof FileNotFoundError)) console.warn(`Unable to read campaign subtitles from ${path}`, error);
      }
    }
  }
  if (catalog.size) return catalog;

  const integrityBytes = campaignSubtitleSha256.match(/../g)!.map(byte => Number.parseInt(byte, 16));
  const integrity = `sha256-${btoa(String.fromCharCode(...integrityBytes))}`;
  for (const base of new Set(baseUrls)) {
    if (signal?.aborted) break;
    const controller = new AbortController();
    const abort = () => controller.abort();
    signal?.addEventListener('abort', abort, { once: true });
    const timeout = setTimeout(abort, 3_000);
    try {
      const url = new URL(base, globalThis.location?.href);
      if (!url.pathname.endsWith('/')) url.pathname += '/';
      const response = await fetch(new URL(campaignSubtitleSidecar, url), { integrity, signal: controller.signal });
      if (!response.ok) continue;
      const remote = readMovieSubtitles(new Uint8Array(await response.arrayBuffer()));
      if (remote.size) return remote;
    } catch (error) {
      if (!signal?.aborted) console.warn(`Unable to read campaign subtitles from ${base}`, error);
    } finally {
      signal?.removeEventListener('abort', abort);
      clearTimeout(timeout);
    }
  }
  return catalog;
}

/** Bink publishes frame 1 at the first decoded image; HTML media starts at 0 s. */
export class MovieSubtitleTrack {
  private next = 0;
  private current?: MovieSubtitleCue;
  private previousTick = 0;

  constructor(private readonly cues: readonly MovieSubtitleCue[]) {}

  advance(mediaTimeSeconds: number, onCue?: (cue: MovieSubtitleCue) => void): MovieSubtitleCue | undefined {
    const frame = 1 + Math.floor(mediaTimeSeconds * framesPerSecond + 1e-6);
    const tick = frame * (ticksPerSecond / framesPerSecond);
    if (tick < this.previousTick) {
      this.next = 0;
      this.current = undefined;
    }
    this.previousTick = tick;
    for (let cue; (cue = this.cues[this.next]) && cue.start <= tick; this.next++) {
      this.current = cue;
      onCue?.(cue);
    }
    if (this.current && tick >= this.current.start + this.current.duration) this.current = undefined;
    return this.current;
  }
}

/** The original radar callback sends 60-Hz cue duration through MessageList's 16 ms timeout buckets. */
export function radarMovieSubtitleDuration(cue: MovieSubtitleCue): number {
  return cue.duration * 16 / 1_000;
}
