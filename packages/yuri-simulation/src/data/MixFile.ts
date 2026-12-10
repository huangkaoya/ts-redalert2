import { DataStream } from './DataStream';
import * as blowfishModule from './encoding/Blowfish';
import * as blowfishKeyModule from './encoding/BlowfishKey';
import { MixEntry } from './MixEntry';
import type { Archive } from './vfs/Archive';
import { VirtualFile } from './vfs/VirtualFile';
import { attachBinaryParserDiagnostic, attachBinaryReadDiagnostic, type BinaryReadOperation } from '../diagnostics/BinaryReadDiagnostic';

interface BlowfishLike {
  decrypt(data: Uint32Array): Uint32Array;
}

interface BlowfishKeyLike {
  decryptKey(data: Uint8Array): Uint8Array;
}

const Blowfish: new (key: Uint8Array) => BlowfishLike = blowfishModule.Blowfish;
const BlowfishKey: new () => BlowfishKeyLike = blowfishKeyModule.BlowfishKey;

enum MixFileFlags {
  Checksum = 65536,
  Encrypted = 131072,
}

export class MixFile implements Archive {
  private readonly headerStart = 84;
  private readonly index = new Map<number, MixEntry>();
  private dataStart = 0;

  constructor(private readonly stream: DataStream, private readonly filename?: string) {
    try { this.parseHeader(); }
    catch (error) { throw attachBinaryReadDiagnostic(error, { stream, filename }, 'mix-index'); }
  }

  private parseHeader(): void {
    let flags: number;
    try { flags = this.stream.readUint32(); }
    catch (error) {
      throw attachBinaryParserDiagnostic(error, { stream: this.stream, file: this }, 'mix-header', 'flags',
        { operation: 'readUint32', width: 4 });
    }
    const hasRaHeader = 0 === (flags & ~(MixFileFlags.Checksum | MixFileFlags.Encrypted));
    if (hasRaHeader) {
      if (0 !== (flags & MixFileFlags.Encrypted)) {
        this.dataStart = this.parseRaHeader();
        return;
      }
    } else {
      this.stream.seek(0);
    }
    this.dataStart = this.parseTdHeader(this.stream);
  }

  private parseRaHeader(): number {
    const stream = this.stream;
    const encryptedKey = stream.readUint8Array(80);
    const key = new BlowfishKey().decryptKey(encryptedKey);
    const encryptedHeaderPrefix = stream.readUint32Array(2);
    const blowfish = new Blowfish(key);
    let decryptedHeader = new DataStream(blowfish.decrypt(encryptedHeaderPrefix));
    let fileCount: number;
    let prefixStage = 'file-count';
    let prefixOperation: BinaryReadOperation = 'readUint16';
    let prefixWidth = 2;
    try {
      fileCount = decryptedHeader.readUint16();
      prefixStage = 'data-size'; prefixOperation = 'readUint32'; prefixWidth = 4;
      decryptedHeader.readUint32();
    } catch (error) {
      throw attachBinaryParserDiagnostic(error, { stream: decryptedHeader, file: this }, 'mix-decrypted-header', prefixStage,
        { operation: prefixOperation, width: prefixWidth });
    }
    stream.position = this.headerStart;
    const indexByteLength = 6 + fileCount * MixEntry.size;
    const encryptedIndexLength = ((3 + indexByteLength) / 4) | 0;
    const encryptedIndex = stream.readUint32Array(encryptedIndexLength + (encryptedIndexLength % 2));
    decryptedHeader = new DataStream(blowfish.decrypt(encryptedIndex));
    const dataStart = this.headerStart + indexByteLength + ((1 + (~indexByteLength >>> 0)) & 7);
    this.parseTdHeader(decryptedHeader);
    return dataStart;
  }

  private parseTdHeader(stream: DataStream): number {
    let stage = 'file-count';
    let readOperation: BinaryReadOperation | undefined = 'readUint16';
    let readWidth: number | undefined = 2;
    try {
      const fileCount = stream.readUint16();
      stage = 'data-size'; readOperation = 'readUint32'; readWidth = 4;
      stream.readUint32();
      for (let index = 0; index < fileCount; index++) {
        stage = 'entry-hash'; readOperation = 'readUint32'; readWidth = 4;
        const hash = stream.readUint32();
        stage = 'entry-offset';
        const offset = stream.readUint32();
        stage = 'entry-length';
        const length = stream.readUint32();
        stage = 'entry-install'; readOperation = undefined; readWidth = undefined;
        const entry = new MixEntry(hash, offset, length);
        this.index.set(entry.hash, entry);
      }
      stage = 'header-complete'; readOperation = undefined; readWidth = undefined;
      return stream.position;
    } catch (error) {
      throw attachBinaryParserDiagnostic(error, { stream, file: this }, stream === this.stream ? 'mix-header' : 'mix-decrypted-header', stage,
        readOperation ? { operation: readOperation, width: readWidth } : undefined);
    }
  }

  containsFile(fileName: string): boolean {
    return this.index.has(MixEntry.hashFilename(fileName));
  }

  openFile(fileName: string): VirtualFile {
    const entry = this.index.get(MixEntry.hashFilename(fileName));
    if (!entry) throw new Error(`File "${fileName}" not found`);
    try { return VirtualFile.factory(this.stream, fileName, this.dataStart + entry.offset, entry.length); }
    catch (error) {
      throw attachBinaryReadDiagnostic(error, { stream: this.stream, filename: fileName }, 'mix-entry',
        { offset: this.dataStart + entry.offset, length: entry.length });
    }
  }
}
