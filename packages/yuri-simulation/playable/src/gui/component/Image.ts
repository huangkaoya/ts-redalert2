import { Palette } from '../../data/Palette';
import { PcxFile } from '../../data/PcxFile';
import { ShpFile } from '../../data/ShpFile';
import { ImageUtils } from '../../engine/gfx/ImageUtils';
import React, { useEffect, useState } from 'react';
import { ImageContext, type ImageComponent, type ImageProps } from './ImageContext';
import { loadAsyncImageUrl, type LoadedImageUrl } from './AsyncImageUrl';

let __export_Image: ImageComponent;
__export_Image = (n: ImageProps) => {
  const o = ImageContext,
    [e, l] = useState(''),
    [failure, setFailure] = useState<{ error: unknown } | undefined>();
  if (failure) throw failure.error;
  return (
    useEffect(() => {
      const vfs = o.vfs;
      const asyncSource = !!vfs && vfs.fileExists(n.src) && (
        vfs.isFileAsync?.(n.src) ||
        (n.palette && vfs.fileExists(n.palette) && vfs.isFileAsync?.(n.palette))
      );
      if (asyncSource) {
        const controller = new AbortController();
        let owned: LoadedImageUrl | undefined;
        l('');
        void loadAsyncImageUrl(n.src, n.palette, vfs, controller.signal).then(image => {
          if (controller.signal.aborted) { image.release(); return; }
          owned = image;
          l(image.url);
        }, error => { if (!controller.signal.aborted) setFailure({ error }); });
        return () => { controller.abort(); owned?.release(); owned = undefined; };
      }
      let t: string;
      let e: (() => void) | undefined;
      const cachedUrl = o.imageUrlCache.get(n.src);
      if (cachedUrl !== undefined) t = cachedUrl;
      else if (vfs?.fileExists(n.src)) {
        var i = n.src.split('.').pop();
        if ('shp' === i) {
          const a = n.palette;
          if (vfs.fileExists(a!)) {
            const r = new ShpFile(vfs.openFile(n.src)),
              s = new Palette(vfs.openFile(a!));
            t = ImageUtils.convertShpToCanvas(r, s).toDataURL();
          } else (console.warn(`Palette "${a}" not found in VFS"`), (t = ''));
        } else if ('pcx' === i) {
          let e = new PcxFile(vfs.openFile(n.src));
          t = e.toDataUrl();
        } else if ('png' === i) {
          const a = vfs.openFile(n.src).stream,
            r = new Blob([new Uint8Array(a.buffer, a.byteOffset, a.byteLength)], {
              type: 'image/png',
            });
          t = URL.createObjectURL(r);
          e = () => {
            (URL.revokeObjectURL(t), o.imageUrlCache.delete(n.src));
          };
        } else (console.warn(`Unknown image format "${i}"`), (t = ''));
        o.imageUrlCache.set(n.src, t);
      } else {
        const pngPath = n.src.substring(0, n.src.lastIndexOf('.')) + '.png';
        t = o.cdnResourceUrlResolver
          ? o.cdnResourceUrlResolver(pngPath)
          : o.cdnBaseUrl
            ? o.cdnBaseUrl + pngPath
            : (console.warn(`Image "${n.src}" not found in VFS`), '');
      }
      return (l(t), e);
    }, [n.src, n.palette]),
    e
      ? React.createElement('img', {
          src: e,
        })
      : null
  );
};
export { __export_Image as Image };
