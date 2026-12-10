type JsonPrimitive = string | number | boolean | null;
type JsonValue = JsonPrimitive | JsonValue[] | { [key: string]: JsonValue };
type JsonObject = { [key: string]: JsonValue };

type AudioDebugWavMeta = {
  soundName: string;
  specName?: string;
  wavFileName?: string;
};

type AudioDebugEvent = {
  version: 1;
  kind: 'ra2web-audio-debug-event';
  sessionId: string;
  seq: number;
  event: string;
  createdAt: string;
  ms: number;
  href: string;
  userAgent: string;
  mobile: {
    maxTouchPoints: number;
    hasTouchStart: boolean;
    platform: string;
  };
  payload: JsonObject;
};

const endpointPath = '/__ra2web_audio_debug';
const tracedSoundTokens = ['guardiangi', 'guardian'];
const wavMeta = new WeakMap<object, AudioDebugWavMeta>();

let sessionId: string | undefined;
let seq = 0;

function getWindow(): Window | undefined {
  return typeof window === 'undefined' ? undefined : window;
}

function normalizeName(value: unknown) {
  return String(value ?? '').toLowerCase();
}

function makeSessionId() {
  const w = getWindow();
  const randomPart = Math.random().toString(36).slice(2);
  return `${Date.now().toString(36)}-${randomPart}-${w?.navigator.maxTouchPoints ?? 0}`;
}

function getSessionId() {
  return (sessionId ??= makeSessionId());
}

export function isAudioDebugEnabled() {
  const w = getWindow();
  if (!w) return false;
  const flag = new URLSearchParams(w.location.search).get('audioDebug');
  return flag === '1' || flag === 'guardian';
}

export function shouldTraceSoundName(name: unknown) {
  if (!isAudioDebugEnabled()) return false;
  const normalized = normalizeName(name);
  return tracedSoundTokens.some((token) => normalized.includes(token));
}

export function shouldTraceSoundSpec(spec: { name?: unknown; sounds?: unknown[] } | undefined) {
  if (!spec) return false;
  return shouldTraceSoundName(spec.name) || spec.sounds?.some((sound) => shouldTraceSoundName(sound)) === true;
}

export function markWavFile(file: object | undefined, meta: AudioDebugWavMeta) {
  if (!file || !isAudioDebugEnabled()) return;
  if (!shouldTraceSoundName(meta.soundName) && !shouldTraceSoundName(meta.specName)) return;
  wavMeta.set(file, meta);
}

export function getWavFileMeta(file: object | undefined) {
  return file ? wavMeta.get(file) : undefined;
}

export function shouldTraceWavFile(file: object | undefined) {
  return !!getWavFileMeta(file);
}

export function postAudioDebugEvent(event: string, payload: JsonObject = {}, force = false) {
  const w = getWindow();
  if (!w || !isAudioDebugEnabled()) return;
  if (!force && !shouldTracePayload(payload)) return;

  const record: AudioDebugEvent = {
    version: 1,
    kind: 'ra2web-audio-debug-event',
    sessionId: getSessionId(),
    seq: ++seq,
    event,
    createdAt: new Date().toISOString(),
    ms: Math.round(w.performance.now()),
    href: w.location.href,
    userAgent: w.navigator.userAgent,
    mobile: {
      maxTouchPoints: w.navigator.maxTouchPoints ?? 0,
      hasTouchStart: 'ontouchstart' in w,
      platform: w.navigator.platform,
    },
    payload,
  };
  const body = JSON.stringify(record);
  const beaconSent =
    typeof w.navigator.sendBeacon === 'function' &&
    w.navigator.sendBeacon(endpointPath, new Blob([body], { type: 'application/json' }));
  if (!beaconSent) {
    void w
      .fetch(endpointPath, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        keepalive: true,
      })
      .catch((error) => console.warn('Failed to post audio debug event', error));
  }
}

function shouldTracePayload(payload: JsonObject) {
  return Object.values(payload).some((value) => valueContainsTracedSound(value));
}

function valueContainsTracedSound(value: JsonValue): boolean {
  if (typeof value === 'string') return tracedSoundTokens.some((token) => value.toLowerCase().includes(token));
  if (Array.isArray(value)) return value.some((item) => valueContainsTracedSound(item));
  if (value && typeof value === 'object') return Object.values(value).some((item) => valueContainsTracedSound(item));
  return false;
}

export function errorToJson(error: unknown): JsonObject {
  return error instanceof Error
    ? {
        name: error.name,
        message: error.message,
      }
    : {
        message: String(error),
      };
}
