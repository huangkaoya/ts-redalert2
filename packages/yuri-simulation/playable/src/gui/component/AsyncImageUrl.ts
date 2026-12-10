import { Palette } from '../../data/Palette';
import { PcxFile } from '../../data/PcxFile';
import { ShpFile } from '../../data/ShpFile';
import { ImageUtils } from '../../engine/gfx/ImageUtils';
import type { ImageVirtualFileSystem } from './ImageContext';

export interface LoadedImageUrl {
  readonly url: string;
  release(): void;
}

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) throw new DOMException('Image loading was cancelled', 'AbortError');
}

/** PNG stays a disk Blob; indexed SHP/PCX bytes are leased only during conversion. */
export async function loadAsyncImageUrl(
  src: string,
  palette: string | undefined,
  vfs: ImageVirtualFileSystem,
  signal?: AbortSignal,
): Promise<LoadedImageUrl> {
  throwIfAborted(signal);
  const type = src.split('.').pop()?.toLowerCase();
  if (type === 'png') {
    if (!vfs.getFileBlob) throw new Error(`Asynchronous PNG "${src}" requires VFS.getFileBlob`);
    const source = vfs.getFileBlob(src);
    const blob = source.type === 'image/png' ? source : source.slice(0, source.size, 'image/png');
    throwIfAborted(signal);
    const url = URL.createObjectURL(blob);
    let released = false;
    return { url, release: () => { if (!released) { released = true; URL.revokeObjectURL(url); } } };
  }
  if (type !== 'pcx' && type !== 'shp') throw new Error(`Unsupported asynchronous image format "${src}"`);
  if (!vfs.ensureFiles) throw new Error(`Asynchronous image "${src}" requires VFS.ensureFiles`);
  const paletteName = type === 'shp' ? palette : undefined;
  if (type === 'shp' && (!paletteName || !vfs.fileExists(paletteName))) throw new Error(`Palette "${paletteName}" not found for "${src}"`);
  const files = await vfs.ensureFiles(paletteName ? [src, paletteName] : [src]);
  try {
    throwIfAborted(signal);
    const source = files.files.get(src);
    if (!source) throw new Error(`Image lease did not include "${src}"`);
    let url: string;
    if (type === 'pcx') url = new PcxFile(source).toDataUrl();
    else {
      if (!paletteName) throw new Error(`Palette is required for "${src}"`);
      const paletteFile = files.files.get(paletteName);
      if (!paletteFile) throw new Error(`Image lease did not include palette "${palette}"`);
      url = ImageUtils.convertShpToCanvas(new ShpFile(source), new Palette(paletteFile)).toDataURL();
    }
    return { url, release: () => {} };
  } finally {
    files.release();
  }
}
