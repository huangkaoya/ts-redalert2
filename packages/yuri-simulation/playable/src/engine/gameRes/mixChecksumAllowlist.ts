/**
 * Default / remote allowlist for local mix CRC32 checks.
 * Remote file: /mix-checksums.json (protected from release sync overwrite).
 */
export type MixChecksumAllowlist = {
  version: number;
  ra2: Record<string, string[]>;
  yr: Record<string, string[]>;
};

export const DEFAULT_MIX_CHECKSUM_ALLOWLIST: MixChecksumAllowlist = {
  version: 1,
  ra2: {
    'ra2.mix': ['E7BA3BE', '5DC70844', '7917A5B6', 'D48F0E34'],
    'multi.mix': ['984EFDB6', '3CDB648F'],
  },
  yr: {
    'ra2md.mix': ['49A9E8EA'],
    'multimd.mix': ['743DA541'],
    'expandmd01.mix': ['F3D92D6C'],
  },
};

export function isMixChecksumAllowlist(value: unknown): value is MixChecksumAllowlist {
  if (!value || typeof value !== 'object') return false;
  const payload = value as Record<string, unknown>;
  if (payload.version !== 1) return false;
  for (const key of ['ra2', 'yr'] as const) {
    const section = payload[key];
    if (!section || typeof section !== 'object') return false;
    for (const [name, list] of Object.entries(section as Record<string, unknown>)) {
      if (typeof name !== 'string' || !Array.isArray(list) || !list.every((item) => typeof item === 'string')) {
        return false;
      }
    }
  }
  return true;
}

export function allowlistToMap(
  allowlist: MixChecksumAllowlist,
  includeYr: boolean,
): Map<string, string[]> {
  const map = new Map<string, string[]>();
  for (const [name, values] of Object.entries(allowlist.ra2)) {
    map.set(name, values.map((value) => value.toUpperCase()));
  }
  if (includeYr) {
    for (const [name, values] of Object.entries(allowlist.yr)) {
      map.set(name, values.map((value) => value.toUpperCase()));
    }
  }
  return map;
}
