import { CsfFile } from '../../data/CsfFile';
import { Strings, type StringTable } from '../../data/Strings';
import { FileNotFoundError } from '../../data/vfs/FileNotFoundError';
import type { VirtualFileSystem } from '../../data/vfs/VirtualFileSystem';

export function loadGameStringResources(
  vfs: Pick<VirtualFileSystem, 'openFile' | 'openModFile' | 'openStockFile'>,
  fileName: string,
  activeMod: string | undefined,
): { locale: string | undefined; createStrings(translations: StringTable): Strings } {
  if (!activeMod) {
    const csf = new CsfFile(vfs.openFile(fileName));
    return {
      locale: csf.getIsoLocale(),
      createStrings(translations) {
        const strings = new Strings(csf);
        strings.fromJson(translations);
        return strings;
      },
    };
  }

  const stockFile = vfs.openStockFile(fileName);
  const modFile = vfs.openModFile(fileName);
  if (!stockFile && !modFile) throw new FileNotFoundError(`File "${fileName}" not found in Mod or original resources`);
  const stockCsf = stockFile && new CsfFile(stockFile);
  const modCsf = modFile && new CsfFile(modFile);
  return {
    locale: modCsf?.getIsoLocale() ?? stockCsf?.getIsoLocale(),
    createStrings(translations) {
      const strings = new Strings(translations);
      // The site provides web UI labels. Game text comes from the current
      // edition, with the Mod's supplied labels taking precedence per key.
      for (const csf of [stockCsf, modCsf]) {
        if (!csf) continue;
        for (const [key, value] of Object.entries(csf.data)) {
          if (value) strings.setValue(key, strings.sanitizeValue(value));
        }
      }
      return strings;
    },
  };
}
