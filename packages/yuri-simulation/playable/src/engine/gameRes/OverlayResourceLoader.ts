import { ResourceLoader } from '../ResourceLoader';
import { CancellationTokenSource, type CancellationToken } from '@puzzl/core/lib/async/cancellation';
import { createDownloadGroup, type DownloadStateListener } from '../../network/downloadActivity';
import { attachResourceLoadContext, getResourceLoadContext, describeDownloadAttempts } from './ResourceLoadContext';
import {
  OVERLAY_FILE_NAMES,
  overlayDirectory,
  type OverlayFileBytes,
  type OverlayFileName,
} from './CurrentGenResources';

export class OverlayResourceLoader {
  constructor(
    private readonly appResPath: string,
    private readonly cacheVersion?: string,
  ) {}

  overlayBasePath(): string {
    return overlayDirectory();
  }

  async loadFiles(
    fileNames: readonly OverlayFileName[] = OVERLAY_FILE_NAMES,
    onDownloadStateChange?: DownloadStateListener,
    cancelToken?: CancellationToken,
  ): Promise<OverlayFileBytes[]> {
    const resourceLoader = new ResourceLoader(this.appResPath, { retry: true });
    const versionSuffix = this.cacheVersion ? `?v=${encodeURIComponent(this.cacheVersion)}` : '';
    const trackDownload = createDownloadGroup(onDownloadStateChange);
    const downloadScope = cancelToken && new CancellationTokenSource();
    if (downloadScope) cancelToken?.register(() => downloadScope.cancel());
    const downloads = fileNames.map(async (fileName): Promise<OverlayFileBytes> => {
      try {
        return {
          fileName,
          bytes: await resourceLoader.loadBinary(this.overlayBasePath() + fileName + versionSuffix, downloadScope?.token, {
            onDownloadStateChange: trackDownload(),
          }),
        };
      } catch (error) {
        if (typeof error === 'object' && error !== null && !getResourceLoadContext(error)) attachResourceLoadContext(error, {
          family: 'werhd', sourceRole: 'main-site', stage: 'overlay-download',
          baseUrl: this.appResPath, path: this.overlayBasePath() + fileName, fileName,
          ...describeDownloadAttempts(error),
        });
        throw error;
      }
    });
    try {
      return await Promise.all(downloads);
    } catch (error) {
      if (downloadScope) {
        downloadScope.cancel();
        await Promise.allSettled(downloads);
      }
      throw error;
    }
  }
}

export function isOverlayFileName(fileName: string): fileName is OverlayFileName {
  for (const overlayFileName of OVERLAY_FILE_NAMES) {
    if (overlayFileName === fileName) return true;
  }
  return false;
}
