import { DataStream } from './DataStream';
import type { IdxEntry } from './IdxEntry';
import type { IdxFile } from './IdxFile';
import type { Archive } from './vfs/Archive';
import { VirtualFile } from './vfs/VirtualFile';

export class AudioBagFile implements Archive {
  private readonly fileData = new Map<string, DataStream>();
  private readonly entries = new Map<string, IdxEntry>();
  private sourceBlob?: Blob;

  get isDiskBacked(): boolean { return !!this.sourceBlob; }
  get requiresAsyncRead(): boolean { return this.isDiskBacked; }

  /** Explicit OFF transition restores the original eager WAV representation. */
  async materialize(): Promise<AudioBagFile> {
    if (!this.sourceBlob) return this;
    const result = new AudioBagFile();
    const stream = new DataStream(await this.sourceBlob.arrayBuffer());
    for (const [fileName, entry] of this.entries) result.fileData.set(fileName, result.buildWavData(stream, entry));
    return result;
  }

  fromBlob(blob: Blob, idxFile: IdxFile): this {
    this.sourceBlob = blob;
    for (const [fileName, entry] of idxFile.entries) {
      if (entry.offset + entry.length > blob.size) throw new Error(`BAG entry ${fileName} extends beyond its file`);
      this.entries.set(fileName, entry);
    }
    return this;
  }

  fromVirtualFile(file: VirtualFile, idxFile: IdxFile): this {
    for (const [fileName, entry] of idxFile.entries) {
      const wavData = this.buildWavData(file.stream, entry);
      this.fileData.set(fileName, wavData);
    }
    return this;
  }

  getFileList(): string[] {
    return this.sourceBlob ? [...this.entries.keys()] : [...this.fileData.keys()];
  }

  containsFile(fileName: string): boolean {
    return this.fileData.has(fileName) || this.entries.has(fileName);
  }

  openFile(fileName: string): VirtualFile {
    if (!this.containsFile(fileName)) throw new Error(`File "${fileName}" not found`);
    if (this.sourceBlob) throw new Error(`Disk-backed audio "${fileName}" requires asynchronous playback`);
    return new VirtualFile(this.fileData.get(fileName)!, fileName);
  }

  getFileBlob(fileName: string): Blob {
    if (!this.sourceBlob) return this.openFile(fileName).asFile();
    const entry = this.entries.get(fileName);
    if (!entry) throw new Error(`File "${fileName}" not found`);
    const { stream, paddingBytes } = this.buildWavHeader(entry);
    const header = new Uint8Array(stream.buffer, stream.byteOffset, stream.position);
    return new Blob([
      header as BlobPart,
      this.sourceBlob.slice(entry.offset, entry.offset + entry.length),
      ...(paddingBytes ? [new Uint8Array(paddingBytes) as BlobPart] : []),
    ], { type: 'audio/wav' });
  }

  buildWavData(sourceStream: DataStream, entry: IdxEntry): DataStream {
    const { stream: wavStream, paddingBytes } = this.buildWavHeader(entry);
    sourceStream.seek(entry.offset);
    wavStream.writeUint8Array(sourceStream.readUint8Array(entry.length));
    for (let index = 0; index < paddingBytes; index++) wavStream.writeUint8(0);
    wavStream.seek(0);
    wavStream._trimAlloc = () => {};
    return wavStream;
  }

  private buildWavHeader(entry: IdxEntry): { stream: DataStream; paddingBytes: number } {
    const wavStream = new DataStream();
    const channels = 0 < (1 & entry.flags) ? 2 : 1;
    let paddingBytes = 0;
    if (0 < (2 & entry.flags)) {
      wavStream.writeString('RIFF');
      wavStream.writeUint32(entry.length + 36);
      wavStream.writeString('WAVE');
      wavStream.writeString('fmt ');
      wavStream.writeInt32(16);
      wavStream.writeInt16(1);
      wavStream.writeInt16(channels);
      wavStream.writeUint32(entry.sampleRate);
      wavStream.writeUint32(2 * channels * entry.sampleRate);
      wavStream.writeInt16(2 * channels);
      wavStream.writeInt16(16);
      wavStream.writeString('data');
      wavStream.writeUint32(entry.length);
    } else if (0 < (8 & entry.flags)) {
      const byteRate = 11100 * channels * Math.max(1, (entry.sampleRate / 22050) | 0);
      const chunkSize = Math.max(1, entry.chunkSize);
      const chunkCount = Math.max(2, Math.ceil(entry.length / chunkSize));
      const sampleCount = 1017 * chunkCount;
      const alignedDataLength = chunkCount * chunkSize;
      paddingBytes = alignedDataLength - entry.length;
      wavStream.writeString('RIFF');
      wavStream.writeUint32(52 + alignedDataLength);
      wavStream.writeString('WAVE');
      wavStream.writeString('fmt ');
      wavStream.writeUint32(20);
      wavStream.writeInt16(17);
      wavStream.writeInt16(channels);
      wavStream.writeUint32(entry.sampleRate);
      wavStream.writeInt32(byteRate);
      wavStream.writeInt16(chunkSize);
      wavStream.writeInt16(4);
      wavStream.writeInt16(2);
      wavStream.writeInt16(1017);
      wavStream.writeString('fact');
      wavStream.writeUint32(4);
      wavStream.writeInt32(sampleCount);
      wavStream.writeString('data');
      wavStream.writeUint32(alignedDataLength);
    }
    return { stream: wavStream, paddingBytes };
  }
}
