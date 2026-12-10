import {
  registerGeometryNativeDatabase, beginGeometryNativeOperation, runGeometryNativeOperation,
  noteGeometryNativeReturn, noteGeometryNativeFailure, noteGeometryNativeUnsupported,
  captureGeometryNativeVerification, compareGeometryNativeVerification,
  type GeometryNativeOperation, type GeometryNativeVerification,
} from './GeometryIndexedDbNativeObservation';
import type { GeometryIndexedDbNativeDiagnostic } from '../../diagnostics/GeometryIndexedDbNativeDiagnostic';

/**
 * Manual geometry diagnostics for the selected file-system-access IndexedDB adapter.
 * A connection/record key is only a logical slot, never File/Blob identity or durability.
 * No database request, body read or additional close is made here. The native
 * companion adds the separately selected, bounded File metadata observations.
 */
export interface GeometryIndexedDbDiagnostic extends Partial<GeometryIndexedDbNativeDiagnostic> {
  readonly logicalRecordRelation: 'same-live-connection-slot' | 'different-slot-key' | 'unavailable';
  readonly logicalRecordObservation: 'observed' | 'prior-unavailable' | 'current-unavailable' |
    'connection-changed' | 'scope-changed' | 'unsupported-shape' | 'invalid-shape';
  readonly adapterWriterObservation: 'observed' | 'prior-unavailable' | 'current-unavailable' |
    'connection-changed' | 'scope-changed' | 'different-slot-key' | 'unsupported-shape' |
    'invalid-shape' | 'evicted' | 'invalid' | 'limit';
  readonly adapterLastWriterStage?: WriterStage;
  /** Original Sink.size bookkeeping; not the bytes persisted by a transaction. */
  readonly adapterLastSinkSize?: number;
  readonly adapterWriteCallsAfterVerification?: number;
  readonly adapterWriteFulfilledAfterVerification?: number;
  readonly adapterCloseCallsAfterVerification?: number;
  readonly adapterCloseFulfilledAfterVerification?: number;
}

/** Opaque, registered at actual geometry verification; contains no public identifiers. */
export interface GeometryIndexedDbVerification { readonly geometryIndexedDbVerification?: never; }

type WriterStage = 'create-writable-invoked' | 'create-writable-returned' | 'create-writable-rejected' | 'write-invoked' | 'write-fulfilled' |
  'write-rejected' | 'close-invoked' | 'close-fulfilled' | 'close-rejected';
type Counts = { writes: number; written: number; closes: number; closed: number };
type CoverageFault = 'invalid' | 'limit' | 'unsupported-shape';
type Ledger = Counts & { epoch: object; stage?: WriterStage; size?: number; fault?: CoverageFault };
type Scope = { ledger: Map<number, Ledger> };
type Slot = { scope: Scope; key: number };
type Stamp = Slot | { reason: 'unsupported-shape' | 'invalid-shape' | 'connection-changed' };
type Snapshot = { stamp: Stamp; epoch?: object; counts?: Counts; fault?: CoverageFault; native?: GeometryNativeVerification };

// Values never retain their weak DB/File keys, raw handles, Sink or byte graphs.
const connections = new WeakMap<object, Scope>();
const files = new WeakMap<object, Stamp>();
const verifications = new WeakMap<object, Snapshot>();
const manifestName = /^g2_[0-9a-f]{64}_[0-9a-f]{32}\.manifest$/;
const maximumSlots = 64;
const safeCount = (n: unknown): n is number => Number.isSafeInteger(n) && (n as number) >= 0;
const objectLike = (v: unknown): v is object => v !== null && typeof v === 'object';

function own(value: object, name: PropertyKey): PropertyDescriptor | undefined {
  return Object.getOwnPropertyDescriptor(value, name);
}

function data(value: object, name: PropertyKey): unknown {
  const descriptor = own(value, name);
  return descriptor && 'value' in descriptor ? descriptor.value : undefined;
}

/** Find a method without invoking an accessor or changing an unknown object shape. */
function method(value: object, name: PropertyKey): Function | undefined {
  for (let current = value, depth = 0; current && depth < 8; current = Object.getPrototypeOf(current), depth++) {
    const descriptor = own(current, name);
    if (descriptor) return 'value' in descriptor && typeof descriptor.value === 'function'
      ? descriptor.value : undefined;
  }
}

function replaceable(value: object, names: PropertyKey[]): boolean {
  return names.every(name => {
    const descriptor = own(value, name);
    return !descriptor || !('value' in descriptor) || descriptor.configurable !== false || descriptor.writable !== false;
  });
}

/** The facade called a raw method on the raw receiver before this decorator. */
function forward(target: object, property: PropertyKey): any {
  const value = Reflect.get(target, property, target);
  let descriptor: PropertyDescriptor | undefined;
  try { descriptor = own(target, property); } catch { return value; }
  if (typeof value !== 'function' || (descriptor && 'value' in descriptor &&
    descriptor.configurable === false && descriptor.writable === false)) return value;
  return function (...args: unknown[]) { return Reflect.apply(value, target, args); };
}

function slotOf(handle: object, expected: Scope): Stamp {
  const db = own(handle, '_db'), id = own(handle, '_id');
  if (!db || !id) return { reason: 'unsupported-shape' };
  if (!('value' in db) || !('value' in id) || !objectLike(db.value) || !safeCount(id.value)) {
    return { reason: 'invalid-shape' };
  }
  if (connections.get(db.value) !== expected) return { reason: 'connection-changed' };
  return { scope: expected, key: id.value };
}

function ledgerFor(slot: Slot): Ledger {
  const entries = slot.scope.ledger;
  let value = entries.get(slot.key);
  if (!value) {
    if (entries.size >= maximumSlots) entries.delete(entries.keys().next().value);
    value = { epoch: {}, writes: 0, written: 0, closes: 0, closed: 0 };
    entries.set(slot.key, value);
  }
  return value;
}

function countsOf(value: Ledger): Counts {
  return { writes: value.writes, written: value.written, closes: value.closes, closed: value.closed };
}

function guarded(action: () => void): void {
  try { action(); } catch { /* Diagnostic bookkeeping cannot replace an I/O outcome. */ }
}

function unsupportedWriter(stamp: Stamp): void {
  guarded(() => { if ('scope' in stamp) ledgerFor(stamp).fault = 'unsupported-shape'; });
}

function nativeOperation(stamp: Stamp, target: object, field: '_db' | 'db', kind: 'get' | 'put'): GeometryNativeOperation | undefined {
  try {
    if (!('scope' in stamp)) return;
    const db = data(target, field);
    return beginGeometryNativeOperation(objectLike(db) && connections.get(db) === stamp.scope ? db : undefined, stamp.key, kind);
  } catch { return; }
}

function record(stamp: Stamp, sink: object | undefined, stage: WriterStage, counter?: keyof Counts,
  invokedEpoch?: object): object | undefined {
  let epoch: object | undefined;
  guarded(() => {
    if (!('scope' in stamp)) return;
    const value = ledgerFor(stamp);
    epoch = value.epoch;
    value.stage = stage;
    // Sink.size is an original plain own scalar. Never inspect Sink.file or its getters.
    const size = sink && own(sink, 'size');
    value.size = size && 'value' in size && safeCount(size.value) ? size.value : undefined;
    // An old in-flight completion must not bless a recreated entry's reset counters.
    if (invokedEpoch && invokedEpoch !== value.epoch) value.fault = 'invalid';
    if (counter && !value.fault) {
      if (!safeCount(value[counter])) value.fault = 'invalid';
      else if (value[counter] === Number.MAX_SAFE_INTEGER) value.fault = 'limit';
      else value[counter]++;
    }
  });
  return epoch;
}

/** Only native Promise outcomes are tapped. Unknown thenables are delegated untouched. */
function mapped(result: any, fulfilled: (value: any) => any, rejected?: (error: unknown) => void,
  unsupported?: () => void): any {
  try {
    return Promise.prototype.then.call(result, (value: any) => {
      // Every observation/mapping callback handles its own diagnostic failures.
      return fulfilled(value);
    }, (error: unknown) => { if (rejected) guarded(() => rejected(error)); throw error; });
  } catch { if (unsupported) guarded(unsupported); return result; }
}

function wrapSink(sink: unknown, stamp: Stamp): unknown {
  if (!objectLike(sink)) { unsupportedWriter(stamp); return sink; }
  record(stamp, sink, 'create-writable-returned');
  try {
    if (!replaceable(sink, ['write', 'close'])) { unsupportedWriter(stamp); return sink; }
    const write = method(sink, 'write'), close = method(sink, 'close');
    if (!write || !close) { unsupportedWriter(stamp); return sink; }
    // Do not manufacture abort/start/close, including on partial or unsupported sinks.
    return new Proxy(sink, { get(target, property) {
      const fn = property === 'write' ? write : property === 'close' ? close : undefined;
      if (!fn) return forward(target, property);
      return function (...args: unknown[]) {
        const writing = property === 'write';
        const epoch = record(stamp, target, writing ? 'write-invoked' : 'close-invoked', writing ? 'writes' : 'closes');
        const native = writing ? undefined : nativeOperation(stamp, target, 'db', 'put');
        let result: unknown;
        try { result = runGeometryNativeOperation(native, () => Reflect.apply(fn, target, args)); }
        catch (error) {
          noteGeometryNativeFailure(native, error);
          record(stamp, target, writing ? 'write-rejected' : 'close-rejected', undefined, epoch); throw error;
        }
        return mapped(result, value => {
          noteGeometryNativeReturn(native, undefined, true);
          record(stamp, target, writing ? 'write-fulfilled' : 'close-fulfilled', writing ? 'written' : 'closed', epoch);
          return value;
        }, error => {
          noteGeometryNativeFailure(native, error);
          record(stamp, target, writing ? 'write-rejected' : 'close-rejected', undefined, epoch);
        }, () => { noteGeometryNativeUnsupported(native); unsupportedWriter(stamp); });
      };
    } });
  } catch { unsupportedWriter(stamp); return sink; }
}

function wrapFile(handle: object, scope: Scope): object {
  try {
    if (!replaceable(handle, ['getFile', 'createWritable'])) {
      unsupportedWriter(slotOf(handle, scope)); return handle;
    }
    const getFile = method(handle, 'getFile'), createWritable = method(handle, 'createWritable');
    if (!getFile) { unsupportedWriter(slotOf(handle, scope)); return handle; }
    return new Proxy(handle, { get(target, property) {
      if (property === 'getFile') return function (...args: unknown[]) {
        let stamp: Stamp = { reason: 'unsupported-shape' };
        guarded(() => { stamp = slotOf(target, scope); });
        const native = nativeOperation(stamp, target, '_db', 'get');
        let result: unknown;
        try { result = runGeometryNativeOperation(native, () => Reflect.apply(getFile, target, args)); }
        catch (error) { noteGeometryNativeFailure(native, error); throw error; }
        return mapped(result, file => {
          noteGeometryNativeReturn(native, file, true);
          guarded(() => { if (objectLike(file)) files.set(file, stamp); }); return file;
        }, error => noteGeometryNativeFailure(native, error), () => noteGeometryNativeUnsupported(native));
      };
      if (property === 'createWritable' && createWritable) return function (...args: unknown[]) {
        let stamp: Stamp = { reason: 'unsupported-shape' };
        guarded(() => { stamp = slotOf(target, scope); });
        const epoch = record(stamp, undefined, 'create-writable-invoked');
        let result: unknown;
        try { result = Reflect.apply(createWritable, target, args); }
        catch (error) { record(stamp, undefined, 'create-writable-rejected', undefined, epoch); throw error; }
        return mapped(result, sink => {
          // The Sink is available only at this original fulfillment point.
          record(stamp, undefined, 'create-writable-returned', undefined, epoch);
          return wrapSink(sink, stamp);
        }, () => record(stamp, undefined, 'create-writable-rejected', undefined, epoch),
        () => unsupportedWriter(stamp));
      };
      if (property === 'createWritable' && !createWritable) guarded(() => unsupportedWriter(slotOf(target, scope)));
      return forward(target, property);
    } });
  } catch { return handle; }
}

function child(value: any, scope: Scope, inGeometry: boolean): any {
  try {
    if (!objectLike(value)) return value;
    const kind = data(value, 'kind'), name = data(value, 'name');
    if (typeof name !== 'string') return value;
    if (kind === 'directory') return wrapDirectory(value, scope, inGeometry || name === 'geometry-cache-v2');
    if (kind === 'file' && inGeometry && manifestName.test(name)) return wrapFile(value, scope);
  } catch { /* Unknown children retain their original behavior. */ }
  return value;
}

function wrapIterator(iterator: any, scope: Scope, inGeometry: boolean): any {
  try {
    if (!objectLike(iterator) || !replaceable(iterator, ['next', 'return', 'throw', Symbol.asyncIterator])) return iterator;
    const next = method(iterator, 'next'), end = method(iterator, 'return'), fail = method(iterator, 'throw');
    if (!next) return iterator;
    let proxy: object;
    proxy = new Proxy(iterator, { get(target, property) {
      let iterate: Function | undefined;
      try { if (property === Symbol.asyncIterator) iterate = method(target, property); }
      catch { return forward(target, property); }
      if (iterate) return function (...args: unknown[]) {
        const result = Reflect.apply(iterate, target, args);
        return result === target ? proxy : result;
      };
      const fn = property === 'next' ? next : property === 'return' ? end : property === 'throw' ? fail : undefined;
      if (!fn) return forward(target, property);
      return function (...args: unknown[]) {
        const result = Reflect.apply(fn, target, args);
        return mapped(result, item => {
          try {
            // Read only ordinary result/tuple fields; never call accessors on foreign shapes.
            if (!objectLike(item) || data(item, 'done') !== false) return item;
            const pair = data(item, 'value');
            if (!Array.isArray(pair) || pair.length !== 2 || typeof data(pair, '0') !== 'string') return item;
            const descriptors = Object.getOwnPropertyDescriptors(item);
            descriptors.value = { ...descriptors.value, value: [data(pair, '0'), child(data(pair, '1'), scope, inGeometry)] };
            return Object.create(Object.getPrototypeOf(item), descriptors);
          } catch { return item; }
        });
      };
    } });
    return proxy;
  } catch { return iterator; }
}

function wrapDirectory(directory: object, scope: Scope, inGeometry: boolean): object {
  try {
    if (!replaceable(directory, ['getDirectoryHandle', 'getFileHandle', 'entries'])) return directory;
    const getDirectory = method(directory, 'getDirectoryHandle'), getFile = method(directory, 'getFileHandle');
    const entries = method(directory, 'entries');
    return new Proxy(directory, { get(target, property) {
      const fn = property === 'getDirectoryHandle' ? getDirectory : property === 'getFileHandle' ? getFile : undefined;
      if (fn) return function (...args: unknown[]) {
        const result = Reflect.apply(fn, target, args);
        return mapped(result, value => child(value, scope, inGeometry));
      };
      if (property === 'entries' && entries) return function (...args: unknown[]) {
        return wrapIterator(Reflect.apply(entries, target, args), scope, inGeometry);
      };
      return forward(target, property);
    } });
  } catch { return directory; }
}

/** Decorate only the selected raw IndexedDB factory, without touching selection/order/DB. */
export function observeGeometryIndexedDbFactory<T extends (...args: any[]) => any>(factory: T): T {
  return function (this: unknown, ...args: unknown[]) {
    const result = Reflect.apply(factory, this, args);
    return mapped(result, root => {
      try {
        if (!objectLike(root) || data(root, 'kind') !== 'directory' || typeof data(root, 'name') !== 'string') return root;
        const db = data(root, '_db'), id = data(root, '_id');
        if (!objectLike(db) || !safeCount(id)) return root;
        let scope = connections.get(db);
        if (!scope) { scope = { ledger: new Map() }; connections.set(db, scope); }
        registerGeometryNativeDatabase(db);
        return wrapDirectory(root, scope, data(root, 'name') === 'geometry-cache-v2');
      } catch { return root; }
    });
  } as T;
}

/** Called only after the existing full manifest verification, never retrospectively at failure. */
export function captureGeometryIndexedDbVerification(file: object): GeometryIndexedDbVerification | undefined {
  try {
    const stamp = files.get(file);
    if (!stamp) return;
    const token = Object.freeze({});
    let snapshot: Snapshot = { stamp };
    if ('scope' in stamp) {
      const value = ledgerFor(stamp);
      snapshot = { stamp, epoch: value.epoch, counts: countsOf(value), fault: value.fault,
        native: captureGeometryNativeVerification(file) };
    }
    verifications.set(token, snapshot);
    return token;
  } catch { return; }
}

/** Logical slot comparison and bounded writer coverage are deliberately independent. */
export function compareGeometryIndexedDbVerification(prior: GeometryIndexedDbVerification | undefined,
  currentFile: object, sameRootLineage: boolean): GeometryIndexedDbDiagnostic {
  const previous = prior && verifications.get(prior);
  const native = compareGeometryNativeVerification(previous?.native, currentFile, sameRootLineage);
  const unavailable = (reason: Exclude<GeometryIndexedDbDiagnostic['logicalRecordObservation'], 'observed'>): GeometryIndexedDbDiagnostic => ({
    ...native, logicalRecordRelation: 'unavailable', logicalRecordObservation: reason, adapterWriterObservation: reason,
  });
  try {
    const current = files.get(currentFile);
    if (!current) return unavailable('current-unavailable');
    if (!('scope' in current)) return unavailable(current.reason);
    if (!previous) return unavailable('prior-unavailable');
    if (!('scope' in previous.stamp)) return unavailable(previous.stamp.reason);
    if (!sameRootLineage) return unavailable('scope-changed');
    if (current.scope !== previous.stamp.scope) return unavailable('connection-changed');
    if (current.key !== previous.stamp.key) return {
      ...native, logicalRecordRelation: 'different-slot-key', logicalRecordObservation: 'observed', adapterWriterObservation: 'different-slot-key',
    };
    const logical = { ...native, logicalRecordRelation: 'same-live-connection-slot' as const, logicalRecordObservation: 'observed' as const };
    const value = current.scope.ledger.get(current.key);
    if (!value || value.epoch !== previous.epoch) return { ...logical, adapterWriterObservation: 'evicted' };
    if (previous.fault || value.fault) return { ...logical, adapterWriterObservation: previous.fault || value.fault };
    const baseline = previous.counts, now = countsOf(value);
    if (!baseline || Object.keys(now).some(key => !safeCount(now[key]) || !safeCount(baseline[key]) || now[key] < baseline[key])) {
      return { ...logical, adapterWriterObservation: 'invalid' };
    }
    return { ...logical, adapterWriterObservation: 'observed',
      ...(value.stage ? { adapterLastWriterStage: value.stage } : {}),
      ...(value.size !== undefined ? { adapterLastSinkSize: value.size } : {}),
      adapterWriteCallsAfterVerification: now.writes - baseline.writes,
      adapterWriteFulfilledAfterVerification: now.written - baseline.written,
      adapterCloseCallsAfterVerification: now.closes - baseline.closes,
      adapterCloseFulfilledAfterVerification: now.closed - baseline.closed,
    };
  } catch { return unavailable('invalid-shape'); }
}
