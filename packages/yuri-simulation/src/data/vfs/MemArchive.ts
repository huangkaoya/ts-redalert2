import type { Archive } from './Archive';
import type { VirtualFile } from './VirtualFile';

export class MemArchive implements Archive {
  readonly entries = new Map<string, VirtualFile>();

  addFile(file: VirtualFile): void {
    this.entries.set(file.filename.toLowerCase(), file);
  }

  containsFile(fileName: string): boolean {
    return this.entries.has(fileName.toLowerCase());
  }

  openFile(fileName: string): VirtualFile {
    if (!this.containsFile(fileName)) throw new Error(`File "${fileName}" not found`);
    return this.entries.get(fileName.toLowerCase())!;
  }
}
