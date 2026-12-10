import type { CancellationToken } from '@puzzl/core/lib/async/cancellation';
import type { DownloadStateListener } from '../../../network/downloadActivity';

export type PeerResourceRequest = {
  checksum: number;
  fileName: string;
  sourceUrl: string;
  cancelToken?: CancellationToken;
  onProgress?: (bytes: number, totalBytes?: number) => void;
  onDownloadStateChange?: DownloadStateListener;
};

export interface PeerResourceProvider {
  fetchResource(request: PeerResourceRequest): Promise<Uint8Array | undefined>;
  recordResource(fileName: string, bytes: Uint8Array, checksum: number): void;
  dispose(): void;
}
