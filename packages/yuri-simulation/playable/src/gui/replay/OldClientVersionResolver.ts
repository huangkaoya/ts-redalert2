export interface OldClientVersionManifest {
  byEngineVersion?: Record<string, string>;
  byModHash?: Record<string, string>;
  [engineVersion: string]: unknown;
}

export function resolveOldClientVersion(
  manifest: OldClientVersionManifest | undefined,
  engineVersion: string,
  modHash: number | undefined,
): string | undefined {
  if (!manifest || typeof manifest !== 'object') return undefined;

  const hashVersion = modHash === undefined ? undefined : manifest.byModHash?.[String(modHash)];
  if (typeof hashVersion === 'string' && hashVersion) return hashVersion;

  const engineVersionMatch = manifest.byEngineVersion?.[engineVersion];
  if (typeof engineVersionMatch === 'string' && engineVersionMatch) return engineVersionMatch;

  const legacyVersion = manifest[engineVersion];
  return typeof legacyVersion === 'string' && legacyVersion ? legacyVersion : undefined;
}
