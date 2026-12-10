export interface ViewportResourceLease {
  /** Initial synchronous geometry/texture allocation has finished. */
  finishMount(): void;
  release(): void;
}

export interface ViewportRenderablePolicy<Entity> {
  /** Stable while projection/pan/zoom are unchanged; position updates still refresh one entity. */
  getViewRevision?(): string;
  getResourceRevision?(entity: Entity): string;
  isVisible(entity: Entity, resident: boolean): boolean;
  prepareResource(entity: Entity, signal?: AbortSignal): Promise<ViewportResourceLease>;
  onError(error: unknown, entity: Entity): void;
}

export type ViewportDetachReason = 'viewport-leave' | 'world-remove' | 'dispose';

interface ResidencyEntry<Entity, View> {
  readonly entity: Entity;
  wanted: boolean;
  queued: boolean;
  view?: View;
  lease?: ViewportResourceLease;
  preparation?: AbortController;
  resourceRevision?: string;
}

interface RetiringView<Entity, View> {
  readonly entity: Entity;
  readonly view: View;
  readonly lease: ViewportResourceLease;
}

/** Owns presentation resources only. Simulation objects are never removed or mutated. */
export class ViewportEntityResidency<Entity, View> {
  private readonly entries = new Map<Entity, ResidencyEntry<Entity, View>>();
  private readonly queue: ResidencyEntry<Entity, View>[] = [];
  private readonly retiring = new Set<RetiringView<Entity, View>>();
  private readonly active = new Set<ResidencyEntry<Entity, View>>();
  private loading = false;
  private disposed = false;
  private previousViewRevision: string | undefined;

  constructor(
    private readonly policy: ViewportRenderablePolicy<Entity>,
    private readonly mount: (entity: Entity) => View,
    private readonly detach: (entity: Entity, view: View, reason: ViewportDetachReason) => void | Promise<void>,
  ) {}

  add(entity: Entity): void {
    if (this.disposed) throw new Error('Cannot add an entity after viewport residency is disposed');
    if (this.entries.has(entity)) throw new Error('Entity already has a viewport residency entry');
    this.entries.set(entity, { entity, wanted: false, queued: false });
    this.previousViewRevision = undefined;
  }

  refresh(entity?: Entity): void {
    if (this.disposed) return;
    let stationaryView = false;
    if (entity === undefined && this.policy.getViewRevision) {
      const revision = this.policy.getViewRevision();
      stationaryView = revision === this.previousViewRevision;
      if (stationaryView && !this.policy.getResourceRevision) return;
      this.previousViewRevision = revision;
    }
    const entries = entity === undefined ? stationaryView ? [...this.active] : this.entries.values() : [this.entries.get(entity)];
    for (const entry of entries) {
      if (!entry) continue;
      const resourceRevision = this.policy.getResourceRevision?.(entry.entity);
      if (entry.resourceRevision !== resourceRevision) {
        entry.preparation?.abort();
        if (entry.view !== undefined) this.releaseView(entry, 'viewport-leave');
      }
      entry.wanted = this.policy.isVisible(entry.entity, entry.view !== undefined);
      if (!entry.wanted) entry.preparation?.abort();
      if (!entry.wanted && entry.view !== undefined) this.releaseView(entry, 'viewport-leave');
      if (entry.wanted && entry.view === undefined && !entry.queued) {
        entry.queued = true;
        this.active.add(entry);
        this.queue.push(entry);
      }
    }
    void this.processQueue();
  }

  remove(entity: Entity): void {
    const entry = this.entries.get(entity);
    if (!entry) throw new Error('Cannot remove an unknown viewport entity');
    this.entries.delete(entity);
    this.active.delete(entry);
    entry.wanted = false;
    entry.preparation?.abort();
    if (entry.view !== undefined) this.releaseView(entry, 'world-remove');
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const entry of this.entries.values()) {
      entry.wanted = false;
      entry.preparation?.abort();
      if (entry.view !== undefined) this.releaseView(entry, 'dispose');
    }
    this.entries.clear();
    this.active.clear();
    this.queue.length = 0;
    for (const retiring of this.retiring) {
      this.retiring.delete(retiring);
      try { this.detach(retiring.entity, retiring.view, 'dispose'); }
      finally { retiring.lease.release(); }
    }
  }

  private releaseView(entry: ResidencyEntry<Entity, View>, reason: ViewportDetachReason): void {
    const view = entry.view;
    const lease = entry.lease;
    if (view === undefined || lease === undefined) throw new Error('Resident view is missing its resource lease');
    entry.view = undefined;
    entry.lease = undefined;
    this.active.delete(entry);
    try {
      const completion = this.detach(entry.entity, view, reason);
      if (completion) {
        const retiring = { entity: entry.entity, view, lease };
        this.retiring.add(retiring);
        const finish = () => { if (this.retiring.delete(retiring)) lease.release(); };
        void completion.then(finish, error => { finish(); this.policy.onError(error, entry.entity); });
      } else lease.release();
    } catch (error) {
      lease.release();
      this.policy.onError(error, entry.entity);
    }
  }

  private async processQueue(): Promise<void> {
    if (this.loading || this.disposed) return;
    this.loading = true;
    try {
      for (let entry = this.queue.shift(); entry; entry = this.queue.shift()) {
        if (!entry.wanted || this.entries.get(entry.entity) !== entry) {
          entry.queued = false;
          continue;
        }
        let lease: ViewportResourceLease | undefined;
        const preparation = entry.preparation = new AbortController();
        entry.resourceRevision = this.policy.getResourceRevision?.(entry.entity);
        try {
          lease = await this.policy.prepareResource(entry.entity, preparation.signal);
          // A pan, removal, or screen disposal may finish while I/O is pending.
          if (this.disposed || preparation.signal.aborted || !entry.wanted || this.entries.get(entry.entity) !== entry || entry.resourceRevision !== this.policy.getResourceRevision?.(entry.entity) || !this.policy.isVisible(entry.entity, false)) {
            lease.release();
            if (!this.disposed && entry.wanted && this.entries.get(entry.entity) === entry) preparation.abort();
            continue;
          }
          entry.view = this.mount(entry.entity);
          entry.lease = lease;
          lease.finishMount();
        } catch (error) {
          lease?.release();
          if (!preparation.signal.aborted) this.policy.onError(error, entry.entity);
        } finally {
          entry.queued = false;
          entry.preparation = undefined;
          // An aborted request can become visible again before it settles.
          if (!this.disposed && preparation.signal.aborted && entry.wanted && this.entries.get(entry.entity) === entry) {
            entry.queued = true;
            this.queue.push(entry);
          }
          if (!entry.queued && entry.view === undefined) this.active.delete(entry);
        }
      }
    } finally {
      this.loading = false;
    }
  }
}
