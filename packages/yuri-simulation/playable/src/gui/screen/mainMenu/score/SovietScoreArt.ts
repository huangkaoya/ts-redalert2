import { Palette } from '../../../../data/Palette';
import { ShpFile } from '../../../../data/ShpFile';
import type { Archive } from '../../../../data/vfs/Archive';
import type { VirtualFileSystem } from '../../../../data/vfs/VirtualFileSystem';

export async function loadYuriSovietScoreArt(vfs: VirtualFileSystem, imageName: string, paletteName: string) {
  const legacyUi = vfs.allArchives.get('ui.mix');
  const yuriNeutral = vfs.allArchives.get('ntrlmd.mix');
  const yuriLocal = vfs.allArchives.get('localmd.mix');
  const imageSource = vfs.archivesByPriority.find(archive => archive.containsFile(imageName));
  const paletteSource = vfs.archivesByPriority.find(archive => archive.containsFile(paletteName));

  // Both editions use MPSSCRNL.SHP/MPSSCRN.PAL, but YR replaced both files.
  // The shared RA2 UI bucket otherwise masks the YR shape after ntrlmd mounts.
  const nativeImage = imageSource === legacyUi && yuriNeutral?.containsFile(imageName) ? yuriNeutral : undefined;
  const legacyPalette = !nativeImage && imageSource === legacyUi && paletteSource === yuriLocal &&
    legacyUi?.containsFile(paletteName) ? legacyUi : undefined;

  const lease = (name: string, source?: Archive) => source
    ? source.leaseFile?.(name) ?? Promise.resolve({ file: source.openFile(name), release() {} })
    : vfs.leaseFile(name);
  const image = await lease(imageName, nativeImage);
  try {
    const palette = await lease(paletteName, legacyPalette);
    try {
      return { image: new ShpFile(image.file), palette: new Palette(palette.file) };
    } finally {
      palette.release();
    }
  } finally {
    image.release();
  }
}
