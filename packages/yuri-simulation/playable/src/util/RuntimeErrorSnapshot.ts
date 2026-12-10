import { primaryErrorChain } from './StorageErrorDiagnostics';

const errorIds = new WeakMap<object, string>();
let getRuntimeBattleSnapshot: (() => Record<string, unknown> | undefined) | undefined;

export function setRuntimeBattleSnapshotProvider(provider: () => Record<string, unknown> | undefined): void {
  getRuntimeBattleSnapshot = provider;
}

export function getActiveRuntimeBattleSnapshot(): Record<string, unknown> | undefined {
  try { return getRuntimeBattleSnapshot?.(); }
  catch { return undefined; }
}

export function buildRuntimeErrorSnapshot(error: unknown, options?: unknown) {
  const bounds = { name: 128, message: 800, stack: 2048, code: 128 } as const;
  const chain = readDiagnosticErrors(error);
  const selected = chain.length <= 4 ? chain : [...chain.slice(0, 3), chain.at(-1)!];
  const errors = selected.map(frame => Object.fromEntries(
    Object.entries(bounds).map(([key, limit]) => {
      const value = frame[key as keyof typeof bounds];
      return [key, typeof value === 'string' ? redactDiagnosticText(value).slice(0, limit) : value];
    }),
  ));
  if (!errors.some(frame => frame.message || frame.stack)) return undefined;
  const currentOptions: Record<string, boolean | string> = {};
  for (const key of ['memoryCompression', 'compactPathfinding', 'ultraLowResources', 'resourceMode', 'stage', 'clientVersion']) {
    const value = read(options, key);
    if (typeof value === 'boolean' || typeof value === 'string') {
      currentOptions[key] = typeof value === 'string' ? redactDiagnosticText(value).slice(0, 64) : value;
    }
  }
  return {
    schemaVersion: 1,
    reportId: getRuntimeErrorId(error),
    timestamp: new Date().toISOString(),
    errors,
    currentOptions,
    battle: getActiveRuntimeBattleSnapshot(),
  };
}

/** Ignore extension and third-party failures when handling browser-wide events. */
export function isRuntimeClientError(error: unknown, origin: string, filename?: string): boolean {
  const frame = filename || readDiagnosticErrors(error)[0]?.stack?.split('\n').slice(1).join('\n').match(/https?:\/\/[^\s()]+/)?.[0];
  if (!frame) return false;
  try {
    const url = new URL(frame);
    return url.origin === origin && /^\/(?:js|src)\//.test(url.pathname);
  } catch { return false; }
}

export function getRuntimeErrorId(error: unknown): string | undefined {
  const primary = primaryErrorChain(error).at(-1);
  if (!primary) return undefined;
  let id = errorIds.get(primary);
  if (!id && typeof globalThis.crypto?.randomUUID === 'function') {
    id = globalThis.crypto.randomUUID();
    errorIds.set(primary, id);
  }
  return id;
}

function read(value: unknown, key: string): unknown {
  try { return value !== null && typeof value === 'object' ? Reflect.get(value, key) : undefined; }
  catch { return undefined; }
}

function text(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

export function readDiagnosticErrors(error: unknown) {
  const chain = primaryErrorChain(error);
  return (chain.length ? chain : error === undefined ? [] : [error]).map(value => {
    const code = read(value, 'code');
    return {
      name: text(read(value, 'name')),
      message: text(read(value, 'message')) ?? text(value),
      stack: text(read(value, 'stack')),
      code: typeof code === 'string' || (typeof code === 'number' && Number.isFinite(code)) ? code : undefined,
    };
  });
}

export const redactDiagnosticText = (text: string): string => text
    .replace(/(?:https?|wss?):\/\/[^\s"'<>]+/gi, value => {
      try {
        // Keep generated stack line/column coordinates, remove credentials and query/route data.
        const coordinates = value.match(/(:\d+:\d+)([),;]*)$/);
        const suffix = coordinates?.[0] ?? '';
        const url = new URL(suffix ? value.slice(0, -suffix.length) : value);
        return `${url.protocol}//${url.host}${url.pathname}${suffix}`;
      } catch { return '[URL]'; }
    })
    .replace(/\b(?:file|blob):[^\s"'<>]+/gi, '[local URL]')
    .replace(/(\b(?:Authorization|Cookie|Set-Cookie)\s*[:=]\s*)[^\r\n]*/gi, '$1[redacted]')
    .replace(/((?:\\*["'])(?:password|passwd|token|authorization|cookie|roomId|ownerId|playerName)(?:\\*["'])\s*:\s*)(\\*["'])(.*?)(\\*["'])/gi,
      (_match, prefix, open, _value, close) => `${prefix}${open}[redacted]${close}`)
    .replace(/\b(password|passwd|token|authorization|cookie|roomId|ownerId|playerName)\s*[:=]\s*[^\s,;]+/gi, '$1=[redacted]')
    .replace(/(Timeout reached for command\s+)([A-Za-z][A-Za-z0-9_-]*)[^\n]*/gi, '$1$2 [arguments omitted]')
    .replace(/((?:WOL|Protocol) command timeout[\s:="'(]*)([A-Za-z][A-Za-z0-9_-]*)[^\n]*/gi, '$1$2 [arguments omitted]');
