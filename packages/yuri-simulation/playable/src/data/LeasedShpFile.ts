import { attachBinaryParserDiagnostic } from '../diagnostics/BinaryReadDiagnostic';
import { ShpFile } from './ShpFile';
import { ShpImage } from './ShpImage';
import type { ArchiveFileLease } from './vfs/Archive';
import type { VirtualFile } from './vfs/VirtualFile';
import type { ShpImageLike } from '../engine/gfx/ImageUtils';
import { memoryCompressionResourceBudget as budget, type MemoryResourceLease, type MemoryReservation } from '../util/MemoryResourceBudget';
import type { ShpAllFramesLease, ShpFrameLease, ShpFrameMetadata, ShpFramePurpose, ShpFrameSource, ShpSourceLease } from './ShpFrameSource';

interface FramePayload { image: Readonly<ShpImageLike>; release?(): void; }
interface FrameEntry {
  image: Readonly<ShpImageLike> | undefined;
  references: number;
  readonly bytes: number;
  readonly key: object;
  allocation: MemoryResourceLease | undefined;
  releasePayload: (() => void) | undefined;
}
interface SourceConfig {
  filename?: string;
  width: number;
  height: number;
  numImages: number;
  metadataBytes: number;
  metadata(index: number): Readonly<ShpFrameMetadata>;
  independentBytes(index: number): number;
  load(index: number, purpose: ShpFramePurpose): FramePayload;
  dispose(): void;
}

function nonnegative(value: number, label: string): number {
  if (!Number.isSafeInteger(value) || value < 0) throw new RangeError(`Invalid SHP ${label}: ${value}`);
  return value;
}

/** Pixel ownership is explicit; this is deliberately not a subtype of eager ShpFile. */
export class LeasedShpFile implements ShpFrameSource {
  private static readonly activeSources = new Set<LeasedShpFile>();
  readonly kind = 'leased-shp-source' as const;
  readonly filename?: string;
  readonly width: number;
  readonly height: number;
  readonly numImages: number;
  private readonly frames = new Map<number, FrameEntry>();
  private readonly metadataKey = {};
  private metadataAllocation: MemoryResourceLease | undefined;
  private config: SourceConfig | undefined;
  private owners = 1;
  private initialOwnerReleased = false;
  private allFrames: { file: ShpFile; leases: ShpFrameLease[]; references: number } | undefined;
  private readonly metadataBytes: number;

  private constructor(config: SourceConfig, reservation: MemoryReservation) {
    this.filename = config.filename;
    this.width = config.width; this.height = config.height; this.numImages = config.numImages;
    this.config = config; this.metadataBytes = config.metadataBytes;
    this.metadataAllocation = reservation.commit(this.metadataKey, () => {}, config.metadataBytes);
    LeasedShpFile.activeSources.add(this);
  }

  /** Ownership of the archive lease transfers only when this returns successfully. */
  static fromArchiveLease(source: ArchiveFileLease, onSourceRelease?: () => void): LeasedShpFile {
    let raw: VirtualFile | undefined = source.file;
    const stream = raw.stream;
    let view: DataView | undefined;
    try {
      view = new DataView(stream.buffer, stream.byteOffset, stream.byteLength);
      if (view.byteLength < 8 || view.getInt16(0, true) !== 0) throw new Error(`Invalid SHP header "${raw.filename}"`);
      const width = nonnegative(view.getInt16(2, true), 'width'), height = nonnegative(view.getInt16(4, true), 'height');
      const count = nonnegative(view.getInt16(6, true), 'frame count');
      if (8 + count * 24 > view.byteLength) throw new Error(`Truncated SHP frame table "${raw.filename}"`);
      // 32 typed bytes/header plus a bounded logical allowance for metadata/frame
      // wrappers. This allowance is not a claim about a JavaScript engine's heap.
      const metadataBytes = nonnegative(count * 96 + 128, 'metadata bytes');
      const reservation = budget.reserveNow(metadataBytes, { label: `SHP metadata ${raw.filename}`, stage: 'decode' });
      let headers: Int32Array | undefined;
      try {
        headers = new Int32Array(count * 8);
        for (let index = 0; index < count; index++) {
          const offset = 8 + index * 24, destination = index * 8;
          const frameWidth = nonnegative(view.getInt16(offset + 4, true), 'frame width');
          const frameHeight = nonnegative(view.getInt16(offset + 6, true), 'frame height');
          const type = view.getUint8(offset + 8), start = nonnegative(view.getInt32(offset + 20, true), 'frame offset');
          let end = index + 1 < count ? view.getInt32(offset + 44, true) : view.byteLength;
          if (end < start) end = view.byteLength;
          if (start > view.byteLength || end > view.byteLength) throw new Error(`SHP frame outside source "${raw.filename}"`);
          const pixels = nonnegative(frameWidth * frameHeight, 'frame pixels');
          if (type <= 1 && start + pixels > view.byteLength) throw new Error(`Truncated SHP raw frame "${raw.filename}"`);
          headers.set([view.getInt16(offset, true), view.getInt16(offset + 2, true), frameWidth, frameHeight,
            type, start, end - start, type <= 3 ? pixels : 0], destination);
        }
        const table = (): Int32Array => { if (!headers) throw new Error('SHP source has been released'); return headers; };
        const decoder = new ShpFile();
        return new LeasedShpFile({ filename: raw.filename, width, height, numImages: count, metadataBytes,
          metadata(index) {
            const h = table(), i = index * 8;
            return Object.freeze({ x: h[i], y: h[i + 1], width: h[i + 2], height: h[i + 3], pixelByteLength: h[i + 7] });
          },
          independentBytes(index) { const h = table(), i = index * 8; return h[i + 4] === 2 || h[i + 4] === 3 ? h[i + 7] : 0; },
          load(index) {
            if (!raw) throw new Error('SHP source has been released');
            const h = table(), i = index * 8;
            raw.stream.seek(h[i + 5]);
            let image: ShpImage;
            try { image = new ShpImage(decoder.readImageData(raw.stream, h[i + 2], h[i + 3], h[i + 4], h[i + 6])); }
            catch (error) { throw attachBinaryParserDiagnostic(error, raw, 'shp-pixels', 'leased-frame'); }
            image.x = h[i]; image.y = h[i + 1]; image.width = h[i + 2]; image.height = h[i + 3];
            return { image };
          },
          dispose() { raw = undefined; headers = undefined; source.release(); onSourceRelease?.(); },
        }, reservation);
      } finally { reservation.release(); }
    } catch (error) {
      throw attachBinaryParserDiagnostic(error, { view, file: raw }, 'shp-header', 'leased-metadata');
    }
  }

  static aggregate(
    references: readonly ({ source: ShpFrameSource; index: number } | undefined)[],
    filename: string,
    admission?: MemoryReservation,
  ): LeasedShpFile {
    const metadataBytes = this.aggregateMetadataBytes(references.length);
    const reservation = admission ?? budget.reserveNow(metadataBytes, { label: `SHP metadata ${filename}`, stage: 'decode' });
    const owners: ShpSourceLease[] = [];
    let mapping: Int32Array | undefined;
    let sources: ShpFrameSource[] | undefined;
    try {
      if (reservation.bytes !== metadataBytes) throw new Error('SHP aggregate metadata admission differs from its plan');
      sources = [...new Set(references.flatMap(reference => reference ? [reference.source] : []))];
      for (const source of sources) owners.push(source.retainSource());
      mapping = new Int32Array(references.length * 2);
      references.forEach((reference, index) => {
        mapping![index * 2] = reference ? sources!.indexOf(reference.source) : -1;
        mapping![index * 2 + 1] = reference?.index ?? 0;
        if (reference) reference.source.getFrameMetadata(reference.index);
      });
      const resolve = (index: number): { source: ShpFrameSource; index: number } | undefined => {
        if (!mapping || !sources) throw new Error('SHP aggregate has been released');
        const source = mapping[index * 2];
        return source < 0 ? undefined : { source: sources[source], index: mapping[index * 2 + 1] };
      };
      return new LeasedShpFile({ filename, width: 0, height: 0, numImages: references.length, metadataBytes,
        metadata(index) { const reference = resolve(index); return reference ? reference.source.getFrameMetadata(reference.index)
          : Object.freeze({ x: 0, y: 0, width: 1, height: 1, pixelByteLength: 0 }); },
        independentBytes() { return 0; },
        load(index, purpose) {
          const reference = resolve(index);
          if (!reference) return { image: new ShpImage() };
          const lease = reference.source.acquireFrame(reference.index, purpose);
          return { image: lease.image, release: () => lease.release() };
        },
        dispose() { mapping = undefined; sources = undefined; for (const owner of owners.splice(0)) owner.release(); },
      }, reservation);
    } catch (error) { for (const owner of owners) owner.release(); throw error; }
    finally { reservation.release(); }
  }

  static aggregateMetadataBytes(frameCount: number): number {
    return nonnegative(nonnegative(frameCount, 'aggregate frames') * 72 + 128, 'aggregate metadata bytes');
  }

  private active(): SourceConfig {
    if (!this.config) throw new Error(`SHP source "${this.filename}" has been released`);
    return this.config;
  }

  private checkIndex(index: number): void {
    if (!Number.isInteger(index) || index < 0 || index >= this.numImages)
      throw new RangeError(`Image index out of bounds (file=${this.filename}, index=${index}, length=${this.numImages})`);
  }

  getFrameMetadata(index: number): Readonly<ShpFrameMetadata> {
    this.checkIndex(index);
    return this.active().metadata(index);
  }

  acquireFrame(index: number, purpose: ShpFramePurpose = 'decode'): ShpFrameLease {
    this.checkIndex(index);
    const config = this.active();
    if (!this.owners) throw new Error('Cannot acquire a frame after its SHP source owner was released');
    let entry = this.frames.get(index);
    if (!entry) {
      const bytes = nonnegative(config.independentBytes(index), 'independent frame bytes');
      // Alias and aggregate frames allocate no pixel storage. They retain their
      // source/child owner rather than submitting a zero-byte decode request.
      const allocation = bytes ? budget.reserveNow(bytes, { label: `SHP frame ${this.filename}#${index}`, stage: purpose === 'world-upload' ? 'upload' : 'decode' }) : undefined;
      let payload: FramePayload | undefined;
      try {
        payload = config.load(index, purpose);
        if (payload.image.imageData.byteLength !== config.metadata(index).pixelByteLength)
          throw new Error(`SHP decoded frame length differs from metadata: ${this.filename}#${index}`);
        const key = {};
        entry = { image: payload.image, references: 0, bytes, key,
          allocation: allocation?.commit(key, () => {}, bytes), releasePayload: payload.release };
        this.frames.set(index, entry);
      } catch (error) { payload?.release?.(); throw error; }
      finally { allocation?.release(); }
    }
    entry.references++;
    let held: FrameEntry | undefined = entry;
    return {
      get image() { if (!held?.image) throw new Error('SHP frame lease has been released'); return held.image; },
      release: () => {
        if (!held) return;
        const current = held; held = undefined;
        if (--current.references) return;
        this.frames.delete(index);
        current.image = undefined;
        const release = current.releasePayload; current.releasePayload = undefined;
        release?.();
        current.allocation?.release(); current.allocation = undefined;
        budget.remove(current.key);
        this.finishRelease();
      },
    };
  }

  acquireAllFrames(): ShpAllFramesLease {
    this.active();
    if (!this.owners) throw new Error('Cannot acquire all frames after the SHP source owner was released');
    let all = this.allFrames;
    if (!all) {
      const leases: ShpFrameLease[] = [];
      try {
        const file = new ShpFile(); file.filename = this.filename; file.width = this.width; file.height = this.height;
        for (let index = 0; index < this.numImages; index++) {
          const lease = this.acquireFrame(index); leases.push(lease);
          // A complete eager ShpFile promises concrete ShpImage.clip as well as
          // pixel access. Wrap metadata without copying the leased pixel array.
          const image = new ShpImage(lease.image.imageData);
          image.x = lease.image.x; image.y = lease.image.y;
          image.width = lease.image.width; image.height = lease.image.height;
          file.addImage(image);
        }
        all = { file, leases, references: 0 }; this.allFrames = all;
      } catch (error) { for (const lease of leases) lease.release(); throw error; }
    }
    all.references++;
    let held: typeof all | undefined = all;
    return {
      get file() { if (!held) throw new Error('SHP all-frame lease has been released'); return held.file; },
      release: () => {
        if (!held) return;
        const current = held; held = undefined;
        if (--current.references) return;
        this.allFrames = undefined;
        current.file.images = []; current.file.numImages = 0;
        for (const lease of current.leases.splice(0)) lease.release();
      },
    };
  }

  retainSource(): ShpSourceLease {
    this.active();
    if (!this.owners) throw new Error('Cannot retain an SHP source after owner release');
    this.owners++;
    let held: LeasedShpFile | undefined = this;
    return { release() { if (held) { const source = held; held = undefined; source.owners--; source.finishRelease(); } } };
  }

  releaseOwner(): void {
    if (this.initialOwnerReleased) return;
    this.initialOwnerReleased = true;
    this.owners--;
    this.finishRelease();
  }

  private finishRelease(): void {
    if (this.owners || this.frames.size || !this.config) return;
    const config = this.config; this.config = undefined;
    config.dispose();
    this.metadataAllocation?.release(); this.metadataAllocation = undefined;
    budget.remove(this.metadataKey);
    LeasedShpFile.activeSources.delete(this);
  }

  clip(width: number, height: number): ShpFrameSource {
    nonnegative(width, 'clip width'); nonnegative(height, 'clip height');
    const clippedWidth = Math.min(this.width, width), clippedHeight = Math.min(this.height, height);
    const pixelBytes = nonnegative(clippedWidth * clippedHeight, 'clip pixels');
    const metadataBytes = nonnegative(this.numImages * 64 + 128, 'clip metadata bytes');
    const reservation = budget.reserveNow(metadataBytes, { label: `SHP metadata clipped ${this.filename}`, stage: 'decode' });
    let owner: ShpSourceLease | undefined;
    try {
      owner = this.retainSource();
      const source = this;
      return new LeasedShpFile({ filename: this.filename, width: clippedWidth, height: clippedHeight, numImages: this.numImages, metadataBytes,
        metadata(index) { const frame = source.getFrameMetadata(index); return Object.freeze({ x: frame.x, y: frame.y,
          width: Math.min(frame.width, clippedWidth), height: Math.min(frame.height, clippedHeight), pixelByteLength: pixelBytes }); },
        independentBytes() { return pixelBytes; },
        load(index, purpose) {
          const input = source.acquireFrame(index, purpose);
          try {
            const image = new ShpImage(input.image.imageData);
            image.x = input.image.x; image.y = input.image.y; image.width = input.image.width; image.height = input.image.height;
            return { image: image.clip(clippedWidth, clippedHeight) };
          } finally { input.release(); }
        },
        dispose() { owner?.release(); owner = undefined; },
      }, reservation);
    } catch (error) { owner?.release(); throw error; }
    finally { reservation.release(); }
  }

  getFrameResidencyStats(): ReturnType<ShpFrameSource['getFrameResidencyStats']> {
    let decodedBytes = 0, frameReferences = 0;
    for (const frame of this.frames.values()) { decodedBytes += frame.bytes; frameReferences += frame.references; }
    return { metadataBytes: this.config ? this.metadataBytes : 0, decodedBytes,
      residentFrames: this.frames.size, frameReferences, sourceOwners: this.owners };
  }

  getAllFramePinCount(): number { return this.allFrames?.references ?? 0; }

  static getGlobalStats(): { sources: number; metadataBytes: number; decodedBytes: number; residentFrames: number;
    frameReferences: number; sourceOwners: number; allFramePins: number } {
    const total = { sources: this.activeSources.size, metadataBytes: 0, decodedBytes: 0,
      residentFrames: 0, frameReferences: 0, sourceOwners: 0, allFramePins: 0 };
    for (const source of this.activeSources) {
      const stats = source.getFrameResidencyStats();
      total.metadataBytes += stats.metadataBytes; total.decodedBytes += stats.decodedBytes;
      total.residentFrames += stats.residentFrames; total.frameReferences += stats.frameReferences;
      total.sourceOwners += stats.sourceOwners; total.allFramePins += source.getAllFramePinCount();
    }
    return total;
  }
}
