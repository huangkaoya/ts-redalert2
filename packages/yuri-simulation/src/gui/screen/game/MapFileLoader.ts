import type { CancellationToken } from '@puzzl/core/lib/async/cancellation';
import type { ResourceProgressHandler } from '../../../engine/ResourceLoader';
import { FileNotFoundError } from '../../../data/vfs/FileNotFoundError';
import { VirtualFile } from '../../../data/vfs/VirtualFile';
import { findRaceMap } from '../../../game/race/RaceMapCatalog';

export type MapResourceLoader = { loadBinary(name: string, cancel?: CancellationToken, progress?: ResourceProgressHandler): Promise<Uint8Array> };
export type MapAppResourceLoader = { fetchResource(url: string, cancel?: CancellationToken, progress?: ResourceProgressHandler): Promise<Uint8Array> };
export type MapVfs = {
  openFileWithRfs(name: string): Promise<VirtualFile>;
  fileExists?(name: string): boolean;
  isFileAsync?(name: string): boolean;
  getFileBlobWithRfs?(name: string): Promise<Blob>;
};
export type CampaignMapResources = { openFile(name: string): VirtualFile };

let __export_MapFileLoader: typeof i;
class i {
  resourceLoader: MapResourceLoader;
  appResourceLoader: MapAppResourceLoader | undefined;
  vfs: MapVfs | undefined;

  constructor(
    resourceLoader: MapResourceLoader,
    vfs: MapVfs | undefined,
    appResourceLoader?: MapAppResourceLoader,
    private readonly campaignResources?: CampaignMapResources,
  ) {
    ((this.resourceLoader = resourceLoader), (this.vfs = vfs), (this.appResourceLoader = appResourceLoader));
  }
  async load(name: string, cancel?: CancellationToken, progress?: ResourceProgressHandler): Promise<VirtualFile> {
    if (findRaceMap(name)) {
      if (!this.appResourceLoader) throw new Error('Race terrain requires the application resource loader');
      const { raceCore } = await import('../../../game/race/RaceCore');
      return raceCore.RaceMapSource.load(name, this.appResourceLoader, cancel, progress);
    }
    const isCampaignResource = name.startsWith('campaign/');
    if (isCampaignResource) {
      if (!this.campaignResources) throw new FileNotFoundError('Campaign resource package is not available');
      return this.campaignResources.openFile(name);
    }
    if (this.vfs) {
      try {
        if (this.vfs.getFileBlobWithRfs && this.vfs.fileExists?.(name) && this.vfs.isFileAsync?.(name)) {
          const blob = await this.vfs.getFileBlobWithRfs(name);
          return VirtualFile.fromBytes(new Uint8Array(await blob.arrayBuffer()), name);
        }
        return await this.vfs.openFileWithRfs(name);
      } catch (error) {
        if (!(error instanceof FileNotFoundError)) console.error(error);
      }
    }
    return VirtualFile.fromBytes(await this.resourceLoader.loadBinary(name, cancel, progress), name);
  }
}
__export_MapFileLoader = i;
export { __export_MapFileLoader as MapFileLoader };
