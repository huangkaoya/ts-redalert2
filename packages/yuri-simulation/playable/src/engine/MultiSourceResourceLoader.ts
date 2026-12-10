import { OperationCanceledError, type CancellationToken } from '@puzzl/core/lib/async/cancellation';
import { DownloadError, ResourceLoader, type ResourceProgressHandler } from './ResourceLoader';

type SourceFetchResult = {
  baseUrl: string;
  bytes: Uint8Array;
};

export class MultiSourceResourceLoader extends ResourceLoader {
  private readonly resourceBaseUrls: string[];
  private selectedBaseUrl?: string;
  private readonly fileAliases: Readonly<Record<string, string>>;

  constructor(
    resourceBaseUrls: string[],
    fileAliases: Readonly<Record<string, string>> = {},
    private readonly preferPrimary = false,
  ) {
    const normalizedBaseUrls = normalizeResourceBaseUrls(resourceBaseUrls);
    super(normalizedBaseUrls[0] ?? '');
    this.resourceBaseUrls = normalizedBaseUrls.length ? normalizedBaseUrls : [''];
    this.fileAliases = normalizeFileAliases(fileAliases);
  }

  override async fetchResource(
    url: string,
    cancelToken?: CancellationToken,
    progress?: ResourceProgressHandler,
  ): Promise<Uint8Array> {
    const path = this.getCandidateRelativePath(url);
    const aliasPath = path === undefined ? undefined : this.getAliasPath(path);
    if (this.preferPrimary && path !== undefined && this.resourceBaseUrls.length > 1) {
      return await this.fetchPreferredResource(path, aliasPath, cancelToken, progress);
    }
    if (path !== undefined && aliasPath !== undefined) {
      return await this.fetchAliasedResource(path, aliasPath, cancelToken, progress);
    }
    if (path === undefined || this.resourceBaseUrls.length === 1) {
      return await super.fetchResource(url, cancelToken, progress);
    }

    if (this.selectedBaseUrl !== undefined) {
      return await super.fetchResource(this.selectedBaseUrl + path, cancelToken, progress);
    }

    const result = await this.fetchFastestSource(path, cancelToken);
    this.selectedBaseUrl = result.baseUrl;
    console.info('[cdn] Selected resource source', this.selectedBaseUrl);
    progress?.onProgress?.(result.bytes.length);
    return result.bytes;
  }

  private getCandidateRelativePath(url: string): string | undefined {
    for (const baseUrl of this.resourceBaseUrls) {
      if (url.startsWith(baseUrl)) return url.slice(baseUrl.length);
    }
  }

  private getAliasPath(path: string): string | undefined {
    const suffixIndex = path.search(/[?#]/);
    const name = suffixIndex < 0 ? path : path.slice(0, suffixIndex);
    const alias = this.fileAliases[name];
    return alias === undefined ? undefined : alias + (suffixIndex < 0 ? '' : path.slice(suffixIndex));
  }

  private async fetchAliasedResource(
    path: string,
    aliasPath: string,
    cancelToken?: CancellationToken,
    progress?: ResourceProgressHandler,
  ): Promise<Uint8Array> {
    if (this.resourceBaseUrls.length === 1) {
      return await this.fetchFromSource(this.resourceBaseUrls[0], path, aliasPath, cancelToken, progress);
    }
    let candidates = this.resourceBaseUrls;
    const selectedBaseUrl = this.selectedBaseUrl;
    if (selectedBaseUrl !== undefined) {
      try {
        return await this.fetchFromSource(selectedBaseUrl, path, aliasPath, cancelToken, progress);
      } catch (error) {
        if (isOnlyCancellation(error)) throw firstCancellation(error);
        candidates = this.resourceBaseUrls.filter(baseUrl => baseUrl !== selectedBaseUrl);
        if (!candidates.length) throw error;
      }
    }
    const result = await this.fetchFastestSource(path, cancelToken, candidates, aliasPath);
    this.selectedBaseUrl = result.baseUrl;
    progress?.onProgress?.(result.bytes.length);
    return result.bytes;
  }

  private async fetchPreferredResource(
    path: string,
    aliasPath: string | undefined,
    cancelToken?: CancellationToken,
    progress?: ResourceProgressHandler,
  ): Promise<Uint8Array> {
    let lastError: unknown;
    for (const baseUrl of this.resourceBaseUrls) {
      cancelToken?.throwIfCancelled();
      try {
        return await this.fetchFromSource(baseUrl, path, aliasPath, cancelToken, progress);
      } catch (error) {
        if (isOnlyCancellation(error)) throw firstCancellation(error);
        lastError = error;
      }
    }
    throw lastError;
  }

  private async fetchFromSource(
    baseUrl: string,
    path: string,
    aliasPath: string | undefined,
    cancelToken?: CancellationToken,
    progress?: ResourceProgressHandler,
  ): Promise<Uint8Array> {
    try {
      return await super.fetchResource(baseUrl + path, cancelToken, progress);
    } catch (error) {
      if (aliasPath === undefined || !(error instanceof DownloadError) || error.statusCode !== 404) throw error;
      return await super.fetchResource(baseUrl + aliasPath, cancelToken, progress);
    }
  }

  private async fetchFastestSource(
    path: string,
    cancelToken?: CancellationToken,
    baseUrls = this.resourceBaseUrls,
    aliasPath?: string,
  ): Promise<SourceFetchResult> {
    try {
      return await Promise.any(
        baseUrls.map(async (baseUrl) => ({
          baseUrl,
          bytes: await this.fetchFromSource(baseUrl, path, aliasPath, cancelToken),
        })),
      );
    } catch (error) {
      if (isOnlyCancellation(error)) throw firstCancellation(error);
      throw new Error(`No resource source is available for "${path}": ${summarizeCandidateErrors(error)}`, {
        cause: error,
      });
    }
  }
}

function normalizeFileAliases(aliases: Readonly<Record<string, string>>): Readonly<Record<string, string>> {
  const normalized: Record<string, string> = Object.create(null);
  for (const [name, alias] of Object.entries(aliases)) {
    if (!/^[A-Za-z0-9_][A-Za-z0-9_.-]*\.mpr$/.test(name) || name.includes('..') || alias !== name + '.map') {
      throw new Error(`Invalid map resource file alias: ${name}`);
    }
    normalized[name] = alias;
  }
  return normalized;
}

function normalizeResourceBaseUrls(baseUrls: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const rawUrl of baseUrls) {
    const url = ensureTrailingSlash(rawUrl.trim());
    if (seen.has(url)) continue;
    seen.add(url);
    result.push(url);
  }

  return result;
}

function ensureTrailingSlash(url: string): string {
  return url && !url.endsWith('/') ? `${url}/` : url;
}

type CancellationAggregateError = AggregateError & {
  errors: OperationCanceledError[];
};

function isOnlyCancellation(
  error: unknown,
): error is OperationCanceledError | CancellationAggregateError {
  if (error instanceof OperationCanceledError) return true;
  return error instanceof AggregateError && error.errors.length > 0 && error.errors.every((entry) => entry instanceof OperationCanceledError);
}

function firstCancellation(
  error: OperationCanceledError | CancellationAggregateError,
): OperationCanceledError {
  if (error instanceof OperationCanceledError) return error;
  return error.errors[0];
}

function summarizeCandidateErrors(error: unknown): string {
  if (error instanceof AggregateError) {
    return error.errors.map((entry) => (entry instanceof Error ? entry.message : String(entry))).join('; ');
  }
  return error instanceof Error ? error.message : String(error);
}
