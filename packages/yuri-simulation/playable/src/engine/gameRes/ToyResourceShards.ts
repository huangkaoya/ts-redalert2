import { CancellationTokenSource, type CancellationToken } from '@puzzl/core/lib/async/cancellation';
import { createDownloadGroup } from '../../network/downloadActivity';
import { DownloadError, HttpRequest, type FetchStreamResponse } from '../../network/HttpRequest';
import { StreamingSha256 } from '../../util/StreamingSha256';
import type { ResourceProgressHandler } from '../ResourceLoader';
import type { CdnManifest } from './CdnManifest';
import type { CdnResourceSource } from './CdnResourceSourceSelector';

type ShardSource = { url: string; sha256: string };
type WireFile = { bytes: number; sha256: string; encoding: 'gzip' };
type ShardFile = { name: string; bytes: number; sha256: string; download: WireFile; sourceIndexes: number[] };
type ShardGroup = {
  catalogIdentity: string;
  requiredResourceIdentity: string;
  files: ShardFile[];
  sources: ShardSource[];
};
type ShardIndex = {
  schema: 1;
  checksumManifest: CdnManifest;
  primaryShardIndexes: Record<string, number>;
  groups: ShardGroup[];
};
type Part = { url: string; bytes: number; sha256: string; offset: number };
type ShardPart = Omit<Part, 'url'> & { path: string; wireSha256: string; wireBytes: number };
type ShardManifest = {
  schema: number;
  kind: string;
  catalogIdentity: string;
  requiredResourceIdentity: string;
  parts: ShardPart[];
};

const maxManifestBytes = 2 * 1024 * 1024;
const maxPartBytes = 48_000_000;
const shaPattern = /^[a-f0-9]{64}$/;
const filePattern = /^[a-z0-9][a-z0-9._-]*$/i;

export class ToyResourceShards {
  private readonly files = new Map<string, { file: ShardFile; group: ShardGroup }>();
  private readonly manifests = new Map<string, ShardManifest>();

  static async load(indexUrl: string, cancelToken?: CancellationToken): Promise<ToyResourceShards> {
    const http = new HttpRequest();
    const index = await readManifest(http, indexUrl, undefined, cancelToken) as ShardIndex;
    return new ToyResourceShards(indexUrl, index, http);
  }

  private constructor(private readonly indexUrl: string, private readonly index: ShardIndex, private readonly http: HttpRequest) {
    const manifest = index.checksumManifest;
    if (index.schema !== 1 || manifest?.version !== 2 || manifest.format !== 'mix' ||
        !manifest.checksums || !index.primaryShardIndexes || !Array.isArray(index.groups)) {
      throw new Error('Invalid Toy resource index');
    }
    for (const group of index.groups) {
      if (!shaPattern.test(group.catalogIdentity) || !shaPattern.test(group.requiredResourceIdentity) ||
          !Array.isArray(group.sources) || !Array.isArray(group.files)) throw new Error('Invalid Toy resource group');
      for (const source of group.sources) {
        if (!shaPattern.test(source.sha256)) throw new Error('Unpinned Toy resource manifest');
        this.resolveManifestUrl(source.url);
      }
      for (const file of group.files) {
        if (!filePattern.test(file.name) || this.files.has(file.name) ||
            !isSize(file.bytes) || !shaPattern.test(file.sha256) || !isSize(file.download?.bytes) ||
            file.download.encoding !== 'gzip' || !shaPattern.test(file.download.sha256) ||
            !Array.isArray(file.sourceIndexes) || !file.sourceIndexes.length ||
            new Set(file.sourceIndexes).size !== file.sourceIndexes.length ||
            file.sourceIndexes.some(i => !Number.isSafeInteger(i) || i < 0 || i >= group.sources.length)) {
          throw new Error(`Invalid Toy resource entry ${file.name}`);
        }
        this.files.set(file.name, { file, group });
      }
    }
    const checksums = Object.entries(manifest.checksums);
    if (checksums.length !== this.files.size || checksums.some(([name, crc]) =>
      !this.files.has(name) || !Number.isInteger(crc) || crc < 0 || crc > 0xffffffff)) {
      throw new Error('Toy resource index disagrees with the CDN checksums');
    }
  }

  getCdnSource(primaryUrls: readonly string[], fallbackBaseUrls: string[], mirrors: Readonly<Record<string, string>>): CdnResourceSource {
    if (!primaryUrls.length) throw new Error('No CDN fallback configured for the Toy resource index');
    const resourceBaseUrls = Object.fromEntries([...this.files.keys()].map(name => {
      const index = this.index.primaryShardIndexes[name];
      if (!Number.isInteger(index) || !primaryUrls[index]) throw new Error(`Missing CDN fallback assignment for ${name}`);
      return [name, name === 'glsl.png' ? new URL('./', this.indexUrl).href : primaryUrls[index]];
    }));
    return {
      baseUrl: primaryUrls[0], manifest: this.index.checksumManifest, resourceBaseUrls,
      shardMirrorBaseUrls: { ...mirrors }, fallbackBaseUrls,
    };
  }

  getRoute(path: string): string | undefined {
    return this.files.has(path) ? `${this.indexUrl}#${encodeURIComponent(path)}` : undefined;
  }

  async fetchBinary(path: string, token?: CancellationToken, progress?: ResourceProgressHandler): Promise<Uint8Array> {
    const { body, totalBytes } = await this.fetchStream(path, token, progress);
    return readBody(body, totalBytes!, true, token, progress);
  }

  async fetchStream(path: string, token?: CancellationToken, progress?: ResourceProgressHandler): Promise<FetchStreamResponse> {
    const entry = this.files.get(path);
    if (!entry) throw new Error(`No Toy resource entry for ${path}`);
    const { file, group } = entry;
    const decoder = new DecompressionStream('gzip');
    const downloadState = createDownloadGroup(progress?.onDownloadStateChange);
    const manifests = await Promise.all(file.sourceIndexes.map(index => this.loadManifest(group.sources[index], group, token,
      { onDownloadStateChange: downloadState() })));
    const parts = manifests.flatMap(({ url, manifest }) => manifest.parts
      .filter(part => part.wireSha256 === file.download.sha256)
      .map(part => resolvePart(part, file.download, url)));
    parts.sort((a, b) => a.offset - b.offset);
    let offset = 0;
    for (const part of parts) {
      if (part.offset !== offset) throw badDigest('Toy shard coverage has a gap or overlap', this.getRoute(path)!);
      offset += part.bytes;
    }
    if (offset !== file.download.bytes) throw badDigest('Toy shard coverage has the wrong size', this.getRoute(path)!);
    const cancellation = new CancellationTokenSource();
    token?.throwIfCancelled();
    let activeCancellation: CancellationTokenSource | undefined = cancellation;
    token?.register(() => activeCancellation?.cancel());
    const wire = this.readWire(parts, file.download, cancellation.token, downloadState);
    const stream = new ReadableStream<Uint8Array<ArrayBuffer>>({
      async pull(controller) {
        try {
          const chunk = await wire.next();
          if (chunk.done === true) {
            activeCancellation = undefined;
            controller.close();
          } else {
            controller.enqueue(chunk.value);
          }
        } catch (error) {
          activeCancellation = undefined;
          throw error;
        }
      },
      async cancel() {
        activeCancellation?.cancel();
        activeCancellation = undefined;
        await wire.return(undefined);
      },
    });
    const raw = new StreamingSha256();
    let decoded = 0;
    const verify = new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        decoded += chunk.byteLength;
        if (decoded > file.bytes) throw badDigest('Toy decoded resource exceeds its declared size', path);
        raw.update(chunk);
        controller.enqueue(chunk);
      },
      flush() {
        if (decoded !== file.bytes || raw.digestHex() !== file.sha256) throw badDigest('Toy decoded resource SHA-256 or size mismatch', path);
      },
    });
    return { body: stream.pipeThrough(decoder).pipeThrough(verify), totalBytes: file.bytes };
  }

  private async *readWire(parts: Part[], file: WireFile, token: CancellationToken,
    downloadState: ReturnType<typeof createDownloadGroup>): AsyncGenerator<Uint8Array<ArrayBuffer>, void> {
    const wireHash = new StreamingSha256();
    for (const part of parts) {
      const response = await this.http.fetchStream(part.url, token, { onDownloadStateChange: downloadState() });
      const reader = response.body.getReader();
      const partHash = new StreamingSha256();
      let count = 0;
      let exhausted = false;
      try {
        for (;;) {
          token.throwIfCancelled();
          const chunk = await reader.read();
          if (chunk.done) { exhausted = true; break; }
          const bytes = chunk.value as Uint8Array<ArrayBuffer>;
          count += bytes.byteLength;
          if (count > part.bytes) throw badDigest('Toy shard part exceeds its declared size', part.url);
          partHash.update(bytes);
          wireHash.update(bytes);
          // Bound input to the decoder even if fetch batches the entire member.
          for (let offset = 0; offset < bytes.length; offset += 64 * 1024) {
            yield bytes.subarray(offset, offset + 64 * 1024);
          }
        }
        if (count !== part.bytes || partHash.digestHex() !== part.sha256) {
          throw badDigest('Toy shard part SHA-256 or size mismatch', part.url);
        }
      } finally {
        if (!exhausted) await reader.cancel().catch(() => {});
        reader.releaseLock();
      }
    }
    if (wireHash.digestHex() !== file.sha256) throw badDigest('Toy gzip SHA-256 mismatch', this.indexUrl);
  }

  private resolveManifestUrl(path: string): string {
    const url = new URL(path, this.indexUrl);
    if (url.protocol !== 'https:' && !(url.protocol === 'http:' && url.origin === new URL(this.indexUrl).origin)) {
      throw new Error('Invalid Toy resource manifest URL');
    }
    return url.href;
  }

  private async loadManifest(source: ShardSource, group: ShardGroup, token?: CancellationToken, progress?: ResourceProgressHandler) {
    const url = this.resolveManifestUrl(source.url);
    const key = `${url}#${source.sha256}`;
    let manifest = this.manifests.get(key);
    if (!manifest) {
      manifest = await readManifest(this.http, url, source.sha256, token, progress) as ShardManifest;
      if (manifest.schema !== 1 || manifest.kind !== 'werhd-resource-shard' || !Array.isArray(manifest.parts)) {
        throw new Error(`Invalid Toy resource shard manifest at ${url}`);
      }
      this.manifests.set(key, manifest);
    }
    if (manifest.catalogIdentity !== group.catalogIdentity || manifest.requiredResourceIdentity !== group.requiredResourceIdentity) {
      throw badDigest('Toy resource shard identity mismatch', url);
    }
    return { url, manifest };
  }
}

async function readManifest(http: HttpRequest, url: string, expected?: string, token?: CancellationToken, progress?: ResourceProgressHandler) {
  const response = await http.fetchStream(url, token, { onDownloadStateChange: progress?.onDownloadStateChange });
  let bytes = await readBody(response.body, maxManifestBytes, false, token);
  // Toy sometimes serves a gzip payload without a Content-Encoding header.
  if (bytes[0] === 0x1f && bytes[1] === 0x8b) {
    const body = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    bytes = await readBody(body, maxManifestBytes, false, token);
  }
  if (expected && sha256(bytes) !== expected) throw badDigest('Toy shard manifest SHA-256 mismatch', url);
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)) as unknown;
}

async function readBody(body: ReadableStream<Uint8Array>, limit: number, exact: boolean, token?: CancellationToken,
  progress?: ResourceProgressHandler): Promise<Uint8Array<ArrayBuffer>> {
  const bytes = new Uint8Array(limit);
  const reader = body.getReader();
  let count = 0;
  try {
    for (;;) {
      token?.throwIfCancelled();
      const chunk = await reader.read();
      if (chunk.done) break;
      if (chunk.value.byteLength > limit - count) throw badDigest('Toy response exceeds its declared size');
      bytes.set(chunk.value, count);
      count += chunk.value.byteLength;
      progress?.onProgress?.(chunk.value.byteLength, exact ? limit : undefined);
    }
    if (exact && count !== limit) throw badDigest('Toy response is shorter than its declared size');
    return bytes.subarray(0, count);
  } catch (error) {
    await reader.cancel(error).catch(() => {});
    throw error;
  } finally {
    reader.releaseLock();
  }
}

function resolvePart(part: ShardPart, wire: WireFile, manifestUrl: string): Part {
  if (part.wireBytes !== wire.bytes || !isSize(part.bytes) || part.bytes > maxPartBytes ||
      !Number.isSafeInteger(part.offset) || part.offset < 0 || part.offset > wire.bytes - part.bytes ||
      !shaPattern.test(part.sha256) || part.path !== `parts/${part.sha256}.bin`) {
    throw badDigest('Invalid Toy shard part descriptor', manifestUrl);
  }
  return { url: new URL(part.path, manifestUrl).href, bytes: part.bytes, sha256: part.sha256, offset: part.offset };
}

function isSize(value: number): boolean { return Number.isSafeInteger(value) && value > 0; }
function sha256(bytes: Uint8Array): string { const hash = new StreamingSha256(); hash.update(bytes); return hash.digestHex(); }
function badDigest(message: string, url?: string): DownloadError {
  return new DownloadError(message, undefined, undefined, 'digest', undefined, url);
}
