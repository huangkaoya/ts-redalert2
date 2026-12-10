import { CancellationTokenSource } from '@puzzl/core/lib/async/cancellation';
import { Mp3File } from '../../data/Mp3File';
import { HttpRequest } from '../../network/HttpRequest';

type MusicFile = InstanceType<typeof Mp3File>;

interface MusicFileProvider {
  get(fileName: string): Promise<MusicFile | undefined>;
}

interface MusicVirtualFile {
  asFile(type?: string): File;
}

interface MusicVirtualFileSystem {
  fileExists(fileName: string): boolean;
  openFile(fileName: string): MusicVirtualFile;
}

function normalizeBaseUrl(baseUrl: string | undefined): string | undefined {
  if (!baseUrl) {
    return undefined;
  }
  return baseUrl.endsWith('/') ? baseUrl : baseUrl + '/';
}

export class RemoteMusicProvider implements MusicFileProvider {
  private readonly baseUrls: string[];
  private readonly timeoutMs: number;
  private readonly http = new HttpRequest();
  private readonly cache = new Map<string, Promise<MusicFile | undefined>>();

  constructor(baseUrl: string | readonly string[] | undefined, timeoutMs = 5000) {
    const values = Array.isArray(baseUrl) ? baseUrl : baseUrl ? [baseUrl] : [];
    this.baseUrls = [...new Set(values.map((url) => normalizeBaseUrl(url)).filter((url): url is string => !!url))];
    this.timeoutMs = Math.max(500, Number(timeoutMs) || 5000);
  }

  async get(fileName: string): Promise<MusicFile | undefined> {
    if (!this.baseUrls.length) {
      return undefined;
    }
    const normalizedFileName = String(fileName || '').toLowerCase();
    if (!normalizedFileName.length) {
      return undefined;
    }

    let cachedRequest = this.cache.get(normalizedFileName);
    if (!cachedRequest) {
      cachedRequest = this.fetchMp3(normalizedFileName)
        .catch((error: unknown) => {
          console.error('Failed to fetch remote music file', error);
          return undefined;
        })
        .then((mp3File) => {
          if (!mp3File) {
            this.cache.delete(normalizedFileName);
          }
          return mp3File;
        });
      this.cache.set(normalizedFileName, cachedRequest);
    }
    return await cachedRequest;
  }

  private async fetchMp3(fileName: string): Promise<MusicFile> {
    let lastError: unknown;
    for (const baseUrl of this.baseUrls) {
      const requestUrl = baseUrl + encodeURIComponent(fileName);
      const cancellation = new CancellationTokenSource();
      const cancelOnIdle = () => cancellation.cancel();
      let idleTimeoutId = setTimeout(cancelOnIdle, this.timeoutMs);
      try {
        const bytes = await this.http.fetchRaw(requestUrl, cancellation.token, {
          onProgress: (bytesDelta) => {
            if (bytesDelta > 0) {
              clearTimeout(idleTimeoutId);
              idleTimeoutId = setTimeout(cancelOnIdle, this.timeoutMs);
            }
          },
        });
        const file = new File([bytes], fileName, {
          type: 'audio/mp3',
        });
        return new Mp3File(file);
      } catch (error) {
        lastError = error;
        if (baseUrl !== this.baseUrls[this.baseUrls.length - 1]) {
          console.warn('[cdn] Remote music primary source failed, trying fallback', requestUrl, error);
        }
      } finally {
        clearTimeout(idleTimeoutId);
      }
    }
    throw lastError instanceof Error ? lastError : new Error('No remote music source is available');
  }
}

/** Reads original RA2 theme WAVs from a mounted MIX archive. Campaign maps
 * request theme IDs through the MP3-oriented web playlist API, while the
 * source game stores those tracks as WAV. Keeping this adapter at the provider
 * boundary lets the browser play the byte-exact source asset without requiring
 * a local /music proxy or a lossy duplicate. */
export class VfsMusicProvider implements MusicFileProvider {
  constructor(private readonly vfs: MusicVirtualFileSystem | undefined) {}

  async get(fileName: string): Promise<MusicFile | undefined> {
    if (!this.vfs) return undefined;
    const normalizedFileName = String(fileName || '').toLowerCase();
    const candidates = normalizedFileName.endsWith('.mp3')
      ? [normalizedFileName, `${normalizedFileName.slice(0, -4)}.wav`]
      : [normalizedFileName];
    for (const candidate of candidates) {
      if (!candidate || !this.vfs.fileExists(candidate)) continue;
      const mediaType = candidate.endsWith('.wav') ? 'audio/wav' : 'audio/mp3';
      return new Mp3File(this.vfs.openFile(candidate).asFile(mediaType), mediaType);
    }
    return undefined;
  }
}

export class FallbackMusicProvider implements MusicFileProvider {
  constructor(
    private readonly primary: MusicFileProvider | undefined,
    private readonly secondary: MusicFileProvider | undefined,
  ) {}

  async get(fileName: string): Promise<MusicFile | undefined> {
    const primaryFile = await this.primary?.get(fileName);
    return primaryFile || (await this.secondary?.get(fileName));
  }
}
