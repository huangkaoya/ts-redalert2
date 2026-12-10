import type { GeometryIndexedDbNativeDiagnostic } from '../../diagnostics/GeometryIndexedDbNativeDiagnostic';
import { attachGeometryIndexedDbNativeDiagnostic } from '../../diagnostics/GeometryIndexedDbNativeDiagnostic';

/** Manual-only observations of existing operations. Never opens/reads/writes a DB. */
export interface GeometryNativeOperation { readonly nativeOperation?: never; }
export interface GeometryNativeVerification { readonly nativeVerification?: never; }
type State = 'observed' | 'unsupported' | 'limited' | 'invalid';
type PointStatus = 'observed' | 'missing' | 'null' | 'unsupported' | 'invalid' | 'failed' | 'limited';
type Point = { status: PointStatus; size?: number; modified?: number; identity?: object };
type RequestState = 'not-observed' | 'pending' | 'success' | 'error' | 'call-threw' | 'unsupported';
type TransactionState = 'not-observed' | 'pending' | 'complete' | 'abort' | 'unsupported';
type Scope = { state: State; sequence: number; slots: Map<number, Slot> };
type Slot = { epoch: object; fault?: Exclude<State, 'observed'>; get?: Operation; put?: Operation };
type Unavailable = { state: Exclude<State, 'observed'> };
type Operation = {
  scope: Scope; key: number; kind: 'get' | 'put'; sequence: number; putSequence?: number; epoch: object;
  state: State; call: 'pending' | 'fulfilled' | 'rejected';
  request: RequestState; transaction: TransactionState; transactionError: boolean;
  putCall: 'not-observed' | 'returned' | 'threw';
  argument?: Point; result?: Point; complete?: Point; returned?: Point;
  tx?: WeakRef<object>; req?: WeakRef<object>;
  txCaptured: boolean; requestCaptured: boolean; released: boolean;
  cleanup: Array<() => void>;
};
type Verification = { scope: Scope; key: number; epoch: object; sequence: number };

// Weak keys are never retained by values. Operations hold native objects only weakly.
const scopes = new WeakMap<object, Scope>();
const tokens = new WeakMap<object, Operation | Unavailable>();
const files = new WeakMap<object, Operation | Unavailable>();
const identities = new WeakMap<object, object>();
const snapshots = new WeakMap<object, Verification>();
const patchedTransactions = new WeakMap<object, Operation>();
const patchedStores = new WeakMap<object, Operation>();
const active = new Set<Operation>();
let calling: Operation | undefined;
let metadataAttempts = 0;
const maximumSlots = 64, maximumActive = 32, maximumMetadataAttempts = 4096;
const objectLike = (v: unknown): v is object => v !== null && typeof v === 'object';
const integer = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) >= 0;

// Capture this realm's API descriptors once. These references do not retain any
// connection/request/File and do not invoke a metadata getter at module load.
const api = (() => {
  try {
    return {
      db: typeof IDBDatabase === 'function' ? IDBDatabase.prototype : undefined,
      tx: typeof IDBTransaction === 'function' ? IDBTransaction.prototype : undefined,
      store: typeof IDBObjectStore === 'function' ? IDBObjectStore.prototype : undefined,
      request: typeof IDBRequest === 'function' ? IDBRequest.prototype : undefined,
      dbTransaction: typeof IDBDatabase === 'function' ? Object.getOwnPropertyDescriptor(IDBDatabase.prototype, 'transaction')?.value : undefined,
      txObjectStore: typeof IDBTransaction === 'function' ? Object.getOwnPropertyDescriptor(IDBTransaction.prototype, 'objectStore')?.value : undefined,
      storeGet: typeof IDBObjectStore === 'function' ? Object.getOwnPropertyDescriptor(IDBObjectStore.prototype, 'get')?.value : undefined,
      storePut: typeof IDBObjectStore === 'function' ? Object.getOwnPropertyDescriptor(IDBObjectStore.prototype, 'put')?.value : undefined,
      file: typeof File === 'function' ? File.prototype : undefined,
      size: typeof Blob === 'function' ? Object.getOwnPropertyDescriptor(Blob.prototype, 'size')?.get : undefined,
      modified: typeof File === 'function' ? Object.getOwnPropertyDescriptor(File.prototype, 'lastModified')?.get : undefined,
      result: typeof IDBRequest === 'function' ? Object.getOwnPropertyDescriptor(IDBRequest.prototype, 'result')?.get : undefined,
      add: typeof EventTarget === 'function' ? Object.getOwnPropertyDescriptor(EventTarget.prototype, 'addEventListener')?.value : undefined,
      remove: typeof EventTarget === 'function' ? Object.getOwnPropertyDescriptor(EventTarget.prototype, 'removeEventListener')?.value : undefined,
    };
  } catch { return {}; }
})();

function supported(value: unknown, prototype: object | undefined): value is object {
  if (!objectLike(value) || !prototype) return false;
  try {
    const seen = new Set<object>();
    for (let node = Object.getPrototypeOf(value), depth = 0; node && depth < 16; node = Object.getPrototypeOf(node), depth++) {
      if (node === prototype) return true;
      if (seen.has(node)) return false;
      seen.add(node);
    }
  } catch { /* Unknown cross-realm/proxy shape is unavailable, not an I/O error. */ }
  return false;
}

function own(o: object, k: PropertyKey): PropertyDescriptor | undefined { return Object.getOwnPropertyDescriptor(o, k); }
function descriptor(o: object, k: PropertyKey): PropertyDescriptor | undefined {
  for (let node = o, depth = 0; node && depth < 8; node = Object.getPrototypeOf(node), depth++) {
    const d = own(node, k); if (d) return d;
  }
}
function method(o: object, k: PropertyKey): Function | undefined {
  const d = descriptor(o, k); return d && 'value' in d && typeof d.value === 'function' ? d.value : undefined;
}
function guard(action: () => void): void { try { action(); } catch { /* Never replace original I/O. */ } }
function fault(op: Operation, state: Exclude<State, 'observed'>): void {
  if (op.state === 'observed') op.state = state;
  const slot = op.scope.slots.get(op.key);
  if (slot && !slot.fault) slot.fault = slot.epoch === op.epoch ? state : 'invalid';
}
function isOperation(value: Operation | Unavailable | undefined): value is Operation { return !!value && 'scope' in value; }
function identity(value: object): object {
  let token = identities.get(value);
  if (!token) { token = {}; identities.set(value, token); }
  return token;
}

/** Capture original native getters, not arbitrary properties on returned objects. */
function point(value: unknown, op: Operation): Point {
  if (value === undefined) return { status: 'missing' };
  if (value === null) return { status: 'null' };
  if (!supported(value, api.file)) return { status: 'invalid' };
  const token = identity(value);
  if (metadataAttempts + 2 > maximumMetadataAttempts) { fault(op, 'limited'); return { status: 'limited', identity: token }; }
  const sizeGetter = api.size, modifiedGetter = api.modified;
  if (!sizeGetter || !modifiedGetter) return { status: 'unsupported', identity: token };
  let size: unknown, modified: unknown, failed = false;
  metadataAttempts++;
  try { size = Reflect.apply(sizeGetter, value, []); } catch { failed = true; }
  metadataAttempts++;
  try { modified = Reflect.apply(modifiedGetter, value, []); } catch { failed = true; }
  return { status: failed ? 'failed' : integer(size) && integer(modified) ? 'observed' : 'invalid',
    ...(integer(size) ? { size } : {}), ...(integer(modified) ? { modified } : {}), identity: token };
}

function requestPoint(op: Operation): Point {
  if (metadataAttempts + 2 > maximumMetadataAttempts) { fault(op, 'limited'); return { status: 'limited' }; }
  try {
    const req = op.req?.deref();
    if (!req) return { status: 'missing' };
    const getter = api.result;
    if (!getter) return { status: 'unsupported' };
    // One result getter per checkpoint; no request, get(), or File body operation.
    return point(Reflect.apply(getter, req, []), op);
  } catch { return { status: 'failed' }; }
}

function release(op: Operation): void {
  if (!op.released) { active.delete(op); op.released = true; }
  for (const remove of op.cleanup.splice(0)) guard(remove);
}

// These factories never receive a strong native target. Keeping their lexical
// environments separate also avoids sharing an environment containing one.
function guardedCallback(action: () => void): () => void { return () => guard(action); }
function weakRemoval(weak: WeakRef<object>, event: string, callback: () => void, remove: Function): () => void {
  return () => { const live = weak.deref(); if (live) Reflect.apply(remove, live, [event, callback]); };
}
function requestSuccess(op: Operation, get: boolean): () => void {
  return () => { op.request = 'success'; if (get) op.result = requestPoint(op); };
}
function requestError(op: Operation): () => void { return () => { op.request = 'error'; }; }
function transactionComplete(op: Operation): () => void {
  return () => { op.transaction = 'complete'; if (op.kind === 'get') op.complete = requestPoint(op); release(op); };
}
function transactionAbort(op: Operation): () => void { return () => { op.transaction = 'abort'; release(op); }; }
function transactionError(op: Operation): () => void { return () => { op.transactionError = true; }; }

function listen(op: Operation, target: object, event: string, action: () => void): boolean {
  try {
    const add = api.add, remove = api.remove;
    if (!add || !remove) return false;
    const weak = new WeakRef(target), callback = guardedCallback(action);
    Reflect.apply(add, target, [event, callback, { once: true }]);
    // The closure retains only a WeakRef and scalar event/callback, not the target.
    op.cleanup.push(weakRemoval(weak, event, callback, remove));
    return true;
  } catch { return false; }
}

/** Instance changes are all-or-unobserved. Never touch a global prototype. */
function install(target: object, replacements: Array<[string, (original: Function) => Function]>): boolean {
  const entries: Array<{ key: string; before?: PropertyDescriptor; original: Function; replacement: Function }> = [];
  try {
    for (const [key, make] of replacements) {
      const before = own(target, key), original = method(target, key);
      if (!original || (before && (!('value' in before) || (before.configurable === false && before.writable === false))) ||
        (!before && !Object.isExtensible(target))) return false;
      entries.push({ key, before, original, replacement: make(original) });
    }
    let enabled = false;
    const changed: typeof entries = [];
    try {
      for (const entry of entries) {
        // Until every member is installed, wrappers only forward the original.
        const fn = function (this: unknown, ...args: unknown[]) {
          return Reflect.apply(enabled ? entry.replacement : entry.original, this, args);
        };
        Object.defineProperty(target, entry.key, entry.before
          ? { ...entry.before, value: fn }
          : { configurable: true, writable: true, enumerable: false, value: fn });
        changed.push(entry);
      }
      enabled = true;
      return true;
    } catch {
      enabled = false;
      for (const entry of changed.reverse()) guard(() => {
        if (entry.before) Object.defineProperty(target, entry.key, entry.before);
        else Reflect.deleteProperty(target, entry.key);
      });
      return false;
    }
  } catch { return false; }
}

function watchRequest(op: Operation, request: unknown, get: boolean): void {
  guard(() => {
    if (!supported(request, api.request)) { op.request = 'unsupported'; fault(op, 'unsupported'); return; }
    if (op.requestCaptured) { fault(op, 'invalid'); return; }
    op.requestCaptured = true; op.req = new WeakRef(request); op.request = 'pending';
    const success = listen(op, request, 'success', requestSuccess(op, get));
    const error = listen(op, request, 'error', requestError(op));
    if (!success || !error) { op.request = 'unsupported'; fault(op, 'unsupported'); }
  });
}

function instrumentStore(op: Operation, store: unknown): void {
  guard(() => {
    if (!supported(store, api.store) || !op.tx) { fault(op, 'unsupported'); return; }
    const previous = patchedStores.get(store);
    if (previous) { if (previous !== op) fault(op, 'invalid'); return; }
    if (method(store, 'get') !== api.storeGet || method(store, 'put') !== api.storePut) { fault(op, 'unsupported'); return; }
    const owner = new WeakRef(store);
    const installed = install(store, [
      ['get', original => function (this: object, ...args: unknown[]) {
        const selected = !op.released && owner.deref() === this && op.kind === 'get' && args[0] === op.key;
        let request: unknown;
        try { request = Reflect.apply(original, this, args); }
        catch (error) { if (selected) guard(() => { op.request = 'call-threw'; }); throw error; }
        if (selected) watchRequest(op, request, true);
        return request;
      }],
      ['put', original => function (this: object, ...args: unknown[]) {
        const selected = !op.released && owner.deref() === this && op.kind === 'put' && args[1] === op.key;
        if (selected) guard(() => {
          if (op.putCall !== 'not-observed') { fault(op, 'invalid'); return; }
          // close() starts synchronously, but this native put is in its later
          // get-success callback. Only this actual call can order it vs verification.
          op.argument = point(args[0], op);
        });
        if (selected) guard(() => {
          const slot = op.scope.slots.get(op.key);
          if (!slot || slot.epoch !== op.epoch) fault(op, 'invalid');
          else slot.put = op;
          if (op.scope.sequence === Number.MAX_SAFE_INTEGER) fault(op, 'limited');
          else op.putSequence = ++op.scope.sequence;
        });
        let request: unknown;
        try { request = Reflect.apply(original, this, args); }
        catch (error) { if (selected) guard(() => { op.putCall = 'threw'; }); throw error; }
        if (selected) {
          guard(() => { op.putCall = 'returned'; });
          watchRequest(op, request, false);
        }
        return request;
      }],
    ]);
    if (installed) patchedStores.set(store, op); else fault(op, 'unsupported');
  });
}

function instrumentTransaction(op: Operation, tx: unknown): void {
  guard(() => {
    if (!supported(tx, api.tx)) { op.transaction = 'unsupported'; fault(op, 'unsupported'); return; }
    if (op.txCaptured) { fault(op, 'invalid'); return; }
    op.txCaptured = true; op.tx = new WeakRef(tx); op.transaction = 'pending';
    const previous = patchedTransactions.get(tx);
    if (previous) { fault(op, 'invalid'); return; }
    if (method(tx, 'objectStore') !== api.txObjectStore) { op.transaction = 'unsupported'; fault(op, 'unsupported'); return; }
    const owner = new WeakRef(tx);
    const installed = install(tx, [['objectStore', original => function (this: object, ...args: unknown[]) {
      const store = Reflect.apply(original, this, args);
      if (!op.released && owner.deref() === this && args[0] === 'entries') instrumentStore(op, store);
      return store;
    }]]);
    if (!installed) { op.transaction = 'unsupported'; fault(op, 'unsupported'); return; }
    patchedTransactions.set(tx, op);
    const complete = listen(op, tx, 'complete', transactionComplete(op));
    const abort = listen(op, tx, 'abort', transactionAbort(op));
    const error = listen(op, tx, 'error', transactionError(op));
    if (!complete || !abort || !error) { op.transaction = 'unsupported'; fault(op, 'unsupported'); release(op); }
  });
}

/** Page-window only; each database connection is installed at most once. */
export function registerGeometryNativeDatabase(db: object): void {
  guard(() => {
    if (scopes.has(db)) return;
    const scope: Scope = { state: 'unsupported', sequence: 0, slots: new Map() };
    scopes.set(db, scope);
    if (typeof document === 'undefined' || typeof WeakRef !== 'function' || !supported(db, api.db)) return;
    if (method(db, 'transaction') !== api.dbTransaction) return;
    const installed = install(db, [['transaction', original => function (this: object, ...args: unknown[]) {
      const op = calling;
      let tx: unknown;
      try { tx = Reflect.apply(original, this, args); }
      catch (error) {
        if (op && scopes.get(this) === op.scope) guard(() => { op.transaction = 'unsupported'; fault(op, 'unsupported'); });
        throw error;
      }
      if (op && scopes.get(this) === op.scope && args[0] === 'entries') instrumentTransaction(op, tx);
      return tx;
    }]]);
    scope.state = installed ? 'observed' : 'unsupported';
  });
}

export function beginGeometryNativeOperation(db: object | undefined, key: number, kind: 'get' | 'put'): GeometryNativeOperation {
  const token = Object.freeze({});
  try {
    const scope = db && scopes.get(db);
    if (!scope) { tokens.set(token, { state: 'unsupported' }); return token; }
    if (scope.state !== 'observed') { tokens.set(token, { state: scope.state }); return token; }
    if (!integer(key)) { tokens.set(token, { state: 'invalid' }); return token; }
    if (active.size >= maximumActive || metadataAttempts + 2 > maximumMetadataAttempts || scope.sequence === Number.MAX_SAFE_INTEGER) {
      const slot = scope.slots.get(key); if (slot && !slot.fault) slot.fault = 'limited';
      tokens.set(token, { state: 'limited' }); return token;
    }
    let slot = scope.slots.get(key);
    if (!slot) {
      if (scope.slots.size >= maximumSlots) scope.slots.delete(scope.slots.keys().next().value);
      slot = { epoch: {} }; scope.slots.set(key, slot);
    }
    const op: Operation = { scope, key, kind, epoch: slot.epoch, sequence: ++scope.sequence, state: 'observed',
      call: 'pending', request: 'not-observed', transaction: 'not-observed', transactionError: false,
      putCall: 'not-observed', txCaptured: false, requestCaptured: false, released: false, cleanup: [] };
    if (kind === 'get') slot.get = op; // The put row is assigned only at the real put invocation.
    tokens.set(token, op); active.add(op);
  } catch { tokens.set(token, { state: 'unsupported' }); }
  return token;
}

/** Only a synchronous invocation context; asynchronous put keeps its own tx/store Op. */
export function runGeometryNativeOperation<T>(token: GeometryNativeOperation | undefined, invoke: () => T): T {
  const previous = calling;
  let value: Operation | Unavailable | undefined;
  guard(() => { if (token) value = tokens.get(token); });
  calling = isOperation(value) && !value.released ? value : undefined;
  try { return invoke(); } finally { calling = previous; }
}

export function noteGeometryNativeReturn(token: GeometryNativeOperation | undefined, file: unknown, fulfilled: boolean): void {
  guard(() => {
    const value = token && tokens.get(token);
    if (!isOperation(value)) {
      if (fulfilled && objectLike(file)) files.set(file, value || { state: 'unsupported' });
      return;
    }
    value.call = fulfilled ? 'fulfilled' : 'rejected';
    if (value.kind === 'get' && fulfilled) {
      if (!value.requestCaptured) fault(value, 'unsupported');
      value.returned = point(file, value);
      if (objectLike(file)) files.set(file, value);
    }
    if (!value.txCaptured) fault(value, 'unsupported');
    if (!value.txCaptured || value.transaction === 'unsupported') release(value);
  });
}

export function noteGeometryNativeUnsupported(token: GeometryNativeOperation | undefined): void {
  guard(() => {
    const value = token && tokens.get(token);
    if (isOperation(value)) { fault(value, 'unsupported'); if (!value.txCaptured) release(value); }
  });
}

export function noteGeometryNativeFailure(token: GeometryNativeOperation | undefined, error: unknown): void {
  guard(() => {
    noteGeometryNativeReturn(token, undefined, false);
    const value = token && tokens.get(token);
    if (!isOperation(value)) {
      if (value) attachGeometryIndexedDbNativeDiagnostic(error, { nativeObservation: value.state, nativePutObservation: value.state });
      return;
    }
    if (value.kind === 'get') attachGeometryIndexedDbNativeDiagnostic(error, getFields(value));
    else attachGeometryIndexedDbNativeDiagnostic(error, {
      nativeObservation: value.state,
      nativePutObservation: integer(value.putSequence) && value.putCall !== 'not-observed' ? value.state : 'current-unavailable',
      nativePutRelativeToVerification: 'unavailable', ...putFields(value),
    });
  });
}

/** The outer helper calls this at the existing full-verification point only. */
export function captureGeometryNativeVerification(file: object): GeometryNativeVerification | undefined {
  try {
    const op = files.get(file);
    if (!isOperation(op)) return;
    const slot = op.scope.slots.get(op.key);
    if (!slot || slot.epoch !== op.epoch) return;
    const token = Object.freeze({});
    snapshots.set(token, { scope: op.scope, key: op.key, epoch: op.epoch, sequence: op.scope.sequence });
    return token;
  } catch { return; }
}

function relation(a?: Point, b?: Point): 'same-js-object' | 'different-js-object' | 'unavailable' {
  return a?.identity && b?.identity ? a.identity === b.identity ? 'same-js-object' : 'different-js-object' : 'unavailable';
}

function getFields(op: Operation): GeometryIndexedDbNativeDiagnostic {
  const out: any = {
    nativeObservation: op.state, nativeGetCall: op.call, nativeGetRequest: op.request,
    nativeGetTransaction: op.transaction, nativeGetTransactionError: op.transactionError ? 'observed' : 'not-observed',
    nativeGetRequestMetadata: op.result?.status || 'missing', nativeGetCompleteMetadata: op.complete?.status || 'missing',
    nativeGetReturnedMetadata: op.returned?.status || 'missing',
    nativeGetRequestCompleteObjectRelation: relation(op.result, op.complete),
    nativeGetRequestReturnedObjectRelation: relation(op.result, op.returned),
    nativeGetCompleteReturnedObjectRelation: relation(op.complete, op.returned),
  };
  for (const [name, value] of [['Request', op.result], ['Complete', op.complete], ['Returned', op.returned]] as const) {
    if (value?.size !== undefined) out[`nativeGet${name}Size`] = value.size;
    if (value?.modified !== undefined) out[`nativeGet${name}LastModified`] = value.modified;
  }
  return out;
}

function putFields(op: Operation): GeometryIndexedDbNativeDiagnostic {
  return {
    nativePutCall: op.putCall, nativePutRequest: op.request === 'call-threw' ? 'unsupported' : op.request,
    nativePutTransaction: op.transaction, nativePutTransactionError: op.transactionError ? 'observed' : 'not-observed',
    nativePutArgumentMetadata: op.argument?.status || 'missing',
    ...(op.argument?.size !== undefined ? { nativePutArgumentSize: op.argument.size } : {}),
    ...(op.argument?.modified !== undefined ? { nativePutArgumentLastModified: op.argument.modified } : {}),
  };
}

/** Export only declared scalar/enums. Private keys, tokens and native objects never escape. */
export function compareGeometryNativeVerification(prior: GeometryNativeVerification | undefined,
  file: object, sameRootLineage: boolean): GeometryIndexedDbNativeDiagnostic {
  try {
    const op = files.get(file);
    if (!isOperation(op)) return { nativeObservation: op?.state || 'current-unavailable', nativePutObservation: op?.state || 'current-unavailable' };
    const previous = prior && snapshots.get(prior);
    const out: GeometryIndexedDbNativeDiagnostic = { ...getFields(op), nativePutRelativeToVerification: 'unavailable' };
    const unavailable = (reason: GeometryIndexedDbNativeDiagnostic['nativePutObservation']) => ({ ...out, nativePutObservation: reason });
    if (!previous) return unavailable('prior-unavailable');
    if (!sameRootLineage) return unavailable('scope-changed');
    if (op.scope !== previous.scope) return unavailable('connection-changed');
    if (op.key !== previous.key) return unavailable('different-slot');
    const slot = op.scope.slots.get(op.key);
    if (!slot || slot.epoch !== previous.epoch || slot.epoch !== op.epoch) return unavailable('evicted');
    if (slot.fault) return unavailable(slot.fault);
    const put = slot.put;
    if (!put) return unavailable('current-unavailable');
    if (put.state !== 'observed') return unavailable(put.state);
    if (!integer(put.putSequence) || !integer(previous.sequence)) return unavailable('invalid');
    return { ...out, nativePutObservation: 'observed',
      nativePutRelativeToVerification: put.putSequence <= previous.sequence ? 'at-or-before-verification' : 'after-verification',
      ...putFields(put),
    };
  } catch { return { nativeObservation: 'invalid', nativePutObservation: 'invalid' }; }
}
