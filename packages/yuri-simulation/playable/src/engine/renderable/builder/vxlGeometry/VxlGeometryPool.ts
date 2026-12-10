import { VxlFile } from '../../../../data/VxlFile';
import type { Section } from '../../../../data/vxl/Section';
import { ModelQuality } from '../../entity/unit/ModelQuality';
import { isNotNullOrUndefined } from '../../../../util/typeGuard';
import * as VxlGeometryMonotoneBuilderModule from './VxlGeometryMonotoneBuilder';
import type { VxlGeometry } from './VxlGeometryTypes';
import { isMemoryCompressionEnabled } from '../../../../util/MemoryCompressionRuntime';
import { memoryCompressionResourceBudget as budget, type MemoryResourceLease } from '../../../../util/MemoryResourceBudget';
import type { workerHostApi } from '../../../../worker/workerHost';
import { getCompactVxlGeometryLimits, validateCompactVxlGeometryPlan, type CompactVxlGeometryPlan } from './CompactVxlGeometry';
import { CommittedGeometryCacheRepairRequiredError, type CommittedGeometryCacheRepairRequest } from '../../../gfx/geometry/CommittedGeometryCacheRepairRequiredError';
import {
  LegacyGeometryCacheRepairRequiredError, type LegacyGeometryCacheRepairRequest,
} from '../../../gfx/geometry/LegacyGeometryCacheRepairRequiredError';
import {
  getGeometryCacheRepairDiagnostic, recordGeometryCacheRepairDiagnostic,
  type GeometryCacheRepairDiagnostic,
} from '../../../../diagnostics/GeometryCacheRepairDiagnostic';
import type { ToyGeometryRecovery, ToyGeometryRecoveryAttempt } from '../../../../diagnostics/ToyGeometryRecovery';

export interface VxlGeometryCache {
  readonly committedEnabled?: boolean;
  initializeLegacyModelQuality?(quality: number): void;
  captureSetIdentity?(file: VxlFile, name: string, quality: number, memoryCompression: boolean): string;
  captureInstalledSetDisposer?(file: VxlFile, expectedIdentity: string): (() => void) | undefined;
  loadSetFromStorage?(file: VxlFile, name: string, quality: number, signal?: AbortSignal): Promise<boolean>;
  persistSetToStorage?(file: VxlFile, name: string, quality: number, buffers: readonly ArrayBuffer[], signal?: AbortSignal, expectedIdentity?: string): Promise<void>;
  repairSetToStorage?(file: VxlFile, name: string, quality: number, buffers: readonly ArrayBuffer[], error: CommittedGeometryCacheRepairRequiredError,
    signal?: AbortSignal, expectedIdentity?: string, beforeSelection?: () => void): Promise<void>;
  noteRepairOutcome?(error: CommittedGeometryCacheRepairRequiredError, completed: boolean): void;
  loadVisibleFromStorage?(file: VxlFile, name: string, signal?: AbortSignal, quality?: number): Promise<MemoryResourceLease | undefined>;
  loadFromStorage(section: Section, vxlFileName: string): Promise<VxlGeometry | undefined>;
  persistToStorage(section: Section, vxlFileName: string, serializedGeometry: ArrayBuffer): Promise<void>;
  clear(): void;
  clearStorage(): Promise<void>;
  clearOtherModStorage(): Promise<void>;
  get(section: Section): VxlGeometry | undefined;
  set(section: Section, geometry: VxlGeometry): void;
  remove?(section: Section): void;
}

export interface LegacyGeometryCacheRepairProgress {
  readonly fileName: string;
  readonly stage: 'generate' | 'persist' | 'complete' | 'failed';
  readonly cancel?: () => void;
}

export interface VxlGeometryPoolOptions {
  readonly workers?: typeof workerHostApi;
  readonly cacheRecovery?: ToyGeometryRecovery;
  readonly sessionSignal?: AbortSignal;
  readonly confirmLegacyRepair?: (request: LegacyGeometryCacheRepairRequest, signal?: AbortSignal) => Promise<boolean>;
  readonly confirmCommittedRepair?: (request: CommittedGeometryCacheRepairRequest, error: unknown, signal?: AbortSignal) => Promise<boolean>;
  readonly onRepairProgress?: (progress: LegacyGeometryCacheRepairProgress) => void;
  readonly onRepairFailure?: (failure: { readonly fileName: string; readonly error: unknown }) =>
    Promise<'acknowledged' | 'dismissed' | 'session-ended' | 'unavailable'>;
}

type GeometryRepairError = LegacyGeometryCacheRepairRequiredError | CommittedGeometryCacheRepairRequiredError;
type RepairPersistence = (buffers: ArrayBuffer[], signal?: AbortSignal) => Promise<void>;
interface RepairConsumer { readonly signal?: AbortSignal; readonly residencySignal?: AbortSignal; }
interface RepairPreparation {
  readonly identity?: string;
  diagnostic(): Readonly<GeometryCacheRepairDiagnostic> | undefined;
  finish(consumer: RepairConsumer, accepted: boolean): void;
  retainWarm(lease: MemoryResourceLease | undefined): void;
}
interface PendingRepair {
  promise: Promise<RepairPreparation>;
  readonly consumers: Set<RepairConsumer>;
  retained: boolean;
  settled: boolean;
  result?: RepairPreparation;
}

type VxlGeometryBuilder = {
  build(section: Section): VxlGeometry;
};

type VxlGeometryBuilderConstructor = new () => VxlGeometryBuilder;

const VxlGeometryMonotoneBuilder =
  VxlGeometryMonotoneBuilderModule.VxlGeometryMonotoneBuilder as VxlGeometryBuilderConstructor;

let __export_VxlGeometryPool: typeof i;
class i {
  cache: VxlGeometryCache;
  modelQuality: ModelQuality;
  private readonly visibleFiles = new Map<VxlFile, MemoryResourceLease>();
  private readonly visibleIdentities = new WeakMap<VxlFile, string>();
  private readonly legacyRepairs = new WeakMap<VxlFile, PendingRepair>();
  private legacyRepairTail: Promise<void> = Promise.resolve();
  private readonly repairControllers = new Set<AbortController>();
  private readonly repairCancellationObservers = new WeakMap<AbortController, () => void>();
  private preparationEpoch = 0;
  private memoryCompressionMode = isMemoryCompressionEnabled();

  constructor(cache: VxlGeometryCache, modelQuality = ModelQuality.High, private readonly options: VxlGeometryPoolOptions = {}) {
    ((this.cache = cache), (this.modelQuality = modelQuality));
    if (cache.committedEnabled === true) cache.initializeLegacyModelQuality?.(modelQuality);
  }

  setModelQuality(modelQuality: ModelQuality): void {
    const changed = modelQuality !== this.modelQuality;
    this.modelQuality = modelQuality;
    if (changed && this.cache.committedEnabled === true) this.clear();
  }

  getModelQuality(): ModelQuality {
    return this.modelQuality;
  }

  /** Cold generation must still own the voxels represented by the captured source. */
  assertGenerationSource(file: VxlFile): void {
    if (this.cache.committedEnabled !== true) return;
    const released = (): Error => new Error('VXL source data was released before geometry generation');
    if (!Number.isSafeInteger(file.voxelCount) || file.voxelCount < 0) throw released();
    let voxels = 0;
    for (const section of file.sections) {
      if (!Array.isArray(section.spans)) throw released();
      for (const span of section.spans) {
        if (!span || !Array.isArray(span.voxels)) throw released();
        voxels += span.voxels.length;
        if (!Number.isSafeInteger(voxels)) throw released();
      }
    }
    if (voxels !== file.voxelCount) throw released();
  }

  async loadFromStorage(vxlFile: VxlFile, vxlFileName: string, signal?: AbortSignal): Promise<boolean> {
    const memoryCompression = this.synchronizeBuilderMode();
    const epoch = this.preparationEpoch;
    if (this.cache.committedEnabled === true && this.cache.loadSetFromStorage) {
      const quality = this.modelQuality;
      try {
        const loaded = await this.cache.loadSetFromStorage(vxlFile, vxlFileName, quality, signal);
        this.checkPreparation(signal, quality, epoch, memoryCompression);
        return loaded;
      } catch (error) {
        if (!(error instanceof LegacyGeometryCacheRepairRequiredError) && !(error instanceof CommittedGeometryCacheRepairRequiredError)) throw error;
        this.checkPreparation(signal, quality, epoch, memoryCompression);
        const consumer = { signal };
        const prepared = await this.repairFile(vxlFile, vxlFileName, error, this.options.workers, signal, false, quality, memoryCompression, consumer);
        this.acceptRepairPreparation(prepared, consumer, vxlFile, vxlFileName, quality, epoch, memoryCompression, prepared.identity);
        return true;
      }
    }
    const geometries = await Promise.all(
      vxlFile.sections.map((section) => this.cache.loadFromStorage(section, vxlFileName)),
    );
    return geometries.every(isNotNullOrUndefined);
  }

  beginCacheRecovery(file: VxlFile, readPath: 'eager' | 'visible'): ToyGeometryRecoveryAttempt | undefined {
    return this.options.cacheRecovery?.begin(file, readPath);
  }

  async persistToStorage(vxlFile: VxlFile, vxlFileName: string, serializedGeometries: ArrayBuffer[], signal?: AbortSignal,
    quality = this.modelQuality, expectedMemoryCompression = isMemoryCompressionEnabled(), expectedIdentity?: string): Promise<void> {
    if (this.cache.committedEnabled === true && this.cache.persistSetToStorage) {
      this.synchronizeBuilderMode();
      this.checkPreparation(signal, quality, undefined, expectedMemoryCompression);
      this.checkGenerationIdentity(vxlFile, vxlFileName, quality, expectedMemoryCompression, expectedIdentity);
      await this.cache.persistSetToStorage(vxlFile, vxlFileName, quality, serializedGeometries, signal, expectedIdentity);
      return;
    }
    for (let index = 0; index < vxlFile.sections.length; index++) {
      const section = vxlFile.sections[index];
      await this.cache.persistToStorage(section, vxlFileName, serializedGeometries[index]);
    }
  }

  clear(): void {
    if (this.cache.committedEnabled === true) {
      this.preparationEpoch++;
      this.memoryCompressionMode = isMemoryCompressionEnabled();
      for (const controller of this.repairControllers) {
        this.repairCancellationObservers.get(controller)?.();
        controller.abort();
      }
    }
    for (const file of [...this.visibleFiles.keys()]) this.removeFile(file);
    this.cache.clear();
  }

  async prepareVisibleFile(file: VxlFile, name: string, workers: typeof workerHostApi, signal?: AbortSignal,
    residencySignal?: AbortSignal): Promise<void> {
    if (residencySignal?.aborted) throw new DOMException('VXL resource residency ended', 'AbortError');
    const memoryCompression = this.synchronizeBuilderMode();
    const quality = this.modelQuality;
    this.checkPreparation(signal, quality, undefined, memoryCompression);
    const expectedIdentity = this.captureGenerationIdentity(file, name, quality, memoryCompression);
    if (this.visibleFiles.has(file)) {
      if (this.cache.committedEnabled !== true || this.visibleIdentities.get(file) === expectedIdentity) {
        this.legacyRepairs.get(file)?.result?.retainWarm(this.visibleFiles.get(file));
        return;
      }
      this.removeFile(file);
    }
    const epoch = this.preparationEpoch;
    let cached: MemoryResourceLease | undefined;
    try { cached = this.cache.committedEnabled === true
      ? await this.cache.loadVisibleFromStorage?.(file, name, signal, quality)
      : await this.cache.loadVisibleFromStorage?.(file, name, signal); }
    catch (error) {
      if (this.cache.committedEnabled !== true || (!(error instanceof LegacyGeometryCacheRepairRequiredError) && !(error instanceof CommittedGeometryCacheRepairRequiredError))) throw error;
      this.checkPreparation(signal, quality, epoch, memoryCompression);
      const consumer = { signal, residencySignal };
      const prepared = await this.repairFile(file, name, error, workers, signal, true, quality, memoryCompression, consumer, residencySignal);
      // An accepted repair can finish after its viewport consumer has left.
      // Keep the verified durable selection, but never mount or retain the
      // prepared CPU set for an obsolete consumer.
      this.acceptRepairPreparation(prepared, consumer, file, name, quality, epoch, memoryCompression, expectedIdentity);
      return;
    }
    try {
      this.checkPreparation(signal, quality, epoch, memoryCompression);
      this.checkGenerationIdentity(file, name, quality, memoryCompression, expectedIdentity);
    }
    catch (error) {
      if (cached) {
        cached.release();
        if (epoch === this.preparationEpoch) budget.remove(file);
      }
      throw error;
    }
    if (cached) { this.rememberVisibleFile(file, cached, expectedIdentity); return; }
    const recovery = this.beginCacheRecovery(file, 'visible');
    try {
      await this.prepareGeneratedVisibleFile(file, name, workers, signal, quality, recovery?.beginPublish, epoch, expectedIdentity);
      recovery?.complete();
    } catch (error) {
      recovery?.fail(error, signal?.aborted || residencySignal?.aborted || this.options.sessionSignal?.aborted ||
        epoch !== this.preparationEpoch);
      throw error;
    }
  }

  /** Only a real absent cache or the explicit repair action enters generation. */
  private async prepareGeneratedVisibleFile(file: VxlFile, name: string, workers: typeof workerHostApi, signal?: AbortSignal,
    quality = this.modelQuality, beforePersist?: () => void, epoch = this.preparationEpoch, capturedIdentity?: string, repairPersist?: RepairPersistence): Promise<void> {
    if (isMemoryCompressionEnabled()) {
      await this.prepareCompactVisibleFile(file, name, workers, signal, quality, beforePersist, epoch, capturedIdentity, repairPersist);
      return;
    }
    this.assertGenerationSource(file);
    const expectedIdentity = capturedIdentity ?? this.captureGenerationIdentity(file, name, quality, false);
    // Internal voxel faces are never emitted by the monotone builder. Counting
    // exposed unit faces avoids reserving a whole solid volume as separate cubes.
    // Four vertices * 9 float32 attributes + 6 uint32 indices = 168 bytes/face.
    // Three copies cover serialized output, deserialized CPU arrays and GPU arrays.
    const maximumBytes = Math.max(1, this.countExposedFaces(file)) * 168 * 3 + file.sections.length * 2048;
    const reservation = budget.reserveNow(maximumBytes, { label: `VXL geometry ${name}`, stage: 'decode', signal });
    let disposePrepared: (() => void) | undefined;
    let ownedLease: MemoryResourceLease | undefined;
    try {
      await workers.runIsolatedVxlTask(async (worker) => {
        if (signal?.aborted) throw new DOMException('VXL preparation canceled', 'AbortError');
        this.assertGenerationSource(file);
        const buffers = await worker.generateVxlGeometry(file, quality);
        if (signal?.aborted) throw new DOMException('VXL preparation canceled', 'AbortError');
        const retainedBytes = buffers.reduce((total, buffer) => total + buffer.byteLength * 2, 0);
        if (retainedBytes > maximumBytes) throw new Error(`VXL geometry allocation exceeded its reserved bound: ${name}`);
        this.checkPreparation(signal, quality, epoch, false);
        this.checkGenerationIdentity(file, name, quality, false, expectedIdentity);
        beforePersist?.();
        if (repairPersist) await repairPersist(buffers, signal);
        else await this.persistToStorage(file, name, buffers, signal, quality, false, expectedIdentity);
        disposePrepared = expectedIdentity === undefined ? undefined : this.cache.captureInstalledSetDisposer?.(file, expectedIdentity);
        this.checkPreparation(signal, quality, epoch, false);
        this.checkGenerationIdentity(file, name, quality, false, expectedIdentity);
        ownedLease = reservation.commit(file, disposePrepared ?? this.geometryDisposer(file), retainedBytes);
        this.rememberVisibleFile(file, ownedLease, expectedIdentity);
      }, signal);
    } catch (error) {
      if (this.cache.committedEnabled === true) this.cleanupPrepared(file, ownedLease, disposePrepared);
      else {
        if (this.visibleFiles.has(file)) this.removeFile(file);
        else for (const section of file.sections) this.cache.remove?.(section);
      }
      throw error;
    } finally { reservation.release(); }
  }

  private async prepareCompactVisibleFile(file: VxlFile, name: string, workers: typeof workerHostApi, signal?: AbortSignal,
    quality = this.modelQuality, beforePersist?: () => void, epoch = this.preparationEpoch, capturedIdentity?: string, repairPersist?: RepairPersistence): Promise<void> {
    this.assertGenerationSource(file);
    const expectedIdentity = capturedIdentity ?? this.captureGenerationIdentity(file, name, quality, true);
    const lowQuality = quality === ModelQuality.Low;
    const plans: CompactVxlGeometryPlan[] = [];
    const checkAbort = (): void => {
      this.checkPreparation(signal, quality, epoch, true);
      this.checkGenerationIdentity(file, name, quality, true, expectedIdentity);
    };
    for (const section of file.sections) {
      checkAbort();
      const faces = this.countExposedFaces(file, section);
      const limit = getCompactVxlGeometryLimits(section, lowQuality, faces);
      const planning = budget.reserveNow(limit.scratchBytes, { label: `VXL cold planning ${name}/${section.name}`, stage: 'decode', signal });
      let plan: CompactVxlGeometryPlan | undefined;
      try {
        this.assertGenerationSource(file);
        await workers.runIsolatedVxlTask(async worker => {
          this.assertGenerationSource(file);
          plan = await worker.planVxlGeometry(section.toPlain(), quality);
          checkAbort();
        }, signal);
        // runIsolatedVxlTask resolves only after Thread.terminate, so no count
        // worker owns planning buffers when this reservation is returned.
      } finally { planning.release(); }
      if (!plan) throw new Error('Compact VXL worker returned no plan');
      validateCompactVxlGeometryPlan(section, lowQuality, plan);
      if (plan.rawVertexCount > faces * 4 || plan.scratchBytes > limit.scratchBytes)
        throw new Error('Compact VXL planning exceeded its exposed-face bound');
      plans.push(plan);
    }
    checkAbort();
    const serializedBytes = plans.reduce((total, plan) => total + plan.serializedBytes, 0);
    const workerPeak = serializedBytes + Math.max(0, ...plans.map(plan => plan.scratchBytes + plan.cpuBytes));
    // Sequential worker scratch + output is a different phase from main
    // serialized + CPU + future GPU. Reserve their maximum, not their sum.
    const maximumBytes = Math.max(workerPeak, serializedBytes * 3);
    if (!Number.isSafeInteger(maximumBytes)) throw new RangeError('Compact VXL allocation size is not a safe integer');
    const reservation = budget.reserveNow(maximumBytes, { label: `VXL geometry ${name}`, stage: 'decode', signal });
    let disposePrepared: (() => void) | undefined;
    let ownedLease: MemoryResourceLease | undefined;
    try {
      const buffers: ArrayBuffer[] = [];
      for (let index = 0; index < file.sections.length; index++) {
        checkAbort();
        this.assertGenerationSource(file);
        await workers.runIsolatedVxlTask(async worker => {
          this.assertGenerationSource(file);
          const buffer = await worker.generatePlannedVxlGeometry(file.sections[index].toPlain(), quality, plans[index]);
          if (buffer.byteLength !== plans[index].serializedBytes) throw new Error('Compact VXL worker output differs from its allocation plan');
          buffers.push(buffer);
          checkAbort();
        }, signal);
      }
      // Every generation worker has terminated before CPU deserialization or
      // persistence. The original three-copy main admission remains covered.
      checkAbort();
      beforePersist?.();
      if (repairPersist) await repairPersist(buffers, signal);
      else await this.persistToStorage(file, name, buffers, signal, quality, true, expectedIdentity);
      disposePrepared = expectedIdentity === undefined ? undefined : this.cache.captureInstalledSetDisposer?.(file, expectedIdentity);
      checkAbort();
      ownedLease = reservation.commit(file, disposePrepared ?? this.geometryDisposer(file), serializedBytes * 2);
      this.rememberVisibleFile(file, ownedLease, expectedIdentity);
    } catch (error) {
      if (this.cache.committedEnabled === true) this.cleanupPrepared(file, ownedLease, disposePrepared);
      else {
        if (this.visibleFiles.has(file)) this.removeFile(file);
        else for (const section of file.sections) this.cache.remove?.(section);
      }
      throw error;
    } finally { reservation.release(); }
  }

  private checkPreparation(signal: AbortSignal | undefined, quality: number, epoch?: number, memoryCompression?: boolean): void {
    if (signal?.aborted || (this.cache.committedEnabled === true && this.options.sessionSignal?.aborted))
      throw new DOMException('VXL preparation canceled', 'AbortError');
    if (this.cache.committedEnabled === true && quality !== this.modelQuality)
      throw new DOMException('VXL model quality changed during preparation', 'AbortError');
    if (this.cache.committedEnabled === true && epoch !== undefined && epoch !== this.preparationEpoch)
      throw new DOMException('VXL preparation became obsolete when its pool was cleared', 'AbortError');
    if (this.cache.committedEnabled === true && memoryCompression !== undefined && memoryCompression !== isMemoryCompressionEnabled())
      throw new DOMException('VXL geometry builder changed during preparation', 'AbortError');
  }

  private synchronizeBuilderMode(): boolean {
    const current = isMemoryCompressionEnabled();
    if (this.cache.committedEnabled === true && current !== this.memoryCompressionMode) this.clear();
    return current;
  }

  captureGenerationIdentity(file: VxlFile, name: string, quality = this.modelQuality, memoryCompression = isMemoryCompressionEnabled()): string | undefined {
    if (this.cache.committedEnabled !== true) return undefined;
    this.synchronizeBuilderMode();
    this.checkPreparation(undefined, quality, undefined, memoryCompression);
    if (!this.cache.captureSetIdentity) throw new Error('Committed geometry caching requires a generation source binding');
    return this.cache.captureSetIdentity(file, name, quality, memoryCompression);
  }

  private checkGenerationIdentity(file: VxlFile, name: string, quality: number, memoryCompression: boolean, expectedIdentity?: string): void {
    if (this.cache.committedEnabled === true && expectedIdentity !== undefined &&
      expectedIdentity !== this.captureGenerationIdentity(file, name, quality, memoryCompression))
      throw new DOMException('VXL source identity changed after geometry generation started', 'AbortError');
  }

  private rememberVisibleFile(file: VxlFile, lease: MemoryResourceLease, identity?: string): void {
    this.visibleFiles.set(file, lease);
    if (identity !== undefined) this.visibleIdentities.set(file, identity);
  }

  private cleanupPrepared(file: VxlFile, lease?: MemoryResourceLease, dispose?: () => void): void {
    if (lease && this.visibleFiles.get(file) === lease) this.removeFile(file);
    else lease?.release();
    dispose?.();
  }

  private geometryDisposer(file: VxlFile): () => void {
    if (this.cache.committedEnabled !== true) return () => {
      for (const section of file.sections) {
        if (!this.cache.remove) throw new Error('Compressed VXL cache requires per-section removal');
        this.cache.remove(section);
      }
    };
    const sections = [...file.sections], geometries = sections.map(section => this.cache.get(section));
    return () => {
      for (let index = 0; index < sections.length; index++)
        if (geometries[index] && this.cache.get(sections[index]) === geometries[index]) this.cache.remove?.(sections[index]);
    };
  }

  private acceptRepairPreparation(prepared: RepairPreparation, consumer: RepairConsumer, file: VxlFile, name: string,
    quality: number, epoch: number, memoryCompression: boolean, identity?: string): void {
    let accepted = false;
    try {
      if (consumer.residencySignal?.aborted) throw new DOMException('VXL resource residency ended', 'AbortError');
      if (prepared.identity !== identity) throw new DOMException('VXL repair result belongs to an earlier source or builder', 'AbortError');
      this.checkPreparation(consumer.signal, quality, epoch, memoryCompression);
      this.checkGenerationIdentity(file, name, quality, memoryCompression, identity);
      accepted = true;
    } catch (failure) {
      const observation = prepared.diagnostic();
      if (observation) recordGeometryCacheRepairDiagnostic(failure, {
        ...observation, operationSignalAborted: consumer.signal?.aborted === true,
      });
      throw failure;
    } finally { prepared.finish(consumer, accepted); }
  }

  private repairFile(file: VxlFile, name: string, error: GeometryRepairError,
    workers: typeof workerHostApi | undefined, signal: AbortSignal | undefined, visible: boolean, quality: number,
    memoryCompression: boolean, consumer: RepairConsumer, residencySignal?: AbortSignal): Promise<RepairPreparation> {
    const pending = this.legacyRepairs.get(file);
    if (pending) { pending.consumers.add(consumer); return pending.promise; }
    const committedRepair = error instanceof CommittedGeometryCacheRepairRequiredError;
    const confirm = committedRepair
      ? this.options.confirmCommittedRepair && ((signal?: AbortSignal) => this.options.confirmCommittedRepair!(error.request, error, signal))
      : this.options.confirmLegacyRepair && ((signal?: AbortSignal) => this.options.confirmLegacyRepair!(error.request, signal));
    let observation: GeometryCacheRepairDiagnostic = {
      schemaVersion: 1, scope: 'geometry-repair-page-local', readPath: visible ? 'visible' : 'eager',
      status: 'queued', stage: 'queue', confirmation: 'not-requested',
      selectionReadback: 'not-observed', signalAborted: signal?.aborted === true || this.options.sessionSignal?.aborted === true,
      cancellationOrigin: 'not-observed', failureFeedback: 'not-requested',
      operationLifetime: 'caller-bound', operationSignalAborted: signal?.aborted === true,
    };
    // Start a new action; never borrow a previous action's selection readback.
    recordGeometryCacheRepairDiagnostic(error, observation);
    const observe = (update: Partial<GeometryCacheRepairDiagnostic>): void => {
      try {
        observation = { ...(getGeometryCacheRepairDiagnostic(error) ?? observation), ...update };
        recordGeometryCacheRepairDiagnostic(error, observation);
      } catch { /* Diagnostic state cannot change the actual repair action. */ }
    };
    if (!confirm || !workers || (committedRepair && !this.cache.repairSetToStorage)) {
      observe({ status: 'unavailable', stage: 'availability', unavailableReason: !confirm
        ? 'confirmation-handler-missing' : !workers ? 'worker-missing' : 'repair-writer-missing' });
      return Promise.reject(error);
    }
    const epoch = this.preparationEpoch;
    const expectedIdentity = this.captureGenerationIdentity(file, name, quality, memoryCompression);
    const ownership: PendingRepair = { promise: undefined!, consumers: new Set([consumer]), retained: false, settled: false };
    const forgetSettled = (): void => {
      if (ownership.settled && ownership.consumers.size === 0 && this.legacyRepairs.get(file) === ownership)
        this.legacyRepairs.delete(file);
    };
    const operation = this.legacyRepairTail.then(async () => {
      const controller = new AbortController();
      let acceptedRepair = false;
      observe({ operationSignalAborted: signal?.aborted === true });
      this.repairControllers.add(controller);
      const noteCancellation = (origin: NonNullable<GeometryCacheRepairDiagnostic['cancellationOrigin']>): void => {
        if (!controller.signal.aborted) observe({ cancellationOrigin: origin });
      };
      const cancel = (origin: NonNullable<GeometryCacheRepairDiagnostic['cancellationOrigin']>): void => {
        noteCancellation(origin);
        controller.abort();
      };
      this.repairCancellationObservers.set(controller, () => noteCancellation('pool-cleared'));
      const callerAbort = (): void => {
        observe({ operationSignalAborted: true });
        // Explicit maintenance belongs to this battle until it settles, not
        // to one transient viewport request. Without an independent owner the
        // original caller-bound contract remains in force.
        if (!visible || !residencySignal || !acceptedRepair) cancel('operation-signal');
      };
      const sessionAbort = (): void => cancel('session-signal');
      const residencyAbort = (): void => cancel('residency-signal');
      signal?.addEventListener('abort', callerAbort, { once: true });
      this.options.sessionSignal?.addEventListener('abort', sessionAbort, { once: true });
      residencySignal?.addEventListener('abort', residencyAbort, { once: true });
      if (signal?.aborted || this.options.sessionSignal?.aborted || residencySignal?.aborted) cancel('already-aborted');
      let completed = false;
      let disposePrepared: (() => void) | undefined;
      const progress = (stage: LegacyGeometryCacheRepairProgress['stage']): void => {
        if (stage === 'generate' || stage === 'persist') observe({ status: 'running', stage });
        try { this.options.onRepairProgress?.({ fileName: name, stage, cancel: () => cancel('progress-cancel') }); }
        catch { /* UI observations never replace the actual preparation result. */ }
      };
      try {
        this.checkPreparation(controller.signal, quality, epoch, memoryCompression);
        this.checkGenerationIdentity(file, name, quality, memoryCompression, expectedIdentity);
        observe({ status: 'awaiting-confirmation', stage: 'confirmation', confirmation: 'pending', signalAborted: false });
        const accepted = await confirm(controller.signal);
        observe({ confirmation: accepted ? 'accepted' : controller.signal.aborted ? 'aborted' : 'declined',
          status: accepted ? 'running' : controller.signal.aborted ? 'cancelled' : 'declined',
          signalAborted: controller.signal.aborted });
        this.checkPreparation(controller.signal, quality, epoch, memoryCompression);
        this.checkGenerationIdentity(file, name, quality, memoryCompression, expectedIdentity);
        if (!accepted) throw error;
        acceptedRepair = true;
        if (visible && residencySignal) observe({ operationLifetime: 'confirmed-repair' });
        const repairPersist: RepairPersistence | undefined = committedRepair ? async (buffers, repairSignal) => {
          const validateCurrent = (): void => {
            this.checkPreparation(repairSignal, quality, epoch, memoryCompression);
            this.checkGenerationIdentity(file, name, quality, memoryCompression, expectedIdentity);
          };
          validateCurrent();
          await this.cache.repairSetToStorage!(file, name, quality, buffers, error, repairSignal, expectedIdentity, validateCurrent);
        } : undefined;
        progress('generate');
        if (visible || isMemoryCompressionEnabled()) {
          await this.prepareGeneratedVisibleFile(file, name, workers, controller.signal, quality, () => progress('persist'), epoch, expectedIdentity, repairPersist);
        } else {
          let buffers: ArrayBuffer[] | undefined;
          this.assertGenerationSource(file);
          await workers.runIsolatedVxlTask(async worker => {
            this.checkPreparation(controller.signal, quality, epoch, false);
            this.assertGenerationSource(file);
            buffers = await worker.generateVxlGeometry(file, quality);
          }, controller.signal);
          this.checkPreparation(controller.signal, quality, epoch, false);
          this.checkGenerationIdentity(file, name, quality, false, expectedIdentity);
          if (!buffers) throw new Error('VXL repair worker returned no geometry');
          progress('persist');
          if (repairPersist) await repairPersist(buffers, controller.signal);
          else await this.persistToStorage(file, name, buffers, controller.signal, quality, false, expectedIdentity);
          disposePrepared = expectedIdentity === undefined ? undefined : this.cache.captureInstalledSetDisposer?.(file, expectedIdentity);
        }
        observe({ stage: 'prepare' });
        this.checkPreparation(controller.signal, quality, epoch, memoryCompression);
        this.checkGenerationIdentity(file, name, quality, memoryCompression, expectedIdentity);
        completed = true;
        if (committedRepair) {
          try { this.cache.noteRepairOutcome?.(error, true); }
          catch { /* Diagnostics cannot replace a completed preparation. */ }
        }
        observe({ status: 'complete', signalAborted: controller.signal.aborted });
        // Capture this action's installed objects now. An older stale caller
        // must not dispose a later install or another live shared consumer.
        const installedLease = this.visibleFiles.get(file);
        const installedDisposer = expectedIdentity === undefined ? undefined : this.cache.captureInstalledSetDisposer?.(file, expectedIdentity);
        let cleaned = false;
        const result: RepairPreparation = {
          identity: expectedIdentity,
          diagnostic: () => getGeometryCacheRepairDiagnostic(error),
          retainWarm: lease => { if (lease === installedLease && lease !== undefined) ownership.retained = true; },
          finish: (consumer, accepted) => {
            if (!ownership.consumers.delete(consumer)) return;
            if (accepted) ownership.retained = true;
            try {
              const waiting = [...ownership.consumers].some(value => !value.signal?.aborted && !value.residencySignal?.aborted);
              if (!ownership.retained && !waiting && !cleaned) {
                cleaned = true;
                this.cleanupPrepared(file, installedLease, installedDisposer);
              }
            } finally { forgetSettled(); }
          },
        };
        ownership.result = result;
        return result;
      } catch (failure) {
        observe({ status: observation.status === 'declined' ? 'declined' : controller.signal.aborted ? 'cancelled' : 'failed',
          signalAborted: controller.signal.aborted,
          ...(observation.confirmation === 'pending' ? { confirmation: controller.signal.aborted ? 'aborted' : 'failed' } : {}) });
        recordGeometryCacheRepairDiagnostic(failure, observation);
        throw failure;
      } finally {
        observe({ operationSignalAborted: signal?.aborted === true });
        this.repairControllers.delete(controller);
        this.repairCancellationObservers.delete(controller);
        signal?.removeEventListener('abort', callerAbort);
        this.options.sessionSignal?.removeEventListener('abort', sessionAbort);
        residencySignal?.removeEventListener('abort', residencyAbort);
        if (acceptedRepair && !completed) {
          if (committedRepair) {
            try { this.cache.noteRepairOutcome?.(error, false); }
            catch { /* Diagnostics cannot replace the original preparation failure. */ }
          }
          if (expectedIdentity !== undefined && this.visibleIdentities.get(file) === expectedIdentity) this.removeFile(file);
          disposePrepared?.();
        }
        // The queue owns the one repair modal for its entire lifetime.
        progress(completed ? 'complete' : 'failed');
      }
    });
    // Preparation cleanup above completes first. Keep the accepted action's
    // actual failure copyable even when a viewport abort suppresses onError.
    const reported = operation.catch(async failure => {
      if (getGeometryCacheRepairDiagnostic(error)?.confirmation === 'accepted') {
        if (residencySignal?.aborted) observe({ failureFeedback: 'session-ended' });
        else if (this.options.onRepairFailure) {
          observe({ failureFeedback: 'showing' });
          recordGeometryCacheRepairDiagnostic(failure, observation);
          try {
            const result = await this.options.onRepairFailure({ fileName: name, error: failure });
            observe({ failureFeedback: ['acknowledged', 'dismissed', 'session-ended', 'unavailable'].includes(result)
              ? result : 'unavailable' });
          } catch { observe({ failureFeedback: 'unavailable' }); }
        } else observe({ failureFeedback: 'unavailable' });
        recordGeometryCacheRepairDiagnostic(failure, observation);
      }
      throw failure;
    });
    const shared = reported.finally(() => {
      ownership.settled = true;
      if (!ownership.result) ownership.consumers.clear();
      forgetSettled();
    });
    ownership.promise = shared;
    this.legacyRepairs.set(file, ownership);
    this.legacyRepairTail = shared.then(() => undefined, () => undefined);
    return shared;
  }

  removeFile(file: VxlFile): void {
    const lease = this.visibleFiles.get(file);
    if (!lease) return;
    lease.release();
    budget.remove(file);
    this.visibleFiles.delete(file);
    this.visibleIdentities.delete(file);
  }

  private countExposedFaces(file: VxlFile, onlySection?: Section): number {
    const sections = onlySection ? [onlySection] : file.sections;
    const scratchBytes = Math.max(0, ...sections.map((section) => section.sizeX * section.sizeY * section.sizeZ));
    const scratch = budget.reserveNow(scratchBytes, { label: `VXL surface planning ${file.filename}`, stage: 'decode' });
    try {
      const occupied = new Uint8Array(scratchBytes);
      let faces = 0;
      for (const section of sections) {
        occupied.fill(0);
        const width = section.sizeX, height = section.sizeY, depth = section.sizeZ;
        const plane = width * height;
        for (const span of section.spans) for (const voxel of span.voxels) {
          const solid = this.modelQuality === ModelQuality.Low ? voxel.colorIndex !== 0 : voxel.colorIndex !== 0 || voxel.normalIndex !== 0;
          if (solid) occupied[voxel.x + voxel.y * width + voxel.z * plane] = 1;
        }
        for (let z = 0; z < depth; z++) for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
          const index = x + y * width + z * plane;
          if (!occupied[index]) continue;
          if (!x || !occupied[index - 1]) faces++;
          if (x === width - 1 || !occupied[index + 1]) faces++;
          if (!y || !occupied[index - width]) faces++;
          if (y === height - 1 || !occupied[index + width]) faces++;
          if (!z || !occupied[index - plane]) faces++;
          if (z === depth - 1 || !occupied[index + plane]) faces++;
        }
      }
      return faces;
    } finally { scratch.release(); }
  }

  async clearStorage(): Promise<void> {
    await this.cache.clearStorage();
  }

  async clearOtherModStorage(): Promise<void> {
    await this.cache.clearOtherModStorage();
  }

  get(section: Section): VxlGeometry {
    let geometry = this.cache.get(section);
    if (!geometry && isMemoryCompressionEnabled()) throw new Error(`VXL section was not prepared before rendering: ${section.name}`);
    return (
      geometry ||
        ((geometry = new VxlGeometryMonotoneBuilder().build(section)), this.cache.set(section, geometry)),
      geometry
    );
  }
}
__export_VxlGeometryPool = i;
export { __export_VxlGeometryPool as VxlGeometryPool };
