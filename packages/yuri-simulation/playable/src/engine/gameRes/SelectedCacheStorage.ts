import type { RealFileSystemDir } from '../../data/vfs/RealFileSystemDir';

/** The final resource-startup selection, never an earlier adapter probe. */
export type SelectedCacheStorage = Readonly<
  { state: 'available'; rootDirectory: RealFileSystemDir } |
  { state: 'unavailable' | 'blocked'; failure?: unknown }
>;

export function selectedCacheStorage(
  rootDirectory: RealFileSystemDir | undefined,
  unavailable: Exclude<SelectedCacheStorage, { state: 'available' }>,
): SelectedCacheStorage {
  return rootDirectory ? Object.freeze({ state: 'available', rootDirectory }) : Object.freeze({ ...unavailable });
}
