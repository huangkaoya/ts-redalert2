import { ResourceLoader } from '../ResourceLoader';
import type { CancellationToken } from '@puzzl/core/lib/async/cancellation';
import type { CdnManifest } from './CdnManifest';

export type CdnResourceSource = {
  baseUrl: string;
  manifest: CdnManifest;
  resourceBaseUrls?: Record<string, string>;
  shardMirrorBaseUrls?: Record<string, string>;
  fallbackBaseUrls?: string[];
};

type ManifestSource = Pick<CdnResourceSource, 'baseUrl' | 'manifest'> & { mirrorBaseUrl?: string };

export class CdnResourceSourceSelector {
  static async select(
    primaryBaseUrls: string[],
    backupBaseUrls?: string[],
    primaryMirrors: Readonly<Record<string, string>> = {},
    cancelToken?: CancellationToken,
  ): Promise<CdnResourceSource> {
    cancelToken?.throwIfCancelled();
    const primaryCandidates = normalizeCdnBaseUrls(primaryBaseUrls);
    const backupCandidates = normalizeCdnBaseUrls(backupBaseUrls ?? []).filter(
      (url) => !primaryCandidates.includes(url),
    );
    if (!primaryCandidates.length && !backupCandidates.length) {
      throw new Error('No CDN resource base URL configured');
    }

    // `backupBaseUrls === undefined` keeps the old single-list call working: a partial
    // success can still win. An explicit backup list, including an empty one, means the
    // primary entries are one sharded source and must all succeed before any backup race.
    const errors: unknown[] = [];

    if (primaryCandidates.length > 0) {
      const mirrors = new Map(Object.entries(primaryMirrors)
        .filter(([, mirror]) => typeof mirror === 'string')
        .map(([primary, mirror]) => [ensureTrailingSlash(primary.trim()), ensureTrailingSlash(mirror.trim())]));
      const settled = await Promise.allSettled(
        primaryCandidates.map((baseUrl) => this.loadMirroredCandidate(baseUrl, mirrors.get(baseUrl), cancelToken)),
      );
      cancelToken?.throwIfCancelled();
      const fulfilled: ManifestSource[] = [];
      const primaryErrors: unknown[] = [];

      for (const result of settled) {
        if (result.status === 'fulfilled') {
          fulfilled.push(result.value);
        } else {
          primaryErrors.push(result.reason);
        }
      }

      if (primaryErrors.length === 0 && fulfilled.length > 0) {
        const merged = mergeShardedSources(fulfilled, backupCandidates);
        console.info(
          '[cdn] Selected game resource source',
          fulfilled.length === 1 ? merged.baseUrl : fulfilled.map((item) => item.baseUrl),
        );
        return merged;
      }

      errors.push(...primaryErrors);

      // Legacy compatibility: when called as `select(baseUrls)` without separate `backupBaseUrls`
      // and at least one candidate succeeded while another failed, fall back to the first succeeded candidate.
      if (backupBaseUrls === undefined && mirrors.size === 0 && fulfilled.length > 0) {
        const winner = fulfilled[0];
        console.info('[cdn] Selected game resource source', winner.baseUrl);
        return {
          baseUrl: winner.baseUrl,
          manifest: winner.manifest,
          fallbackBaseUrls: primaryCandidates.filter((url) => url !== winner.baseUrl),
        };
      }
    }

    if (backupCandidates.length > 0) {
      try {
        const selectedBackup = await Promise.any(
          backupCandidates.map((baseUrl) => this.loadCandidate(baseUrl, cancelToken)),
        );
        cancelToken?.throwIfCancelled();
        console.info('[cdn] Primary game resource source failed, selected backup source', selectedBackup.baseUrl);
        return {
          baseUrl: selectedBackup.baseUrl,
          manifest: selectedBackup.manifest,
          fallbackBaseUrls: backupCandidates.filter((url) => url !== selectedBackup.baseUrl),
        };
      } catch (backupError) {
        cancelToken?.throwIfCancelled();
        if (backupError instanceof AggregateError) {
          errors.push(...backupError.errors);
        } else {
          errors.push(backupError);
        }
      }
    }

    const cause = errors.length === 1 && errors[0] instanceof AggregateError
      ? errors[0]
      : new AggregateError(errors);
    throw new Error(`No CDN resource source is available: ${summarizeCandidateErrors(cause)}`, {
      cause,
    });
  }

  private static async loadMirroredCandidate(baseUrl: string, mirrorBaseUrl?: string, cancelToken?: CancellationToken): Promise<ManifestSource> {
    if (!mirrorBaseUrl || mirrorBaseUrl === baseUrl) return await this.loadCandidate(baseUrl, cancelToken);
    try {
      return { ...await this.loadCandidate(baseUrl, cancelToken), mirrorBaseUrl };
    } catch (primaryError) {
      cancelToken?.throwIfCancelled();
      try {
        return { ...await this.loadCandidate(mirrorBaseUrl, cancelToken), mirrorBaseUrl: baseUrl };
      } catch (mirrorError) {
        cancelToken?.throwIfCancelled();
        throw new AggregateError([primaryError, mirrorError], `Both CDN manifests failed for ${baseUrl} and ${mirrorBaseUrl}`);
      }
    }
  }

  private static async loadCandidate(baseUrl: string, cancelToken?: CancellationToken): Promise<ManifestSource> {
    const manifest = (await new ResourceLoader(baseUrl).loadJson('manifest.json', cancelToken)) as CdnManifest;
    validateManifest(baseUrl, manifest);
    return { baseUrl, manifest };
  }
}

function mergeShardedSources(
  sources: readonly ManifestSource[],
  fallbackBaseUrls: string[],
): CdnResourceSource {
  const shardMirrorBaseUrls = Object.fromEntries(sources.flatMap(({ baseUrl, mirrorBaseUrl }) =>
    mirrorBaseUrl ? [[baseUrl, mirrorBaseUrl]] : []));
  const mirrorOptions = Object.keys(shardMirrorBaseUrls).length > 0 ? { shardMirrorBaseUrls } : {};
  if (sources.length === 1) {
    return {
      baseUrl: sources[0].baseUrl,
      manifest: sources[0].manifest,
      fallbackBaseUrls,
      ...mirrorOptions,
    };
  }

  const mergedChecksums: Record<string, number> = {};
  const resourceBaseUrls: Record<string, string> = {};

  for (const source of sources) {
    for (const [rawKey, checksum] of Object.entries(source.manifest.checksums)) {
      const normalizedPath = normalizeManifestResourcePath(rawKey);
      if (!normalizedPath) continue;
      if (mergedChecksums[rawKey] === undefined) {
        mergedChecksums[rawKey] = checksum;
      }
      if (mergedChecksums[normalizedPath] === undefined) {
        mergedChecksums[normalizedPath] = checksum;
      }
      if (resourceBaseUrls[normalizedPath] === undefined) {
        resourceBaseUrls[normalizedPath] = source.baseUrl;
      }
      const fileName = normalizedPath.split('/').pop();
      if (fileName && resourceBaseUrls[fileName] === undefined) {
        resourceBaseUrls[fileName] = source.baseUrl;
      }
    }
  }

  return {
    baseUrl: sources[0].baseUrl,
    manifest: {
      version: sources[0].manifest.version,
      format: sources[0].manifest.format,
      checksums: mergedChecksums,
    },
    resourceBaseUrls,
    fallbackBaseUrls,
    ...mirrorOptions,
  };
}

function normalizeManifestResourcePath(path: string): string {
  return path.split('?')[0].replace(/^\/+/, '').trim();
}

function normalizeCdnBaseUrls(baseUrls: string[]): string[] {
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

function validateManifest(baseUrl: string, manifest: CdnManifest): void {
  if (manifest?.version !== 2) throw new Error(`Unknown manifest version ${manifest?.version} at ${baseUrl}`);
  if (manifest.format !== 'mix') throw new Error(`Unsupported CDN resource format ${manifest.format} at ${baseUrl}`);
  if (!manifest.checksums || typeof manifest.checksums !== 'object') {
    throw new Error(`Invalid CDN resource manifest checksums at ${baseUrl}`);
  }
}

function summarizeCandidateErrors(error: unknown): string {
  if (error instanceof AggregateError) {
    return error.errors.map((entry) => (entry instanceof Error ? entry.message : String(entry))).join('; ');
  }
  return error instanceof Error ? error.message : String(error);
}
