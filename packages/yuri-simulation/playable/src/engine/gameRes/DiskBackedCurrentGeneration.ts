import type { CancellationToken } from '@puzzl/core/lib/async/cancellation';
import { IndexedMixArchive } from '../../data/vfs/IndexedMixArchive';
import { getNativeDiskResourceCache } from '../../data/vfs/NativeDiskResourceCache';
import type { VirtualFileSystem } from '../../data/vfs/VirtualFileSystem';
import type { ResourceLoader, ResourceProgressHandler } from '../ResourceLoader';
import { getAppArchiveIdentity, appArchiveContentValidation } from './AppArchiveIdentity';
import {
  WERHDEXP_ARCHIVE_NAME,
  mountDiskBackedWerhdexpArchive,
  mountWerhdexpAudioBagsFromBlobs,
  prependCurrentGeneration,
} from './CurrentGenResources';

export type CurrentGenerationDiskLoader = Pick<ResourceLoader, 'loadDiskFile'>;

/** Also handles the same-page transition from normal startup to compressed battle. */
export async function ensureDiskBackedCurrentGeneration(
  vfs: VirtualFileSystem,
  loader: CurrentGenerationDiskLoader,
  assetVersion: string,
  hasActiveMod: boolean,
  cancelToken?: CancellationToken,
  progress?: ResourceProgressHandler,
): Promise<void> {
  if (vfs.allArchives.get(WERHDEXP_ARCHIVE_NAME) instanceof IndexedMixArchive) return;
  if (!assetVersion) throw new Error('Disk-backed custom resources require an explicit asset version');
  const cache = await getNativeDiskResourceCache();
  const identity = getAppArchiveIdentity();
  const file = await loader.loadDiskFile(
    `${WERHDEXP_ARCHIVE_NAME}?v=${encodeURIComponent(assetVersion)}`,
    cache,
    identity.cacheName,
    cancelToken, progress, identity.crc32, appArchiveContentValidation(identity),
  );
  const nestedMixNames = await mountDiskBackedWerhdexpArchive(vfs, file, hasActiveMod ? 'isolated' : 'plain');
  const extraAudioBagNames = await mountWerhdexpAudioBagsFromBlobs(vfs);
  prependCurrentGeneration(vfs, { nestedMixNames, extraAudioBagNames, scope: hasActiveMod ? 'fallback' : 'full' });
}
