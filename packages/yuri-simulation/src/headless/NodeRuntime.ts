import { WebSocket } from 'undici';
import { Blob, File } from 'node:buffer';
import { asHeadlessFacade } from './HeadlessBridge';

type ErrorEventInitLike = {
  error?: unknown;
  message?: string;
};

type PrivateFieldDescriptor = { value?: unknown };

class NodeErrorEvent extends Event {
  readonly error?: unknown;
  readonly message: string;

  constructor(type: string, init: ErrorEventInitLike = {}) {
    super(type);
    this.error = init.error;
    this.message = init.message ?? '';
  }
}

class NodeCloseEvent extends Event {
  readonly code: number;
  readonly reason: string;
  readonly wasClean: boolean;

  constructor(type: string, init: { code?: number; reason?: string; wasClean?: boolean } = {}) {
    super(type);
    this.code = init.code ?? 0;
    this.reason = init.reason ?? '';
    this.wasClean = init.wasClean ?? false;
  }
}

function classPrivateFieldGet(receiver: object, state: WeakMap<object, unknown> | WeakSet<object>, kind: string, method?: unknown): unknown {
  if (kind === 'a' && !method) throw new TypeError('Private accessor was defined without a getter');
  if (typeof state === 'function' ? receiver !== state || !method : !('has' in state) || !state.has(receiver)) {
    throw new TypeError('Cannot read private member from an object whose class did not declare it');
  }
  if (kind === 'm') return method;
  if (kind === 'a') return (method as () => unknown).call(receiver);
  return method ? (method as PrivateFieldDescriptor).value : (state as WeakMap<object, unknown>).get(receiver);
}

function classPrivateFieldSet(receiver: object, state: WeakMap<object, unknown> | WeakSet<object>, value: unknown, kind: string, method?: unknown): unknown {
  if (kind === 'm') throw new TypeError('Private method is not writable');
  if (kind === 'a' && !method) throw new TypeError('Private accessor was defined without a setter');
  if (typeof state === 'function' ? receiver !== state || !method : !('has' in state) || !state.has(receiver)) {
    throw new TypeError('Cannot write private member to an object whose class did not declare it');
  }
  if (kind === 'a') (method as (value: unknown) => void).call(receiver, value);
  else if (method) (method as PrivateFieldDescriptor).value = value;
  else (state as WeakMap<object, unknown>).set(receiver, value);
  return value;
}

export function installHeadlessNodeRuntime(): void {
  const globals = globalThis as typeof globalThis & {
    ErrorEvent?: typeof ErrorEvent;
    MessageEvent?: typeof MessageEvent;
    CloseEvent?: typeof CloseEvent;
    WebSocket?: typeof globalThis.WebSocket;
    Blob?: typeof globalThis.Blob;
    File?: typeof globalThis.File;
    navigator?: typeof globalThis.navigator;
    location?: Location;
    window?: typeof globalThis.window;
    __classPrivateFieldGet?: unknown;
    __classPrivateFieldSet?: unknown;
    __ra2webTransportMode?: 'webtransport-first' | 'websocket-only' | 'webtransport-only';
  };

  if (typeof globals.ErrorEvent !== 'function') {
    globals.ErrorEvent = asHeadlessFacade<typeof ErrorEvent>(NodeErrorEvent);
  }

  if (typeof globals.CloseEvent !== 'function') {
    globals.CloseEvent = asHeadlessFacade<typeof CloseEvent>(NodeCloseEvent);
  }

  if (typeof globals.WebSocket !== 'function') {
    globals.WebSocket = asHeadlessFacade<typeof globalThis.WebSocket>(WebSocket);
  }

  globals.Blob ??= asHeadlessFacade<typeof globalThis.Blob>(Blob);
  globals.File ??= asHeadlessFacade<typeof globalThis.File>(File);
  globals.location ??= { search: '' } as Location;
  globals.window ??= asHeadlessFacade<typeof globalThis.window>(globals);
  globals.navigator ??= {
    userAgent: 'ra2web-headless-node',
  } as typeof globalThis.navigator;
  globals.__classPrivateFieldGet ??= classPrivateFieldGet;
  globals.__classPrivateFieldSet ??= classPrivateFieldSet;

  globals.__ra2webTransportMode ??= 'websocket-only';
}
