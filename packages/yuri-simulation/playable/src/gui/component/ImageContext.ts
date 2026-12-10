import type { ReactElement } from 'react';
import type { VirtualFile } from '../../data/vfs/VirtualFile';
import type { ArchiveLeaseGroup } from '../../data/vfs/Archive';

export interface ImageProps {
  src: string;
  palette?: string;
}
export type ImageComponent = (props: ImageProps) => ReactElement | null;

export interface ImageVirtualFileSystem {
  fileExists(path: string): boolean;
  openFile(path: string): VirtualFile;
  isFileAsync?(path: string): boolean;
  getFileBlob?(path: string): Blob;
  ensureFiles?(paths: Iterable<string>): Promise<ArchiveLeaseGroup>;
}

let __export_ImageContext: typeof i;
class i {
  static imageUrlCache = new Map<string, string>();
  declare static cdnBaseUrl: string | undefined;
  declare static cdnResourceUrlResolver: ((path: string) => string) | undefined;
  declare static vfs: ImageVirtualFileSystem | undefined;

  static reset(): void {
    for (const url of this.imageUrlCache.values()) {
      if (url.startsWith('blob:')) URL.revokeObjectURL(url);
    }
    this.imageUrlCache.clear();
    this.cdnBaseUrl = undefined;
    this.cdnResourceUrlResolver = undefined;
    this.vfs = undefined;
  }
}
__export_ImageContext = i;
export { __export_ImageContext as ImageContext };
