import type { RealFileSystemDir } from '../../data/vfs/RealFileSystemDir';

// Files written by the base-game importer, including its former menu/splash output.
// Never delete arbitrary MIX/INI files, directories, music, maps, replays or MODs.
export const importedBaseResourceFiles = new Set([
  'ra2.mix', 'language.mix', 'multi.mix', 'theme.mix',
  'ra2md.mix', 'langmd.mix', 'multimd.mix', 'thememd.mix', 'expandmd01.mix',
  'ra2ts_l.webm', 'glsl.png',
]);

export async function clearLocalGameResources(root: RealFileSystemDir, activeMod?: string): Promise<string[]> {
  if (activeMod) throw new Error('Cannot clear base resources while a MOD is active');
  const deleted: string[] = [];
  const baseFiles: string[] = [];
  for await (const file of root.getFileHandles()) {
    if (importedBaseResourceFiles.has(file.name.toLowerCase())) baseFiles.push(file.name);
  }
  for (const name of baseFiles) {
    await root.deleteFile(name, true);
    deleted.push(name);
  }
  if (await root.containsEntry('cache')) {
    const cache = await root.getDirectory('cache');
    const cacheFiles: string[] = [];
    for await (const file of cache.getFileHandles()) {
      if (file.name.startsWith('cdncache_')) cacheFiles.push(file.name);
    }
    for (const name of cacheFiles) {
      await cache.deleteFile(name, true);
      deleted.push('cache/' + name);
    }
  }
  return deleted;
}
