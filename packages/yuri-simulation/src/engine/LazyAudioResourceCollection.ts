import { WavFile } from '../data/WavFile';
import type { VirtualFileSystem } from '../data/vfs/VirtualFileSystem';
import { isMemoryCompressionEnabled } from '../util/MemoryCompressionRuntime';

/** Synchronous sound descriptors, with disk I/O deferred until async playback. */
export class LazyAudioResourceCollection {
  private vfs?: VirtualFileSystem;
  private readonly resources = new Map<string, WavFile>();
  private compressed = isMemoryCompressionEnabled();

  setVfs(vfs: VirtualFileSystem | undefined): void { this.clear(); this.vfs = vfs; }
  set(fileName: string, resource: WavFile): void { this.resources.set(fileName, resource); }
  has(fileName: string): boolean { return this.resources.has(fileName) || (this.vfs?.fileExists(fileName) ?? false); }
  get(fileName: string): WavFile | undefined {
    const compressed = isMemoryCompressionEnabled();
    if (compressed !== this.compressed) { this.clear(); this.compressed = compressed; }
    let resource = this.resources.get(fileName);
    const vfs = this.vfs;
    const asynchronous = vfs?.fileExists(fileName) ? compressed || vfs.isFileAsync(fileName) : false;
    if (resource?.requiresAsyncDecode && !asynchronous) {
      this.resources.delete(fileName);
      resource = undefined;
    }
    if (!resource && vfs?.fileExists(fileName)) {
      resource = asynchronous
        ? WavFile.fromAsyncBlobSource(async () => vfs.getFileBlob(fileName))
        : new WavFile(vfs.openFile(fileName));
      this.resources.set(fileName, resource);
    }
    return resource;
  }
  clear(fileName?: string): void { if (fileName) this.resources.delete(fileName); else this.resources.clear(); }
}
