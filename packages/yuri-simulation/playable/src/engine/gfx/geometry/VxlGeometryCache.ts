import { DataStream } from '../../../data/DataStream';
import { VirtualFile } from '../../../data/vfs/VirtualFile';
import { FileNotFoundError } from '../../../data/vfs/FileNotFoundError';
import type { Section } from '../../../data/vxl/Section';
import { BufferGeometrySerializer } from './BufferGeometrySerializer';
import type {
  VxlGeometryCache as VxlGeometryCacheContract,
} from '../../renderable/builder/vxlGeometry/VxlGeometryPool';
import type { VxlGeometry } from '../../renderable/builder/vxlGeometry/VxlGeometryTypes';
import type { VxlFile } from '../../../data/VxlFile';
import { memoryCompressionResourceBudget as budget, MemoryResourceLease } from '../../../util/MemoryResourceBudget';
import {
  attachVxlCacheDiagnostic, captureVxlCacheStream, getVxlCacheDiagnostic, getVxlSectionSource, type VxlCacheDiagnostic,
} from '../../../diagnostics/VxlCacheDiagnostic';
import {
  CommittedVxlGeometryStore, GeometryCacheCapabilityError, GeometryCacheIntegrityError, GeometryCacheSelectionError,
  getCommittedVxlGeometryDiagnostic, validateCommittedVxlGeometrySection,
  getCommittedVxlGeometryPriorVerification, noteCommittedVxlGeometryReadVerification, noteCommittedVxlGeometrySectionReadFailure,
  noteCommittedVxlGeometryRepairStage,
  type CommittedVxlGeometryDirectory, type CommittedVxlGeometrySection,
} from './CommittedVxlGeometryStore';
import {
  createGeometryCacheIdentity, getVxlGeometrySourceIdentity, VXL_GEOMETRY_NORMAL_BUILDER_VERSION, VXL_GEOMETRY_COMPACT_BUILDER_VERSION,
} from './VxlGeometryCacheIdentity';
import { GeometryCacheFormatError, validateSerializedVxlGeometry } from './VxlGeometryCacheFormat';
import { LegacyGeometryCacheRepairRequiredError } from './LegacyGeometryCacheRepairRequiredError';
import { CommittedGeometryCacheRepairRequiredError } from './CommittedGeometryCacheRepairRequiredError';
import { isMemoryCompressionEnabled } from '../../../util/MemoryCompressionRuntime';
import { getStorageRuntimeDiagnostic } from '../../../data/vfs/StorageRuntimeDiagnostic';
import { withGeometryCacheSession } from './GeometryCacheStorageSession';
import { noteGeometryRepairSelectionReadback } from '../../../diagnostics/GeometryCacheRepairDiagnostic';
import { geometryCacheBodyError, noteGeometryCacheBodyDiagnostic } from '../../../diagnostics/GeometryCacheBodyDiagnostic';
import { IndexedDbVxlGeometryIntegrityError, type IndexedDbVxlGeometryStore } from './IndexedDbVxlGeometryStore';
import { primaryErrorChain } from '../../../util/StorageErrorDiagnostics';

export interface VxlGeometryCacheDirectory {
  getRawFile?(name: string): Promise<File>;
  openFile(name: string): Promise<VirtualFile>;
  writeFile(file: VirtualFile): Promise<void>;
  getEntries(): AsyncIterable<string>;
  deleteFile(name: string): Promise<void>;
}

export interface VxlGeometryCacheOptions {
  /** Selected explicitly by the Toy host; ordinary clients retain their path. */
  readonly committed?: boolean;
  /** Persisted setting boundary, never proof of a legacy entry's source bytes. */
  readonly legacyModelQuality?: number | null;
  /** Only the owning Toy GUI; ordinary clients have no added session. */
  readonly sessionSignal?: AbortSignal;
  readonly byteStore?: IndexedDbVxlGeometryStore;
  readonly onCacheRecovery?: (error: unknown, file: VxlFile, readPath: VxlCacheDiagnostic['readPath']) => void;
}

export type VxlGeometryCacheDirectorySource = VxlGeometryCacheDirectory |
  (() => Promise<VxlGeometryCacheDirectory | undefined>);

interface InstalledGeometrySet {
  readonly sections: readonly Section[];
  readonly geometries: readonly VxlGeometry[];
  readonly runtimeKey: string;
}

interface GeometrySectionRead {
  readonly bytes: number;
  read(signal?: AbortSignal): Promise<ArrayBuffer>;
}

/** Serializer returns BufferGeometry-like; VXL pool consumes the VxlGeometry surface. */
function asVxlGeometry(geometry: ThreeBufferGeometryLike): VxlGeometry {
  return geometry as unknown as VxlGeometry;
}

function checkCancelled(signal?: AbortSignal): void {
  if (signal?.aborted) throw new DOMException('VXL cache operation canceled', 'AbortError');
}

function currentBuilderVersion(): number {
  return isMemoryCompressionEnabled() ? VXL_GEOMETRY_COMPACT_BUILDER_VERSION : VXL_GEOMETRY_NORMAL_BUILDER_VERSION;
}

function requireCommittedDirectory(directory: VxlGeometryCacheDirectory): asserts directory is VxlGeometryCacheDirectory & CommittedVxlGeometryDirectory {
  for (const name of ['getDirectory', 'getOrCreateDirectory', 'getRawFile', 'openFile', 'writeFile', 'writeFileStream', 'getEntries', 'deleteFile', 'createEmptyFile', 'containsEntry'])
    if (typeof Reflect.get(directory, name) !== 'function') throw new Error(`Committed geometry caching requires directory.${name}`);
}

function disposeGeometry(geometry: VxlGeometry): void {
  geometry.dispose();
  for (const name of Object.keys(geometry.attributes)) geometry.removeAttribute(name);
}

let __export_VxlGeometryCache: typeof i;
class i implements VxlGeometryCacheContract {
  static readonly cacheFilePrefix = 'geocache_';

  cacheDir: VxlGeometryCacheDirectory | undefined;
  private readonly cacheDirectoryProvider?: () => Promise<VxlGeometryCacheDirectory | undefined>;
  private cacheDirectoryPromise?: Promise<VxlGeometryCacheDirectory | undefined>;
  private legacyCompatibleModelQuality?: number | null;
  private clearGeneration = 0;
  private readonly committedReadLeases = new Map<VxlFile, MemoryResourceLease>();
  private installedRuntimeKeys = new WeakMap<VxlFile, string>();
  private installedSets = new WeakMap<VxlFile, InstalledGeometrySet>();
  private readonly sectionRuntimeIds = new WeakMap<Section, number>();
  private nextSectionRuntimeId = 0;
  private readonly observedRepairs = new WeakMap<CommittedGeometryCacheRepairRequiredError, {
    directory: CommittedVxlGeometryDirectory; runtimeKey: string;
    returnedSelection?: { readonly identityKey: string; readonly generation: string };
  }>();
  activeMod: string | undefined;
  geometries: Map<Section, VxlGeometry>;

  constructor(cacheDir?: VxlGeometryCacheDirectorySource, activeMod?: string, private readonly options: VxlGeometryCacheOptions = {}) {
    if (typeof cacheDir === 'function') this.cacheDirectoryProvider = cacheDir;
    else this.cacheDir = cacheDir;
    this.activeMod = activeMod;
    if (options.legacyModelQuality !== undefined) this.legacyCompatibleModelQuality = options.legacyModelQuality;
    this.geometries = new Map();
  }

  get committedEnabled(): boolean { return this.options.committed === true; }

  initializeLegacyModelQuality(quality: number): void {
    if (this.options.committed && this.legacyCompatibleModelQuality === undefined) this.legacyCompatibleModelQuality = quality;
  }

  captureSetIdentity(file: VxlFile, name: string, quality: number, memoryCompression: boolean): string {
    return this.runtimeKey(file, name, quality,
      memoryCompression ? VXL_GEOMETRY_COMPACT_BUILDER_VERSION : VXL_GEOMETRY_NORMAL_BUILDER_VERSION);
  }

  captureInstalledSetDisposer(file: VxlFile, expectedIdentity: string): (() => void) | undefined {
    const installed = this.installedSets.get(file);
    return installed?.runtimeKey === expectedIdentity ? () => { this.removeInstalledSet(file, installed); } : undefined;
  }

  async loadSetFromStorage(file: VxlFile, name: string, quality: number, signal?: AbortSignal): Promise<boolean> {
    if (!this.options.committed) {
      const geometries = await Promise.all(file.sections.map(section => this.loadFromStorage(section, name)));
      return geometries.every(geometry => geometry !== undefined && geometry !== null);
    }
    return withGeometryCacheSession(this.options.sessionSignal, signal, async signal => {
      checkCancelled(signal);
      if (this.installedRuntimeKeys.get(file) === this.runtimeKey(file, name, quality) &&
        file.sections.every(section => this.geometries.has(section))) return true;
      return (await this.readCommittedSet(file, name, quality, 'eager', signal)) === true;
    });
  }

  async persistSetToStorage(file: VxlFile, name: string, quality: number, buffers: readonly ArrayBuffer[], signal?: AbortSignal,
    expectedIdentity?: string): Promise<void> {
    if (!this.options.committed) {
      for (let index = 0; index < file.sections.length; index++) await this.persistToStorage(file.sections[index], name, buffers[index]);
      return;
    }
    return this.persistCommittedSet(file, name, quality, buffers, signal, expectedIdentity);
  }

  async repairSetToStorage(file: VxlFile, name: string, quality: number, buffers: readonly ArrayBuffer[],
    error: CommittedGeometryCacheRepairRequiredError, signal?: AbortSignal, expectedIdentity?: string,
    beforeSelection?: () => void): Promise<void> {
    if (!this.options.committed || !this.observedRepairs.has(error)) throw error;
    return this.persistCommittedSet(file, name, quality, buffers, signal, expectedIdentity, error, beforeSelection);
  }

  /** Pool preparation outcome, not a UI acknowledgement or a physical durability claim. */
  noteRepairOutcome(error: CommittedGeometryCacheRepairRequiredError, completed: boolean): void {
    try {
      const observed = this.observedRepairs.get(error), selected = observed?.returnedSelection;
      if (!observed || !selected) return;
      // One returned repair selection belongs to one serialized Pool action.
      // Reusing a stale prompt must not relabel an earlier successful generation.
      delete observed.returnedSelection;
      noteCommittedVxlGeometryRepairStage(observed.directory, selected.identityKey, selected.generation,
        completed ? 'preparation-complete' : 'preparation-failed-after-selection');
    } catch { /* Optional outcome metadata cannot change the Pool result. */ }
  }

  private async persistCommittedSet(file: VxlFile, name: string, quality: number, buffers: readonly ArrayBuffer[],
    signal?: AbortSignal, expectedIdentity?: string, repair?: CommittedGeometryCacheRepairRequiredError,
    beforeSelection?: () => void): Promise<void> {
    return withGeometryCacheSession(this.options.sessionSignal, signal, async signal => {
      checkCancelled(signal);
      if (buffers.length !== file.sections.length) throw new Error('VXL geometry section count differs from the source');
      const generation = this.clearGeneration;
      const builderVersion = currentBuilderVersion();
      const runtimeKey = this.runtimeKey(file, name, quality, builderVersion);
      const prepared: VxlGeometry[] = [];
      let directory: VxlGeometryCacheDirectory | undefined;
      try {
        if (expectedIdentity !== undefined && expectedIdentity !== runtimeKey)
          throw new DOMException('VXL source identity changed after geometry generation started', 'AbortError');
        // Snapshot the complete publication identity before the first await. A
        // delayed provider must never bind older output buffers to a newer source.
        const byteStore = this.options.byteStore;
        const publicationIdentity = byteStore || this.cacheDirectoryProvider || this.cacheDir
          ? createGeometryCacheIdentity(file, name, this.activeMod, quality, builderVersion) : undefined;
        for (const buffer of buffers) {
          validateSerializedVxlGeometry(buffer);
          prepared.push(asVxlGeometry(new BufferGeometrySerializer().unserialize(new DataStream(buffer))));
        }
        if (byteStore && publicationIdentity) await byteStore.publishSet(publicationIdentity, buffers, signal);
        else directory = await this.getCacheDirectory();
        checkCancelled(signal);
        if (generation !== this.clearGeneration || builderVersion !== currentBuilderVersion() ||
          runtimeKey !== this.runtimeKey(file, name, quality, builderVersion))
          throw new DOMException('VXL geometry preparation became obsolete while opening its cache directory', 'AbortError');
        if (directory) {
          requireCommittedDirectory(directory);
          if (!publicationIdentity) throw new GeometryCacheIntegrityError('Geometry publication was not bound to its source before opening storage');
          const validateCurrent = (): void => {
            checkCancelled(signal);
            if (generation !== this.clearGeneration || builderVersion !== currentBuilderVersion() ||
              runtimeKey !== this.runtimeKey(file, name, quality, builderVersion))
              throw new DOMException('VXL repair source or lifecycle changed before activation', 'AbortError');
            beforeSelection?.();
          };
          if (repair) {
            const observed = this.observedRepairs.get(repair);
            if (!observed || observed.directory !== directory || observed.runtimeKey !== runtimeKey)
              throw new DOMException('VXL repair no longer belongs to this storage session and source', 'AbortError');
            validateCurrent();
            delete observed.returnedSelection;
            const selected = await new CommittedVxlGeometryStore(directory).repairSet(publicationIdentity, buffers, repair.target, signal, validateCurrent);
            noteGeometryRepairSelectionReadback(repair);
            observed.returnedSelection = { identityKey: publicationIdentity.key, generation: selected.generation };
          } else await new CommittedVxlGeometryStore(directory).publishSet(publicationIdentity, buffers, signal);
        }
        if (repair && !directory) throw new GeometryCacheCapabilityError('VXL repair requires its original storage directory');
        checkCancelled(signal);
        if (generation !== this.clearGeneration) throw new DOMException('VXL geometry cache was cleared during preparation', 'AbortError');
        if (builderVersion !== currentBuilderVersion()) throw new DOMException('VXL geometry builder changed during preparation', 'AbortError');
        if (runtimeKey !== this.runtimeKey(file, name, quality, builderVersion))
          throw new DOMException('VXL source identity changed during preparation', 'AbortError');
        this.installSet(file, prepared, runtimeKey);
      } catch (error) {
        for (const geometry of prepared) disposeGeometry(geometry);
        throw this.withDiagnostic(error, { ...this.fileDiagnostic(file, name, isMemoryCompressionEnabled() ? 'visible' : 'eager'),
          ...(this.options.byteStore ? { cacheFileName: 'geometry-cache-v3', cacheFormat: 'indexeddb-v3', cacheAdapter: 'indexeddb' } as const
            : { cacheFormat: 'committed-v2' } as const),
          ...(getVxlGeometrySourceIdentity(file) ? { cacheSourceBinding: 'captured' as const } : {}) }, directory);
      }
    });
  }

  async loadFromStorage(section: Section, vxlFileName: string): Promise<VxlGeometry | undefined> {
    if (this.options.committed) throw new Error('Committed geometry cache reads require the complete source VXL section set');
    let geometry = this.geometries.get(section);
    if (!geometry) {
      const identity = this.cacheDiagnostic(section, vxlFileName, 'eager');
      let stage: VxlCacheDiagnostic['stage'] = 'open-directory';
      let stream: DataStream | undefined, readStartPosition: number | undefined;
      try {
        const cacheDir = await this.getCacheDirectory();
        if (cacheDir) {
          stage = 'open-cache';
          const cacheFileName = identity.cacheFileName;
          const file = await cacheDir.openFile(cacheFileName);
          stream = file.stream;
          readStartPosition = stream.position;
          stage = 'deserialize-cache';
          geometry = asVxlGeometry(new BufferGeometrySerializer().unserialize(file.stream));
          this.set(section, geometry);
        }
      } catch (error) {
        if (stage === 'open-cache' && error instanceof FileNotFoundError) return undefined;
        throw attachVxlCacheDiagnostic(error, { ...identity, stage,
          ...(stream === undefined ? {} : { cacheBytes: stream.byteLength, readStartPosition, ...captureVxlCacheStream(stream) }),
        });
      }
    }
    return geometry;
  }

  async persistToStorage(section: Section, vxlFileName: string, serializedGeometry: ArrayBuffer): Promise<void> {
    if (this.options.committed) throw new Error('Committed geometry cache writes require the complete source VXL section set');
    const cacheDir = await this.getCacheDirectory();
    await cacheDir?.writeFile(
      new VirtualFile(new DataStream(serializedGeometry), this.getCacheFileName(vxlFileName, section.name)),
    );
    if (!this.geometries.has(section))
      this.set(section, asVxlGeometry(new BufferGeometrySerializer().unserialize(new DataStream(serializedGeometry))));
  }

  /** Disk handles reveal the allocation size before any geometry bytes are read. */
  async loadVisibleFromStorage(file: VxlFile, name: string, signal?: AbortSignal, quality = 1): Promise<MemoryResourceLease | undefined> {
    if (this.options.committed) {
      return withGeometryCacheSession(this.options.sessionSignal, signal, async signal => {
        const result = await this.readCommittedSet(file, name, quality, 'visible', signal);
        return typeof result === 'object' ? result : undefined;
      });
    }
    if (signal?.aborted) throw new DOMException('VXL cache read canceled', 'AbortError');
    let cacheDir: VxlGeometryCacheDirectory | undefined;
    try { cacheDir = await this.getCacheDirectory(); }
    catch (error) {
      if (file.sections[0]) attachVxlCacheDiagnostic(error, { ...this.cacheDiagnostic(file.sections[0], name, 'visible'), stage: 'open-directory' });
      throw error;
    }
    if (!cacheDir) return undefined;
    if (!cacheDir.getRawFile) throw new Error('Compressed geometry caching requires disk file handles');
    const sources: File[] = [];
    for (const section of file.sections) {
      try { sources.push(await cacheDir.getRawFile(this.getCacheFileName(name, section.name))); }
      catch (error) {
        if (error instanceof FileNotFoundError) return undefined;
        throw attachVxlCacheDiagnostic(error, { ...this.cacheDiagnostic(section, name, 'visible'), stage: 'open-cache' });
      }
    }
    const bytes = sources.reduce((total, source) => total + source.size, 0);
    const reservation = budget.reserveNow(bytes * 3, { label: `VXL cached ${name}`, stage: 'read', signal });
    try {
      for (let index = 0; index < sources.length; index++) {
        if (signal?.aborted) throw new DOMException('VXL cache read canceled', 'AbortError');
        const section = file.sections[index], source = sources[index];
        const identity = this.cacheDiagnostic(section, name, 'visible');
        let stage: VxlCacheDiagnostic['stage'] = 'read-cache';
        let stream: DataStream | undefined;
        try {
          const serialized = await source.arrayBuffer();
          stream = new DataStream(serialized);
          stage = 'deserialize-cache';
          this.set(section, asVxlGeometry(new BufferGeometrySerializer().unserialize(stream)));
        } catch (error) {
          throw attachVxlCacheDiagnostic(error, { ...identity, stage, cacheBytes: source.size,
            ...(stream === undefined ? {} : { readStartPosition: 0, ...captureVxlCacheStream(stream) }),
          });
        }
      }
      return reservation.commit(file, () => { for (const section of file.sections) this.remove(section); }, bytes * 2);
    } catch (error) {
      for (const section of file.sections) this.remove(section);
      throw error;
    } finally { reservation.release(); }
  }

  private async readCommittedSet(file: VxlFile, name: string, quality: number, readPath: VxlCacheDiagnostic['readPath'], signal?: AbortSignal): Promise<boolean | MemoryResourceLease> {
    checkCancelled(signal);
    if (this.options.byteStore) return this.readByteStoreSet(this.options.byteStore, file, name, quality, readPath, signal);
    this.initializeLegacyModelQuality(quality);
    const generation = this.clearGeneration;
    const builderVersion = currentBuilderVersion();
    const runtimeKey = this.runtimeKey(file, name, quality, builderVersion);
    let directory: VxlGeometryCacheDirectory | undefined;
    try { directory = await this.getCacheDirectory(); }
    catch (error) {
      this.withDiagnostic(error, { ...this.fileDiagnostic(file, name, readPath), stage: 'open-directory' }, directory);
      throw error;
    }
    checkCancelled(signal);
    if (generation !== this.clearGeneration)
      throw new DOMException('VXL geometry cache was cleared while opening storage', 'AbortError');
    if (!directory) return false;
    let identity: ReturnType<typeof createGeometryCacheIdentity>;
    try {
      requireCommittedDirectory(directory);
      identity = createGeometryCacheIdentity(file, name, this.activeMod, quality, builderVersion);
    } catch (error) { throw this.withDiagnostic(error, this.fileDiagnostic(file, name, readPath), directory); }
    const cacheDir = directory;
    const store = new CommittedVxlGeometryStore(cacheDir);
    try { return await store.withReadSet(identity, async committed => {
      const sources: Array<File | undefined> = [];
      if (committed) {
        for (const section of committed.sections) sources.push(section.file);
      } else {
        // Validate every existing section before accepting a partial legacy miss.
        // A missing sibling must never disguise an already observed 0B entry.
        for (const section of file.sections) {
          checkCancelled(signal);
          try { sources.push(await cacheDir.getRawFile(this.getCacheFileName(name, section.name))); }
          catch (error) {
            if (error instanceof FileNotFoundError) { sources.push(undefined); continue; }
            throw this.withDiagnostic(error, { ...this.cacheDiagnostic(section, name, readPath), stage: 'open-cache',
              cacheFormat: 'legacy', cacheSourceBinding: 'legacy-unversioned' }, cacheDir);
          }
        }
      }
      if (sources.length !== file.sections.length) throw new Error('Committed VXL geometry section count differs from the source');
      const missing = sources.some(source => source === undefined);
      const legacyQualityMismatch = !committed && quality !== this.legacyCompatibleModelQuality;
      const bytes = sources.reduce((total, source) => total + (source?.size ?? 0), 0);
      const reservation = readPath === 'visible' ? budget.reserveNow(bytes * 3, { label: `VXL cached ${name}`, stage: 'read', signal }) : undefined;
      const prepared: VxlGeometry[] = [];
      let installed: InstalledGeometrySet | undefined;
      try {
        for (let index = 0; index < sources.length; index++) {
          const source = sources[index];
          if (!source) continue;
          checkCancelled(signal);
          const section = file.sections[index];
          const diagnostic = this.cacheDiagnostic(section, name, readPath);
          let stream: DataStream | undefined;
          let stage: VxlCacheDiagnostic['stage'] = 'read-cache';
          try {
            const buffer = await source.arrayBuffer();
            checkCancelled(signal);
            stream = new DataStream(buffer);
            if (!committed && buffer.byteLength !== source.size)
              throw new GeometryCacheIntegrityError('Legacy geometry File size differs from the bytes actually read');
            stage = 'deserialize-cache';
            if (committed) validateCommittedVxlGeometrySection(committed.sections[index] as CommittedVxlGeometrySection, buffer);
            else {
              try { validateSerializedVxlGeometry(buffer); }
              catch (error) {
                if (!(error instanceof GeometryCacheFormatError)) throw error;
                throw new LegacyGeometryCacheRepairRequiredError(name, [section.name], buffer.byteLength === 0 ? 'zero-byte' : 'invalid-format', error);
              }
            }
            if (!missing && !legacyQualityMismatch) prepared.push(asVxlGeometry(new BufferGeometrySerializer().unserialize(stream)));
          } catch (error) {
            if (committed) noteCommittedVxlGeometrySectionReadFailure(error, cacheDir, identity.key, committed.generation, index, source);
            throw this.withDiagnostic(error, { ...diagnostic, stage, cacheBytes: source.size,
              cacheFormat: committed ? 'committed-v2' : 'legacy',
              cacheSourceBinding: committed ? 'captured' : 'legacy-unversioned', storedBytes: source.size,
              ...(committed ? { cacheGeneration: committed.generation, cacheCommitStage: 'read-section' as const,
                cacheExpectedBytes: committed.sections[index].bytes, cacheMemberKind: 'section' as const, cacheSectionIndex: index,
                ...getCommittedVxlGeometryPriorVerification(cacheDir, identity.key, committed.generation),
              } : {}),
              ...(stream === undefined ? {} : { readStartPosition: 0, ...captureVxlCacheStream(stream) }),
            }, cacheDir);
          }
        }
        if (legacyQualityMismatch && sources.some(source => source !== undefined))
          throw this.withDiagnostic(new LegacyGeometryCacheRepairRequiredError(name, file.sections.map(section => section.name), 'requires-quality-rebuild'),
            { ...this.fileDiagnostic(file, name, readPath), cacheFormat: 'legacy', cacheSourceBinding: 'legacy-unversioned' }, cacheDir);
        if (missing) return false;
        checkCancelled(signal);
        if (generation !== this.clearGeneration) throw new DOMException('VXL geometry cache was cleared during reading', 'AbortError');
        if (builderVersion !== currentBuilderVersion()) throw new DOMException('VXL geometry builder changed during reading', 'AbortError');
        if (runtimeKey !== this.runtimeKey(file, name, quality, builderVersion))
          throw new DOMException('VXL source identity changed during reading', 'AbortError');
        if (committed) noteCommittedVxlGeometryReadVerification(cacheDir, identity.key, committed.generation);
        installed = this.installSet(file, prepared, runtimeKey);
        if (!reservation) return true;
        const ownedSet = installed;
        const lease = reservation.commit(file, () => { this.removeInstalledSet(file, ownedSet); }, bytes * 2);
        return this.trackCommittedRead(file, lease);
      } catch (error) {
        if (installed) this.removeInstalledSet(file, installed);
        else for (const geometry of prepared) disposeGeometry(geometry);
        throw error;
      } finally { reservation?.release(); }
    }, signal); }
    catch (error) {
      const diagnosed = this.withDiagnostic(error, { ...this.fileDiagnostic(file, name, readPath),
        cacheFormat: 'committed-v2', ...(getVxlGeometrySourceIdentity(file) ? { cacheSourceBinding: 'captured' as const } : {}) }, cacheDir);
      const target = store.getRepairTarget(error);
      if (target) {
        const repair = new CommittedGeometryCacheRepairRequiredError(name, file.sections.map(section => section.name), target, diagnosed);
        this.observedRepairs.set(repair, { directory: cacheDir, runtimeKey });
        throw repair;
      }
      throw diagnosed;
    }
  }

  private async readByteStoreSet(store: IndexedDbVxlGeometryStore, file: VxlFile, name: string, quality: number,
    readPath: VxlCacheDiagnostic['readPath'], signal?: AbortSignal): Promise<boolean | MemoryResourceLease> {
    const builderVersion = currentBuilderVersion();
    const runtimeKey = this.runtimeKey(file, name, quality, builderVersion);
    const diagnostic = this.fileDiagnostic(file, name, readPath);
    const identity = createGeometryCacheIdentity(file, name, this.activeMod, quality, builderVersion);
    const checkCurrent = (): void => {
      checkCancelled(signal);
      if (builderVersion !== currentBuilderVersion() || runtimeKey !== this.runtimeKey(file, name, quality, builderVersion))
        throw new DOMException('VXL geometry source or lifecycle changed while reading storage', 'AbortError');
    };
    let migrationPublication = false;
    const install = async (sections: readonly GeometrySectionRead[], migration: boolean): Promise<boolean | MemoryResourceLease> => {
      const bytes = sections.reduce((total, section) => total + section.bytes, 0);
      const reservation = readPath === 'visible'
        ? budget.reserveNow(bytes * (migration ? 4 : 3), { label: `VXL cached ${name}`, stage: 'read', signal }) : undefined;
      const prepared: VxlGeometry[] = [];
      const migrationBuffers: ArrayBuffer[] = [];
      let installed: InstalledGeometrySet | undefined;
      try {
        for (const section of sections) {
          checkCurrent();
          const buffer = await section.read(signal);
          prepared.push(asVxlGeometry(new BufferGeometrySerializer().unserialize(new DataStream(buffer))));
          if (migration) migrationBuffers.push(buffer);
        }
        checkCurrent();
        if (migration) {
          migrationPublication = true;
          await store.publishSet(identity, migrationBuffers, signal);
        }
        checkCurrent();
        installed = this.installSet(file, prepared, runtimeKey);
        const ownedSet = installed;
        return reservation
          ? this.trackCommittedRead(file, reservation.commit(file, () => this.removeInstalledSet(file, ownedSet), bytes * 2))
          : true;
      } catch (error) {
        if (installed) this.removeInstalledSet(file, installed);
        else for (const geometry of prepared) disposeGeometry(geometry);
        throw error;
      } finally { reservation?.release(); }
    };
    const v3Diagnostic = { ...diagnostic, cacheFileName: 'geometry-cache-v3', cacheFormat: 'indexeddb-v3',
      cacheAdapter: 'indexeddb', cacheSourceBinding: 'captured' } as const;
    try {
      const cached = await store.readSet(identity, signal);
      if (cached) return await install(cached.sections, false);
    } catch (error) {
      const failure = this.withDiagnostic(error, v3Diagnostic);
      if (!(error instanceof IndexedDbVxlGeometryIntegrityError)) throw failure;
      checkCurrent();
      this.options.onCacheRecovery?.(failure, file, readPath);
      return false;
    }
    let directory: VxlGeometryCacheDirectory | undefined;
    try {
      directory = await this.getCacheDirectory();
      checkCurrent();
      if (!directory) return false;
      requireCommittedDirectory(directory);
      const root = directory;
      return await new CommittedVxlGeometryStore(root, true).withReadSet(identity, async legacy => {
        if (!legacy) return false;
        const sections = legacy.sections.map(section => ({
          bytes: section.bytes,
          read: async (): Promise<ArrayBuffer> => {
            let buffer: ArrayBuffer | undefined;
            try {
              buffer = await section.file.arrayBuffer();
              validateCommittedVxlGeometrySection(section, buffer);
              return buffer;
            } catch (error) {
              noteGeometryCacheBodyDiagnostic(error, { memberKind: 'section', expectedBytes: section.bytes,
                ...(buffer ? { status: buffer.byteLength ? 'read' as const : 'empty' as const, actualBytes: buffer.byteLength }
                  : geometryCacheBodyError(error)) });
              noteCommittedVxlGeometrySectionReadFailure(error, root, identity.key, legacy.generation, section.index, section.file);
              throw this.withDiagnostic(error, { ...diagnostic, cacheFormat: 'committed-v2',
                cacheSourceBinding: 'captured', cacheCommitStage: 'read-section', cacheMemberKind: 'section',
                cacheGeneration: legacy.generation, cacheSectionIndex: section.index, cacheExpectedBytes: section.bytes,
                storedBytes: section.file.size }, root);
            }
          },
        }));
        return install(sections, true);
      }, signal);
    } catch (error) {
      if (migrationPublication) throw this.withDiagnostic(error, v3Diagnostic);
      const failure = this.withDiagnostic(error, { ...diagnostic, cacheFormat: 'committed-v2', cacheSourceBinding: 'captured' }, directory);
      if (!primaryErrorChain(error).some(cause =>
        cause instanceof GeometryCacheIntegrityError || cause instanceof GeometryCacheFormatError || cause instanceof GeometryCacheSelectionError ||
        cause instanceof GeometryCacheCapabilityError || cause instanceof FileNotFoundError ||
        (cause instanceof DOMException && ['NotFoundError', 'NotReadableError'].includes(cause.name)))) throw failure;
      checkCurrent();
      this.options.onCacheRecovery?.(failure, file, readPath);
      return false;
    }
  }

  private trackCommittedRead(file: VxlFile, lease: MemoryResourceLease): MemoryResourceLease {
    const tracked = new MemoryResourceLease(lease.bytes, () => {
      if (this.committedReadLeases.get(file) === tracked) this.committedReadLeases.delete(file);
      lease.release();
    });
    this.committedReadLeases.set(file, tracked);
    return tracked;
  }

  private runtimeKey(file: VxlFile, name: string, quality: number, builderVersion = currentBuilderVersion()): string {
    const source = getVxlGeometrySourceIdentity(file);
    return JSON.stringify([source?.sha256 ?? null, source?.bytes ?? null, name, this.activeMod ?? null,
      quality, builderVersion, this.clearGeneration, file.sections.map(section => {
        let token = this.sectionRuntimeIds.get(section);
        if (token === undefined) { token = ++this.nextSectionRuntimeId; this.sectionRuntimeIds.set(section, token); }
        return [section.name, token];
      })]);
  }

  private installSet(file: VxlFile, prepared: readonly VxlGeometry[], runtimeKey: string): InstalledGeometrySet {
    if (prepared.length !== file.sections.length) throw new Error('Prepared geometry section count differs from the source');
    const previous = this.installedSets.get(file);
    if (previous) this.removeInstalledSet(file, previous);
    for (const section of file.sections) this.remove(section);
    for (let index = 0; index < prepared.length; index++) this.set(file.sections[index], prepared[index]);
    const installed = Object.freeze({ sections: Object.freeze([...file.sections]), geometries: Object.freeze([...prepared]), runtimeKey });
    this.installedSets.set(file, installed);
    this.installedRuntimeKeys.set(file, runtimeKey);
    return installed;
  }

  private removeInstalledSet(file: VxlFile, installed: InstalledGeometrySet): void {
    for (let index = 0; index < installed.sections.length; index++)
      if (this.geometries.get(installed.sections[index]) === installed.geometries[index]) this.remove(installed.sections[index]);
    if (this.installedSets.get(file) === installed) {
      this.installedSets.delete(file);
      this.installedRuntimeKeys.delete(file);
    }
  }

  private fileDiagnostic(file: VxlFile, name: string, readPath: VxlCacheDiagnostic['readPath']): VxlCacheDiagnostic {
    const { sectionIndex: _sectionIndex, ...source } = getVxlSectionSource(file.sections[0] ?? {});
    return { schemaVersion: 1, stage: 'open-cache', readPath, vxlFileName: name, sectionName: '',
      cacheFileName: 'geometry-cache-v2', activeMod: this.activeMod ?? '<none>', ...source };
  }

  /** Optional scalar diagnostics cannot replace the original thrown value. */
  private withDiagnostic<T>(error: T, fallback: VxlCacheDiagnostic, directory?: VxlGeometryCacheDirectory): T {
    try {
      const base = getVxlCacheDiagnostic(error) ?? fallback;
      const committed = getCommittedVxlGeometryDiagnostic(error);
      const directoryRuntime = getStorageRuntimeDiagnostic(directory);
      let runtime = getStorageRuntimeDiagnostic(error);
      let current: unknown = error;
      const seen = new Set<object>();
      for (let depth = 0; depth < 8 && current && typeof current === 'object' && !seen.has(current); depth++) {
        seen.add(current);
        const observed = getStorageRuntimeDiagnostic(current);
        if (observed) runtime = { ...observed, ...runtime, schemaVersion: 1 };
        const cause = Object.getOwnPropertyDescriptor(current, 'cause');
        current = cause && 'value' in cause ? cause.value : undefined;
      }
      const adapter = runtime?.adapter ?? directoryRuntime?.adapter;
      const writerStrategy = runtime?.writerStrategy ?? directoryRuntime?.writerStrategy;
      const diagnostic: VxlCacheDiagnostic = { ...base,
        ...(committed ?? {}),
        ...(adapter ? { cacheAdapter: adapter } : {}),
        ...(writerStrategy ? { cacheWriterStrategy: writerStrategy } : {}),
        ...(committed ? { cacheSourceBinding: 'captured' as const } : {}),
        ...(error instanceof LegacyGeometryCacheRepairRequiredError ? { legacyRepairReason: error.request.reason } : {}),
      };
      return attachVxlCacheDiagnostic(error, diagnostic);
    } catch { return error; }
  }

  private cacheDiagnostic(section: Section, name: string, readPath: VxlCacheDiagnostic['readPath']): VxlCacheDiagnostic {
    return {
      schemaVersion: 1, stage: 'open-cache', readPath, vxlFileName: name, sectionName: section.name,
      cacheFileName: this.getCacheFileName(name, section.name), activeMod: this.activeMod ?? '<none>',
      ...getVxlSectionSource(section),
    };
  }

  async clearStorage(): Promise<void> {
    if (this.options.committed) throw new Error('Committed geometry cache cleanup requires explicit coordinated maintenance');
    await this.clearStorageFiles();
  }

  async clearOtherModStorage(): Promise<void> {
    if (this.options.committed) return;
    const activeCachePrefix = i.cacheFilePrefix + this.getModPrefix();
    await this.clearStorageFiles((entry) => !entry.startsWith(activeCachePrefix));
  }

  async clearStorageFiles(shouldDelete: (entry: string) => boolean = () => !0): Promise<void> {
    if (this.options.committed) throw new Error('Committed geometry cache cleanup requires explicit coordinated maintenance');
    const cacheDir = await this.getCacheDirectory();
    if (cacheDir)
      for await (const entry of cacheDir.getEntries())
        entry.startsWith(i.cacheFilePrefix) && shouldDelete(entry) && (await cacheDir.deleteFile(entry));
  }

  private getCacheDirectory(): Promise<VxlGeometryCacheDirectory | undefined> {
    const provider = this.cacheDirectoryProvider;
    if (!provider) return Promise.resolve(this.cacheDir);
    if (!this.cacheDirectoryPromise) {
      const opening = Promise.resolve().then(provider).then(directory => {
        checkCancelled(this.options.sessionSignal);
        if (this.options.committed && !directory)
          throw new GeometryCacheCapabilityError('The selected geometry cache directory provider returned no disk directory');
        return directory;
      });
      this.cacheDirectoryPromise = opening;
      void opening.then(
        directory => { if (this.cacheDirectoryPromise === opening) this.cacheDir = directory; },
        () => { if (this.cacheDirectoryPromise === opening) this.cacheDirectoryPromise = undefined; },
      );
    }
    return this.cacheDirectoryPromise;
  }

  getCacheFileName(vxlFileName: string, sectionName: string): string {
    const modPrefix = this.getModPrefix();
    return '' + i.cacheFilePrefix + modPrefix + vxlFileName.replace('.vxl', '') + '_' + sectionName;
  }

  getModPrefix(): string {
    return this.activeMod ? this.activeMod + '#' : '#';
  }

  clear(): void {
    this.clearGeneration++;
    this.installedRuntimeKeys = new WeakMap();
    this.installedSets = new WeakMap();
    for (const [file, lease] of [...this.committedReadLeases]) {
      lease.release();
      budget.remove(file);
    }
    (this.geometries.forEach((geometry) => {
      geometry.dispose();
      for (const name of Object.keys(geometry.attributes)) geometry.removeAttribute(name);
    }),
      this.geometries.clear());
  }

  get(section: Section): VxlGeometry | undefined {
    checkCancelled(this.options.sessionSignal);
    return this.geometries.get(section);
  }

  set(section: Section, geometry: VxlGeometry): void {
    checkCancelled(this.options.sessionSignal);
    this.geometries.set(section, geometry);
  }

  remove(section: Section): void {
    const geometry = this.geometries.get(section);
    if (!geometry) return;
    geometry.dispose();
    for (const name of Object.keys(geometry.attributes)) geometry.removeAttribute(name);
    this.geometries.delete(section);
  }
}
__export_VxlGeometryCache = i;
export { __export_VxlGeometryCache as VxlGeometryCache };
