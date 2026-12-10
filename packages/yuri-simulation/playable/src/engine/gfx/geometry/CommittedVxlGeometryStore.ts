import { StorageCleanupError } from '../../../data/vfs/StorageOperationError';
import {
  getStorageRuntimeDiagnostic, type StorageAdapter, type StorageWriterStrategy,
} from '../../../data/vfs/StorageRuntimeDiagnostic';
import type { VirtualFile } from '../../../data/vfs/VirtualFile';
import {
  captureGeometryFileReadWitness, compareGeometryFileReadWitness,
  type GeometryEntryComparison, type GeometryFileReadWitness,
} from '../../../data/vfs/GeometryFileReadObservation';
import { attachCommittedGeometryLocalDiagnostic, type CommittedGeometryLocalDiagnostic } from '../../../diagnostics/CommittedGeometryLocalDiagnostic';
import { geometryCacheBodyError, noteGeometryCacheBodyDiagnostic, probeGeometryCacheBody } from '../../../diagnostics/GeometryCacheBodyDiagnostic';
import { validateSerializedVxlGeometry } from './VxlGeometryCacheFormat';
import {
  geometryCacheIdentityJson, geometryCacheSha256, validateVxlGeometryCacheIdentity,
  type VxlGeometryCacheIdentity,
} from './VxlGeometryCacheIdentity';

export const GEOMETRY_CACHE_NAMESPACE = 'geometry-cache-v2';
export const GEOMETRY_CACHE_GLOBAL_LOCK = 'ra2web.geometry-cache-v2';
export const GEOMETRY_REPAIR_NAMESPACE = 'repair-v1';
const repairSelectionLimit = 64;

export interface CommittedVxlGeometryRepairTarget {
  readonly identityKey: string;
  readonly generation: string;
  readonly readyName: string;
  readonly selectionToken: string;
}

interface ReadTarget extends CommittedVxlGeometryRepairTarget {
  readonly directory: CommittedVxlGeometryDirectory;
  readonly revision: number;
  readonly originalGeneration: string;
}
const repairFailures = new WeakMap<object, { root: object; target: CommittedVxlGeometryRepairTarget }>();
const repairTargetRoots = new WeakMap<object, object>();
const setTargets = new WeakMap<CommittedVxlGeometrySet, CommittedVxlGeometryRepairTarget>();

interface MemberObservation {
  attempts: number; completions: number; deletes: number;
  operation?: CommittedGeometryLocalDiagnostic['lastOwnedOperation'];
  verified?: { size: number; modified: number; attempts: number; completions: number; deletes: number;
    entryWitness?: GeometryFileReadWitness };
}
const localObservations = new WeakMap<object, Map<string, Map<string, MemberObservation>>>();
type RepairStage = NonNullable<CommittedGeometryLocalDiagnostic['repairStage']>;
interface RepairMilestone { readonly repairStage: RepairStage; readonly repairRevision?: number; }
const repairMilestones = new WeakMap<object, Map<string, Readonly<RepairMilestone>>>();
const repairStages: ReadonlySet<RepairStage> = new Set(['replacement-ready-verified', 'selection-publication-started',
  'selection-created-verified', 'selection-readback-verified', 'selection-publication-unknown',
  'preparation-complete', 'preparation-failed-after-selection']);

/** Actual page-local calls only. No stage is reconstructed from an on-disk revision. */
export function noteCommittedVxlGeometryRepairStage(root: CommittedVxlGeometryDirectory, identityKey: string,
  generation: string, stage: RepairStage, revision?: number): void {
  try {
    const key = verificationKey(identityKey, generation);
    if (!key || !repairStages.has(stage) || (revision !== undefined &&
      (!Number.isSafeInteger(revision) || revision < 1 || revision > repairSelectionLimit))) return;
    let entries = repairMilestones.get(root);
    if (!entries) { entries = new Map(); repairMilestones.set(root, entries); }
    const previousRevision = entries.get(key)?.repairRevision;
    const actualRevision = revision ?? previousRevision;
    entries.delete(key);
    entries.set(key, Object.freeze({ repairStage: stage,
      ...(actualRevision === undefined ? {} : { repairRevision: actualRevision }) }));
    if (entries.size > 16) entries.delete(entries.keys().next().value!);
  } catch { /* Milestone knowledge cannot change preparation or publication. */ }
}

function repairMilestone(root: object, identityKey: string, generation?: string): Readonly<RepairMilestone> | undefined {
  try {
    const key = verificationKey(identityKey, generation);
    return key ? repairMilestones.get(root)?.get(key) : undefined;
  } catch { return; }
}
function memberKey(kind: 'ready' | 'manifest' | 'section', index?: number): string { return kind === 'section' ? `section:${index}` : kind; }
function memberObservation(root: object, key: string, generation: string, member: string, create: boolean): MemberObservation | undefined {
  let generations = localObservations.get(root);
  if (!generations && create) { generations = new Map(); localObservations.set(root, generations); }
  const id = `${key}:${generation}`;
  let members = generations?.get(id);
  if (!members && create) {
    members = new Map(); generations!.set(id, members);
    if (generations!.size > 16) generations!.delete(generations!.keys().next().value!);
  }
  let value = members?.get(member);
  if (!value && create) {
    value = { attempts: 0, completions: 0, deletes: 0 }; members!.set(member, value);
    if (members!.size > 16) members!.delete(members!.keys().next().value!);
  }
  return value;
}
function ownMutation(root: object, key: string, generation: string, member: string,
  operation: NonNullable<CommittedGeometryLocalDiagnostic['lastOwnedOperation']>, completed = false): void {
  try {
    const value = memberObservation(root, key, generation, member, true)!;
    value.operation = operation;
    if (operation === 'cleanup-delete') value.deletes = Math.min(Number.MAX_SAFE_INTEGER, value.deletes + 1);
    else if (completed) value.completions = Math.min(Number.MAX_SAFE_INTEGER, value.completions + 1);
    else value.attempts = Math.min(Number.MAX_SAFE_INTEGER, value.attempts + 1);
  } catch { /* Page-local observations cannot affect storage operations. */ }
}
function verifiedSnapshot(root: object, key: string, generation: string, member: string, file: File): void {
  try {
    const size = file.size, modified = file.lastModified;
    if (!Number.isSafeInteger(size) || size < 0 || !Number.isSafeInteger(modified) || modified < 0) return;
    const value = memberObservation(root, key, generation, member, true)!;
    value.verified = { size, modified, attempts: value.attempts,
      completions: value.completions, deletes: value.deletes,
      ...(member === 'manifest' ? { entryWitness: captureGeometryFileReadWitness(file) } : {}) };
  } catch { /* No File or byte payload is retained. */ }
}
function localFailure<T>(error: T, root: object, key: string, generation: string | undefined,
  phase: CommittedGeometryLocalDiagnostic['phase'], kind?: CommittedGeometryLocalDiagnostic['memberKind'],
  index?: number, file?: File, revision?: number, entryComparison?: GeometryEntryComparison): T {
  try {
    const value = generation && kind && kind !== 'selection'
      ? memberObservation(root, key, generation, memberKey(kind, index), false) : undefined;
    const prior = value?.verified;
    return attachCommittedGeometryLocalDiagnostic(error, { schemaVersion: 1, scope: 'geometry-owned-page-local', phase,
      entryRelation: 'unavailable', priorSnapshot: prior ? 'recorded-here' : 'unavailable',
      ...(generation ? { generation } : {}), ...(kind ? { memberKind: kind } : {}),
      ...(index === undefined ? {} : { sectionIndex: index }), ...(revision === undefined ? {} : { revision }),
      ...(file ? { currentFileSize: file.size, currentFileLastModified: file.lastModified } : {}),
      ...entryComparison, ...repairMilestone(root, key, generation),
      ...(value?.operation ? { lastOwnedOperation: value.operation } : {}),
      ...(prior ? { priorFileSize: prior.size, priorFileLastModified: prior.modified,
        ownedWriteAttemptsAfterVerification: value!.attempts - prior.attempts,
        ownedWriteCompletionsAfterVerification: value!.completions - prior.completions,
        ownedDeleteAttemptsAfterVerification: value!.deletes - prior.deletes } : {}),
    });
  } catch { return error; }
}

/** Attach metadata from the same File the consumer already read; performs no storage access. */
export function noteCommittedVxlGeometrySectionReadFailure<T>(error: T, root: object, key: string,
  generation: string, index: number, file: File): T {
  return localFailure(error, root, key, generation, 'read', 'section', index, file);
}

function rememberRepairFailure(error: unknown, root: object, target: CommittedVxlGeometryRepairTarget): void {
  if (error instanceof GeometryCacheIntegrityError && !repairFailures.has(error)) {
    const safe = Object.freeze({ identityKey: target.identityKey, generation: target.generation,
      readyName: target.readyName, selectionToken: target.selectionToken });
    repairTargetRoots.set(safe, root);
    repairFailures.set(error, { root, target: safe });
  }
}

export type GeometryCacheCommitStage = 'read-marker' | 'read-manifest' | 'read-section' |
  'validate-input' | 'write-section' | 'verify-section' | 'write-manifest' | 'verify-manifest' |
  'publish-started' | 'published' | 'publication-unknown';

export interface CommittedVxlGeometryDiagnostic {
  readonly cacheFormat: 'committed-v2';
  readonly cacheGeneration?: string;
  readonly cacheCommitStage: GeometryCacheCommitStage;
  readonly storedBytes?: number;
  readonly cacheExpectedBytes?: number;
  readonly cacheMemberKind?: 'ready' | 'manifest' | 'section';
  readonly cacheSectionIndex?: number;
  readonly cachePriorVerification?: 'created-ready-verified-here' | 'reused-bytes-verified-here' |
    'publish-started-unconfirmed-here' | 'unavailable';
  readonly cachePriorAdapter?: StorageAdapter;
  readonly cachePriorWriterStrategy?: StorageWriterStrategy;
}

const failures = new WeakMap<object, Readonly<CommittedVxlGeometryDiagnostic>>();
type PriorVerification = Pick<CommittedVxlGeometryDiagnostic,
  'cachePriorVerification' | 'cachePriorAdapter' | 'cachePriorWriterStrategy'>;
const verifications = new WeakMap<object, Map<string, Readonly<PriorVerification>>>();
const verificationLimit = 16;

function verificationKey(identityKey: string, generation?: string): string | undefined {
  if (!/^[0-9a-f]{64}$/.test(identityKey) || !generation || !/^[0-9a-f]{32}$/.test(generation)) return undefined;
  return `${identityKey}:${generation}`;
}

/** Page-local scalar knowledge only; a different root wrapper/page cannot inherit it. */
export function getCommittedVxlGeometryPriorVerification(
  rootDirectory: CommittedVxlGeometryDirectory, identityKey: string, generation?: string,
): Readonly<PriorVerification> {
  try {
    const key = verificationKey(identityKey, generation);
    if (key) {
      const value = verifications.get(rootDirectory)?.get(key);
      if (value) return value;
    }
  } catch { /* Diagnostic knowledge never replaces the storage result. */ }
  return { cachePriorVerification: 'unavailable' };
}

function rememberVerification(
  rootDirectory: CommittedVxlGeometryDirectory, identityKey: string, generation: string,
  verification: Exclude<CommittedVxlGeometryDiagnostic['cachePriorVerification'], 'unavailable' | undefined>,
  adapter?: StorageAdapter, writerStrategy?: StorageWriterStrategy,
): void {
  try {
    const key = verificationKey(identityKey, generation);
    if (!key) return;
    let entries = verifications.get(rootDirectory);
    if (!entries) { entries = new Map(); verifications.set(rootDirectory, entries); }
    const value = entries.get(key);
    // A later reuse confirms bytes, but does not erase this page's actual producer witness.
    const next = verification === 'reused-bytes-verified-here' && value?.cachePriorVerification === 'created-ready-verified-here'
      ? value : Object.freeze({ cachePriorVerification: verification,
        ...(adapter ? { cachePriorAdapter: adapter } : {}),
        ...(writerStrategy ? { cachePriorWriterStrategy: writerStrategy } : {}),
      });
    entries.delete(key);
    entries.set(key, next);
    if (entries.size > verificationLimit) entries.delete(entries.keys().next().value!);
  } catch { /* No handles, files or byte payloads are retained as verification. */ }
}

/** Called only after all actual section bytes and their contracts were verified. */
export function noteCommittedVxlGeometryReadVerification(
  rootDirectory: CommittedVxlGeometryDirectory, identityKey: string, generation: string,
): void {
  rememberVerification(rootDirectory, identityKey, generation, 'reused-bytes-verified-here',
    getStorageRuntimeDiagnostic(rootDirectory)?.adapter);
}

function noteFailure<T>(error: T, detail: Omit<CommittedVxlGeometryDiagnostic, 'cacheFormat'>): T {
  try {
    if (error && (typeof error === 'object' || typeof error === 'function') && !failures.has(error))
      failures.set(error, Object.freeze({ cacheFormat: 'committed-v2', ...detail }));
  } catch { /* Error metadata never replaces the original thrown value. */ }
  return error;
}

/** Error metadata only: original native values, stacks and cleanup errors are never rewritten. */
export function getCommittedVxlGeometryDiagnostic(error: unknown): Readonly<CommittedVxlGeometryDiagnostic> | undefined {
  const visited = new Set<object>();
  let current = error;
  for (let depth = 0; depth < 8 && current && (typeof current === 'object' || typeof current === 'function') && !visited.has(current); depth++) {
    visited.add(current);
    const diagnostic = failures.get(current);
    if (diagnostic) return diagnostic;
    const cause = Object.getOwnPropertyDescriptor(current, 'cause');
    current = cause && 'value' in cause ? cause.value : undefined;
  }
}

/** The caller supplies its already-selected ordinary adapter; this store never selects another. */
export interface CommittedVxlGeometryDirectory {
  getDirectory(name: string, caseSensitive?: boolean): Promise<CommittedVxlGeometryDirectory>;
  getOrCreateDirectory(name: string, caseSensitive?: boolean): Promise<CommittedVxlGeometryDirectory>;
  getRawFile(name: string, caseSensitive?: boolean, type?: string): Promise<File>;
  openFile(name: string, caseSensitive?: boolean): Promise<VirtualFile>;
  writeFile(file: File | VirtualFile, filename?: string): Promise<void>;
  writeFileStream(name: string, source: ReadableStream<Uint8Array>, onChunk?: (chunk: Uint8Array) => void): Promise<File>;
  getEntries(): AsyncIterable<string>;
  deleteFile(name: string, caseSensitive?: boolean): Promise<void>;
  createEmptyFile(name: string): Promise<void>;
  containsEntry(name: string): Promise<boolean>;
}

export interface CommittedVxlGeometrySection {
  readonly index: number;
  readonly name: string;
  readonly file: File;
  readonly bytes: number;
  readonly sha256: string;
}

export interface CommittedVxlGeometrySet {
  readonly identity: VxlGeometryCacheIdentity;
  readonly generation: string;
  readonly sections: readonly CommittedVxlGeometrySection[];
}

export class GeometryCacheIntegrityError extends Error {
  override name = 'GeometryCacheIntegrityError';
}

export class GeometryCacheCapabilityError extends Error {
  override name = 'GeometryCacheCapabilityError';
}

export class GeometryCacheSelectionError extends Error {
  override name = 'GeometryCacheSelectionError';
}

export class GeometryCacheSelectionPublicationUnknownError extends Error {
  override name = 'GeometryCacheSelectionPublicationUnknownError';
  constructor(readonly generation: string, readonly revision: number, cause: unknown) {
    super('Geometry repair selection may have been published but could not be confirmed; original and repair files were retained', { cause });
  }
}

export class GeometryCachePublicationUnknownError extends Error {
  override name = 'GeometryCachePublicationUnknownError';
  readonly commitStage = 'publication-unknown';

  constructor(readonly key: string, readonly generation: string, readonly primaryFailure: unknown) {
    super('Geometry cache publication started but could not be confirmed; its immutable files were retained', {
      cause: primaryFailure,
    });
  }
}

interface ManifestSection {
  readonly index: number;
  readonly name: string;
  readonly fileName: string;
  readonly bytes: number;
  readonly sha256: string;
}

interface GeometryManifest {
  readonly schema: 2;
  readonly identity: VxlGeometryCacheIdentity;
  readonly generation: string;
  readonly sections: readonly ManifestSection[];
}

const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', { fatal: true });
const readySuffix = /^([0-9a-f]{32})\.([0-9a-f]{64})\.([1-9][0-9]*)\.ready$/;
const selectionPrefix = 'selection1.';
const selectionSuffix = /^selection1\.([1-9][0-9]*)\.([0-9a-f]{32})\.([0-9a-f]{32})\.([0-9a-f]{64})\.([1-9][0-9]*)\.selected$/;
const identityKeys = ['schema', 'key', 'sourceSha256', 'sourceBytes', 'vxlFileName', 'modIdentity',
  'modelQuality', 'builderVersion', 'codecVersion', 'sections'];

function cancelled(signal?: AbortSignal): void {
  if (signal?.aborted) throw signal.reason;
}

/** Borrow one prepared view without a Blob/full-payload copy or an alternate writer path. */
function preparedStream(bytes: Uint8Array, signal?: AbortSignal): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    pull(controller) {
      cancelled(signal);
      controller.enqueue(bytes);
      controller.close();
    },
  });
}

function lockManager(): LockManager {
  const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined;
  if (!locks || typeof locks.request !== 'function')
    throw new GeometryCacheCapabilityError('Committed geometry caching requires Web Locks in this storage context');
  return locks;
}

function keyPrefix(identity: VxlGeometryCacheIdentity): string { return `g2_${identity.key}_`; }
function dataName(identity: VxlGeometryCacheIdentity, generation: string, index: number): string {
  return `${keyPrefix(identity)}${generation}.${index}.data`;
}
function manifestName(identity: VxlGeometryCacheIdentity, generation: string): string {
  return `${keyPrefix(identity)}${generation}.manifest`;
}

/** Metadata memory is bounded by the section set already present in the parsed source. */
function manifestLimit(identity: VxlGeometryCacheIdentity): number {
  return 4096 + identity.sections.length * 1024;
}

function validatePublicationBuffers(identity: VxlGeometryCacheIdentity, buffers: readonly ArrayBuffer[]): void {
  try {
    if (!Array.isArray(buffers) || buffers.length !== identity.sections.length)
      throw new GeometryCacheIntegrityError('Geometry publication requires every source section in source order');
    for (const buffer of buffers) {
      if (!(buffer instanceof ArrayBuffer)) throw new GeometryCacheIntegrityError('Geometry publication requires unshared section buffers');
      validateSerializedVxlGeometry(buffer);
    }
  } catch (error) { throw noteFailure(error, { cacheCommitStage: 'validate-input' }); }
}

function exactKeys(value: unknown, keys: readonly string[], label: string): asserts value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
    Object.keys(value).length !== keys.length || keys.some(key => !Object.prototype.hasOwnProperty.call(value, key)))
    throw new GeometryCacheIntegrityError(`Invalid geometry ${label} shape`);
}

function decodeManifest(
  input: ArrayBuffer,
  identity: VxlGeometryCacheIdentity,
  generation: string,
): GeometryManifest {
  let parsed: unknown;
  try { parsed = JSON.parse(decoder.decode(input)); }
  catch (cause) { throw new GeometryCacheIntegrityError('Geometry manifest is not valid bounded UTF-8 JSON', { cause }); }
  exactKeys(parsed, ['schema', 'identity', 'generation', 'sections'], 'manifest');
  exactKeys(parsed.identity, identityKeys, 'manifest identity');
  if (!Array.isArray(parsed.identity.sections)) throw new GeometryCacheIntegrityError('Invalid geometry identity sections');
  for (const section of parsed.identity.sections) exactKeys(section, ['index', 'name'], 'identity section');
  const storedIdentity = validateVxlGeometryCacheIdentity(parsed.identity as unknown as VxlGeometryCacheIdentity);
  if (parsed.schema !== 2 || parsed.generation !== generation ||
    storedIdentity.key !== identity.key || geometryCacheIdentityJson(storedIdentity) !== geometryCacheIdentityJson(identity) ||
    !Array.isArray(parsed.sections) || parsed.sections.length !== identity.sections.length)
    throw new GeometryCacheIntegrityError('Geometry manifest differs from the requested complete source identity');
  const sections = parsed.sections.map((section: unknown, index: number): ManifestSection => {
    exactKeys(section, ['index', 'name', 'fileName', 'bytes', 'sha256'], 'manifest section');
    const expected = identity.sections[index];
    if (section.index !== index || section.name !== expected.name ||
      section.fileName !== dataName(identity, generation, index) ||
      typeof section.bytes !== 'number' || !Number.isSafeInteger(section.bytes) || section.bytes < 2 ||
      typeof section.sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(section.sha256))
      throw new GeometryCacheIntegrityError('Geometry manifest section identity or extent is invalid');
    return Object.freeze({ index, name: expected.name, fileName: section.fileName, bytes: section.bytes, sha256: section.sha256 });
  });
  return Object.freeze({ schema: 2, identity: storedIdentity, generation, sections: Object.freeze(sections) });
}

/** Validate the exact bytes that the consumer will deserialize, not an earlier File snapshot. */
export function validateCommittedVxlGeometrySection(
  section: Pick<CommittedVxlGeometrySection, 'bytes' | 'sha256'>,
  input: ArrayBuffer | ArrayBufferView,
): void {
  if (input.byteLength !== section.bytes || geometryCacheSha256(input) !== section.sha256)
    throw new GeometryCacheIntegrityError('Committed geometry section length or SHA-256 differs from its manifest');
  validateSerializedVxlGeometry(input);
}

/**
 * A final empty ready marker publishes one immutable, complete VXL section set.
 * Nothing here retries, switches adapter, consumes a legacy file, or performs GC.
 */
export class CommittedVxlGeometryStore {
  constructor(readonly rootDirectory: CommittedVxlGeometryDirectory, private readonly observeMigrationBody = false) {}

  /** Only a failure actually observed through this root can authorize an explicit repair. */
  getRepairTarget(error: unknown): Readonly<CommittedVxlGeometryRepairTarget> | undefined {
    if (!error || typeof error !== 'object') return;
    const value = repairFailures.get(error);
    return value?.root === this.rootDirectory ? value.target : undefined;
  }

  /** File handles must be consumed inside this callback, while its shared pin is held. */
  async withReadSet<T>(
    requestedIdentity: VxlGeometryCacheIdentity,
    consume: (read: CommittedVxlGeometrySet | undefined) => Promise<T>,
    signal?: AbortSignal,
  ): Promise<T> {
    cancelled(signal);
    const identity = validateVxlGeometryCacheIdentity(requestedIdentity);
    const locks = lockManager();
    return locks.request(GEOMETRY_CACHE_GLOBAL_LOCK, { mode: 'shared', ...(signal ? { signal } : {}) }, async () => {
      cancelled(signal);
      // Checking absence does not create a directory and does not turn a missing
      // committed file or an unreadable existing directory into a cache miss.
      if (!await this.rootDirectory.containsEntry(GEOMETRY_CACHE_NAMESPACE)) {
        cancelled(signal);
        return consume(undefined);
      }
      const directory = await this.rootDirectory.getDirectory(GEOMETRY_CACHE_NAMESPACE, true);
      cancelled(signal);
      const read = await this.readSet(directory, identity, signal);
      try { return await consume(read); }
      catch (error) {
        const target = read && setTargets.get(read);
        if (target) rememberRepairFailure(error, this.rootDirectory, target);
        throw error;
      }
    });
  }

  /** Explicit consent is handled by the caller; a stale failed selection is never replaced. */
  async repairSet(
    requestedIdentity: VxlGeometryCacheIdentity, buffers: readonly ArrayBuffer[],
    expected: Readonly<CommittedVxlGeometryRepairTarget>, signal?: AbortSignal, beforeSelection?: () => void,
  ): Promise<CommittedVxlGeometrySet> {
    cancelled(signal);
    const identity = validateVxlGeometryCacheIdentity(requestedIdentity);
    if (repairTargetRoots.get(expected) !== this.rootDirectory || expected.identityKey !== identity.key || !/^[0-9a-f]{32}$/.test(expected.generation))
      throw new GeometryCacheSelectionError('Geometry repair authorization differs from the requested source');
    validatePublicationBuffers(identity, buffers);
    const locks = lockManager();
    return locks.request(GEOMETRY_CACHE_GLOBAL_LOCK, { mode: 'exclusive', ...(signal ? { signal } : {}) }, () =>
      locks.request(`${GEOMETRY_CACHE_GLOBAL_LOCK}.key.${identity.key}`, { mode: 'exclusive', ...(signal ? { signal } : {}) }, async () => {
        cancelled(signal);
        beforeSelection?.();
        if (!await this.rootDirectory.containsEntry(GEOMETRY_CACHE_NAMESPACE))
          throw new GeometryCacheSelectionError('The failed geometry namespace changed before repair');
        const directory = await this.rootDirectory.getDirectory(GEOMETRY_CACHE_NAMESPACE, true);
        const current = await this.selectTarget(directory, identity, signal);
        if (!current || current.generation !== expected.generation || current.readyName !== expected.readyName ||
          current.selectionToken !== expected.selectionToken)
          throw new GeometryCacheSelectionError('The failed geometry selection changed before repair');
        if (current.revision >= repairSelectionLimit)
          throw new GeometryCacheSelectionError('Geometry repair selection history exceeds its bounded limit');
        const repairRoot = await directory.getOrCreateDirectory(GEOMETRY_REPAIR_NAMESPACE, true);
        const repairDirectory = await repairRoot.getOrCreateDirectory(identity.key, true);
        // Private .ready files are invisible to both old readers and the normal ready scan.
        const written = await this.writeSet(repairDirectory, identity, buffers, signal, current.originalGeneration);
        const readyName = setTargets.get(written)!.readyName;
        const ready = readySuffix.exec(readyName.slice(keyPrefix(identity).length))!;
        const revision = current.revision + 1;
        noteCommittedVxlGeometryRepairStage(this.rootDirectory, identity.key, written.generation, 'replacement-ready-verified', revision);
        const activation = `${selectionPrefix}${revision}.${current.generation}.${written.generation}.${ready[2]}.${ready[3]}.selected`;
        cancelled(signal);
        beforeSelection?.();
        if (await repairDirectory.containsEntry(activation))
          throw new GeometryCacheSelectionError('Geometry repair activation already exists');
        let publicationStarted = false;
        try {
          cancelled(signal);
          beforeSelection?.();
          // Creation is the visibility boundary. No rollback can safely undo it afterwards.
          publicationStarted = true;
          noteCommittedVxlGeometryRepairStage(this.rootDirectory, identity.key, written.generation, 'selection-publication-started', revision);
          await repairDirectory.createEmptyFile(activation);
          cancelled(signal);
          const marker = await repairDirectory.getRawFile(activation, true);
          if (marker.size !== 0) throw new GeometryCacheSelectionError('Geometry repair activation is not empty');
          noteCommittedVxlGeometryRepairStage(this.rootDirectory, identity.key, written.generation, 'selection-created-verified', revision);
          const selected = await this.readSet(directory, identity, signal);
          if (!selected || selected.generation !== written.generation ||
            setTargets.get(selected)?.selectionToken !== activation)
            throw new GeometryCacheSelectionError('Geometry repair activation did not select its verified generation');
          for (const section of selected.sections) {
            cancelled(signal);
            validateCommittedVxlGeometrySection(section, await section.file.arrayBuffer());
          }
          cancelled(signal);
          beforeSelection?.();
          noteCommittedVxlGeometryReadVerification(this.rootDirectory, identity.key, selected.generation);
          noteCommittedVxlGeometryRepairStage(this.rootDirectory, identity.key, selected.generation, 'selection-readback-verified', revision);
          return selected;
        } catch (error) {
          if (publicationStarted) noteCommittedVxlGeometryRepairStage(this.rootDirectory, identity.key,
            written.generation, 'selection-publication-unknown', revision);
          const failure = publicationStarted ? new GeometryCacheSelectionPublicationUnknownError(written.generation, revision, error) : error;
          throw localFailure(failure, this.rootDirectory, identity.key, written.generation, 'selection-publish', 'selection', undefined, undefined, revision);
        }
      }));
  }

  async publishSet(
    requestedIdentity: VxlGeometryCacheIdentity,
    buffers: readonly ArrayBuffer[],
    signal?: AbortSignal,
  ): Promise<CommittedVxlGeometrySet> {
    cancelled(signal);
    const identity = validateVxlGeometryCacheIdentity(requestedIdentity);
    validatePublicationBuffers(identity, buffers);
    const locks = lockManager();
    return locks.request(GEOMETRY_CACHE_GLOBAL_LOCK, { mode: 'shared', ...(signal ? { signal } : {}) }, () =>
      locks.request(`${GEOMETRY_CACHE_GLOBAL_LOCK}.key.${identity.key}`, { mode: 'exclusive', ...(signal ? { signal } : {}) }, async () => {
        cancelled(signal);
        const directory = await this.rootDirectory.getOrCreateDirectory(GEOMETRY_CACHE_NAMESPACE, true);
        cancelled(signal);
        const existing = await this.readSet(directory, identity, signal);
        if (existing) {
          // Existing publication is reusable only after its actual data has been
          // verified; a broken selected generation never triggers a new one.
          for (const section of existing.sections) {
            cancelled(signal);
            try {
              const bytes = await section.file.arrayBuffer();
              cancelled(signal);
              validateCommittedVxlGeometrySection(section, bytes);
            } catch (error) {
              const target = setTargets.get(existing);
              if (target) rememberRepairFailure(error, this.rootDirectory, target);
              localFailure(error, this.rootDirectory, identity.key, existing.generation,
                'read', 'section', section.index, section.file);
              throw noteFailure(error, { cacheCommitStage: 'verify-section', cacheGeneration: existing.generation,
                storedBytes: section.file.size, cacheExpectedBytes: section.bytes, cacheMemberKind: 'section', cacheSectionIndex: section.index,
                ...getCommittedVxlGeometryPriorVerification(this.rootDirectory, identity.key, existing.generation) });
            }
          }
          noteCommittedVxlGeometryReadVerification(this.rootDirectory, identity.key, existing.generation);
          return existing;
        }
        return this.writeSet(directory, identity, buffers, signal);
      }));
  }

  private async selectTarget(directory: CommittedVxlGeometryDirectory, identity: VxlGeometryCacheIdentity,
    signal?: AbortSignal): Promise<ReadTarget | undefined> {
    try {
      if (await directory.containsEntry(GEOMETRY_REPAIR_NAMESPACE)) {
        const repairs = await directory.getDirectory(GEOMETRY_REPAIR_NAMESPACE, true);
        if (await repairs.containsEntry(identity.key)) {
          const selectedDirectory = await repairs.getDirectory(identity.key, true);
          const records: Array<{ name: string; revision: number; previous: string; generation: string; sha: string; bytes: number }> = [];
          for await (const name of selectedDirectory.getEntries()) {
            cancelled(signal);
            // A selection-shaped record with an unsupported/corrupt version is
            // not absence. Ordinary fallback is only safe when no record exists.
            if (!name.startsWith('selection') && !name.endsWith('.selected')) continue;
            const match = selectionSuffix.exec(name);
            if (!match || records.length >= repairSelectionLimit)
              throw new GeometryCacheSelectionError('Invalid or excessive geometry repair activation history');
            const revision = Number(match[1]), bytes = Number(match[5]);
            if (!Number.isSafeInteger(revision) || revision > repairSelectionLimit ||
              !Number.isSafeInteger(bytes) || bytes > manifestLimit(identity))
              throw new GeometryCacheSelectionError('Geometry repair activation exceeds its source bound');
            const marker = await selectedDirectory.getRawFile(name, true);
            if (marker.size !== 0) throw new GeometryCacheSelectionError('Geometry repair activation is not empty');
            records.push({ name, revision, previous: match[2], generation: match[3], sha: match[4], bytes });
          }
          if (records.length) {
            records.sort((a, b) => a.revision - b.revision);
            // The chain may supersede unreadable old bodies, but it cannot invent
            // an origin. Only inspect the unchanged ordinary ready names here.
            const original = await this.selectOrdinaryTarget(directory, identity, signal);
            if (!original || original.generation !== records[0].previous)
              throw new GeometryCacheSelectionError('Geometry repair activation is not anchored to its original ready generation');
            const generations = new Set<string>([records[0].previous]);
            for (let i = 0; i < records.length; i++) {
              const record = records[i];
              if (record.revision !== i + 1 || (i && record.previous !== records[i - 1].generation) || generations.has(record.generation))
                throw new GeometryCacheSelectionError('Geometry repair activation history has a gap, fork or cycle');
              generations.add(record.generation);
            }
            const last = records[records.length - 1];
            return { directory: selectedDirectory, identityKey: identity.key, generation: last.generation,
              readyName: `${keyPrefix(identity)}${last.generation}.${last.sha}.${last.bytes}.ready`,
              selectionToken: last.name, revision: last.revision, originalGeneration: original.generation };
          }
        }
      }
    } catch (error) {
      throw localFailure(error, this.rootDirectory, identity.key, undefined, 'selection-read', 'selection');
    }
    return this.selectOrdinaryTarget(directory, identity, signal);
  }

  /** Metadata-only origin binding: never reread a superseded failed body. */
  private async selectOrdinaryTarget(directory: CommittedVxlGeometryDirectory, identity: VxlGeometryCacheIdentity,
    signal?: AbortSignal): Promise<ReadTarget | undefined> {
    const prefix = keyPrefix(identity);
    let selected: string | undefined;
    for await (const name of directory.getEntries()) {
      cancelled(signal);
      if (!name.startsWith(prefix) || !name.endsWith('.ready')) continue;
      if (!readySuffix.test(name.slice(prefix.length)))
        throw new GeometryCacheIntegrityError('Invalid ready marker for this geometry identity');
      if (selected === undefined || name < selected) selected = name;
    }
    if (selected === undefined) return;
    const ready = readySuffix.exec(selected.slice(prefix.length))!;
    return { directory, identityKey: identity.key, generation: ready[1], readyName: selected,
      selectionToken: `normal:${selected}`, revision: 0, originalGeneration: ready[1] };
  }

  private async readSet(
    directory: CommittedVxlGeometryDirectory,
    identity: VxlGeometryCacheIdentity,
    signal?: AbortSignal,
  ): Promise<CommittedVxlGeometrySet | undefined> {
    const prefix = keyPrefix(identity);
    let selected: ReadTarget | undefined;
    let stage: GeometryCacheCommitStage = 'read-marker';
    let generation: string | undefined, storedBytes: number | undefined;
    let memberKind: CommittedVxlGeometryDiagnostic['cacheMemberKind'] = 'ready';
    let expectedBytes: number | undefined, sectionIndex: number | undefined;
    let currentFile: File | undefined;
    let manifestBodyBytes: number | undefined;
    let manifestReadFailed = false;
    try {
    selected = await this.selectTarget(directory, identity, signal);
    cancelled(signal);
    if (selected === undefined) return undefined;
    const ready = readySuffix.exec(selected.readyName.slice(prefix.length))!;
    const dataDirectory = selected.directory;
    generation = ready[1];
    const expectedManifestSha = ready[2], expectedManifestBytes = Number(ready[3]);
    if (!Number.isSafeInteger(expectedManifestBytes) || expectedManifestBytes > manifestLimit(identity))
      throw new GeometryCacheIntegrityError('Geometry ready marker claims an invalid manifest extent');
    expectedBytes = 0;
    const markerFile = currentFile = await dataDirectory.getRawFile(selected.readyName, true);
    storedBytes = markerFile.size;
    if (markerFile.size !== 0) throw new GeometryCacheIntegrityError('Geometry ready marker is not empty');
    stage = 'read-manifest'; storedBytes = undefined; currentFile = undefined; memberKind = 'manifest'; expectedBytes = expectedManifestBytes;
    const manifestFile = currentFile = await dataDirectory.getRawFile(manifestName(identity, generation), true);
    storedBytes = manifestFile.size;
    if (manifestFile.size !== expectedManifestBytes)
      throw new GeometryCacheIntegrityError('Geometry manifest length differs from its ready marker');
    cancelled(signal);
    const manifestBytes = await manifestFile.arrayBuffer().catch(error => {
      manifestReadFailed = true;
      throw error;
    });
    manifestBodyBytes = manifestBytes.byteLength;
    cancelled(signal);
    if (manifestBytes.byteLength !== expectedManifestBytes || geometryCacheSha256(manifestBytes) !== expectedManifestSha)
      throw new GeometryCacheIntegrityError('Geometry manifest bytes differ from its ready marker');
    const manifest = decodeManifest(manifestBytes, identity, generation);
    const sections: CommittedVxlGeometrySection[] = [];
    for (const metadata of manifest.sections) {
      cancelled(signal);
      stage = 'read-section'; storedBytes = undefined; currentFile = undefined; memberKind = 'section'; expectedBytes = metadata.bytes; sectionIndex = metadata.index;
      const file = currentFile = await dataDirectory.getRawFile(metadata.fileName, true);
      storedBytes = file.size;
      if (file.size !== metadata.bytes)
        throw new GeometryCacheIntegrityError('Committed geometry section File length differs from its manifest');
      sections.push(Object.freeze({ index: metadata.index, name: metadata.name, file, bytes: metadata.bytes, sha256: metadata.sha256 }));
    }
    cancelled(signal);
    const result = Object.freeze({ identity, generation, sections: Object.freeze(sections) });
    setTargets.set(result, Object.freeze({ identityKey: identity.key, generation, readyName: selected.readyName, selectionToken: selected.selectionToken }));
    return result;
    } catch (error) {
      if (selected) rememberRepairFailure(error, this.rootDirectory, selected);
      if (this.observeMigrationBody && !signal?.aborted && (memberKind === 'manifest' || memberKind === 'section')) {
        const observation = memberKind === 'manifest' && manifestBodyBytes !== undefined
          ? { memberKind, status: manifestBodyBytes ? 'read' as const : 'empty' as const, actualBytes: manifestBodyBytes }
          : manifestReadFailed ? { memberKind, ...geometryCacheBodyError(error) }
          : currentFile ? await probeGeometryCacheBody(currentFile, memberKind)
          : { memberKind, status: 'unavailable' as const };
        noteGeometryCacheBodyDiagnostic(error, { ...observation, expectedBytes });
      }
      let entryComparison: GeometryEntryComparison | undefined;
      if (memberKind === 'manifest' && currentFile && generation && !signal?.aborted) {
        const prior = memberObservation(this.rootDirectory, identity.key, generation, 'manifest', false)?.verified;
        try { entryComparison = await compareGeometryFileReadWitness(prior?.entryWitness, currentFile); }
        catch { /* Even an unexpected observer failure preserves this exact error. */ }
      }
      localFailure(error, this.rootDirectory, identity.key, generation, selected ? 'read' : 'selection-read',
        selected ? memberKind : 'selection', sectionIndex, currentFile, selected?.revision, entryComparison);
      if (error instanceof GeometryCacheSelectionError) throw error;
      throw noteFailure(error, { cacheCommitStage: stage,
        ...(generation === undefined ? {} : { cacheGeneration: generation }),
        ...(storedBytes === undefined ? {} : { storedBytes }),
        cacheMemberKind: memberKind,
        ...(expectedBytes === undefined ? {} : { cacheExpectedBytes: expectedBytes }),
        ...(sectionIndex === undefined ? {} : { cacheSectionIndex: sectionIndex }),
        ...getCommittedVxlGeometryPriorVerification(this.rootDirectory, identity.key, generation) });
    }
  }

  private async writeSet(
    directory: CommittedVxlGeometryDirectory,
    identity: VxlGeometryCacheIdentity,
    buffers: readonly ArrayBuffer[],
    signal?: AbortSignal,
    reservedGeneration?: string,
  ): Promise<CommittedVxlGeometrySet> {
    if (typeof crypto === 'undefined' || typeof crypto.getRandomValues !== 'function')
      throw new GeometryCacheCapabilityError('Geometry publication requires cryptographic attempt identities');
    const random = crypto.getRandomValues(new Uint8Array(16));
    const generation = Array.from(random, value => value.toString(16).padStart(2, '0')).join('');
    // Private and ordinary output live in different directories. Refuse a
    // cross-directory origin collision before any write or activation, rather
    // than publishing a chain cycle and discovering it in the later readback.
    if (generation === reservedGeneration)
      throw new GeometryCacheIntegrityError('Geometry attempt identity collides with its original generation; no alternate attempt was selected');
    const metadata: ManifestSection[] = buffers.map((buffer, index) => Object.freeze({
      index, name: identity.sections[index].name, fileName: dataName(identity, generation, index),
      bytes: buffer.byteLength, sha256: geometryCacheSha256(buffer),
    }));
    const manifest: GeometryManifest = { schema: 2, identity, generation, sections: metadata };
    const manifestBytes = encoder.encode(JSON.stringify(manifest));
    if (manifestBytes.byteLength > manifestLimit(identity))
      throw new GeometryCacheIntegrityError('Geometry manifest exceeds its source-derived metadata bound');
    const manifestSha = geometryCacheSha256(manifestBytes);
    const manifestFileName = manifestName(identity, generation);
    const readyName = `${keyPrefix(identity)}${generation}.${manifestSha}.${manifestBytes.byteLength}.ready`;
    const planned = [...metadata.map(section => section.fileName), manifestFileName, readyName];
    for (const name of planned) {
      cancelled(signal);
      if (await directory.containsEntry(name))
        throw new GeometryCacheIntegrityError('Geometry attempt identity collision; no alternate attempt was selected');
    }
    const owned: string[] = [];
    const sections: CommittedVxlGeometrySection[] = [];
    let publicationStarted = false;
    let stage: GeometryCacheCommitStage = 'write-section', storedBytes: number | undefined;
    let memberKind: CommittedVxlGeometryDiagnostic['cacheMemberKind'];
    let expectedBytes: number | undefined, sectionIndex: number | undefined;
    let producerAdapter: StorageAdapter | undefined, producerWriterStrategy: StorageWriterStrategy | undefined;
    let observedWrites = 0, completeAdapter = true, completeWriterStrategy = true;
    const observeWriter = (file: File): void => {
      try {
        const runtime = getStorageRuntimeDiagnostic(file);
        if (!runtime?.adapter || (observedWrites && runtime.adapter !== producerAdapter)) completeAdapter = false;
        if (!runtime?.writerStrategy || (observedWrites && runtime.writerStrategy !== producerWriterStrategy)) completeWriterStrategy = false;
        if (!observedWrites) { producerAdapter = runtime?.adapter; producerWriterStrategy = runtime?.writerStrategy; }
        observedWrites++;
      } catch { completeAdapter = false; completeWriterStrategy = false; }
    };
    const producer = (): [StorageAdapter | undefined, StorageWriterStrategy | undefined] => [
      completeAdapter && observedWrites ? producerAdapter : undefined,
      completeWriterStrategy && observedWrites ? producerWriterStrategy : undefined,
    ];
    try {
      for (const section of metadata) {
        cancelled(signal);
        stage = 'write-section'; storedBytes = undefined; memberKind = 'section'; expectedBytes = section.bytes; sectionIndex = section.index;
        owned.push(section.fileName);
        ownMutation(this.rootDirectory, identity.key, generation, memberKey('section', section.index), 'write-section');
        const written = await directory.writeFileStream(section.fileName, preparedStream(new Uint8Array(buffers[section.index]), signal), () => cancelled(signal));
        ownMutation(this.rootDirectory, identity.key, generation, memberKey('section', section.index), 'write-section', true);
        observeWriter(written);
        cancelled(signal);
        stage = 'verify-section';
        const file = await directory.getRawFile(section.fileName, true);
        storedBytes = file.size;
        if (file.size !== section.bytes) throw new GeometryCacheIntegrityError('Stored geometry length differs from its prepared bytes');
        const stored = await file.arrayBuffer();
        cancelled(signal);
        validateCommittedVxlGeometrySection(section, stored);
        verifiedSnapshot(this.rootDirectory, identity.key, generation, memberKey('section', section.index), file);
        sections.push(Object.freeze({ index: section.index, name: section.name, file, bytes: section.bytes, sha256: section.sha256 }));
      }
      cancelled(signal);
      stage = 'write-manifest'; storedBytes = undefined; memberKind = 'manifest'; expectedBytes = manifestBytes.byteLength; sectionIndex = undefined;
      owned.push(manifestFileName);
      ownMutation(this.rootDirectory, identity.key, generation, 'manifest', 'write-manifest');
      const writtenManifest = await directory.writeFileStream(manifestFileName, preparedStream(manifestBytes, signal), () => cancelled(signal));
      ownMutation(this.rootDirectory, identity.key, generation, 'manifest', 'write-manifest', true);
      observeWriter(writtenManifest);
      cancelled(signal);
      stage = 'verify-manifest';
      const storedManifest = await directory.getRawFile(manifestFileName, true);
      storedBytes = storedManifest.size;
      if (storedManifest.size !== manifestBytes.byteLength)
        throw new GeometryCacheIntegrityError('Stored geometry manifest length differs from the prepared manifest');
      const storedManifestBytes = await storedManifest.arrayBuffer();
      cancelled(signal);
      if (storedManifestBytes.byteLength !== manifestBytes.byteLength || geometryCacheSha256(storedManifestBytes) !== manifestSha)
        throw new GeometryCacheIntegrityError('Stored geometry manifest differs from its prepared bytes');
      decodeManifest(storedManifestBytes, identity, generation);
      verifiedSnapshot(this.rootDirectory, identity.key, generation, 'manifest', storedManifest);
      if (await directory.containsEntry(readyName))
        throw new GeometryCacheIntegrityError('Geometry ready marker appeared before this owner published it');
      cancelled(signal);
      // Creation is the publication boundary, even if this await later rejects.
      stage = 'publish-started'; storedBytes = undefined; memberKind = 'ready'; expectedBytes = 0;
      publicationStarted = true;
      rememberVerification(this.rootDirectory, identity.key, generation, 'publish-started-unconfirmed-here', ...producer());
      ownMutation(this.rootDirectory, identity.key, generation, 'ready', 'publish-ready');
      await directory.createEmptyFile(readyName);
      ownMutation(this.rootDirectory, identity.key, generation, 'ready', 'publish-ready', true);
      stage = 'published';
      const marker = await directory.getRawFile(readyName, true);
      storedBytes = marker.size;
      if (marker.size !== 0) throw new GeometryCacheIntegrityError('Published geometry ready marker is not empty');
      verifiedSnapshot(this.rootDirectory, identity.key, generation, 'ready', marker);
      rememberVerification(this.rootDirectory, identity.key, generation, 'created-ready-verified-here', ...producer());
      // Late rendering cancellation must not turn a confirmed commit into a
      // failed write or delete a generation another page may already consume.
      const result = Object.freeze({ identity, generation, sections: Object.freeze(sections) });
      setTargets.set(result, Object.freeze({ identityKey: identity.key, generation, readyName, selectionToken: `normal:${readyName}` }));
      return result;
    } catch (error) {
      noteFailure(error, { cacheCommitStage: stage, cacheGeneration: generation,
        ...(storedBytes === undefined ? {} : { storedBytes }),
        ...(memberKind === undefined ? {} : { cacheMemberKind: memberKind }),
        ...(expectedBytes === undefined ? {} : { cacheExpectedBytes: expectedBytes }),
        ...(sectionIndex === undefined ? {} : { cacheSectionIndex: sectionIndex }),
        ...getCommittedVxlGeometryPriorVerification(this.rootDirectory, identity.key, generation) });
      const publicationUnknown = () => noteFailure(new GeometryCachePublicationUnknownError(identity.key, generation, error), {
        cacheCommitStage: 'publication-unknown', cacheGeneration: generation,
        ...(memberKind === undefined ? {} : { cacheMemberKind: memberKind }),
        ...(expectedBytes === undefined ? {} : { cacheExpectedBytes: expectedBytes }),
        ...(sectionIndex === undefined ? {} : { cacheSectionIndex: sectionIndex }),
        ...getCommittedVxlGeometryPriorVerification(this.rootDirectory, identity.key, generation),
      });
      localFailure(error, this.rootDirectory, identity.key, generation, 'write', memberKind, sectionIndex);
      if (publicationStarted) throw publicationUnknown();
      if (!owned.length) throw error;
      const cleanupFailures: unknown[] = [];
      let markerAbsent = false;
      try { markerAbsent = !await directory.containsEntry(readyName); }
      catch (cleanupError) { cleanupFailures.push(cleanupError); }
      if (!markerAbsent) {
        if (!cleanupFailures.length) throw publicationUnknown();
      } else {
        for (const name of owned) {
          try {
            const index = metadata.findIndex(section => section.fileName === name);
            ownMutation(this.rootDirectory, identity.key, generation, index >= 0 ? memberKey('section', index) : 'manifest', 'cleanup-delete');
            await directory.deleteFile(name, true);
          }
          catch (cleanupError) { if (cleanupError !== error) cleanupFailures.push(cleanupError); }
        }
      }
      if (cleanupFailures.length)
        throw new StorageCleanupError(error, cleanupFailures, 'Geometry cache private attempt and owner cleanup failed');
      throw error;
    }
  }
}
