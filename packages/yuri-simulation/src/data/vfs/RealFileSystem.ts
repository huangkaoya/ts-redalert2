import { FileNotFoundError } from './FileNotFoundError';
import { RealFileSystemDir } from './RealFileSystemDir';
import type { VirtualFile } from './VirtualFile';

export class RealFileSystem {
  private directories: RealFileSystemDir[] = [];
  private rootDirectory?: RealFileSystemDir;
  private rootDirectoryHandle?: FileSystemDirectoryHandle;

  addRootDirectoryHandle(handle: FileSystemDirectoryHandle): void {
    this.rootDirectory = this.addDirectoryHandle(handle);
    this.rootDirectoryHandle = handle;
  }

  getRootDirectoryHandle(): FileSystemDirectoryHandle | undefined {
    return this.rootDirectoryHandle;
  }

  addDirectoryHandle(handle: FileSystemDirectoryHandle): RealFileSystemDir {
    const directory = new RealFileSystemDir(handle);
    this.directories.push(directory);
    return directory;
  }

  addDirectory(directory: RealFileSystemDir): void {
    this.directories.push(directory);
  }

  /** A read view for mounting base assets separately from an active Mod. */
  withoutDirectory(excluded: RealFileSystemDir): RealFileSystem {
    const view = new RealFileSystem();
    view.directories = this.directories.filter(directory => directory !== excluded);
    view.rootDirectory = this.rootDirectory;
    view.rootDirectoryHandle = this.rootDirectoryHandle;
    return view;
  }

  async getDirectory(name: string): Promise<RealFileSystemDir> {
    const directory = await this.findDirectory(name);
    if (!directory) throw new Error(`Directory "${name}" not found in real file system`);
    return directory;
  }

  async findDirectory(name: string): Promise<RealFileSystemDir | undefined> {
    for (const directory of this.directories) {
      if (await directory.containsEntry(name)) return await directory.getDirectory(name);
    }
  }

  getRootDirectory(): RealFileSystemDir | undefined {
    return this.rootDirectory;
  }

  async containsEntry(name: string): Promise<boolean> {
    for (const directory of this.directories) {
      if (await directory.containsEntry(name)) return true;
    }
    return false;
  }

  async openFile(name: string, caseSensitive = false): Promise<VirtualFile> {
    for (let index = this.directories.length - 1; index >= 0; index--) {
      const directory = this.directories[index];
      if (!directory) continue;
      try {
        return await directory.openFile(name, caseSensitive);
      } catch (error) {
        if (!(error instanceof FileNotFoundError)) throw error;
      }
    }
    throw new FileNotFoundError(`File "${name}" not found in real file system`);
  }

  async getRawFile(name: string): Promise<File> {
    for (let index = this.directories.length - 1; index >= 0; index--) {
      const directory = this.directories[index];
      if (directory && (await directory.containsEntry(name))) return await directory.getRawFile(name);
    }
    throw new FileNotFoundError(`File "${name}" not found in real file system`);
  }

  async *getEntries(): AsyncGenerator<string> {
    for (const directory of this.directories) {
      for await (const entry of directory.getEntries()) yield entry;
    }
  }
}
