export const campaignManifestVersion = 1;
export const campaignManifestFormat = 'ra2web-campaign-mix';
export const campaignPackSchema = 'ra2web.campaign-pack/v1';

export interface CampaignReleaseResource {
  path: string;
  size: number;
  crc32: number;
  sha256: string;
}

export interface CampaignReleaseManifest {
  version: number;
  format: string;
  releaseId: string;
  minClientVersion: string;
  resource: CampaignReleaseResource;
}

export interface CampaignPackEntry {
  path: string;
  size: number;
  crc32: number;
  mimeType?: string;
}

export interface CampaignBasePackDescriptor {
  schema: string;
  kind: 'base';
  packId: string;
  entries: CampaignPackEntry[];
}

export interface CampaignOverlayPackDescriptor {
  schema: string;
  kind: 'overlay';
  overlayId: string;
  basePackId: string;
  overrides: string[];
}

export function validateCampaignReleaseManifest(value: unknown): CampaignReleaseManifest {
  if (!value || typeof value !== 'object') throw new Error('Invalid campaign resource manifest');
  const manifest = value as Partial<CampaignReleaseManifest>;
  if (manifest.version !== campaignManifestVersion || manifest.format !== campaignManifestFormat) {
    throw new Error(`Unsupported campaign resource manifest ${String(manifest.format)} v${String(manifest.version)}`);
  }
  if (!manifest.releaseId || !/^[a-z0-9][a-z0-9._-]{0,95}$/i.test(manifest.releaseId)) {
    throw new Error('Invalid campaign resource releaseId');
  }
  if (!manifest.resource || typeof manifest.resource !== 'object') throw new Error('Campaign resource entry is missing');
  const resource = manifest.resource;
  const expectedPrefix = `releases/${manifest.releaseId}/`;
  if (
    !resource.path?.startsWith(expectedPrefix) ||
    resource.path.includes('..') ||
    resource.path.startsWith('/') ||
    !resource.path.toLowerCase().endsWith('.mix')
  ) {
    throw new Error('Invalid campaign resource path');
  }
  if (!Number.isSafeInteger(resource.size) || resource.size <= 0) throw new Error('Invalid campaign resource size');
  if (!Number.isInteger(resource.crc32) || resource.crc32 < 0 || resource.crc32 > 0xffffffff) {
    throw new Error('Invalid campaign resource CRC32');
  }
  if (!/^[a-f0-9]{64}$/i.test(resource.sha256 ?? '')) throw new Error('Invalid campaign resource SHA-256');
  if (typeof manifest.minClientVersion !== 'string' || !manifest.minClientVersion) {
    throw new Error('Campaign resource minClientVersion is missing');
  }
  return manifest as CampaignReleaseManifest;
}

export function normalizeCampaignPath(path: string): string {
  const normalized = path.replace(/\\/g, '/').replace(/^\.\//, '').toLowerCase();
  if (!normalized || normalized.startsWith('/') || normalized.includes('../') || normalized.includes('/./')) {
    throw new Error(`Invalid campaign resource path "${path}"`);
  }
  return normalized;
}
