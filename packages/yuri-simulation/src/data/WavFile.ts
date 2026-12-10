import { WaveFile } from '@ra2web/wavefile';
import { VirtualFile } from './vfs/VirtualFile';
import { readWavDecodeLayout, type WavDecodeLayout } from './WavDecodeLayout';

type WavData = ArrayBuffer | Uint8Array;

export class WavFile {
  private rawData?: Uint8Array;
  private decodedData?: WavData;
  private asyncBlobSource?: () => Promise<Blob>;
  private sourceBlob?: Blob;

  get requiresAsyncDecode(): boolean { return !!(this.sourceBlob || this.asyncBlobSource); }

  static fromAsyncBlobSource(source: () => Promise<Blob>): WavFile {
    const file = new WavFile();
    file.asyncBlobSource = source;
    return file;
  }

  constructor(source?: Uint8Array | VirtualFile) {
    if (source instanceof Uint8Array) this.fromRawData(source);
    else if (source instanceof VirtualFile) this.fromVirtualFile(source);
  }

  fromRawData(data: Uint8Array): this {
    this.rawData = data;
    return this;
  }

  fromVirtualFile(file: VirtualFile): this {
    const stream = file.stream;
    this.rawData = new Uint8Array(stream.buffer, stream.byteOffset, stream.byteLength);
    return this;
  }

  getRawData(): Uint8Array | undefined {
    return this.rawData;
  }

  async getDecodeLayout(outputSampleRate: number): Promise<WavDecodeLayout> {
    if (this.sourceBlob || this.asyncBlobSource) {
      const blob = await this.getSourceBlob();
      return readWavDecodeLayout(blob.size,
        async (offset, length) => new Uint8Array(await blob.slice(offset, offset + length).arrayBuffer()), outputSampleRate);
    }
    const data = this.rawData ?? this.decodedData;
    if (!data) throw new Error('No audio source loaded');
    const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
    return readWavDecodeLayout(bytes.byteLength,
      async (offset, length) => bytes.subarray(offset, offset + length), outputSampleRate);
  }

  /** Does not fill the permanent WavFile decoded cache in memory-compression mode. */
  async readForDecode(signal?: AbortSignal): Promise<Uint8Array> {
    if (signal?.aborted) throw new DOMException('Audio read cancelled', 'AbortError');
    if (this.sourceBlob || this.asyncBlobSource) {
      const blob = await this.getSourceBlob();
      if (signal?.aborted) throw new DOMException('Audio read cancelled', 'AbortError');
      const bytes = new Uint8Array(await blob.arrayBuffer());
      if (signal?.aborted) throw new DOMException('Audio read cancelled', 'AbortError');
      return bytes;
    }
    const data = this.rawData ?? this.decodedData;
    if (!data) throw new Error('No audio source loaded');
    return data instanceof Uint8Array ? data : new Uint8Array(data);
  }

  private async getSourceBlob(): Promise<Blob> {
    if (this.sourceBlob) return this.sourceBlob;
    const read = this.asyncBlobSource;
    if (!read) throw new Error('No asynchronous audio source loaded');
    const blob = await read();
    this.sourceBlob = blob;
    // A decoded-cache key must not keep its source VFS (and every archive) alive.
    this.asyncBlobSource = undefined;
    return blob;
  }

  getData(): WavData {
    if (!this.decodedData) {
      if (!this.rawData) throw new Error('No data loaded');
      this.decodedData = this.decodeData(this.rawData);
      this.rawData = undefined;
    }
    return this.decodedData;
  }

  setData(data: WavData): void {
    this.rawData = undefined;
    this.decodedData = data;
  }

  decodeData(data: Uint8Array): WavData {
    // Runtime MUST pass Uint8Array (vendor indexes .length / bytes).
    // Package typings incorrectly declare ArrayBuffer — file-local assertion documents the lie (no copy).
    const wav = new WaveFile();
    wav.fromBuffer(data as unknown as ArrayBuffer);
    if (wav.bitDepth === '4') wav.fromIMAADPCM();
    return wav.toBuffer();
  }

  isRawImaAdpcm(): boolean | undefined {
    if (!this.rawData) return;
    const wav = new WaveFile();
    wav.fromBuffer(this.rawData as unknown as ArrayBuffer);
    return wav.bitDepth === '4';
  }
}
