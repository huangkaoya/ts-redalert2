import { OperationCanceledError, type CancellationToken } from '@puzzl/core/lib/async/cancellation';
import {
  DownloadError,
  HttpRequest,
  type FetchResultType,
  type HttpRequestOptions,
  type HttpRetryPolicy,
} from '../network/HttpRequest';
import * as resourceConfigModule from './resourceConfigs';
import { loadCommittedDiskResource, type DiskResourceContentIdentity } from './CommittedDiskResourceCache';

export { DownloadError };

export type ResourceConfig = {
  id?: string;
  sizeHint?: number;
  src: string;
  type: FetchResultType;
};

type ResourceTypeId = number;

const ResourceType = resourceConfigModule.ResourceType as Record<number, string>;
const resourceConfigs = resourceConfigModule.resourceConfigs as Map<ResourceTypeId, ResourceConfig>;

export type ResourceManifestEntry = ResourceConfig & {
  id: string;
};

export type ResourceProgressHandler = Pick<HttpRequestOptions, 'onProgress' | 'onDownloadStateChange'>;

export interface DiskResourceDirectory {
  getEntries(): AsyncIterable<string>;
  containsEntry(name: string): Promise<boolean>;
  getRawFile(name: string): Promise<File>;
  createEmptyFile(name: string): Promise<void>;
  deleteFile(name: string): Promise<void>;
  /** Releases reader/writer handles on failure; the caller owns data-file rollback. */
  writeFileStream(name: string, source: ReadableStream<Uint8Array>, onChunk?: (chunk: Uint8Array) => void): Promise<File>;
}
export type ResourceLoaderOptions = {
  /** Retry transient failures. Meant for files served by the client's own site. */
  retry?: boolean | HttpRetryPolicy;
  /** HTTP cache mode of every request made by this loader. */
  cache?: RequestCache;
};

export class ResourceLoader {
  protected readonly httpRequest = new HttpRequest();

  constructor(
    protected readonly resourceBaseUrl: string,
    protected readonly loaderOptions: ResourceLoaderOptions = {},
  ) {}

  /** The caller supplies a version-specific cache key; no complete response is materialized in JS. */
  async loadDiskFile(
    path: string,
    directory: DiskResourceDirectory,
    cacheName: string,
    cancelToken?: CancellationToken,
    progress?: ResourceProgressHandler,
    expectedChecksum?: number,
    contentIdentity?: DiskResourceContentIdentity,
  ): Promise<File> {
    const file = await loadCommittedDiskResource(directory, {
      cacheName, expectedChecksum, contentIdentity, cancelToken, progress,
      fetchSource: () => this.httpRequest.fetchStream(this.resourceBaseUrl + path, cancelToken, progress),
    });
    cancelToken?.throwIfCancelled();
    return file;
  }

  async prefetchResource(resource: ResourceTypeId | ResourceConfig, cancelToken?: CancellationToken): Promise<void> {
    const url = this.getResourceUrl(resource);
    const link = document.createElement('link');
    link.rel = 'prefetch';
    link.as = 'fetch';
    link.href = url;
    link.crossOrigin = 'anonymous';

    await new Promise<void>((resolve, reject) => {
      cancelToken?.register(() => {
        if (link.parentNode) document.head.removeChild(link);
        reject(new OperationCanceledError(cancelToken));
      });

      link.onload = () => {
        if (link.parentNode) document.head.removeChild(link);
        resolve();
      };

      if ('onerror' in link) {
        link.onerror = () => {
          if (link.parentNode) document.head.removeChild(link);
          reject(new Error(`Couldn't prefetch URL "${url}"`));
        };
      }

      document.head.appendChild(link);
    });
  }

  getResourceUrl(resource: ResourceTypeId | ResourceConfig): string {
    const config = this.resolveResourceConfig(resource);
    return this.resourceBaseUrl + config.src;
  }

  getResourceFileName(resource: ResourceTypeId | ResourceConfig): string | undefined {
    return this.getResourceUrl(resource).split('?')[0].split('/').pop() || undefined;
  }

  buildResourceManifest(resources: Array<ResourceTypeId | ResourceConfig>): ResourceManifestEntry[] {
    return resources.map((resource) => {
      const config = this.resolveResourceConfig(resource);
      const id = config.id;
      if (!id) throw new Error('Undefined resourceId for resourceConfig ' + config.src);
      return {
        id,
        src: /^https?:\/\//.test(config.src) ? config.src : this.resourceBaseUrl + config.src,
        type: config.type,
        sizeHint: config.sizeHint,
      };
    });
  }

  async loadText(path: string, cancelToken?: CancellationToken, progress?: ResourceProgressHandler): Promise<string> {
    return await this.loadResource(
      {
        src: path,
        type: 'text',
      },
      cancelToken,
      progress,
    );
  }

  async loadBinary(path: string, cancelToken?: CancellationToken, progress?: ResourceProgressHandler): Promise<Uint8Array> {
    return await this.loadResource(
      {
        src: path,
        type: 'binary',
      },
      cancelToken,
      progress,
    );
  }

  async loadJson(path: string, cancelToken?: CancellationToken, progress?: ResourceProgressHandler): Promise<unknown> {
    return await this.loadResource(
      {
        src: path,
        type: 'json',
      },
      cancelToken,
      progress,
    );
  }

  async loadResource<T extends FetchResultType>(
    resource: ResourceConfig & { type: T },
    cancelToken?: CancellationToken,
    progress?: ResourceProgressHandler,
  ): Promise<T extends 'binary' ? Uint8Array : T extends 'json' ? unknown : string> {
    const raw = await this.fetchResource(this.resourceBaseUrl + resource.src, cancelToken, progress);
    return this.httpRequest.parseResult(resource.type, raw) as T extends 'binary'
      ? Uint8Array
      : T extends 'json'
        ? unknown
        : string;
  }

  async loadResources(
    resources: Array<ResourceTypeId | ResourceConfig>,
    cancelToken?: CancellationToken,
    onProgress?: (percent: number) => void,
    onDownloadStateChange?: ResourceProgressHandler['onDownloadStateChange'],
  ): Promise<LoaderResult> {
    const manifest = this.buildResourceManifest(resources);
    const items = new Map<string, Uint8Array>();
    const totalSize = manifest.reduce((total, { sizeHint }) => total + (sizeHint ?? 0), 0);
    let loadedSize = 0;
    let loadedItems = 0;

    for (const entry of manifest) {
      const bytes = await this.fetchResource(entry.src, cancelToken, {
        onDownloadStateChange,
        onProgress: (bytes) => {
          loadedSize += bytes;
          if (totalSize) onProgress?.(Math.floor(100 * Math.min(1, loadedSize / totalSize)));
        },
      });
      items.set(entry.id, bytes);
      loadedItems++;
      if (!totalSize) onProgress?.(Math.floor((loadedItems / manifest.length) * 100));
    }

    return new LoaderResult(items);
  }

  async fetchResource(
    url: string,
    cancelToken?: CancellationToken,
    progress?: ResourceProgressHandler,
  ): Promise<Uint8Array> {
    const { retry, cache } = this.loaderOptions;
    return await this.httpRequest.fetchRaw(
      url,
      cancelToken,
      retry || cache ? { ...progress, ...(retry ? { retry } : {}), ...(cache ? { cache } : {}) } : progress,
    );
  }

  private resolveResourceConfig(resource: ResourceTypeId | ResourceConfig): ResourceConfig {
    if (typeof resource === 'object') return resource;
    if (!resourceConfigs.has(resource)) throw new Error('Missing resourceConfig for resType ' + ResourceType[resource]);
    const config = resourceConfigs.get(resource);
    if (!config) throw new Error('Missing resourceConfig for resType ' + ResourceType[resource]);
    return config;
  }
}

export class LoaderResult {
  constructor(private readonly items: Map<string, Uint8Array>) {}

  pop(resource: ResourceTypeId | string): Uint8Array {
    let id: string;
    if (typeof resource === 'string') {
      id = resource;
    } else {
      if (!resourceConfigs.has(resource)) {
        throw new Error(`Missing resourceConfig for resource type "${ResourceType[resource]}"`);
      }
      const config = resourceConfigs.get(resource);
      if (!config) throw new Error(`Missing resourceConfig for resource type "${ResourceType[resource]}"`);
      if (!config.id) throw new Error('Undefined resourceId for resourceType ' + resource);
      id = config.id;
    }

    const item = this.items.get(id);
    if (!item) throw new Error(`Resource type "${resource}" not found in result.`);
    this.items.delete(id);
    return item;
  }
}
