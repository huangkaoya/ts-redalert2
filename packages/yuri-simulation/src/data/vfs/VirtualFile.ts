import { DataStream } from '../DataStream';
import { IOError } from './IOError';
import { attachBinaryParserDiagnostic } from '../../diagnostics/BinaryReadDiagnostic';

export class VirtualFile {
  static async fromRealFile(file: File): Promise<VirtualFile> {
    try {
      const stream = new DataStream(await file.arrayBuffer());
      stream._trimAlloc = () => {};
      return new this(stream, file.name);
    } catch (error) {
      if (error instanceof DOMException) {
        throw new IOError(`File "${file.name}" could not be read (${error.name})`, { cause: error });
      }
      throw error;
    }
  }

  static fromBytes(bytes: Uint8Array, fileName: string): VirtualFile {
    const stream = new DataStream(bytes);
    stream._trimAlloc = () => {};
    return new this(stream, fileName);
  }

  static factory(stream: DataStream, fileName: string, byteOffset = 0, byteLength = stream.byteLength): VirtualFile {
    const buffer = stream.buffer;
    const offset = stream.byteOffset + byteOffset;
    let dataView: DataView;
    try { dataView = new DataView(buffer, offset, byteLength); }
    catch (error) {
      throw attachBinaryParserDiagnostic(error, { buffer, filename: fileName }, 'virtual-file-view', 'member-view',
        { operation: 'DataView', offset, width: byteLength });
    }
    const fileStream = new DataStream(dataView);
    fileStream._trimAlloc = () => {};
    return new this(fileStream, fileName);
  }

  constructor(
    public stream: DataStream,
    public filename: string,
  ) {}

  readAsString(encoding?: string): string {
    this.stream.seek(0);
    return this.stream.readString(this.stream.byteLength, encoding);
  }

  getBytes(): Uint8Array {
    return new Uint8Array(this.stream.buffer, this.stream.byteOffset, this.stream.byteLength);
  }

  getSize(): number {
    return this.stream.byteLength;
  }

  asFile(type?: string): File {
    return new File([this.getBytes() as BlobPart], this.filename, { type });
  }
}
