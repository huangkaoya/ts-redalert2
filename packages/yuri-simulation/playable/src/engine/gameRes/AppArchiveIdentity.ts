import type { DiskResourceContentIdentity } from '../CommittedDiskResourceCache';

declare const __RA2WEB_APP_ARCHIVE_IDENTITY__: unknown;

export interface AppArchiveIdentity {
  readonly schemaVersion: 1;
  readonly logicalName: 'werhdexp.mix';
  readonly bytes: number;
  readonly sha256: string;
  readonly crc32: number;
  readonly cacheName: string;
  readonly legacyCacheNames: readonly string[];
}

export function getAppArchiveIdentity(): AppArchiveIdentity {
  const value = typeof __RA2WEB_APP_ARCHIVE_IDENTITY__ === 'undefined' ? undefined : __RA2WEB_APP_ARCHIVE_IDENTITY__;
  if (!value || typeof value !== 'object') throw new Error('Application archive content identity is unavailable');
  const v = value as AppArchiveIdentity;
  if (v.schemaVersion !== 1 || v.logicalName !== 'werhdexp.mix' || !Number.isSafeInteger(v.bytes) || v.bytes < 1 ||
    !/^[a-f0-9]{64}$/.test(v.sha256) || !Number.isSafeInteger(v.crc32) || v.crc32 < 0 || v.crc32 > 0xffffffff ||
    !/^app1_[A-Za-z0-9_-]{43}$/.test(v.cacheName) || !Array.isArray(v.legacyCacheNames) || v.legacyCacheNames.length > 8 ||
    !v.legacyCacheNames.every(name => /^indexed_[A-Za-z0-9._-]{1,80}_werhdexp\.mix$/.test(name)))
    throw new Error('Invalid application archive content identity');
  return v;
}

export function appArchiveContentValidation(identity: AppArchiveIdentity): DiskResourceContentIdentity {
  return { bytes: identity.bytes, sha256: identity.sha256, compatibleCacheNames: identity.legacyCacheNames };
}
