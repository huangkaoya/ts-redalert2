import { GameResSource } from './GameResSource';

export class GameResConfig {
  cdnUrl?: string;
  source!: GameResSource;
  private readonly defaultCdnBaseUrls: string[];
  private readonly fallbackCdnBaseUrls: string[];
  private selectedCdnBaseUrl?: string;
  private cdnResourceBaseUrls?: Record<string, string>;
  private cdnResourceChecksums?: Record<string, number>;

  constructor(
    defaultCdnBaseUrl: string | string[],
    fallbackCdnBaseUrls?: string[],
    private readonly mirrorBaseUrls: Readonly<Record<string, string>> = {},
  ) {
    this.defaultCdnBaseUrls = normalizeCdnBaseUrls(defaultCdnBaseUrl);
    const primarySet = new Set(this.defaultCdnBaseUrls);
    this.fallbackCdnBaseUrls = fallbackCdnBaseUrls
      ? normalizeCdnBaseUrls(fallbackCdnBaseUrls).filter((url) => !primarySet.has(url))
      : [];
  }

  unserialize(value: string): void {
    const [rawSource, rawCdnUrl] = value.split(',');
    const source = Number(rawSource);
    if (!Number.isInteger(source) || GameResSource[source] === undefined) {
      throw new Error(`Unknown game res source "${source}"`);
    }
    this.source = source;
    const storedUrl = rawCdnUrl ? decodeURI(rawCdnUrl) : undefined;
    // Older clients saved the winning shard as if it were a user override.
    // Keep explicitly supplied sources while recovering the configured shard set.
    const managed = storedUrl && this.getConfiguredCdnBaseUrls()
      .some((base) => ensureTrailingSlash(base) === ensureTrailingSlash(storedUrl));
    this.cdnUrl = managed ? undefined : storedUrl;
    this.selectedCdnBaseUrl = undefined;
  }

  serialize(): string {
    return this.source + (this.cdnUrl ? ',' + encodeURI(this.cdnUrl) : '');
  }

  isCdn(): boolean {
    return this.source === GameResSource.Cdn;
  }

  getCdnBaseUrl(): string {
    return this.selectedCdnBaseUrl ?? this.cdnUrl ?? this.defaultCdnBaseUrls[0] ?? this.fallbackCdnBaseUrls[0] ?? '';
  }

  getCdnBaseUrls(): string[] {
    if (this.cdnUrl) return [this.cdnUrl];
    return this.getConfiguredCdnBaseUrls();
  }

  private getConfiguredCdnBaseUrls(): string[] {
    const mirrors = Object.values(this.mirrorBaseUrls).filter((url): url is string => typeof url === 'string');
    return normalizeCdnBaseUrls([...this.defaultCdnBaseUrls, ...this.fallbackCdnBaseUrls, ...mirrors]);
  }

  getPrimaryCdnBaseUrls(): string[] {
    if (this.cdnUrl) return [this.cdnUrl];
    return this.defaultCdnBaseUrls;
  }

  getFallbackCdnBaseUrls(): string[] {
    if (this.cdnUrl) return [];
    return this.fallbackCdnBaseUrls;
  }

  getCdnMirrorBaseUrls(): Readonly<Record<string, string>> {
    return this.cdnUrl ? {} : this.mirrorBaseUrls;
  }

  setCdnBaseUrl(url: string): void {
    this.selectedCdnBaseUrl = url;
  }

  setCdnResourceBaseUrls(resourceBaseUrls: Record<string, string> | undefined): void {
    if (!resourceBaseUrls) {
      this.cdnResourceBaseUrls = undefined;
      return;
    }
    const normalized: Record<string, string> = {};
    for (const [rawPath, rawBaseUrl] of Object.entries(resourceBaseUrls)) {
      const path = normalizeResourceLookupKey(rawPath);
      const baseUrl = ensureTrailingSlash(rawBaseUrl.trim());
      if (!path || !baseUrl) continue;
      normalized[path] = baseUrl;
      const fileName = path.split('/').pop();
      if (fileName && normalized[fileName] === undefined) {
        normalized[fileName] = baseUrl;
      }
    }
    this.cdnResourceBaseUrls = Object.keys(normalized).length ? normalized : undefined;
  }

  setCdnResourceChecksums(checksums: Record<string, number> | undefined): void {
    if (!checksums) {
      this.cdnResourceChecksums = undefined;
      return;
    }
    const normalized: Record<string, number> = Object.create(null);
    for (const [rawPath, checksum] of Object.entries(checksums)) {
      const key = normalizeResourceLookupKey(rawPath);
      if (key) normalized[key] = checksum;
    }
    this.cdnResourceChecksums = normalized;
  }

  getMappedCdnResourceBaseUrl(resourcePath: string): string | undefined {
    const key = normalizeResourceLookupKey(resourcePath);
    if (!key || !this.cdnResourceBaseUrls) return undefined;
    const direct = this.cdnResourceBaseUrls[key];
    if (direct) return direct;
    const fileName = key.split('/').pop();
    return fileName ? this.cdnResourceBaseUrls[fileName] : undefined;
  }

  getCdnResourceBaseUrl(resourcePath: string): string {
    return this.getMappedCdnResourceBaseUrl(resourcePath) ?? this.getCdnBaseUrl();
  }

  getCdnResourceUrl(resourcePath: string): string {
    const hashIndex = resourcePath.indexOf('#');
    const fragment = hashIndex >= 0 ? resourcePath.slice(hashIndex) : '';
    const pathAndQuery = hashIndex >= 0 ? resourcePath.slice(0, hashIndex) : resourcePath;
    const queryIndex = pathAndQuery.indexOf('?');
    const rawPath = queryIndex >= 0 ? pathAndQuery.slice(0, queryIndex) : pathAndQuery;
    const query = queryIndex >= 0 ? pathAndQuery.slice(queryIndex) : '';
    const relativePath = rawPath.replace(/^\/+/, '');
    const baseUrl = this.getCdnResourceBaseUrl(relativePath);
    const url = (baseUrl ? ensureTrailingSlash(baseUrl) : '') + relativePath + query;
    const key = normalizeResourceLookupKey(relativePath);
    const fileName = key.split('/').pop() ?? '';
    const checksum = this.cdnResourceChecksums?.[key] ?? this.cdnResourceChecksums?.[fileName];
    return (checksum === undefined ? url : url + (url.includes('?') ? '&' : '?') + 'h=' + checksum) + fragment;
  }
}

function normalizeCdnBaseUrls(value: string | string[]): string[] {
  const values = Array.isArray(value) ? value : [value];
  const seen = new Set<string>();
  const result: string[] = [];

  for (const rawUrl of values) {
    const url = rawUrl.trim();
    if (!url || seen.has(url)) continue;
    seen.add(url);
    result.push(url);
  }

  return result;
}

function normalizeResourceLookupKey(resourcePath: string): string {
  return resourcePath.split(/[?#]/)[0].replace(/^\/+/, '').trim();
}

function ensureTrailingSlash(url: string): string {
  return url && !url.endsWith('/') ? `${url}/` : url;
}
