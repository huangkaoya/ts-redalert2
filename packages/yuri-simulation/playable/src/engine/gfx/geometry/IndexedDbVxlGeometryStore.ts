import {
  geometryCacheIdentityJson, geometryCacheSha256, validateVxlGeometryCacheIdentity,
  type VxlGeometryCacheIdentity,
} from './VxlGeometryCacheIdentity';
import { validateSerializedVxlGeometry } from './VxlGeometryCacheFormat';
import {
  geometryCacheBodyError, noteGeometryCacheBodyDiagnostic,
} from '../../../diagnostics/GeometryCacheBodyDiagnostic';

export const INDEXED_DB_VXL_GEOMETRY_DATABASE = 'ra2web-vxl-geometry-arraybuffer-v1';

/** Corrupt derived cache bytes are distinguishable from storage/permission failures. */
export class IndexedDbVxlGeometryIntegrityError extends Error {
  override name = 'IndexedDbVxlGeometryIntegrityError';
}

export interface IndexedDbVxlGeometrySection {
  readonly index: number;
  readonly name: string;
  readonly bytes: number;
  readonly sha256: string;
  /** Reads and verifies just this immutable section, after the caller budgets it. */
  read(signal?: AbortSignal): Promise<ArrayBuffer>;
}

export interface IndexedDbVxlGeometrySet {
  readonly identity: VxlGeometryCacheIdentity;
  readonly generation: string;
  readonly totalBytes: number;
  readonly sections: readonly IndexedDbVxlGeometrySection[];
}

export interface IndexedDbVxlGeometryStoreOptions {
  readonly indexedDB?: IDBFactory;
  readonly databaseName?: string;
  readonly randomUUID?: () => string;
}

interface ManifestSection {
  readonly index: number;
  readonly name: string;
  readonly bytes: number;
  readonly sha256: string;
}
interface Manifest {
  readonly schema: 1;
  readonly identity: VxlGeometryCacheIdentity;
  readonly generation: string;
  readonly sections: readonly ManifestSection[];
}
interface Selection {
  readonly schema: 1;
  readonly identityKey: string;
  readonly generation: string;
  readonly manifestBytes: number;
  readonly manifestSha256: string;
  readonly sectionCount: number;
  readonly totalBytes: number;
}

const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', { fatal: true });
const stores = ['models', 'manifests', 'sections'];
const digest = /^[a-f0-9]{64}$/;
const generationPattern = /^[A-Za-z0-9-]{1,128}$/;
const manifestKey = (key: string, generation: string): string => `manifest:${key}:${generation}`;
const sectionKey = (key: string, generation: string, index: number): string => `section:${key}:${generation}:${index}`;
const manifestLimit = (identity: VxlGeometryCacheIdentity): number => 4096 + identity.sections.length * 1024;
const cancelled = (signal?: AbortSignal): void => {
  if (signal?.aborted) throw signal.reason ?? new DOMException('VXL cache operation canceled', 'AbortError');
};
function invalid(message: string, cause?: unknown): never {
  throw new IndexedDbVxlGeometryIntegrityError(message, cause === undefined ? undefined : { cause });
}
function exactKeys(value: unknown, keys: readonly string[], label: string): asserts value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).length !== keys.length ||
    keys.some(key => !Object.prototype.hasOwnProperty.call(value, key))) invalid(`Invalid ArrayBuffer geometry ${label}`);
}
function identityFor(value: VxlGeometryCacheIdentity): VxlGeometryCacheIdentity {
  // A caller's invalid identity is an API error, not evidence of a corrupt cache.
  return validateVxlGeometryCacheIdentity(value);
}
function validateSelection(value: unknown, identity: VxlGeometryCacheIdentity): Selection {
  exactKeys(value, ['schema', 'identityKey', 'generation', 'manifestBytes', 'manifestSha256', 'sectionCount', 'totalBytes'], 'selection');
  if (value.schema !== 1 || value.identityKey !== identity.key || typeof value.generation !== 'string' ||
    !generationPattern.test(value.generation) || !Number.isSafeInteger(value.manifestBytes) ||
    (value.manifestBytes as number) < 1 || (value.manifestBytes as number) > manifestLimit(identity) ||
    typeof value.manifestSha256 !== 'string' || !digest.test(value.manifestSha256) ||
    value.sectionCount !== identity.sections.length || !Number.isSafeInteger(value.totalBytes) || (value.totalBytes as number) < 2)
    invalid('ArrayBuffer geometry selection differs from its source identity or extent');
  return value as unknown as Selection;
}
function noteBodyFailure(error: unknown, memberKind: 'manifest' | 'section', bytes: unknown, expectedBytes: number,
  integrityFailure: 'type' | 'length' | 'sha256' | 'format'): void {
  noteGeometryCacheBodyDiagnostic(error, {memberKind,
    status: bytes instanceof ArrayBuffer ? bytes.byteLength ? 'read' : 'empty' : 'unavailable',
    ...(bytes instanceof ArrayBuffer ? {actualBytes: bytes.byteLength} : {}),
    expectedBytes, integrityFailure,
  });
}
function noteBodyReadError(error: unknown, memberKind: 'manifest' | 'section', expectedBytes: number): void {
  noteGeometryCacheBodyDiagnostic(error, {memberKind, expectedBytes, ...geometryCacheBodyError(error)});
}
function validateBody(bytes: unknown, expectedBytes: number, sha256: string, memberKind: 'manifest' | 'section',
  message: string): asserts bytes is ArrayBuffer {
  const failure = !(bytes instanceof ArrayBuffer) ? 'type' : bytes.byteLength !== expectedBytes ? 'length' :
    geometryCacheSha256(bytes) !== sha256 ? 'sha256' : undefined;
  if (!failure) return;
  const error = new IndexedDbVxlGeometryIntegrityError(message);
  noteBodyFailure(error, memberKind, bytes, expectedBytes, failure);
  throw error;
}
function decodeManifest(bytes: unknown, selection: Selection, identity: VxlGeometryCacheIdentity): Manifest {
  validateBody(bytes, selection.manifestBytes, selection.manifestSha256, 'manifest',
    'ArrayBuffer geometry manifest length or SHA-256 differs from its selection');
  try { return decodeManifestBytes(bytes, selection, identity); }
  catch (error) { noteBodyFailure(error, 'manifest', bytes, selection.manifestBytes, 'format'); throw error; }
}
function decodeManifestBytes(bytes: ArrayBuffer, selection: Selection, identity: VxlGeometryCacheIdentity): Manifest {
  let parsed: unknown;
  try { parsed = JSON.parse(decoder.decode(bytes)); }
  catch (cause) { invalid('ArrayBuffer geometry manifest is not valid UTF-8 JSON', cause); }
  exactKeys(parsed, ['schema', 'identity', 'generation', 'sections'], 'manifest');
  exactKeys(parsed.identity, ['schema', 'key', 'sourceSha256', 'sourceBytes', 'vxlFileName', 'modIdentity',
    'modelQuality', 'builderVersion', 'codecVersion', 'sections'], 'manifest identity');
  if (!Array.isArray(parsed.identity.sections)) invalid('ArrayBuffer geometry identity sections are invalid');
  for (const section of parsed.identity.sections) exactKeys(section, ['index', 'name'], 'identity section');
  let storedIdentity: VxlGeometryCacheIdentity;
  try { storedIdentity = validateVxlGeometryCacheIdentity(parsed.identity as unknown as VxlGeometryCacheIdentity); }
  catch (cause) { invalid('ArrayBuffer geometry manifest has an invalid source identity', cause); }
  if (parsed.schema !== 1 || parsed.generation !== selection.generation || storedIdentity.key !== identity.key ||
    geometryCacheIdentityJson(storedIdentity) !== geometryCacheIdentityJson(identity) ||
    !Array.isArray(parsed.sections) || parsed.sections.length !== identity.sections.length)
    invalid('ArrayBuffer geometry manifest differs from the requested complete model');
  let totalBytes = 0;
  const sections = parsed.sections.map((value: unknown, index: number): ManifestSection => {
    exactKeys(value, ['index', 'name', 'bytes', 'sha256'], 'manifest section');
    if (value.index !== index || value.name !== identity.sections[index].name || !Number.isSafeInteger(value.bytes) ||
      (value.bytes as number) < 2 || typeof value.sha256 !== 'string' || !digest.test(value.sha256))
      invalid('ArrayBuffer geometry manifest section identity or extent is invalid');
    totalBytes += value.bytes as number;
    if (!Number.isSafeInteger(totalBytes)) invalid('ArrayBuffer geometry total extent is invalid');
    return Object.freeze({index, name: identity.sections[index].name, bytes: value.bytes as number, sha256: value.sha256});
  });
  if (totalBytes !== selection.totalBytes) invalid('ArrayBuffer geometry total extent differs from its selection');
  return Object.freeze({schema: 1, identity: storedIdentity, generation: selection.generation, sections: Object.freeze(sections)});
}
function validateSection(bytes: unknown, metadata: ManifestSection): asserts bytes is ArrayBuffer {
  validateBody(bytes, metadata.bytes, metadata.sha256, 'section',
    'ArrayBuffer geometry section length or SHA-256 differs from its manifest');
  try { validateSerializedVxlGeometry(bytes); }
  catch (cause) {
    const error = new IndexedDbVxlGeometryIntegrityError('ArrayBuffer geometry section format is invalid', { cause });
    noteBodyFailure(error, 'section', bytes, metadata.bytes, 'format');
    throw error;
  }
}
function randomGeneration(): string {
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, value => value.toString(16).padStart(2, '0')).join('');
}

/**
 * Independent derived-cache database. Persisted values are plain metadata and
 * exact ArrayBuffers, never File/Blob objects or filesystem adapter handles.
 * Construction does no I/O. A selection and every member publish in one IDB
 * transaction; immutable generation keys let readers finish after replacement.
 * No legacy record or earlier generation is modified or deleted here.
 */
export class IndexedDbVxlGeometryStore {
  private readonly factory: IDBFactory | undefined;
  private readonly databaseName: string;
  private readonly randomUUID: () => string;
  private opening?: Promise<IDBDatabase>;
  private connection?: IDBDatabase;
  private closed = false;

  constructor(options: IndexedDbVxlGeometryStoreOptions = {}) {
    this.factory = options.indexedDB ?? globalThis.indexedDB;
    this.databaseName = options.databaseName ?? INDEXED_DB_VXL_GEOMETRY_DATABASE;
    this.randomUUID = options.randomUUID ?? randomGeneration;
  }

  close(): void {
    this.closed = true;
    this.connection?.close();
    this.connection = undefined;
  }

  private open(): Promise<IDBDatabase> {
    if (this.closed) return Promise.reject(new DOMException('Geometry cache is closed', 'InvalidStateError'));
    if (this.opening) return this.opening;
    const opening = new Promise<IDBDatabase>((resolve, reject) => {
      if (!this.factory) { reject(new DOMException('IndexedDB is unavailable', 'NotSupportedError')); return; }
      let request: IDBOpenDBRequest, settled = false;
      try { request = this.factory.open(this.databaseName, 1); }
      catch (error) { reject(error); return; }
      request.onupgradeneeded = () => {
        const db = request.result;
        for (const name of stores) if (!db.objectStoreNames.contains(name)) db.createObjectStore(name);
      };
      request.onerror = () => { settled = true; reject(request.error ?? new Error('Geometry cache database could not open')); };
      request.onblocked = () => { settled = true; reject(new DOMException('Geometry cache database upgrade is blocked', 'InvalidStateError')); };
      request.onsuccess = () => {
        const db = request.result;
        if (settled || this.closed) { db.close(); if (!settled) reject(new DOMException('Geometry cache is closed', 'InvalidStateError')); return; }
        settled = true; this.connection = db;
        db.onversionchange = () => { db.close(); if (this.connection === db) { this.connection = undefined; this.opening = undefined; } };
        resolve(db);
      };
    });
    this.opening = opening;
    void opening.catch(() => { if (this.opening === opening) this.opening = undefined; });
    return opening;
  }

  private async transaction<T>(names: string[], mode: IDBTransactionMode,
    action: (tx: IDBTransaction, set: (value: T) => void, fail: (error: unknown) => void) => void,
    signal?: AbortSignal): Promise<T> {
    cancelled(signal);
    const db = await this.open(); cancelled(signal);
    return new Promise<T>((resolve, reject) => {
      let tx: IDBTransaction, result: T, failure: unknown, failed = false;
      const fail = (error: unknown): void => { if (!failed) { failed = true; failure = error; } try { tx?.abort(); } catch {} };
      const abort = (): void => fail(signal?.reason ?? new DOMException('VXL cache operation canceled', 'AbortError'));
      const finish = (success: boolean): void => {
        signal?.removeEventListener('abort', abort);
        if (success && !failed) resolve(result);
        else reject(failed ? failure : tx.error ?? new Error('Geometry cache transaction aborted'));
      };
      try {
        try { tx = db.transaction(names, mode, {durability: 'strict'}); }
        catch (error) { if (!(error instanceof TypeError)) throw error; tx = db.transaction(names, mode); }
        tx.oncomplete = () => finish(true);
        tx.onabort = () => finish(false);
        tx.onerror = () => { if (!failed && tx.error) { failed = true; failure = tx.error; } };
        signal?.addEventListener('abort', abort, {once: true});
        cancelled(signal);
        action(tx, value => { result = value; }, fail);
      } catch (error) { signal?.removeEventListener('abort', abort); fail(error); reject(error); }
    });
  }

  async readSet(requestedIdentity: VxlGeometryCacheIdentity, signal?: AbortSignal): Promise<IndexedDbVxlGeometrySet | undefined> {
    cancelled(signal); const identity = identityFor(requestedIdentity);
    const snapshot = await this.transaction<{selection: Selection; manifest: unknown} | undefined>(['models', 'manifests'], 'readonly', (tx, set, fail) => {
      const request = tx.objectStore('models').get(identity.key);
      request.onsuccess = () => {
        try {
          if (request.result === undefined) { set(undefined); return; }
          const selection = validateSelection(request.result, identity);
          const manifest = tx.objectStore('manifests').get(manifestKey(identity.key, selection.generation));
          manifest.onsuccess = () => set({selection, manifest: manifest.result});
          manifest.onerror = () => noteBodyReadError(manifest.error, 'manifest', selection.manifestBytes);
        } catch (error) { fail(error); }
      };
    }, signal);
    cancelled(signal); if (!snapshot) return undefined;
    return this.setFromSnapshot(identity, snapshot.selection, snapshot.manifest, signal);
  }

  private setFromSnapshot(identity: VxlGeometryCacheIdentity, selection: Selection, bytes: unknown,
    signal?: AbortSignal): IndexedDbVxlGeometrySet {
    const manifest = decodeManifest(bytes, selection, identity);
    const sections = manifest.sections.map(metadata => Object.freeze({...metadata,
      read: async (readSignal: AbortSignal | undefined = signal): Promise<ArrayBuffer> => {
        const bytes = await this.transaction<unknown>(['sections'], 'readonly', (tx, set) => {
          const request = tx.objectStore('sections').get(sectionKey(identity.key, manifest.generation, metadata.index));
          request.onsuccess = () => set(request.result);
          request.onerror = () => noteBodyReadError(request.error, 'section', metadata.bytes);
        }, readSignal);
        cancelled(readSignal); validateSection(bytes, metadata); return bytes;
      },
    }));
    return Object.freeze({identity, generation: manifest.generation, totalBytes: selection.totalBytes, sections: Object.freeze(sections)});
  }

  async publishSet(requestedIdentity: VxlGeometryCacheIdentity, buffers: readonly ArrayBuffer[],
    signal?: AbortSignal): Promise<IndexedDbVxlGeometrySet> {
    cancelled(signal); const identity = identityFor(requestedIdentity);
    if (!Array.isArray(buffers) || buffers.length !== identity.sections.length)
      invalid('ArrayBuffer geometry publication requires every source section in order');
    for (const buffer of buffers) {
      if (!(buffer instanceof ArrayBuffer)) invalid('ArrayBuffer geometry publication requires unshared section buffers');
      validateSerializedVxlGeometry(buffer);
    }
    try {
      const existing = await this.readSet(identity, signal);
      if (existing) {
        for (const section of existing.sections) { cancelled(signal); await section.read(signal); }
        cancelled(signal); return existing;
      }
    } catch (error) {
      cancelled(signal);
      // Only derived-byte integrity failures permit a new generation. Storage,
      // permissions and transaction failures retain their original error.
      if (!(error instanceof IndexedDbVxlGeometryIntegrityError)) throw error;
    }
    const generation = this.randomUUID();
    if (typeof generation !== 'string' || !generationPattern.test(generation)) throw new Error('Invalid geometry cache generation');
    const selection = await this.transaction<Selection>(stores, 'readwrite', (tx, set) => {
      let totalBytes = 0;
      const sections = buffers.map((buffer, index): ManifestSection => {
        // Snapshot one caller-owned section at a time. add() clones immediately;
        // no full-model concatenation or cache-wide getAll is performed.
        const bytes = buffer.slice(0); validateSerializedVxlGeometry(bytes);
        totalBytes += bytes.byteLength;
        if (!Number.isSafeInteger(totalBytes)) invalid('ArrayBuffer geometry total extent is invalid');
        const metadata = {index, name: identity.sections[index].name, bytes: bytes.byteLength, sha256: geometryCacheSha256(bytes)};
        tx.objectStore('sections').add(bytes, sectionKey(identity.key, generation, index));
        return metadata;
      });
      const manifest: Manifest = {schema: 1, identity, generation, sections};
      const manifestBytes = encoder.encode(JSON.stringify(manifest));
      if (manifestBytes.byteLength > manifestLimit(identity)) invalid('ArrayBuffer geometry manifest exceeds its source-derived bound');
      const selection: Selection = {schema: 1, identityKey: identity.key, generation,
        manifestBytes: manifestBytes.byteLength, manifestSha256: geometryCacheSha256(manifestBytes),
        sectionCount: sections.length, totalBytes};
      tx.objectStore('manifests').add(manifestBytes.buffer, manifestKey(identity.key, generation));
      tx.objectStore('models').put(selection, identity.key);
      set(selection);
    }, signal);
    // Verify this transaction's immutable generation, never another publisher's
    // shared selection. A concurrent later publication cannot mix our members.
    const storedManifest = await this.transaction<unknown>(['manifests'], 'readonly', (tx, set) => {
      const request = tx.objectStore('manifests').get(manifestKey(identity.key, generation));
      request.onsuccess = () => set(request.result);
      request.onerror = () => noteBodyReadError(request.error, 'manifest', selection.manifestBytes);
    }, signal);
    const stored = this.setFromSnapshot(identity, selection, storedManifest, signal);
    for (const section of stored.sections) { cancelled(signal); await section.read(signal); }
    cancelled(signal); return stored;
  }
}
