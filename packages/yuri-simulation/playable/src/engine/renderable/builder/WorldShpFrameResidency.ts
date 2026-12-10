import { ShpFramePageCache } from './ShpFramePageCache';
import type { ShpFrameSource } from '../../../data/ShpFrameSource';

export interface WorldShpImageFinder {
  find(image: string, useTheaterExtension: boolean): ShpFrameSource;
  findByObjectArt(art: { imageName: string; useTheaterExtension: boolean }): ShpFrameSource;
  tryFind(image: string, useTheaterExtension: boolean): ShpFrameSource | undefined;
}

export interface PreparedWorldShpFrame {
  /** Preparation has completed; this only swaps already-created bindings. */
  commit(): (() => void) | undefined;
  rollback(): void;
}

export interface WorldShpFrameParticipant {
  prepareVisibleFrame(): PreparedWorldShpFrame | undefined;
  /** Unbind a hidden mesh before its previous binding is retired. */
  leaveVisibleFrame(): (() => void) | undefined;
}

export interface WorldShpVisibleRoot {
  traverseVisible(visitor: (object: unknown) => void): void;
}

/** Synchronous draw transaction: prepare, bind, rebuild batches, then retire. */
export class WorldShpFrameResidency {
  readonly pages = new ShpFramePageCache();
  private readonly participants = new Map<object, WorldShpFrameParticipant>();
  private readonly retired: Array<() => void> = [];
  private disposed = false;
  private imageFinder: WorldShpImageFinder | undefined;

  setImageFinder(finder: WorldShpImageFinder): void {
    if (this.imageFinder) throw new Error('World SHP source lookup has already been configured');
    this.imageFinder = finder;
  }

  getImageFinder(): WorldShpImageFinder {
    if (!this.imageFinder) throw new Error('World SHP source lookup was not configured');
    return this.imageFinder;
  }

  register(object: object, participant: WorldShpFrameParticipant): () => void {
    if (this.disposed) throw new Error('Cannot register an SHP draw after world disposal');
    if (this.participants.has(object)) throw new Error('SHP draw is already registered');
    this.participants.set(object, participant);
    return () => { this.participants.delete(object); };
  }

  prepareVisibleFrame(root: WorldShpVisibleRoot): void {
    if (this.disposed) throw new Error('Cannot prepare SHP draws after world disposal');
    const visible = new Set<WorldShpFrameParticipant>();
    root.traverseVisible(object => {
      if (typeof object !== 'object' || object === null) return;
      const participant = this.participants.get(object);
      if (participant) visible.add(participant);
    });
    const prepared: PreparedWorldShpFrame[] = [];
    try {
      for (const participant of visible) {
        const frame = participant.prepareVisibleFrame();
        if (frame) prepared.push(frame);
      }
    } catch (error) {
      for (const frame of prepared.reverse()) frame.rollback();
      throw error;
    }
    // No allocations or resource reads occur during commit. Every desired draw
    // was prepared before any mesh changes, including the non-batched path.
    for (const frame of prepared) {
      const release = frame.commit();
      if (release) this.retired.push(release);
    }
    for (const participant of this.participants.values()) if (!visible.has(participant)) {
      const release = participant.leaveVisibleFrame();
      if (release) this.retired.push(release);
    }
  }

  /** Call only after MeshBatchManager has discarded all previous batch clones. */
  completeFrame(): void {
    for (const release of this.retired.splice(0)) release();
  }

  retire(release: () => void): void {
    if (this.disposed) release();
    else this.retired.push(release);
  }

  dispose(): void {
    if (this.disposed) return;
    // WorldScene disposes batches first, so neither direct nor cloned materials
    // can reference a texture after its last page lease is released here.
    for (const participant of this.participants.values()) {
      const release = participant.leaveVisibleFrame();
      if (release) this.retired.push(release);
    }
    this.participants.clear();
    this.completeFrame();
    this.pages.dispose();
    this.imageFinder = undefined;
    this.disposed = true;
  }
}
