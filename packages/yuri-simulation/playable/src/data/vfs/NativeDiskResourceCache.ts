import { RealFileSystemDir } from './RealFileSystemDir';
import { openNativeDiskFileWriter } from './NativeDiskFileWriter';
import { registerDiskResourceCacheNamespace } from '../../engine/gameRes/ResourceLoadContext';
import { attachStorageRuntimeDiagnostic } from './StorageRuntimeDiagnostic';

export const NATIVE_DISK_RESOURCE_CACHE_DIRECTORY = 'werhd-streaming-resources';

let directory: Promise<RealFileSystemDir> | undefined;

/** Compression never uses an IndexedDB/Cache adapter that may buffer an entire writable file in JS. */
export function getNativeDiskResourceCache(): Promise<RealFileSystemDir> {
  if (!directory) {
    const opening = openNativeDirectory();
    directory = opening;
    // A failed opening owns no reusable directory. Keep the current rejection
    // intact, but let a later explicit call start a new opening on the same
    // native backend instead of reusing a permanently rejected promise.
    void opening.catch(() => {
      if (directory === opening) directory = undefined;
    });
  }
  return directory;
}

async function openNativeDirectory(): Promise<RealFileSystemDir> {
  if (typeof navigator === 'undefined' || typeof navigator.storage?.getDirectory !== 'function') {
    throw new Error('Memory compression requires native origin-private file storage');
  }
  const root = await navigator.storage.getDirectory();
  attachStorageRuntimeDiagnostic(root, { adapter: 'native' });
  const cache = await root.getDirectoryHandle(NATIVE_DISK_RESOURCE_CACHE_DIRECTORY, { create: true });
  attachStorageRuntimeDiagnostic(cache, { adapter: 'native' });
  const directory = new RealFileSystemDir(cache, true, openNativeDiskFileWriter);
  registerDiskResourceCacheNamespace(directory, NATIVE_DISK_RESOURCE_CACHE_DIRECTORY);
  return directory;
}
