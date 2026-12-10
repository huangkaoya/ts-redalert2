/** Logical bytes owned by game resources, not a browser/OS process-memory cap. */
export type MemoryResourceStage = 'read' | 'decode' | 'upload' | 'resident';
export type MemoryResourceKey = object | string;

export interface MemoryResourceRequest {
  readonly label: string;
  readonly stage: MemoryResourceStage;
  /** Cancels waiting for capacity. Once granted, the owner must release its reservation. */
  readonly signal?: AbortSignal;
}

export interface MemoryResourceBudgetSnapshot {
  readonly limitBytes: number;
  readonly residentBytes: number;
  readonly reservedBytes: number;
  readonly activeBytes: number;
  readonly idleBytes: number;
  readonly peakBytes: number;
  readonly resourceCount: number;
  readonly activeLeaseCount: number;
  readonly queuedRequests: number;
}

export interface MemoryResourceBudgetDiagnostics {
  readonly summary: MemoryResourceBudgetSnapshot;
  readonly availableBytes: number;
  readonly resources: ReadonlyArray<{
    readonly label: string;
    readonly stage: MemoryResourceStage;
    readonly bytes: number;
    readonly references: number;
    readonly lastUsed: number;
  }>;
  readonly waiting: ReadonlyArray<{
    readonly label: string;
    readonly stage: MemoryResourceStage;
    readonly bytes: number;
    readonly aborted: boolean;
  }>;
}

export type MemoryResourceFamily = 'vxl' | 'shp' | 'terrain' | 'texture' | 'audio' | 'palette' | 'archive' | 'other';

export interface MemoryResourceDiagnosticTotals {
  readonly resourceCount: number;
  readonly residentBytes: number;
  readonly activeBytes: number;
  readonly idleBytes: number;
  readonly activeLeaseCount: number;
  readonly reservedBytes: number;
  readonly reservationCount: number;
}

interface BoundedResourceLabel {
  readonly label: string;
  readonly labelTruncated: boolean;
}

export interface MemoryResourceBudgetDenialDiagnostics {
  readonly schemaVersion: 2;
  readonly summary: MemoryResourceBudgetSnapshot;
  readonly availableBytes: number;
  /** Families group diagnostic labels; they do not infer GPU or OS ownership. */
  readonly familyClassification: 'diagnostic-label-v1';
  readonly stageTotals: Readonly<Record<MemoryResourceStage, MemoryResourceDiagnosticTotals>>;
  readonly familyTotals: Readonly<Record<MemoryResourceFamily, MemoryResourceDiagnosticTotals>>;
  readonly resourceCounts: {
    readonly total: number;
    readonly active: number;
    readonly idle: number;
    readonly omittedActive: number;
  };
  readonly topActiveResources: ReadonlyArray<BoundedResourceLabel & {
    readonly stage: MemoryResourceStage;
    readonly bytes: number;
    readonly references: number;
    readonly lastUsed: number;
  }>;
  readonly reservations: {
    readonly totalCount: number;
    readonly totalBytes: number;
    readonly omittedCount: number;
    readonly items: ReadonlyArray<BoundedResourceLabel & { readonly stage: MemoryResourceStage; readonly bytes: number }>;
  };
  readonly waiting: {
    readonly totalCount: number;
    readonly omittedCount: number;
    readonly items: ReadonlyArray<BoundedResourceLabel & {
      readonly stage: MemoryResourceStage;
      readonly bytes: number;
      readonly aborted: boolean;
    }>;
  };
  readonly limits: {
    readonly labelCharacters: 120;
    readonly topActiveResources: 16;
    readonly reservations: 8;
    readonly waiting: 8;
    readonly maxUtf8Bytes: 12000;
  };
}

export interface MemoryResourceDenial {
  readonly schemaVersion: 2;
  readonly reason: 'capacity' | 'fifo' | 'request-over-limit';
  readonly request: {
    readonly bytes: number;
    readonly label: string;
    readonly stage: MemoryResourceStage;
    readonly labelTruncated: boolean;
  };
  /** Metadata captured at the refusal, before consumer cleanup changes owners. */
  readonly budget: MemoryResourceBudgetDenialDiagnostics;
}

export class MemoryBudgetExceededError extends Error {
  constructor(readonly requestedBytes: number, readonly limitBytes: number, label: string, readonly denial?: MemoryResourceDenial) {
    super(`Resource memory budget cannot reserve ${requestedBytes} bytes for ${label} (limit ${limitBytes})`);
    this.name = 'MemoryBudgetExceededError';
  }
}

interface ResidentResource {
  readonly key: MemoryResourceKey;
  readonly label: string;
  readonly stage: MemoryResourceStage;
  readonly bytes: number;
  readonly dispose: () => void;
  references: number;
  lastUsed: number;
}

interface WaitingRequest {
  readonly bytes: number;
  readonly request: MemoryResourceRequest;
  readonly resolve: (reservation: MemoryReservation) => void;
  readonly reject: (error: unknown) => void;
  readonly abort: () => void;
}

/** Pure diagnostic metadata. No allocation, resource key, disposer or signal escapes. */
interface ReservationDiagnostic extends BoundedResourceLabel {
  readonly stage: MemoryResourceStage;
  readonly family: MemoryResourceFamily;
  bytes: number;
}

interface ReservationDiagnosticObserver {
  split(remainingBytes: number, bytes: number, label: string, stage: MemoryResourceStage): ReservationDiagnosticObserver;
  consume(): void;
  restore(): void;
}

/** A reference to a resident resource. Its memory cannot be evicted until released. */
export class MemoryResourceLease {
  constructor(readonly bytes: number, private onRelease: (() => void) | undefined) {}
  release(): void {
    const release = this.onRelease;
    if (!release) return;
    this.onRelease = undefined;
    release();
  }
}

/** Reserve before allocating, then either commit retained bytes or release in finally. */
export class MemoryReservation {
  private finished = false;
  private remainingBytes: number;
  constructor(
    bytes: number,
    readonly label: string,
    readonly stage: MemoryResourceStage,
    private readonly onRelease: (bytes: number) => void,
    private readonly onCommit: (key: MemoryResourceKey, dispose: () => void, bytes: number, reservedBytes: number, label: string, stage: MemoryResourceStage) => MemoryResourceLease,
    private readonly diagnosticObserver?: ReservationDiagnosticObserver,
  ) { this.remainingBytes = bytes; }
  get bytes(): number { return this.remainingBytes; }
  /** Split an atomic group reservation without allocating or reserving more memory. */
  split(bytes: number, label = this.label, stage = this.stage): MemoryReservation {
    if (this.finished) throw new Error('Memory reservation was already consumed');
    assertBytes(bytes);
    if (bytes > this.remainingBytes) throw new Error('Split exceeds remaining reserved bytes');
    this.remainingBytes -= bytes;
    const observer = this.diagnosticObserver?.split(this.remainingBytes, bytes, label, stage);
    return new MemoryReservation(bytes, label, stage, this.onRelease, this.onCommit, observer);
  }
  commit(key: MemoryResourceKey, dispose: () => void, retainedBytes = this.bytes): MemoryResourceLease {
    if (this.finished) throw new Error('Memory reservation was already consumed');
    assertBytes(retainedBytes);
    if (retainedBytes > this.bytes) throw new Error('Retained bytes exceed the allocation reserved before creation');
    // The budget's existing commit callback can synchronously drain waiters.
    // Remove only the diagnostic owner before it runs, restoring it if commit fails.
    this.diagnosticObserver?.consume();
    let lease: MemoryResourceLease;
    try { lease = this.onCommit(key, dispose, retainedBytes, this.remainingBytes, this.label, this.stage); }
    catch (error) { this.diagnosticObserver?.restore(); throw error; }
    this.finished = true;
    this.remainingBytes = 0;
    return lease;
  }
  release(): void {
    if (this.finished) return;
    this.finished = true;
    const bytes = this.remainingBytes;
    this.remainingBytes = 0;
    this.diagnosticObserver?.consume();
    this.onRelease(bytes);
  }
}

function assertBytes(bytes: number): void {
  if (!Number.isSafeInteger(bytes) || bytes < 0) throw new Error(`Invalid resource byte count ${bytes}`);
}

function abortError(): DOMException {
  return new DOMException('Resource memory reservation cancelled', 'AbortError');
}

const denialLimits = { labelCharacters: 120, topActiveResources: 16, reservations: 8, waiting: 8, maxUtf8Bytes: 12000 } as const;
type MutableDiagnosticTotals = { -readonly [Key in keyof MemoryResourceDiagnosticTotals]: number };

function emptyDiagnosticTotals(): MutableDiagnosticTotals {
  return { resourceCount: 0, residentBytes: 0, activeBytes: 0, idleBytes: 0, activeLeaseCount: 0, reservedBytes: 0, reservationCount: 0 };
}

function boundedLabel(label: string): BoundedResourceLabel {
  let end = Math.min(label.length, denialLimits.labelCharacters);
  const last = label.charCodeAt(end - 1);
  if (end < label.length && last >= 0xd800 && last <= 0xdbff) end--;
  return { label: label.slice(0, end), labelTruncated: end < label.length };
}

function diagnosticFamily(label: string): MemoryResourceFamily {
  if (/\bvxl\b|\.vxl\b/i.test(label)) return 'vxl';
  if (/\bshp\b|\.shp\b/i.test(label)) return 'shp';
  if (/\btmp\b|\.(?:tem|sno)\b/i.test(label)) return 'terrain';
  if (/texture|atlas/i.test(label)) return 'texture';
  if (/\b(?:pcm|wav|audio|sound|music)\b|\.aud\b/i.test(label)) return 'audio';
  if (/palette|\.pal\b/i.test(label)) return 'palette';
  if (/archive|\.mix(?:\/|$)/i.test(label)) return 'archive';
  return 'other';
}

/** Keep only the largest metadata entries; equal sizes retain insertion order. */
function insertLargest<Entry extends { readonly bytes: number }>(entries: Entry[], entry: Entry, limit: number): void {
  const index = entries.findIndex(value => value.bytes < entry.bytes);
  if (index < 0) { if (entries.length < limit) entries.push(entry); return; }
  entries.splice(index, 0, entry);
  if (entries.length > limit) entries.pop();
}

function utf8ByteLength(value: string): number {
  let bytes = 0;
  for (let index = 0; index < value.length; index++) {
    const code = value.charCodeAt(index);
    if (code < 0x80) bytes++;
    else if (code < 0x800) bytes += 2;
    else if (code >= 0xd800 && code <= 0xdbff && index + 1 < value.length && value.charCodeAt(index + 1) >= 0xdc00 && value.charCodeAt(index + 1) <= 0xdfff) { bytes += 4; index++; }
    else bytes += 3;
  }
  return bytes;
}

/**
 * One byte budget for retained resources and transient work. Idle entries are evicted
 * in LRU order; visible resources, playing buffers and pending work hold leases.
 * A resource larger than the entire budget fails explicitly. Other async requests
 * wait in FIFO order for owners to release memory. It never swaps in a substitute.
 * Multi-allocation tasks reserve their entire worst-case group once, then split;
 * they must not hold one reservation while waiting for another from this budget.
 */
export class MemoryResourceBudget {
  private readonly resources = new Map<MemoryResourceKey, ResidentResource>();
  private readonly waiting: WaitingRequest[] = [];
  private residentBytes = 0;
  private reservedBytes = 0;
  private peakBytes = 0;
  private clock = 0;
  private draining = false;
  private readonly evicting = new Set<MemoryResourceKey>();
  private readonly diagnosticReservations = new Map<number, ReservationDiagnostic>();
  private nextDiagnosticReservationId = 0;

  constructor(readonly limitBytes: number) {
    assertBytes(limitBytes);
    if (!limitBytes) throw new Error('Resource budget must be positive');
  }

  reserveNow(bytes: number, request: MemoryResourceRequest): MemoryReservation {
    this.validateRequest(bytes, request);
    if (request.signal?.aborted) throw abortError();
    this.evictFor(bytes);
    // A ready renderable cannot await a background read/decode waiter while
    // creating its geometry or texture. Upload admission may use real free
    // capacity; it never borrows bytes or evicts resources with active leases.
    const mustWaitForTurn = request.stage !== 'upload' && this.waiting.length > 0;
    if (mustWaitForTurn || this.residentBytes + this.reservedBytes + bytes > this.limitBytes)
      throw this.denied(bytes, request, mustWaitForTurn ? 'fifo' : 'capacity');
    return this.grant(bytes, request);
  }

  reserve(bytes: number, request: MemoryResourceRequest): Promise<MemoryReservation> {
    try {
      this.validateRequest(bytes, request);
      if (request.signal?.aborted) return Promise.reject(abortError());
      this.evictFor(bytes);
      if (!this.waiting.length && this.residentBytes + this.reservedBytes + bytes <= this.limitBytes)
        return Promise.resolve(this.grant(bytes, request));
    } catch (error) {
      return Promise.reject(error);
    }
    return new Promise((resolve, reject) => {
      const pending: WaitingRequest = {
        bytes, request, resolve, reject,
        abort: () => {
          const index = this.waiting.indexOf(pending);
          if (index < 0) return;
          this.waiting.splice(index, 1);
          request.signal?.removeEventListener('abort', pending.abort);
          reject(abortError());
          this.drain();
        },
      };
      this.waiting.push(pending);
      request.signal?.addEventListener('abort', pending.abort, { once: true });
    });
  }

  retain(key: MemoryResourceKey): MemoryResourceLease | undefined {
    const resource = this.resources.get(key);
    if (!resource) return;
    resource.references++;
    resource.lastUsed = ++this.clock;
    return this.lease(resource);
  }

  /** Disposes an unreferenced entry. Pinned entries are an ownership error. */
  remove(key: MemoryResourceKey): void {
    const resource = this.resources.get(key);
    if (!resource) return;
    if (resource.references) throw new Error('Cannot remove a resource while it has active leases');
    this.evict(resource);
    this.drain();
  }

  clearIdle(): void {
    this.evictIdleTo(0);
  }

  /** Target is total resident bytes; pinned entries can keep it above the target. */
  evictIdleTo(targetBytes: number): void {
    assertBytes(targetBytes);
    for (const resource of this.idleLru()) {
      if (this.residentBytes <= targetBytes) break;
      this.evict(resource);
    }
    this.drain();
  }

  snapshot(): MemoryResourceBudgetSnapshot {
    let activeBytes = 0;
    let activeLeaseCount = 0;
    for (const resource of this.resources.values()) {
      if (resource.references) activeBytes += resource.bytes;
      activeLeaseCount += resource.references;
    }
    return {
      limitBytes: this.limitBytes, residentBytes: this.residentBytes,
      reservedBytes: this.reservedBytes, activeBytes,
      idleBytes: this.residentBytes - activeBytes, peakBytes: this.peakBytes,
      resourceCount: this.resources.size, activeLeaseCount,
      queuedRequests: this.waiting.length,
    };
  }

  /** Explicit diagnostic census only; it returns metadata, never retained resource keys. */
  debugSnapshot(): MemoryResourceBudgetDiagnostics {
    return {
      summary: this.snapshot(),
      availableBytes: this.limitBytes - this.residentBytes - this.reservedBytes,
      resources: [...this.resources.values()].map(({ label, stage, bytes, references, lastUsed }) =>
        ({ label, stage, bytes, references, lastUsed })),
      waiting: this.waiting.map(({ bytes, request }) => ({
        label: request.label, stage: request.stage, bytes, aborted: request.signal?.aborted ?? false,
      })),
    };
  }

  private denialSnapshot() {
    const stageTotals = { read: emptyDiagnosticTotals(), decode: emptyDiagnosticTotals(), upload: emptyDiagnosticTotals(), resident: emptyDiagnosticTotals() };
    const familyTotals = { vxl: emptyDiagnosticTotals(), shp: emptyDiagnosticTotals(), terrain: emptyDiagnosticTotals(), texture: emptyDiagnosticTotals(), audio: emptyDiagnosticTotals(), palette: emptyDiagnosticTotals(), archive: emptyDiagnosticTotals(), other: emptyDiagnosticTotals() };
    const topActiveResources: Array<BoundedResourceLabel & { stage: MemoryResourceStage; bytes: number; references: number; lastUsed: number }> = [];
    let activeCount = 0;
    for (const resource of this.resources.values()) {
      for (const totals of [stageTotals[resource.stage], familyTotals[diagnosticFamily(resource.label)]]) {
        totals.resourceCount++;
        totals.residentBytes += resource.bytes;
        totals.activeLeaseCount += resource.references;
        if (resource.references) totals.activeBytes += resource.bytes;
        else totals.idleBytes += resource.bytes;
      }
      if (resource.references) {
        activeCount++;
        if (topActiveResources.length < denialLimits.topActiveResources || resource.bytes > topActiveResources[topActiveResources.length - 1].bytes) {
          insertLargest(topActiveResources, { ...boundedLabel(resource.label), stage: resource.stage, bytes: resource.bytes, references: resource.references, lastUsed: resource.lastUsed }, denialLimits.topActiveResources);
        }
      }
    }
    const reservations: Array<BoundedResourceLabel & { stage: MemoryResourceStage; bytes: number }> = [];
    for (const reservation of this.diagnosticReservations.values()) {
      for (const totals of [stageTotals[reservation.stage], familyTotals[reservation.family]]) {
        totals.reservedBytes += reservation.bytes;
        totals.reservationCount++;
      }
      insertLargest(reservations, { label: reservation.label, labelTruncated: reservation.labelTruncated, stage: reservation.stage, bytes: reservation.bytes }, denialLimits.reservations);
    }
    return {
      schemaVersion: 2 as const,
      summary: this.snapshot(),
      availableBytes: this.limitBytes - this.residentBytes - this.reservedBytes,
      familyClassification: 'diagnostic-label-v1' as const,
      stageTotals, familyTotals,
      resourceCounts: { total: this.resources.size, active: activeCount, idle: this.resources.size - activeCount, omittedActive: activeCount - topActiveResources.length },
      topActiveResources,
      reservations: { totalCount: this.diagnosticReservations.size, totalBytes: this.reservedBytes, omittedCount: this.diagnosticReservations.size - reservations.length, items: reservations },
      waiting: {
        totalCount: this.waiting.length,
        omittedCount: Math.max(0, this.waiting.length - denialLimits.waiting),
        items: this.waiting.slice(0, denialLimits.waiting).map(({ bytes, request }) => ({ ...boundedLabel(request.label), stage: request.stage, bytes, aborted: request.signal?.aborted ?? false })),
      },
      limits: { ...denialLimits },
    };
  }

  private validateRequest(bytes: number, request: MemoryResourceRequest): void {
    assertBytes(bytes);
    if (!request.label) throw new Error('Resource reservation requires a diagnostic label');
    if (bytes > this.limitBytes) throw this.denied(bytes, request, 'request-over-limit');
  }

  private denied(bytes: number, request: MemoryResourceRequest, reason: MemoryResourceDenial['reason']): MemoryBudgetExceededError {
    const denial = {
      schemaVersion: 2 as const,
      reason,
      request: { bytes, ...boundedLabel(request.label), stage: request.stage },
      budget: this.denialSnapshot(),
    };
    // Counts and aggregate totals remain complete. Trim whole metadata entries,
    // never arbitrary JSON text, so a denial stays independently parseable.
    while (utf8ByteLength(JSON.stringify(denial)) > denialLimits.maxUtf8Bytes) {
      if (denial.budget.waiting.items.length) { denial.budget.waiting.items.pop(); denial.budget.waiting.omittedCount++; }
      else if (denial.budget.reservations.items.length) { denial.budget.reservations.items.pop(); denial.budget.reservations.omittedCount++; }
      else if (denial.budget.topActiveResources.length) { denial.budget.topActiveResources.pop(); denial.budget.resourceCounts.omittedActive++; }
      else break; // The fixed aggregate schema with bounded labels fits without lists.
    }
    return new MemoryBudgetExceededError(bytes, this.limitBytes, request.label, denial);
  }

  private observeReservation(bytes: number, label: string, stage: MemoryResourceStage): ReservationDiagnosticObserver {
    const id = ++this.nextDiagnosticReservationId;
    const record: ReservationDiagnostic = { ...boundedLabel(label), family: diagnosticFamily(label), stage, bytes };
    this.diagnosticReservations.set(id, record);
    return {
      split: (remainingBytes, childBytes, childLabel, childStage) => {
        record.bytes = remainingBytes;
        return this.observeReservation(childBytes, childLabel, childStage);
      },
      consume: () => { this.diagnosticReservations.delete(id); },
      restore: () => { this.diagnosticReservations.set(id, record); },
    };
  }

  private grant(bytes: number, request: MemoryResourceRequest): MemoryReservation {
    this.reservedBytes += bytes;
    this.peakBytes = Math.max(this.peakBytes, this.residentBytes + this.reservedBytes);
    return new MemoryReservation(bytes, request.label, request.stage,
      (releasedBytes) => { this.reservedBytes -= releasedBytes; this.drain(); },
      (key, dispose, retainedBytes, reservedBytes, label, stage) => {
        if (this.resources.has(key)) throw new Error('Resource is already registered in this memory budget');
        const resource: ResidentResource = {
          key, label, stage, bytes: retainedBytes, dispose, references: 1, lastUsed: ++this.clock,
        };
        this.resources.set(key, resource);
        this.reservedBytes -= reservedBytes;
        this.residentBytes += retainedBytes;
        const lease = this.lease(resource);
        this.drain();
        return lease;
      }, this.observeReservation(bytes, request.label, request.stage));
  }

  private lease(resource: ResidentResource): MemoryResourceLease {
    return new MemoryResourceLease(resource.bytes, () => {
      resource.references--;
      resource.lastUsed = ++this.clock;
      this.drain();
    });
  }

  private idleLru(): ResidentResource[] {
    return [...this.resources.values()]
      .filter((resource) => resource.references === 0 && !this.evicting.has(resource.key))
      .sort((a, b) => a.lastUsed - b.lastUsed);
  }

  private evictFor(bytes: number): void {
    for (const resource of this.idleLru()) {
      if (this.residentBytes + this.reservedBytes + bytes <= this.limitBytes) break;
      this.evict(resource);
    }
  }

  private evict(resource: ResidentResource): void {
    if (this.resources.get(resource.key) !== resource || this.evicting.has(resource.key)) return;
    if (resource.references) throw new Error('Cannot evict a resource while it has active leases');
    // Call first: a failed disposer must not pretend that native memory was freed.
    this.evicting.add(resource.key);
    try {
      resource.dispose();
      this.resources.delete(resource.key);
      this.residentBytes -= resource.bytes;
    } finally { this.evicting.delete(resource.key); }
  }

  private drain(): void {
    if (this.draining) return;
    this.draining = true;
    try {
      while (this.waiting.length) {
        const pending = this.waiting[0];
        try {
          this.evictFor(pending.bytes);
        } catch (error) {
          this.waiting.shift();
          pending.request.signal?.removeEventListener('abort', pending.abort);
          pending.reject(error);
          continue;
        }
        if (this.residentBytes + this.reservedBytes + pending.bytes > this.limitBytes) break;
        this.waiting.shift();
        pending.request.signal?.removeEventListener('abort', pending.abort);
        pending.resolve(this.grant(pending.bytes, pending.request));
      }
    } finally {
      this.draining = false;
    }
  }
}

/** Experimental application-owned allocation target. WebContent overhead is separate. */
export const memoryCompressionResourceBudget = new MemoryResourceBudget(96 * 1024 * 1024);
