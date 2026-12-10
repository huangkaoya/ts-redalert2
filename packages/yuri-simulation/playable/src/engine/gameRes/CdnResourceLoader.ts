import { CancellationTokenSource, OperationCanceledError, type CancellationToken } from '@puzzl/core/lib/async/cancellation';
import { Crc32 } from '../../data/Crc32';
import { DataStream } from '../../data/DataStream';
import { VirtualFile } from '../../data/vfs/VirtualFile';
import { downloadWithSlowFallback, waitForSlowDownload } from '../downloadWithSlowFallback';
import {
  DownloadError,
  ResourceLoader,
  type ResourceConfig,
  type ResourceProgressHandler,
  type DiskResourceDirectory,
} from '../ResourceLoader';
import { getNativeDiskResourceCache } from '../../data/vfs/NativeDiskResourceCache';
import type { CdnManifest } from './CdnManifest';
import type { PeerResourceProvider } from './p2p/PeerResourceProvider';
import {
  attachResourceLoadContext,
  describeDownloadAttempts,
  describeResourceSourceAttempt,
  getResourceLoadContext,
  type ResourceLoadContext,
  type ResourceSourceAttempt,
} from './ResourceLoadContext';
import type { ResourceLoadReporter } from './ResourceLoadReporter';
import type { ToyResourceShards } from './ToyResourceShards';
import { DiskResourceIntegrityError, loadCommittedDiskResource, type DiskResourceCacheStage } from '../CommittedDiskResourceCache';
import { StreamReadError } from '../../data/vfs/StorageOperationError';
import { createDownloadGroup } from '../../network/downloadActivity';

export type CdnResourceLoaderOptions = {
  /** Explicit injection for tests/other native stores; the runtime defaults strictly to native OPFS. */
  diskCacheDir?: DiskResourceDirectory;
  fallbackBaseUrls?: readonly string[];
  resourceBaseUrls?: Readonly<Record<string, string>>;
  shardMirrorBaseUrls?: Readonly<Record<string, string>>;
  toyShards?: ToyResourceShards;
  slowAfterMs?: number;
  minBytesBeforeSlow?: number;
};

interface CdnCacheDir {
  containsEntry(name: string): Promise<boolean>;
  deleteFile(name: string): Promise<void>;
  getEntries(): AsyncIterable<string>;
  getRawFile(name: string): Promise<File>;
  writeFile(file: VirtualFile): Promise<void>;
  writeFileStream?(
    name: string,
    source: ReadableStream<Uint8Array>,
    onChunk?: (chunk: Uint8Array) => void,
  ): Promise<File>;
}

export class CdnResourceLoader extends ResourceLoader {
  static readonly cachePrefix = 'cdncache_';
  private readonly diskResourceLoads = new Map<string, Promise<File>>();

  static async clearCache(cacheDir: CdnCacheDir): Promise<void> {
    for await (const entry of cacheDir.getEntries()) {
      if (entry.startsWith(CdnResourceLoader.cachePrefix)) {
        await cacheDir.deleteFile(entry);
      }
    }
  }

  constructor(
    resourceBaseUrl: string,
    private readonly cdnManifest: CdnManifest,
    private readonly cacheDir?: CdnCacheDir,
    private readonly peerResourceProvider?: PeerResourceProvider,
    private readonly sentry?: ResourceLoadReporter,
    options: CdnResourceLoaderOptions = {},
  ) {
    const resolved = resolveLoaderOptions(options);
    super(ensureTrailingSlash(resourceBaseUrl));
    this.resourceBaseUrls = normalizeResourceBaseUrlMap(resolved.resourceBaseUrls);
    const shardBaseUrls = Object.values(this.resourceBaseUrls);
    this.shardMirrorBaseUrls = new Map(Object.entries(options.shardMirrorBaseUrls ?? {}).map(([base, mirror]) =>
      [ensureTrailingSlash(base.trim()), ensureTrailingSlash(mirror.trim())]));
    this.primaryShardSet = new Set([this.resourceBaseUrl, ...shardBaseUrls, ...this.shardMirrorBaseUrls.values()]);
    this.fallbackBaseUrls = uniqueBaseUrls(resolved.fallbackBaseUrls).filter(
      (url) => !this.primaryShardSet.has(url),
    );
    this.originBaseUrls = uniqueBaseUrls([
      this.resourceBaseUrl,
      ...shardBaseUrls,
      ...this.shardMirrorBaseUrls.values(),
      ...this.fallbackBaseUrls,
    ]);
    this.preferredBaseUrl = this.resourceBaseUrl;
    this.slowAfterMs = resolved.slowAfterMs;
    this.minBytesBeforeSlow = resolved.minBytesBeforeSlow;
    this.diskCacheDir = options.diskCacheDir;
    this.toyShards = options.toyShards;
  }

  private readonly resourceBaseUrls: Record<string, string>;
  private readonly shardMirrorBaseUrls: ReadonlyMap<string, string>;
  private readonly primaryShardSet: Set<string>;
  private readonly fallbackBaseUrls: string[];
  private readonly originBaseUrls: string[];
  private preferredBaseUrl: string;
  private preferredBackupBaseUrl?: string;
  private readonly slowAfterMs?: number;
  private readonly minBytesBeforeSlow?: number;
  private readonly diskCacheDir?: DiskResourceDirectory;
  private readonly toyShards?: ToyResourceShards;

  override getResourceUrl(resource: number | ResourceConfig): string {
    const defaultUrl = super.getResourceUrl(resource);
    const relativePath = this.getResourcePath(defaultUrl);
    const shardBaseUrl = this.lookupShardBaseUrl(relativePath);
    if (!shardBaseUrl) return defaultUrl;
    return shardBaseUrl + relativePath;
  }

  getFileNameFromUrl(url: string): string | undefined {
    return url.split('?')[0].split('/').pop() || undefined;
  }

  /** True when the CDN manifest lists this relative path / file name. */
  hasResource(resourcePath: string): boolean {
    const relativePath = resourcePath.replace(/^\/+/, '');
    const fileName = relativePath.split('/').pop() ?? relativePath;
    return (
      this.cdnManifest.checksums[relativePath] !== undefined ||
      this.cdnManifest.checksums[fileName] !== undefined
    );
  }

  /** Explicit compressed-mode API: verified disk File, no whole-file arrayBuffer or memory fallback. */
  async loadResourceFile(
    resource: number | ResourceConfig,
    cancelToken?: CancellationToken,
    progress?: ResourceProgressHandler,
  ): Promise<File> {
    const url = this.getResourceUrl(resource);
    const fileName = this.getFileNameFromUrl(url);
    if (!fileName || !fileName.toLowerCase().endsWith('.mix')) throw new Error(`Disk resource must be a MIX archive: "${url}"`);
    const cacheName = CdnResourceLoader.cachePrefix + fileName;
    const checksum = this.cdnManifest.checksums[this.getResourcePath(url)] ?? this.cdnManifest.checksums[fileName];
    const pendingKey = cacheName + ':' + checksum;
    cancelToken?.throwIfCancelled();
    const pending = this.diskResourceLoads.get(pendingKey);
    if (pending) {
      const file = await pending;
      cancelToken?.throwIfCancelled();
      return file;
    }
    const task = this.loadVerifiedDiskResource(url, fileName, cacheName, cancelToken, progress);
    this.diskResourceLoads.set(pendingKey, task);
    try {
      const file = await task;
      cancelToken?.throwIfCancelled();
      return file;
    } finally {
      if (this.diskResourceLoads.get(pendingKey) === task) this.diskResourceLoads.delete(pendingKey);
    }
  }

  private async loadVerifiedDiskResource(
    url: string,
    fileName: string,
    cacheName: string,
    cancelToken?: CancellationToken,
    progress?: ResourceProgressHandler,
  ): Promise<File> {
    const context = this.buildResourceContext(url, fileName, { cacheName, stage: 'disk-cache-open' });
    try {
      const cache = this.diskCacheDir ?? await getNativeDiskResourceCache();
      const relativePath = this.getResourcePath(url);
      const checksum = this.cdnManifest.checksums[relativePath] ?? this.cdnManifest.checksums[fileName];
      context.stage = 'disk-manifest-checksum';
      if (checksum === undefined) throw new DownloadError(`Missing checksum for CDN resource "${fileName}"`);
      context.checksum = checksum;
      return await this.downloadDiskResource(cache, relativePath, fileName, cacheName, checksum, cancelToken, progress);
    } catch (error) {
      if (error instanceof OperationCanceledError) throw error;
      const failureContext = getResourceLoadContext(error) ?? context;
      this.sentry?.setResourceContext(failureContext);
      if (typeof error === 'object' && error !== null) throw attachResourceLoadContext(error, failureContext);
      throw error;
    }
  }

  /** Candidates keep independent immutable disk attempts; only a fully verified File can win. */
  private async downloadDiskResource(
    cache: DiskResourceDirectory,
    relativePath: string,
    fileName: string,
    cacheName: string,
    checksum: number,
    cancelToken?: CancellationToken,
    progress?: ResourceProgressHandler,
  ): Promise<File> {
    const toyRoute = this.toyShards?.getRoute(relativePath);
    const urls = this.buildOriginUrls(relativePath, checksum, toyRoute);
    const sources: CancellationTokenSource[] = [];
    const attempts: Promise<void>[] = [];
    const loadedByUrl = new Map<string, number>();
    const sourceAttempts: ResourceSourceAttempt[] = [];
    const trackDownload = createDownloadGroup(progress?.onDownloadStateChange);
    const slowWindow = new CancellationTokenSource();
    let reportedBytes = 0;
    let active = 0;
    let fallbacksStarted = false;
    const state: {
      winner?: { file: File; url: string; fetched: boolean };
      firstFailure?: { error: unknown };
      terminalFailure?: { error: unknown };
    } = {};
    let settle: () => void = () => {};
    const outcome = new Promise<void>(resolve => { settle = resolve; });
    const stopOthers = () => {
      for (const source of sources) if (!source.token.isCancelled()) source.cancel();
    };
    const noteOutcome = () => {
      if (state.winner || state.terminalFailure || (active === 0 && (fallbacksStarted || urls.length === 1))) settle();
    };
    const startFallbacks = () => {
      if (fallbacksStarted || state.winner || state.terminalFailure || cancelToken?.isCancelled()) return;
      fallbacksStarted = true;
      for (const candidate of urls.slice(1)) start(candidate);
      noteOutcome();
    };
    const start = (sourceUrl: string) => {
      if (state.winner || state.terminalFailure || cancelToken?.isCancelled()) return;
      const source = new CancellationTokenSource();
      const setDownloading = trackDownload();
      sources.push(source);
      loadedByUrl.set(sourceUrl, 0);
      active++;
      const attemptState: { stage: DiskResourceCacheStage } = { stage: 'cache-read' };
      let fetched = false;
      const context = this.buildResourceContext(sourceUrl === toyRoute ? urls[1] : sourceUrl, fileName, {
        cacheName, candidates: urls, checksum, sourceUrl, stage: 'disk-cache-read', p2pFallback: 'disabled',
      });
      attempts.push((async () => {
        try {
          const file = await loadCommittedDiskResource(cache, {
            cacheName, expectedChecksum: checksum, cancelToken: source.token,
            fetchSource: () => {
              fetched = true;
              if (sourceUrl === toyRoute) {
                return this.toyShards!.fetchStream(relativePath, source.token, { onDownloadStateChange: setDownloading });
              }
              return this.httpRequest.fetchStream(sourceUrl, source.token, { onDownloadStateChange: setDownloading });
            },
            progress: { onProgress: (increment, totalBytes) => {
              loadedByUrl.set(sourceUrl, (loadedByUrl.get(sourceUrl) ?? 0) + increment);
              const loaded = Math.max(0, ...loadedByUrl.values());
              const delta = loaded - reportedBytes;
              if (delta > 0) {
                reportedBytes = loaded;
                progress?.onProgress?.(delta, totalBytes);
              }
            } },
            onState: state => {
              attemptState.stage = state.stage;
              context.stage = 'disk-' + state.stage;
              if (state.cacheStatus !== undefined) context.cacheStatus = state.cacheStatus;
              if (state.actualChecksum !== undefined) context.actualChecksum = state.actualChecksum;
              if (state.receivedBytes !== undefined) context.receivedBytes = state.receivedBytes;
              if (state.storedBytes !== undefined) context.storedBytes = state.storedBytes;
            },
          });
          if (!state.winner && !state.terminalFailure && !cancelToken?.isCancelled()) {
            state.winner = { file, url: sourceUrl, fetched };
            stopOthers();
          }
          if (fetched) sourceAttempts.push(describeResourceSourceAttempt(sourceUrl, 'succeeded', file.size));
        } catch (error) {
          // Cancellation may be wrapped by the stream reader. A cleanup failure
          // is still material even when another candidate already has valid bytes.
          const cancelled = source.token.isCancelled() && !(error instanceof AggregateError);
          if (fetched) {
            sourceAttempts.push(describeResourceSourceAttempt(sourceUrl, cancelled ? 'cancelled' : 'failed',
              context.receivedBytes ?? loadedByUrl.get(sourceUrl) ?? 0, error));
          }
          if (cancelled) return;
          if (typeof error === 'object' && error !== null) attachResourceLoadContext(error, context);
          const originFailure = !(error instanceof AggregateError) &&
            (attemptState.stage === 'origin-fetch' || attemptState.stage === 'stream-write' && error instanceof StreamReadError ||
              attemptState.stage === 'stream-verify' && error instanceof DiskResourceIntegrityError);
          if (!originFailure) {
            state.terminalFailure ??= { error };
            stopOthers();
          } else {
            state.firstFailure ??= { error };
            startFallbacks();
          }
        } finally {
          setDownloading(false);
          active--;
          if (sourceUrl === urls[0]) slowWindow.cancel();
          noteOutcome();
        }
      })());
    };
    cancelToken?.throwIfCancelled();
    cancelToken?.register(() => { stopOthers(); slowWindow.cancel(); settle(); });
    start(urls[0]);
    const decision = urls.length > 1 ? waitForSlowDownload(
      () => loadedByUrl.get(urls[0]) ?? 0, slowWindow.token, this.slowAfterMs, this.minBytesBeforeSlow,
    ).then(startFallbacks, error => {
      if (!(error instanceof OperationCanceledError)) {
        state.terminalFailure ??= { error };
        stopOthers();
        settle();
      }
    }) : undefined;
    await outcome;
    slowWindow.cancel();
    stopOthers();
    await Promise.allSettled([...attempts, decision]);
    const { winner, terminalFailure, firstFailure } = state;
    const failure = terminalFailure ?? firstFailure;
    if (failure) {
      const context = getResourceLoadContext(failure.error);
      if (context) context.sourceAttempts = orderSourceAttempts(urls, sourceAttempts);
    }
    delete state.winner;
    delete state.terminalFailure;
    delete state.firstFailure;
    sources.length = 0;
    attempts.length = 0;
    loadedByUrl.clear();
    if (terminalFailure) throw terminalFailure.error;
    cancelToken?.throwIfCancelled();
    if (winner) {
      if (winner.fetched) this.rememberPreferredOrigin(winner.url);
      return winner.file;
    }
    throw firstFailure?.error ?? new DownloadError(`No disk resource source is available for "${fileName}"`);
  }

  async fetchResource(
    url: string,
    cancelToken?: CancellationToken,
    progress?: ResourceProgressHandler,
  ): Promise<Uint8Array> {
    cancelToken?.throwIfCancelled();
    const fileName = this.getFileNameFromUrl(url);
    if (!fileName) {
      return await super.fetchResource(url, cancelToken, progress);
    }

    const relativePath = this.getResourcePath(url);
    const checksum = this.cdnManifest.checksums[relativePath] ?? this.cdnManifest.checksums[fileName];
    if (checksum === undefined) {
      this.throwWithResourceContext(
        new DownloadError(`Missing checksum for CDN resource "${fileName}"`),
        this.buildResourceContext(url, fileName, {
          cacheStatus: 'disabled',
          p2pFallback: 'not-applicable',
          stage: 'manifest-checksum',
        }),
      );
    }

    const cacheName = CdnResourceLoader.cachePrefix + fileName;
    const cached = await this.readCachedResource(fileName, cacheName, checksum, progress);
    cancelToken?.throwIfCancelled();
    if (cached) {
      this.peerResourceProvider?.recordResource(fileName, cached, checksum);
      return cached;
    }

    const toyRoute = this.toyShards?.getRoute(relativePath);
    const originUrls = this.buildOriginUrls(relativePath, checksum, toyRoute);
    const sourceAttempts: ResourceSourceAttempt[] = [];
    let lastReported = 0;
    try {
      const downloaded = await downloadWithSlowFallback({
        urls: originUrls,
        cancelToken,
        logLabel: 'cdn',
        slowAfterMs: this.slowAfterMs,
        minBytesBeforeSlow: this.minBytesBeforeSlow,
        fetchBinary: (sourceUrl, token, progress) => sourceUrl === toyRoute
          ? this.toyShards!.fetchBinary(relativePath, token, progress)
          : super.fetchResource(sourceUrl, token, progress),
        onSourceAttempt: (attempt) => sourceAttempts.push(attempt),
        onDownloadStateChange: progress?.onDownloadStateChange,
        validate: async (bytes, sourceUrl) => this.assertChecksum(fileName, sourceUrl, bytes, checksum),
        onProgress: (loadedBytes, totalBytes) => {
          const increment = loadedBytes - lastReported;
          if (increment <= 0) return;
          lastReported = loadedBytes;
          progress?.onProgress?.(increment, totalBytes);
        },
      });
      cancelToken?.throwIfCancelled();
      this.rememberPreferredOrigin(downloaded.url);
      await this.writeCachedResource(cacheName, downloaded.bytes);
      cancelToken?.throwIfCancelled();
      this.peerResourceProvider?.recordResource(fileName, downloaded.bytes, checksum);
      return downloaded.bytes;
    } catch (sourceError) {
      if (sourceError instanceof OperationCanceledError) throw sourceError;

      console.warn(`[cdn] Origin resource failed for "${fileName}", trying P2P CDN fallback`, sourceError);
      const peerResource = await this.fetchPeerResource(fileName, url, checksum, cancelToken, progress);
      cancelToken?.throwIfCancelled();
      if (peerResource) {
        await this.writeCachedResource(cacheName, peerResource);
        cancelToken?.throwIfCancelled();
        this.peerResourceProvider?.recordResource(fileName, peerResource, checksum);
        return peerResource;
      }
      this.throwWithResourceContext(
        sourceError,
        this.buildResourceContext(url, fileName, {
          cacheName,
          cacheStatus: 'miss',
          candidates: originUrls,
          sourceAttempts: orderSourceAttempts(originUrls, sourceAttempts),
          checksum,
          p2pFallback: this.peerResourceProvider ? 'miss' : 'disabled',
          sourceUrl: sourceAttempts.find(attempt => attempt.outcome === 'failed')?.sourceUrl,
          stage: 'origin-fetch',
          ...describeDownloadAttempts(sourceError),
        }),
      );
    }
  }

  private buildResourceContext(
    url: string,
    fileName: string,
    context: Partial<ResourceLoadContext>,
  ): ResourceLoadContext {
    const relativePath = this.getResourcePath(url);
    return {
      ...context,
      baseUrl: this.lookupShardBaseUrl(relativePath) ?? this.resourceBaseUrl,
      family: 'cdn',
      fileName,
      kind: this.getResourceKind(fileName),
      path: relativePath,
      sourceRole: 'resource-site',
      stage: context.stage || 'resource',
    };
  }

  private getResourcePath(url: string): string {
    const path = url.split('?')[0];
    for (const baseUrl of this.originBaseUrls) {
      if (baseUrl && path.startsWith(baseUrl)) {
        return path.slice(baseUrl.length).replace(/^\/+/, '');
      }
    }
    return path.startsWith(this.resourceBaseUrl)
      ? path.slice(this.resourceBaseUrl.length).replace(/^\/+/, '')
      : path;
  }

  private lookupShardBaseUrl(relativePath: string): string | undefined {
    const normalized = relativePath.split('?')[0].replace(/^\/+/, '');
    if (!normalized) return undefined;
    const direct = this.resourceBaseUrls[normalized];
    if (direct) return direct;
    const fileName = normalized.split('/').pop();
    return fileName ? this.resourceBaseUrls[fileName] : undefined;
  }

  private getResourceKind(fileName: string): string {
    return fileName.split('.').pop()?.toLowerCase() || 'unknown';
  }

  private throwWithResourceContext(error: unknown, context: ResourceLoadContext): never {
    this.sentry?.setResourceContext(context);
    if (error instanceof Error) {
      throw attachResourceLoadContext(error, context);
    }
    throw attachResourceLoadContext(new DownloadError(String(error ?? 'CDN resource load failed')), context);
  }

  private async readCachedResource(
    fileName: string,
    cacheName: string,
    checksum: number,
    progress?: ResourceProgressHandler,
  ): Promise<Uint8Array | undefined> {
    try {
      if (!fileName.endsWith('.mix') || !this.cacheDir || !(await this.cacheDir.containsEntry(cacheName))) {
        return undefined;
      }

      const file = await this.cacheDir.getRawFile(cacheName);
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (Crc32.calculateCrc(bytes) === checksum) {
        progress?.onProgress?.(bytes.length);
        return bytes;
      }

      try {
        await this.cacheDir.deleteFile(cacheName);
      } catch (error) {
        console.error("Couldn't delete file from local CDN cache", error);
      }
    } catch (error) {
      console.error(`Couldn't read file "${cacheName}" from local CDN cache`, error);
    }
  }

  private async fetchPeerResource(
    fileName: string,
    sourceUrl: string,
    checksum: number,
    cancelToken?: CancellationToken,
    progress?: ResourceProgressHandler,
  ): Promise<Uint8Array | undefined> {
    if (!this.peerResourceProvider) return undefined;

    try {
      const bytes = await this.peerResourceProvider.fetchResource({
        cancelToken,
        checksum,
        fileName,
        sourceUrl,
        onProgress: progress?.onProgress,
        onDownloadStateChange: progress?.onDownloadStateChange,
      });
      if (!bytes) return undefined;
      this.assertChecksum(fileName, sourceUrl, bytes, checksum);
      return bytes;
    } catch (error) {
      console.warn(`[p2p-cdn] Peer resource failed for "${fileName}"`, error);
      return undefined;
    }
  }

  private async writeCachedResource(cacheName: string, bytes: Uint8Array): Promise<void> {
    try {
      await this.cacheDir?.writeFile(VirtualFile.factory(new DataStream(bytes), cacheName));
    } catch (error) {
      console.error("Couldn't write file to local CDN cache", error);
    }
  }

  private assertChecksum(fileName: string, url: string, bytes: Uint8Array, checksum: number): void {
    if (Crc32.calculateCrc(bytes) !== checksum) {
      throw new DownloadError(`Checksum mismatch for CDN resource "${fileName}" at URL "${url}"`,
        undefined, undefined, 'digest', bytes.byteLength, url);
    }
  }

  private buildOriginUrls(relativePath: string, checksum: number, toyRoute?: string): string[] {
    const origins = this.buildCdnOriginUrls(relativePath, checksum);
    return toyRoute ? [toyRoute, ...origins] : origins;
  }

  private buildCdnOriginUrls(relativePath: string, checksum: number): string[] {
    const shardBaseUrl = this.lookupShardBaseUrl(relativePath);
    const source = shardBaseUrl ?? this.resourceBaseUrl;
    const mirror = this.shardMirrorBaseUrls.get(source);
    if (mirror && mirror !== source) {
      return [source, mirror].map((baseUrl) => appendChecksum(baseUrl + relativePath, checksum));
    }
    if (shardBaseUrl) {
      const ordered = this.preferredBackupBaseUrl
        ? [
            this.preferredBackupBaseUrl,
            shardBaseUrl,
            ...this.fallbackBaseUrls.filter((baseUrl) => baseUrl !== this.preferredBackupBaseUrl),
          ]
        : [shardBaseUrl, ...this.fallbackBaseUrls];
      return ordered.map((baseUrl) => appendChecksum(baseUrl + relativePath, checksum));
    }

    const preferred = this.preferredBaseUrl;
    const ordered = [preferred, ...this.originBaseUrls.filter((baseUrl) => baseUrl !== preferred)];
    return ordered.map((baseUrl) => appendChecksum(baseUrl + relativePath, checksum));
  }

  private rememberPreferredOrigin(url: string): void {
    const path = url.split('?')[0];
    const matched = this.originBaseUrls.find((baseUrl) => path.startsWith(baseUrl));
    if (!matched) return;
    if (this.primaryShardSet.has(matched)) {
      if (this.preferredBackupBaseUrl) {
        this.preferredBackupBaseUrl = undefined;
      }
      return;
    }
    if (matched === this.preferredBaseUrl && matched === this.preferredBackupBaseUrl) return;
    this.preferredBaseUrl = matched;
    this.preferredBackupBaseUrl = matched;
    console.info('[cdn] Switching game resource source to', matched);
  }
}

function orderSourceAttempts(urls: readonly string[], attempts: readonly ResourceSourceAttempt[]): ResourceSourceAttempt[] {
  const byUrl = new Map(attempts.map(attempt => [attempt.sourceUrl, attempt]));
  return urls.flatMap(url => {
    const attempt = byUrl.get(url);
    return attempt ? [attempt] : [];
  });
}

function resolveLoaderOptions(options: CdnResourceLoaderOptions): {
  fallbackBaseUrls: readonly string[];
  resourceBaseUrls?: Readonly<Record<string, string>>;
  slowAfterMs?: number;
  minBytesBeforeSlow?: number;
} {
  return {
    fallbackBaseUrls: options.fallbackBaseUrls ?? [],
    resourceBaseUrls: options.resourceBaseUrls,
    slowAfterMs: options.slowAfterMs,
    minBytesBeforeSlow: options.minBytesBeforeSlow,
  };
}

function normalizeResourceBaseUrlMap(
  resourceBaseUrls: Readonly<Record<string, string>> | undefined,
): Record<string, string> {
  if (!resourceBaseUrls) return {};
  const result: Record<string, string> = {};
  for (const [rawKey, rawUrl] of Object.entries(resourceBaseUrls)) {
    const key = rawKey.split('?')[0].replace(/^\/+/, '').trim();
    const url = ensureTrailingSlash(rawUrl.trim());
    if (!key || !url) continue;
    result[key] = url;
    const fileName = key.split('/').pop();
    if (fileName && result[fileName] === undefined) {
      result[fileName] = url;
    }
  }
  return result;
}

function appendChecksum(url: string, checksum: number): string {
  return url + (url.includes('?') ? '&' : '?') + 'h=' + checksum;
}

function uniqueBaseUrls(baseUrls: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const rawUrl of baseUrls) {
    const url = ensureTrailingSlash(rawUrl.trim());
    if (!url || seen.has(url)) continue;
    seen.add(url);
    result.push(url);
  }
  return result;
}

function ensureTrailingSlash(url: string): string {
  return url && !url.endsWith('/') ? `${url}/` : url;
}
