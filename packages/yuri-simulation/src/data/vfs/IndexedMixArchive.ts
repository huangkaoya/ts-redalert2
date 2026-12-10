import { DataStream } from '../DataStream';
import { Blowfish } from '../encoding/Blowfish';
import { BlowfishKey } from '../encoding/BlowfishKey';
import { MixEntry } from '../MixEntry';
import type { Archive, ArchiveFileLease } from './Archive';
import { FileNotFoundError } from './FileNotFoundError';
import { ResourceNotResidentError } from './ResourceNotResidentError';
import { attachResourceLoadContext, getBlobDiskResourceSource, registerBlobDiskResourceSource,
  type ResourceDiskSourceContext, type ResourceLoadContext } from '../../engine/gameRes/ResourceLoadContext';
import { VirtualFile } from './VirtualFile';
import { memoryCompressionResourceBudget, type MemoryResourceBudget, type MemoryResourceLease, type MemoryReservation } from '../../util/MemoryResourceBudget';
import { isMemoryCompressionEnabled } from '../../util/MemoryCompressionRuntime';
import { attachBinaryParserDiagnostic, type BinaryReadOperation } from '../../diagnostics/BinaryReadDiagnostic';
import { TOY_DIAGNOSTIC_BUILD } from '../../diagnostics/ToyDiagnosticBuild';
import {
  getIndexedReadWitness, inheritIndexedReadWitness, noteIndexedReadSuccess, noteToyIndexedReadFailure,
  type IndexedReadWitness,
} from '../../diagnostics/ToyIndexedReadDiagnostic';

interface ResidentEntry {
  bytes: Uint8Array | undefined;
  readonly memoryLease: MemoryResourceLease;
  readonly memoryKey: object;
  references: number;
}

export interface IndexedMixResidency {
  readonly archiveBytes: number;
  readonly indexEntries: number;
  readonly residentEntries: number;
  readonly residentBytes: number;
  readonly loadingEntries: number;
}

/** Keeps only the MIX index in JS. Pass an OPFS File (or its slice) as the backing Blob. */
export class IndexedMixArchive implements Archive {
  readonly requiresAsyncRead = true;
  private readonly residents = new Map<number, ResidentEntry>();
  private readonly pending = new Map<number, Promise<ResidentEntry>>();
  private verifiedRefreshes = 0;

  private constructor(
    private blob: Blob,
    readonly name: string,
    private readonly index: ReadonlyMap<number, MixEntry>,
    private readonly dataStart: number,
    private readonly budget: MemoryResourceBudget,
    private diskSource: Readonly<ResourceDiskSourceContext> | undefined,
    private readonly memoryCompressionAtMount: boolean | undefined,
    private witness?: IndexedReadWitness,
  ) {}

  static async fromBlob(blob: Blob, name: string, budget = memoryCompressionResourceBudget): Promise<IndexedMixArchive> {
    const diskSource = getBlobDiskResourceSource(blob);
    const witness = TOY_DIAGNOSTIC_BUILD ? getIndexedReadWitness(blob, diskSource) : undefined;
    const memoryCompressionAtMount = effectiveCompressionMode();
    if (blob.size < 6) throw new Error(`Truncated MIX header in "${name}"`);
    const prefix = await readRange(blob, 0, Math.min(92, blob.size), name, diskSource, memoryCompressionAtMount, witness);
    let prefixView: DataView | undefined;
    let prefixOperation: BinaryReadOperation = 'DataView';
    let flags: number;
    try {
      prefixView = new DataView(prefix);
      prefixOperation = 'readUint32';
      flags = prefixView.getUint32(0, true);
    } catch (error) {
      throw attachBinaryParserDiagnostic(error, { view: prefixView, buffer: prefix, filename: name }, 'indexed-mix-header', 'flags',
        { operation: prefixOperation, ...(prefixOperation === 'readUint32' ? { width: 4 } : {}), offset: 0 });
    }
    const raHeader = (flags & ~0x30000) === 0;
    let header: DataStream;
    let dataStart: number;
    if (raHeader && (flags & 0x20000) !== 0) {
      if (prefix.byteLength < 92) throw new Error(`Truncated encrypted MIX header in "${name}"`);
      const key = new BlowfishKey().decryptKey(new Uint8Array(prefix, 4, 80));
      const cipher = new Blowfish(key);
      const firstBlock = new DataStream(cipher.decrypt(new Uint32Array(prefix.slice(84, 92))));
      let count: number;
      try { count = firstBlock.readUint16(); }
      catch (error) {
        throw attachBinaryParserDiagnostic(error, { stream: firstBlock, filename: name }, 'indexed-mix-header', 'decrypted-prefix-count',
          { operation: 'readUint16', width: 2 });
      }
      const headerLength = 6 + count * MixEntry.size;
      const encryptedLength = Math.ceil(headerLength / 8) * 8;
      const encrypted = await readRange(blob, 84, 84 + encryptedLength, name, diskSource, memoryCompressionAtMount, witness);
      header = new DataStream(cipher.decrypt(new Uint32Array(encrypted)));
      dataStart = 84 + encryptedLength;
    } else {
      const headerOffset = raHeader ? 4 : 0;
      if (prefix.byteLength < headerOffset + 6) throw new Error(`Truncated MIX header in "${name}"`);
      let countView: DataView | undefined;
      let countOperation: BinaryReadOperation = 'DataView';
      let count: number;
      try {
        countView = new DataView(prefix);
        countOperation = 'readUint16';
        count = countView.getUint16(headerOffset, true);
      } catch (error) {
        throw attachBinaryParserDiagnostic(error, { view: countView, buffer: prefix, filename: name }, 'indexed-mix-header', 'file-count-prefix',
          { operation: countOperation, ...(countOperation === 'readUint16' ? { width: 2, offset: headerOffset } : { offset: 0 }) });
      }
      dataStart = headerOffset + 6 + count * MixEntry.size;
      header = new DataStream(await readRange(blob, headerOffset, dataStart, name, diskSource, memoryCompressionAtMount, witness));
    }
    let stage = 'file-count';
    let readOperation: BinaryReadOperation | undefined = 'readUint16';
    let readWidth: number | undefined = 2;
    try {
      const count = header.readUint16();
      stage = 'data-size'; readOperation = 'readUint32'; readWidth = 4;
      const dataBytes = header.readUint32();
      stage = 'body-bounds'; readOperation = undefined; readWidth = undefined;
      if (dataStart + dataBytes > blob.size) throw new Error(`Truncated MIX body in "${name}"`);
      const index = new Map<number, MixEntry>();
      for (let item = 0; item < count; item++) {
        stage = 'entry-hash'; readOperation = 'readUint32'; readWidth = 4;
        const hash = header.readUint32();
        stage = 'entry-offset';
        const offset = header.readUint32();
        stage = 'entry-length';
        const length = header.readUint32();
        stage = 'entry-build'; readOperation = undefined; readWidth = undefined;
        const entry = new MixEntry(hash, offset, length);
        stage = 'entry-validate';
        if (entry.offset + entry.length > dataBytes) throw new Error(`MIX entry outside data range in "${name}"`);
        if (index.has(entry.hash)) throw new Error(`Duplicate MIX entry hash in "${name}": ${entry.hash}`);
        index.set(entry.hash, entry);
      }
      stage = 'header-complete';
      return new IndexedMixArchive(blob, name, index, dataStart, budget, diskSource, memoryCompressionAtMount, witness);
    } catch (error) {
      throw attachBinaryParserDiagnostic(error, { stream: header, filename: name }, 'indexed-mix-header', stage,
        readOperation ? { operation: readOperation, width: readWidth } : undefined);
    }
  }

  containsFile(fileName: string): boolean {
    return this.index.has(MixEntry.hashFilename(fileName));
  }

  /** Used only when explicitly restoring the normal in-memory mode. */
  getBackingBlob(): Blob {
    return this.blob;
  }

  /** Reuse the index and active leases when the loader has verified the same immutable root again. */
  refreshVerifiedBacking(blob: Blob): void {
    const previous = this.diskSource;
    const next = getBlobDiskResourceSource(blob);
    if (blob === this.blob || previous?.cacheNamespace !== 'werhd-streaming-resources' ||
      next?.cacheNamespace !== previous.cacheNamespace || previous.rootOffset !== 0 || next.rootOffset !== 0 ||
      previous.parentArchive !== undefined || next.parentArchive !== undefined ||
      previous.cacheName !== next.cacheName || previous.dataBasename !== next.dataBasename ||
      previous.checksum !== next.checksum || previous.storedBytes !== next.storedBytes || blob.size !== next.storedBytes) return;
    this.blob = blob;
    this.diskSource = next;
    this.witness = getIndexedReadWitness(blob, next);
    this.verifiedRefreshes++;
  }

  getFileBlob(fileName: string): Blob {
    const entry = this.entry(fileName);
    const blob = this.blob.slice(this.dataStart + entry.offset, this.dataStart + entry.offset + entry.length);
    if (this.diskSource) registerBlobDiskResourceSource(blob, {
      ...this.diskSource, rootOffset: this.diskSource.rootOffset + this.dataStart + entry.offset,
      parentArchive: this.name,
    });
    if (TOY_DIAGNOSTIC_BUILD && this.witness) inheritIndexedReadWitness(blob, this.witness);
    return blob;
  }

  getFileSize(fileName: string): number {
    return this.entry(fileName).length;
  }

  getMemoryBudget(): MemoryResourceBudget {
    return this.budget;
  }

  getReadReservationBytes(fileName: string): number {
    const entry = this.entry(fileName);
    return this.residents.has(entry.hash) || this.pending.has(entry.hash) ? 0 : entry.length;
  }

  /** No I/O, fallback or hidden loading is permitted in synchronous access. */
  openFile(fileName: string): VirtualFile {
    const entry = this.entry(fileName);
    const resident = this.residents.get(entry.hash);
    if (!resident?.bytes || resident.references === 0) throw new ResourceNotResidentError(fileName, this.name);
    return VirtualFile.fromBytes(resident.bytes, fileName);
  }

  async leaseFile(fileName: string, allocation?: MemoryReservation): Promise<ArchiveFileLease> {
    const entry = this.entry(fileName);
    let resident = this.residents.get(entry.hash);
    if (!resident) {
      let pending = this.pending.get(entry.hash);
      if (!pending) {
        pending = this.loadEntry(entry, fileName, allocation);
        this.pending.set(entry.hash, pending);
      } else {
        allocation?.release();
      }
      try {
        resident = await pending;
      } finally {
        if (this.pending.get(entry.hash) === pending) this.pending.delete(entry.hash);
      }
    } else {
      allocation?.release();
    }
    resident.references++;
    let leasedResident: ResidentEntry | undefined = resident;
    let file: VirtualFile | undefined = VirtualFile.fromBytes(resident.bytes!, fileName);
    let released = false;
    return {
      get file() {
        if (!file) throw new Error(`Lease for "${fileName}" has been released`);
        return file;
      },
      release: () => {
        if (released) return;
        released = true;
        const current = leasedResident!;
        leasedResident = undefined;
        file = undefined;
        current.references--;
        if (current.references === 0 && this.residents.get(entry.hash) === current) {
          this.residents.delete(entry.hash);
          current.memoryLease.release();
          this.budget.remove(current.memoryKey);
        }
      },
    };
  }

  residency(): IndexedMixResidency {
    return {
      archiveBytes: this.blob.size,
      indexEntries: this.index.size,
      residentEntries: this.residents.size,
      residentBytes: [...this.residents.values()].reduce((sum, entry) => sum + (entry.bytes?.byteLength ?? 0), 0),
      loadingEntries: this.pending.size,
    };
  }

  private entry(fileName: string): MixEntry {
    const entry = this.index.get(MixEntry.hashFilename(fileName));
    if (!entry) throw new FileNotFoundError(`File "${fileName}" not found in "${this.name}"`);
    return entry;
  }

  private async loadEntry(entry: MixEntry, fileName: string, allocation?: MemoryReservation): Promise<ResidentEntry> {
    // This reservation is fail-fast: a caller cannot hold half of a group and wait forever for the other half.
    // A shared resident may have been released while the group awaited an earlier entry.
    if (allocation && allocation.bytes < entry.length) {
      allocation.release();
      allocation = undefined;
    }
    const reservation = allocation ?? this.budget.reserveNow(entry.length, { label: `${this.name}/${fileName}`, stage: 'read' });
    const { blob, diskSource, witness, verifiedRefreshes } = this;
    const readOffset = this.dataStart + entry.offset;
    let step: 'slice' | 'array-buffer' | 'length-check' | 'resident-install' = 'slice';
    let sliceBytes: number | undefined;
    let receivedBytes: number | undefined;
    try {
      const slice = this.getFileBlob(fileName);
      if (TOY_DIAGNOSTIC_BUILD && witness) sliceBytes = slice.size;
      step = 'array-buffer';
      const buffer = await slice.arrayBuffer();
      step = 'length-check';
      receivedBytes = buffer.byteLength;
      if (buffer.byteLength !== entry.length) throw new Error(`Short read for "${fileName}" in "${this.name}"`);
      if (TOY_DIAGNOSTIC_BUILD && witness) noteIndexedReadSuccess(witness, 'entry');
      step = 'resident-install';
      const key = {};
      let resident: ResidentEntry;
      const memoryLease = reservation.commit(key, () => {
        resident.bytes = undefined;
        if (this.residents.get(entry.hash) === resident) this.residents.delete(entry.hash);
      });
      resident = { bytes: new Uint8Array(buffer), memoryLease, memoryKey: key, references: 0 };
      this.residents.set(entry.hash, resident);
      return resident;
    } catch (error) {
      reservation.release();
      if (typeof error === 'object' && error !== null) attachResourceLoadContext(error, {
        family: 'local', sourceRole: 'browser-storage', stage: 'indexed-entry-read',
        fileName, path: this.name, storedBytes: blob.size,
        ...readDiagnostics(readOffset, entry.length, diskSource, this.memoryCompressionAtMount),
      });
      if (TOY_DIAGNOSTIC_BUILD && witness && diskSource) await noteToyIndexedReadFailure(error, diskSource, witness, {
        kind: 'entry', step, sourceBytes: blob.size, readOffset, readLength: entry.length, sliceBytes, receivedBytes, verifiedRefreshes,
      });
      throw error;
    }
  }
}

function effectiveCompressionMode(): boolean | undefined {
  try {
    const enabled = isMemoryCompressionEnabled();
    return typeof enabled === 'boolean' ? enabled : undefined;
  }
  catch { return undefined; } // Inaccessible optional diagnostics must not replace a native read error.
}

function readDiagnostics(readOffset: number, readLength: number,
  diskSource: Readonly<ResourceDiskSourceContext> | undefined, memoryCompressionAtMount: boolean | undefined):
  Pick<ResourceLoadContext, 'readOffset' | 'readLength' | 'diskSource' | 'memoryCompression' | 'memoryCompressionAtMount'> {
  const memoryCompression = effectiveCompressionMode();
  return { readOffset, readLength,
    ...(diskSource === undefined ? {} : { diskSource }),
    ...(memoryCompression === undefined ? {} : { memoryCompression }),
    ...(memoryCompressionAtMount === undefined ? {} : { memoryCompressionAtMount }),
  };
}

async function readRange(blob: Blob, start: number, end: number, name: string,
  diskSource: Readonly<ResourceDiskSourceContext> | undefined, memoryCompressionAtMount: boolean | undefined,
  witness?: IndexedReadWitness): Promise<ArrayBuffer> {
  if (start < 0 || end > blob.size || end < start) throw new Error(`MIX index range outside "${name}"`);
  let step: 'slice' | 'array-buffer' | 'length-check' = 'slice';
  let sliceBytes: number | undefined;
  let receivedBytes: number | undefined;
  try {
    const slice = blob.slice(start, end);
    if (TOY_DIAGNOSTIC_BUILD && witness) sliceBytes = slice.size;
    step = 'array-buffer';
    const bytes = await slice.arrayBuffer();
    step = 'length-check';
    receivedBytes = bytes.byteLength;
    if (bytes.byteLength !== end - start) throw new Error(`Short MIX index read in "${name}"`);
    if (TOY_DIAGNOSTIC_BUILD && witness) noteIndexedReadSuccess(witness, 'index');
    return bytes;
  } catch (error) {
    if (typeof error === 'object' && error !== null) attachResourceLoadContext(error, {
      family: 'local', sourceRole: 'browser-storage', stage: 'indexed-index-read',
      fileName: name, storedBytes: blob.size,
      ...readDiagnostics(start, end - start, diskSource, memoryCompressionAtMount),
    });
    if (TOY_DIAGNOSTIC_BUILD && witness && diskSource) await noteToyIndexedReadFailure(error, diskSource, witness, {
      kind: 'index', step, sourceBytes: blob.size, readOffset: start, readLength: end - start, sliceBytes, receivedBytes,
    });
    throw error;
  }
}
