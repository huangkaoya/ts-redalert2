import type { VirtualFile } from './VirtualFile';

/** A caller must keep the lease while parsed views or rendering resources use its bytes. */
export interface ArchiveFileLease {
  readonly file: VirtualFile;
  release(): void;
}

export interface ArchiveLeaseGroup {
  readonly files: ReadonlyMap<string, VirtualFile>;
  release(): void;
}

export interface Archive {
  /** Describes the current storage representation, independently of a menu preference. */
  readonly requiresAsyncRead?: boolean;
  containsFile(fileName: string): boolean;
  openFile(fileName: string): VirtualFile;
  /** Async archives never read missing resident bytes from openFile. */
  leaseFile?(fileName: string): Promise<ArchiveFileLease>;
  /** The returned slice retains its disk-backed Blob, not an in-memory parent ArrayBuffer. */
  getFileBlob?(fileName: string): Blob;
}
