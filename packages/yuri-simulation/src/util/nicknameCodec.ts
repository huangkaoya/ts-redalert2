const PUNYCODE_PREFIX = 'xn--';
const BASE = 36;
const TMIN = 1;
const TMAX = 26;
const SKEW = 38;
const DAMP = 700;
const INITIAL_BIAS = 72;
const INITIAL_N = 0x80;
const DELIMITER = 0x2d; // '-'

/**
 * Standard WOL username length limit is 15 characters (`[A-Za-z0-9-_]{2,15}`).
 */
export const DEFAULT_MAX_WIRE_NICK_LEN = 15;

const STORAGE_KEY_DISPLAY_NAME_MAP = '_r_ext_display_names_v1';
const MAX_CACHED_DISPLAY_NAMES = 256;
const displayNameRegistry = new Map<string, string>();
let registryHydrated = false;

function hydrateDisplayNameRegistry(): void {
  if (registryHydrated) return;
  registryHydrated = true;
  try {
    if (typeof localStorage === 'undefined') return;
    const raw = localStorage.getItem(STORAGE_KEY_DISPLAY_NAME_MAP);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, string>;
    if (!parsed || typeof parsed !== 'object') return;
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof k === 'string' && typeof v === 'string' && k && v) {
        displayNameRegistry.set(k.toLowerCase(), v);
      }
    }
  } catch {}
}

function persistDisplayNameRegistry(): void {
  try {
    if (typeof localStorage === 'undefined') return;
    if (displayNameRegistry.size > MAX_CACHED_DISPLAY_NAMES) {
      const keys = [...displayNameRegistry.keys()];
      for (let i = 0; i < keys.length - MAX_CACHED_DISPLAY_NAMES; i++) {
        displayNameRegistry.delete(keys[i]!);
      }
    }
    const obj: Record<string, string> = {};
    for (const [k, v] of displayNameRegistry) {
      obj[k] = v;
    }
    localStorage.setItem(STORAGE_KEY_DISPLAY_NAME_MAP, JSON.stringify(obj));
  } catch {}
}

export function registerPlayerDisplayName(username: string | undefined, displayName: string | undefined): void {
  if (!username || !displayName) return;
  const cleanUser = username.trim().toLowerCase();
  const cleanDisplay = displayName.trim();
  if (!cleanUser || !cleanDisplay || cleanUser === cleanDisplay.toLowerCase()) return;
  hydrateDisplayNameRegistry();
  if (displayNameRegistry.get(cleanUser) === cleanDisplay) return;
  displayNameRegistry.set(cleanUser, cleanDisplay);
  persistDisplayNameRegistry();
}

export function getRegisteredDisplayName(username: string | undefined): string | undefined {
  if (!username) return undefined;
  hydrateDisplayNameRegistry();
  return displayNameRegistry.get(username.trim().toLowerCase());
}

export function clearRegisteredDisplayNames(): void {
  displayNameRegistry.clear();
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(STORAGE_KEY_DISPLAY_NAME_MAP);
    }
  } catch {}
}

export function buildDisplayNamesPayloadForUsers(usernames: ReadonlyArray<string>): Record<string, string> | undefined {
  hydrateDisplayNameRegistry();
  const map: Record<string, string> = {};
  let count = 0;
  for (const name of usernames) {
    if (!name) continue;
    const display = displayNameRegistry.get(name.trim().toLowerCase());
    if (display && display !== name) {
      map[name] = display;
      count++;
    }
  }
  return count > 0 ? map : undefined;
}

export function registerDisplayNamesFromPayload(payload: Record<string, string> | undefined): void {
  if (!payload || typeof payload !== 'object') return;
  for (const [user, display] of Object.entries(payload)) {
    if (typeof user === 'string' && typeof display === 'string') {
      registerPlayerDisplayName(user, display);
    }
  }
}

export function providerShortPrefix(providerId: string): string {
  const p = providerId.trim().toLowerCase();
  switch (p) {
    case 'bilibili':
    case 'bili':
      return 'b_';
    case 'douyin':
    case 'tiktok':
      return 'dy_';
    case 'kuaishou':
      return 'ks_';
    case 'taptap':
      return 'tp_';
    case 'wechat':
    case 'weixin':
      return 'wx_';
    case 'qq':
      return 'qq_';
    default: {
      const clean = p.replace(/[^a-z0-9]/g, '').slice(0, 2);
      return (clean || 'u') + '_';
    }
  }
}

function fallbackDigestHex(material: string): string {
  const seeds = [0x811c9dc5, 0x9e3779b9, 0x85ebca6b, 0xc2b2ae35];
  for (let i = 0; i < material.length; i++) {
    const code = material.charCodeAt(i);
    for (let lane = 0; lane < seeds.length; lane++) {
      let h = seeds[lane]! ^ (code + lane * 0x27d4eb2d);
      h = Math.imul(h, 0x01000193);
      seeds[lane] = h >>> 0;
    }
  }
  return seeds.map((s) => s.toString(16).padStart(8, '0')).join('');
}

export async function deriveExternalPlatformUsername(
  providerId: string,
  externalId: string,
  attempt = 0,
): Promise<string> {
  const normalizedProvider = providerId.trim().toLowerCase() || 'bilibili';
  const prefix = providerShortPrefix(normalizedProvider);
  const material = `${normalizedProvider}:${externalId.trim()}`;
  let hex = '';
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle?.digest) {
      const bytes = new TextEncoder().encode(material);
      const digest = await crypto.subtle.digest('SHA-256', bytes);
      hex = Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {}
  if (!hex) {
    hex = fallbackDigestHex(material);
  }
  const maxHashLen = Math.min(10, DEFAULT_MAX_WIRE_NICK_LEN - prefix.length);
  if (attempt <= 0) {
    return prefix + hex.slice(0, maxHashLen);
  }
  const suffix = (attempt & 0xff).toString(16).padStart(2, '0');
  const baseLen = Math.max(2, maxHashLen - suffix.length);
  return prefix + hex.slice(0, baseLen) + suffix;
}

function adaptBias(delta: number, numPoints: number, firstTime: boolean): number {
  let d = firstTime ? Math.floor(delta / DAMP) : delta >> 1;
  d += Math.floor(d / numPoints);
  let k = 0;
  while (d > (((BASE - TMIN) * TMAX) >> 1)) {
    d = Math.floor(d / (BASE - TMIN));
    k += BASE;
  }
  return Math.floor(k + (((BASE - TMIN + 1) * d) / (d + SKEW)));
}

function encodeDigit(d: number): number {
  return d + 22 + 75 * Number(d < 26);
}

function decodeDigit(cp: number): number {
  if (cp - 48 < 10) return cp - 22;
  if (cp - 65 < 26) return cp - 65;
  if (cp - 97 < 26) return cp - 97;
  return BASE;
}

export function punycodeEncode(input: string): string {
  const codePoints = Array.from(input, (ch) => ch.codePointAt(0)!);
  let n = INITIAL_N;
  let delta = 0;
  let bias = INITIAL_BIAS;
  const output: number[] = [];

  for (const cp of codePoints) {
    if (cp < 0x80) {
      output.push(cp);
    }
  }

  const basicLength = output.length;
  let handledCPCount = basicLength;

  if (basicLength > 0) {
    output.push(DELIMITER);
  }

  while (handledCPCount < codePoints.length) {
    let m = 0x7fffffff;
    for (const cp of codePoints) {
      if (cp >= n && cp < m) {
        m = cp;
      }
    }

    delta += (m - n) * (handledCPCount + 1);
    n = m;

    for (const cp of codePoints) {
      if (cp < n) {
        delta++;
      }
      if (cp === n) {
        let q = delta;
        for (let k = BASE; ; k += BASE) {
          const t = k <= bias ? TMIN : k >= bias + TMAX ? TMAX : k - bias;
          if (q < t) break;
          output.push(encodeDigit(t + ((q - t) % (BASE - t))));
          q = Math.floor((q - t) / (BASE - t));
        }
        output.push(encodeDigit(q));
        bias = adaptBias(delta, handledCPCount + 1, handledCPCount === basicLength);
        delta = 0;
        handledCPCount++;
      }
    }

    delta++;
    n++;
  }

  return PUNYCODE_PREFIX + String.fromCharCode(...output).toLowerCase();
}

export function punycodeDecode(input: string): string | undefined {
  if (!input.toLowerCase().startsWith(PUNYCODE_PREFIX)) {
    return undefined;
  }
  const encoded = input.slice(PUNYCODE_PREFIX.length).toLowerCase();
  if (!encoded || !/^[a-z0-9-]+$/.test(encoded)) {
    return undefined;
  }

  const output: number[] = [];
  let basicEnd = encoded.lastIndexOf('-');
  if (basicEnd < 0) {
    basicEnd = 0;
  } else {
    for (let j = 0; j < basicEnd; j++) {
      const code = encoded.charCodeAt(j);
      if (code >= 0x80) return undefined;
      output.push(code);
    }
  }

  let n = INITIAL_N;
  let i = 0;
  let bias = INITIAL_BIAS;

  for (let index = basicEnd > 0 ? basicEnd + 1 : 0; index < encoded.length; ) {
    const oldi = i;
    let w = 1;
    for (let k = BASE; ; k += BASE) {
      if (index >= encoded.length) return undefined;
      const digit = decodeDigit(encoded.charCodeAt(index++));
      if (digit >= BASE) return undefined;
      i += digit * w;
      const t = k <= bias ? TMIN : k >= bias + TMAX ? TMAX : k - bias;
      if (digit < t) break;
      w *= BASE - t;
    }
    const outLen = output.length + 1;
    bias = adaptBias(i - oldi, outLen, oldi === 0);
    n += Math.floor(i / outLen);
    i %= outLen;
    if (n > 0x10ffff || (n >= 0xd800 && n <= 0xdfff)) return undefined;
    output.splice(i, 0, n);
    i++;
  }

  try {
    const decoded = String.fromCodePoint(...output);
    if (!decoded || /[\x00-\x1f\x7f]/.test(decoded)) return undefined;
    return decoded;
  } catch {
    return undefined;
  }
}

export function sanitizeRawNickname(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/[\s,:!@#'%&/\\?*"<>|\x00-\x1f\x7f]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'bili-user';
}

export function encodeWireNickname(
  rawNickname: string,
  options?: { maxWireLength?: number; suffix?: string },
): string {
  const maxWireLength = options?.maxWireLength ?? DEFAULT_MAX_WIRE_NICK_LEN;
  const cleanSuffix = options?.suffix
    ? options.suffix.replace(/[^A-Za-z0-9]/g, '').toLowerCase().slice(0, 4)
    : '';
  const suffixPart = cleanSuffix ? `-${cleanSuffix}` : '';

  const sanitized = sanitizeRawNickname(rawNickname);

  if (/^[A-Za-z0-9-_]+$/.test(sanitized) && !sanitized.toLowerCase().startsWith(PUNYCODE_PREFIX)) {
    const normalizedAscii = sanitized.replace(/_/g, '-');
    const maxBaseLen = Math.max(2, maxWireLength - suffixPart.length);
    let base = normalizedAscii.slice(0, maxBaseLen).replace(/-+$/g, '');
    if (base.length < 2) base = (base + 'user').slice(0, maxBaseLen);
    return base + suffixPart;
  }

  const chars = Array.from(sanitized.replace(/_/g, '-'));
  for (let len = Math.min(chars.length, 10); len >= 1; len--) {
    const candidateBase = chars.slice(0, len).join('').replace(/-+$/g, '');
    if (!candidateBase) continue;
    const candidate = candidateBase + suffixPart;
    const encoded = punycodeEncode(candidate);
    if (encoded.length >= 2 && encoded.length <= maxWireLength && /^[A-Za-z0-9-]+$/.test(encoded)) {
      return encoded;
    }
  }

  const hashHex = fallbackDigestHex(sanitized).slice(0, Math.max(4, maxWireLength - 2 - suffixPart.length));
  const fallbackUser = `b_${hashHex}${suffixPart ? '_' + cleanSuffix.slice(0, 2) : ''}`.slice(0, maxWireLength);
  registerPlayerDisplayName(fallbackUser, sanitized);
  return fallbackUser;
}

export function formatDisplayNickname(wireOrDisplayNick: string | undefined): string {
  if (!wireOrDisplayNick) return '';
  const registered = getRegisteredDisplayName(wireOrDisplayNick);
  if (registered) return registered;
  if (wireOrDisplayNick.toLowerCase().startsWith(PUNYCODE_PREFIX)) {
    const decoded = punycodeDecode(wireOrDisplayNick);
    if (decoded) return decoded;
  }
  return wireOrDisplayNick;
}
