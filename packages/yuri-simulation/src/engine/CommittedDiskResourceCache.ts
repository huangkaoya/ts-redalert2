import type { CancellationToken } from '@puzzl/core/lib/async/cancellation';
import { Crc32 } from '../data/Crc32';
import { DownloadError } from '../network/HttpRequest';
import { StreamingSha256 } from '../util/StreamingSha256';
import { StorageCleanupError } from '../data/vfs/StorageOperationError';
import { getDiskResourceCacheNamespace, registerBlobDiskResourceSource } from './gameRes/ResourceLoadContext';
import type { DiskResourceDirectory, ResourceProgressHandler } from './ResourceLoader';

export type DiskResourceCacheStage = 'cache-read' | 'cache-checksum' | 'origin-fetch' |
  'stream-write' | 'stream-verify' | 'stored-verify' | 'publish';

export interface DiskResourceCacheState {
  readonly stage: DiskResourceCacheStage;
  readonly cacheStatus?: 'hit' | 'miss';
  readonly actualChecksum?: number;
  readonly receivedBytes?: number;
  readonly storedBytes?: number;
}

export interface CommittedDiskResourceRequest {
  /** Caller-owned content/version identity; legacy files with this name are never reused. */
  readonly cacheName: string;
  readonly expectedChecksum?: number;
  readonly contentIdentity?: DiskResourceContentIdentity;
  readonly cancelToken?: CancellationToken;
  readonly progress?: ResourceProgressHandler;
  readonly fetchSource: () => Promise<{
    readonly body: ReadableStream<Uint8Array>;
    readonly totalBytes: number | undefined;
  }>;
  readonly onState?: (state: DiskResourceCacheState) => void;
}

export interface DiskResourceContentIdentity {
  readonly bytes: number;
  readonly sha256: string;
  /** Independently verified release identities, never uncommitted legacy files. */
  readonly compatibleCacheNames: readonly string[];
}

export class DiskResourceIntegrityError extends DownloadError {
  constructor(cacheName: string, detail: string) {
    super(`Disk resource integrity check failed for "${cacheName}": ${detail}`);
    this.name = 'DiskResourceIntegrityError';
  }
}

const markerPattern = /^([0-9a-f]{32})\.([0-9a-f]{8})\.(0|[1-9][0-9]*)\.ok$/;

function checksumHex(checksum: number): string { return checksum.toString(16).padStart(8, '0'); }

function cachePrefix(request: Pick<CommittedDiskResourceRequest, 'cacheName' | 'expectedChecksum'>): string {
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(request.cacheName))
    throw new TypeError('Committed disk cache requires a safe content/version cache name');
  const checksum = request.expectedChecksum;
  if (checksum !== undefined && (!Number.isSafeInteger(checksum) || checksum < 0 || checksum > 0xffffffff))
    throw new TypeError('Committed disk cache checksum must be an unsigned 32-bit integer');
  return `${request.cacheName}_committed1_e${checksum === undefined ? 'none' : checksumHex(checksum)}_`;
}

async function checksumFile(file: File, cancelToken?: CancellationToken, sha256 = false): Promise<{ checksum: number; bytes: number; sha256?: string }> {
  const crc = new Crc32();
  const hash = sha256 ? new StreamingSha256() : undefined;
  const reader = file.stream().getReader();
  let bytes = 0;
  try {
    for (;;) {
      cancelToken?.throwIfCancelled();
      const chunk = await reader.read();
      cancelToken?.throwIfCancelled();
      if (chunk.done) break;
      crc.append(chunk.value);
      hash?.update(chunk.value);
      bytes += chunk.value.byteLength;
      if (!Number.isSafeInteger(bytes)) throw new RangeError('Disk resource byte count exceeds the supported range');
    }
    return { checksum: crc.get(), bytes, sha256: hash?.digestHex() };
  } catch (error) {
    try { await reader.cancel(error); }
    catch (cleanupError) {
      if (cleanupError !== error) throw new StorageCleanupError(error, [cleanupError], 'Disk resource checksum and reader cleanup failed');
    }
    throw error;
  } finally { reader.releaseLock(); }
}

/**
 * Only empty .ok entries publish a completed immutable attempt. No reader opens
 * uncommitted data, even when another page's native writer exposes partial bytes.
 * Each cold request owns its attempt; no cross-caller cancellation is shared.
 */
export async function loadCommittedDiskResource(
  directory: DiskResourceDirectory,
  request: CommittedDiskResourceRequest,
): Promise<File> {
  const prefix = cachePrefix(request);
  const content = request.contentIdentity;
  if (content && (!Number.isSafeInteger(content.bytes) || content.bytes < 1 ||
    !/^[a-f0-9]{64}$/.test(content.sha256) || !Array.isArray(content.compatibleCacheNames) || content.compatibleCacheNames.length > 8))
    throw new TypeError('Invalid committed resource content identity');
  const identities = [{ cacheName: request.cacheName, prefix, markerName: undefined as string | undefined, invalid: false },
    ...(content?.compatibleCacheNames ?? []).map(cacheName => ({
      cacheName, prefix: cachePrefix({ cacheName }), markerName: undefined as string | undefined, invalid: false,
    }))];
  const cancelled = () => request.cancelToken?.throwIfCancelled();
  const notify = (state: DiskResourceCacheState) => request.onState?.(state);
  cancelled();
  notify({ stage: 'cache-read' });
  for await (const name of directory.getEntries()) {
    cancelled();
    if (!name.endsWith('.ok')) continue;
    const identity = identities.find(candidate => name.startsWith(candidate.prefix));
    if (!identity) continue;
    if (!markerPattern.test(name.slice(identity.prefix.length))) identity.invalid = true;
    else if (identity.markerName === undefined || name < identity.markerName) identity.markerName = name;
  }
  const selected = identities.find(identity => identity.invalid || identity.markerName !== undefined);
  if (selected?.invalid) throw new DiskResourceIntegrityError(selected.cacheName, 'invalid committed marker');
  const markerName = selected?.markerName;
  if (markerName !== undefined) {
    const hitPrefix = selected!.prefix;
    const marker = markerPattern.exec(markerName.slice(hitPrefix.length))!;
    const expectedBytes = Number(marker[3]);
    const expectedChecksum = Number.parseInt(marker[2]!, 16);
    if (!Number.isSafeInteger(expectedBytes) || expectedBytes < 0 ||
      (request.expectedChecksum !== undefined && expectedChecksum !== request.expectedChecksum))
      throw new DiskResourceIntegrityError(request.cacheName, 'committed marker identity differs from the request');
    notify({ stage: 'cache-checksum', cacheStatus: 'hit', storedBytes: expectedBytes });
    const publication = await directory.getRawFile(markerName);
    if (publication.size !== 0) throw new DiskResourceIntegrityError(request.cacheName, 'committed marker is not empty');
    const file = await directory.getRawFile(hitPrefix + marker[1] + '.data');
    const actual = await checksumFile(file, request.cancelToken, !!content);
    notify({ stage: 'cache-checksum', cacheStatus: 'hit', storedBytes: file.size, actualChecksum: actual.checksum });
    if (file.size !== expectedBytes || actual.bytes !== expectedBytes || actual.checksum !== expectedChecksum)
      throw new DiskResourceIntegrityError(request.cacheName, 'committed data checksum or length mismatch');
    if (content && (actual.bytes !== content.bytes || actual.sha256 !== content.sha256))
      throw new DiskResourceIntegrityError(request.cacheName, 'committed application content identity mismatch');
    cancelled();
    request.progress?.onProgress?.(file.size, file.size);
    cancelled();
    registerBlobDiskResourceSource(file, {
      cacheNamespace: getDiskResourceCacheNamespace(directory), cacheName: selected!.cacheName,
      cacheStatus: 'hit', dataBasename: hitPrefix + marker[1] + '.data',
      checksum: actual.checksum, storedBytes: file.size, rootOffset: 0,
    });
    return file;
  }

  const random = crypto.getRandomValues(new Uint8Array(16));
  const attempt = Array.from(random, byte => byte.toString(16).padStart(2, '0')).join('');
  const dataName = prefix + attempt + '.data';
  // A collision is an explicit error. Never overwrite an attempt another owner
  // might still be writing, and never silently choose another identity.
  if (await directory.containsEntry(dataName)) throw new Error('Committed disk cache attempt already exists');
  cancelled();
  let source: ReadableStream<Uint8Array> | undefined;
  let sourceOwnedByWriter = false;
  let dataMayExist = false;
  let publicationStarted = false;
  try {
    notify({ stage: 'origin-fetch', cacheStatus: 'miss' });
    const response = await request.fetchSource();
    source = response.body;
    cancelled();
    const crc = new Crc32();
    let receivedBytes = 0;
    notify({ stage: 'stream-write', cacheStatus: 'miss' });
    sourceOwnedByWriter = true;
    dataMayExist = true;
    const file = await directory.writeFileStream(dataName, source, chunk => {
      cancelled();
      crc.append(chunk);
      receivedBytes += chunk.byteLength;
      if (!Number.isSafeInteger(receivedBytes)) throw new RangeError('Disk resource byte count exceeds the supported range');
      if (content && receivedBytes > content.bytes) throw new DiskResourceIntegrityError(request.cacheName, 'application stream exceeds its content length');
      notify({ stage: 'stream-write', cacheStatus: 'miss', receivedBytes });
      request.progress?.onProgress?.(chunk.byteLength, response.totalBytes);
    });
    cancelled();
    const actualChecksum = crc.get();
    notify({ stage: 'stream-verify', cacheStatus: 'miss', actualChecksum, receivedBytes, storedBytes: file.size });
    if (file.size !== receivedBytes || (content && receivedBytes !== content.bytes) ||
      (request.expectedChecksum !== undefined && actualChecksum !== request.expectedChecksum))
      throw new DiskResourceIntegrityError(request.cacheName, 'streamed checksum or stored length mismatch');
    notify({ stage: 'stored-verify', cacheStatus: 'miss', actualChecksum, receivedBytes, storedBytes: file.size });
    const stored = await checksumFile(file, request.cancelToken, !!content);
    notify({ stage: 'stored-verify', cacheStatus: 'miss', actualChecksum: stored.checksum, receivedBytes, storedBytes: file.size });
    if (stored.bytes !== receivedBytes || stored.checksum !== actualChecksum)
      throw new DiskResourceIntegrityError(request.cacheName, 'stored bytes differ from the verified stream');
    if (content && stored.sha256 !== content.sha256)
      throw new DiskResourceIntegrityError(request.cacheName, 'stored application SHA-256 differs from its content identity');
    cancelled();
    notify({ stage: 'publish', cacheStatus: 'miss', actualChecksum, receivedBytes, storedBytes: file.size });
    cancelled();
    const marker = prefix + attempt + '.' + checksumHex(actualChecksum) + '.' + receivedBytes + '.ok';
    // Creation itself is publication: another page may already have the data
    // even if confirming this empty marker subsequently reports an error.
    publicationStarted = true;
    await directory.createEmptyFile(marker);
    cancelled();
    registerBlobDiskResourceSource(file, {
      cacheNamespace: getDiskResourceCacheNamespace(directory), cacheName: request.cacheName,
      cacheStatus: 'miss', dataBasename: dataName,
      checksum: actualChecksum, storedBytes: file.size, rootOffset: 0,
    });
    return file;
  } catch (error) {
    const failures: unknown[] = [];
    if (source && !sourceOwnedByWriter) {
      try { await source.cancel(error); } catch (cleanupError) { if (cleanupError !== error) failures.push(cleanupError); }
    }
    if (dataMayExist && !publicationStarted) {
      try { await directory.deleteFile(dataName); } catch (cleanupError) { if (cleanupError !== error) failures.push(cleanupError); }
    }
    if (failures.length) throw new StorageCleanupError(error, failures, 'Disk resource preparation and cleanup failed');
    throw error;
  }
}
