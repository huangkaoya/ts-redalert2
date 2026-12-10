import { AudioBagFile } from '../../data/AudioBagFile';
import { DataStream } from '../../data/DataStream';
import { IdxFile } from '../../data/IdxFile';
import { IniFile } from '../../data/IniFile';
import { MixFile } from '../../data/MixFile';
import type { Archive } from '../../data/vfs/Archive';
import { MemArchive } from '../../data/vfs/MemArchive';
import { VirtualFile } from '../../data/vfs/VirtualFile';
import { IndexedMixArchive } from '../../data/vfs/IndexedMixArchive';
import type { VirtualFileSystem } from '../../data/vfs/VirtualFileSystem';
import { memoryCompressionResourceBudget } from '../../util/MemoryResourceBudget';

export const OVERLAY_ARCHIVE_NAME = 'overlay';
export const WERHDEXP_ARCHIVE_NAME = 'werhdexp.mix';
export const WERHD_AUDIO_ARCHIVE_PREFIX = 'werhd::audio::' as const;
export const AUDIO_BAG_FILE_NAME = 'audio.bag' as const;
export const AUDIO_IDX_FILE_NAME = 'audio.idx' as const;

export type CurrentGenAudioArchiveName = `${typeof WERHD_AUDIO_ARCHIVE_PREFIX}${string}`;

export const WERHDEXP_NESTED_MIX_NAMES = [
  'expand01.mix',
  'expand02.mix',
  'Ecache01.mix',
  'aim1.mix',
] as const;

export type WerhdexpNestedMixName = (typeof WERHDEXP_NESTED_MIX_NAMES)[number];
export const WERHDEXP_NESTED_ARCHIVE_PREFIX = 'werhdexp::' as const;
export type IsolatedWerhdexpNestedArchiveName = `${typeof WERHDEXP_NESTED_ARCHIVE_PREFIX}${WerhdexpNestedMixName}`;
export type WerhdexpNestedMixNaming = 'plain' | 'isolated';
export type CurrentGenerationPrependScope = 'full' | 'fallback';

export function isolatedWerhdexpNestedArchiveName(mixName: WerhdexpNestedMixName): IsolatedWerhdexpNestedArchiveName {
  return `${WERHDEXP_NESTED_ARCHIVE_PREFIX}${mixName}`;
}

export const WERHDEXP_ON_DEMAND_MIX_NAMES = [
  'cameocd.mix',
  'sidec01cd.mix',
  'sidec02cd.mix',
] as const;

export const OVERLAY_FILE_NAMES = [
  'rules.ini',
  'art.ini',
  'mpmodes.ini',
  'mpbattle.ini',
  'mpteammd.ini',
  'mpmw.ini',
  'mpduel.ini',
  'mpmeat.ini',
  'mpnaval.ini',
  'mpfreeforallmd.ini',
  'mpunholy.ini',
  'mpcoop.ini',
  'mpspecial.ini',
  'mprace.ini',
  'ui.ini',
  'nodogengikills.ini',
  'modcd.ini',
  'soundcd.ini',
  'ra2.csf',
] as const;

export type OverlayFileName = (typeof OVERLAY_FILE_NAMES)[number];

export interface OverlayFileBytes {
  fileName: OverlayFileName;
  bytes: Uint8Array;
}

interface VirtualFileSystemLike {
  allArchives: Map<string, Archive>;
  archivesByPriority: Archive[];
  addArchive(archive: Archive, name: string): void;
  hasArchive(name: string): boolean;
  removeArchive(name: string): void;
}

export function overlayDirectory(): string {
  return 'overlay/';
}

export function prependArchivesByName(
  vfs: VirtualFileSystemLike,
  archiveNamesInPriorityOrder: readonly string[],
): number {
  const archiveObjects: Archive[] = [];
  for (const archiveName of archiveNamesInPriorityOrder) {
    const archive = vfs.allArchives.get(archiveName);
    if (archive) archiveObjects.push(archive);
  }
  if (!archiveObjects.length) return 0;
  for (const archiveObject of archiveObjects) {
    const index = vfs.archivesByPriority.indexOf(archiveObject);
    if (index >= 0) vfs.archivesByPriority.splice(index, 1);
  }
  vfs.archivesByPriority.unshift(...archiveObjects);
  return archiveObjects.length;
}

export function appendArchivesByName(
  vfs: VirtualFileSystemLike,
  archiveNamesInPriorityOrder: readonly string[],
): number {
  const archiveObjects: Archive[] = [];
  for (const archiveName of archiveNamesInPriorityOrder) {
    const archive = vfs.allArchives.get(archiveName);
    if (archive) archiveObjects.push(archive);
  }
  if (!archiveObjects.length) return 0;
  for (const archiveObject of archiveObjects) {
    const index = vfs.archivesByPriority.indexOf(archiveObject);
    if (index >= 0) vfs.archivesByPriority.splice(index, 1);
  }
  vfs.archivesByPriority.push(...archiveObjects);
  return archiveObjects.length;
}

export function listMountedCurrentGenerationArchiveNames(vfs: VirtualFileSystemLike): string[] {
  const extraAudioBagNames: string[] = [];
  const nestedNames: string[] = [];
  for (const archiveName of vfs.allArchives.keys()) {
    if (archiveName.startsWith(WERHD_AUDIO_ARCHIVE_PREFIX)) extraAudioBagNames.push(archiveName);
    if (archiveName.startsWith(WERHDEXP_NESTED_ARCHIVE_PREFIX)) nestedNames.push(archiveName);
  }
  const names: string[] = [...extraAudioBagNames];
  if (vfs.hasArchive(OVERLAY_ARCHIVE_NAME)) names.push(OVERLAY_ARCHIVE_NAME);
  names.push(...nestedNames);
  if (vfs.hasArchive(WERHDEXP_ARCHIVE_NAME)) names.push(WERHDEXP_ARCHIVE_NAME);
  return names;
}

export function demoteCurrentGeneration(vfs: VirtualFileSystemLike): string[] {
  const names = listMountedCurrentGenerationArchiveNames(vfs);
  appendArchivesByName(vfs, names);
  return names;
}

export function currentGenAudioArchiveName(sourceArchiveName: string): CurrentGenAudioArchiveName {
  return `${WERHD_AUDIO_ARCHIVE_PREFIX}${sourceArchiveName}`;
}

export function mountWerhdexpAudioBags(vfs: VirtualFileSystemLike): CurrentGenAudioArchiveName[] {
  const mountedNames: CurrentGenAudioArchiveName[] = [];
  const sourceNames = [
    WERHDEXP_ARCHIVE_NAME,
    ...WERHDEXP_NESTED_MIX_NAMES,
    ...WERHDEXP_NESTED_MIX_NAMES.map((mixName) => isolatedWerhdexpNestedArchiveName(mixName)),
  ];
  for (const sourceName of sourceNames) {
    const source = vfs.allArchives.get(sourceName);
    if (!source?.containsFile(AUDIO_BAG_FILE_NAME) || !source.containsFile(AUDIO_IDX_FILE_NAME)) continue;
    const extraName = currentGenAudioArchiveName(sourceName);
    if (vfs.hasArchive(extraName)) vfs.removeArchive(extraName);
    const audioArchive = new AudioBagFile().fromVirtualFile(
      source.openFile(AUDIO_BAG_FILE_NAME),
      new IdxFile(source.openFile(AUDIO_IDX_FILE_NAME).stream),
    );
    vfs.addArchive(audioArchive, extraName);
    mountedNames.push(extraName);
  }
  return mountedNames;
}

/** Mount descriptors and tiny RIFF headers; no whole BAG or eager WAV conversion. */
export async function mountWerhdexpAudioBagsFromBlobs(vfs: VirtualFileSystemLike): Promise<CurrentGenAudioArchiveName[]> {
  const mountedNames: CurrentGenAudioArchiveName[] = [];
  const sourceNames = [
    WERHDEXP_ARCHIVE_NAME,
    ...WERHDEXP_NESTED_MIX_NAMES,
    ...WERHDEXP_NESTED_MIX_NAMES.map((mixName) => isolatedWerhdexpNestedArchiveName(mixName)),
  ];
  for (const sourceName of sourceNames) {
    const source = vfs.allArchives.get(sourceName);
    if (!source?.containsFile(AUDIO_BAG_FILE_NAME) || !source.containsFile(AUDIO_IDX_FILE_NAME)) continue;
    const readBlob = (name: string) => source.getFileBlob ? source.getFileBlob(name) : source.openFile(name).asFile();
    const indexBlob = readBlob(AUDIO_IDX_FILE_NAME);
    const reservation = await memoryCompressionResourceBudget.reserve(indexBlob.size,
      { label: `${sourceName} audio index`, stage: 'read' });
    let index: IdxFile;
    try { index = new IdxFile(new DataStream(await indexBlob.arrayBuffer())); }
    finally { reservation.release(); }
    const audioArchive = new AudioBagFile().fromBlob(readBlob(AUDIO_BAG_FILE_NAME), index);
    const extraName = currentGenAudioArchiveName(sourceName);
    if (vfs.hasArchive(extraName)) vfs.removeArchive(extraName);
    vfs.addArchive(audioArchive, extraName);
    mountedNames.push(extraName);
  }
  return mountedNames;
}

export function mountWerhdexpArchive(
  vfs: VirtualFileSystemLike,
  bytes: Uint8Array,
  nestedMixNaming: WerhdexpNestedMixNaming = 'plain',
): string[] {
  const archive = new MixFile(new DataStream(bytes), WERHDEXP_ARCHIVE_NAME);
  if (vfs.hasArchive(WERHDEXP_ARCHIVE_NAME)) vfs.removeArchive(WERHDEXP_ARCHIVE_NAME);
  vfs.addArchive(archive, WERHDEXP_ARCHIVE_NAME);

  const nestedNames: string[] = [];
  for (const name of WERHDEXP_NESTED_MIX_NAMES) {
    if (!archive.containsFile(name)) continue;
    const nested = new MixFile(archive.openFile(name).stream, name);
    const archiveName = nestedMixNaming === 'isolated' ? isolatedWerhdexpNestedArchiveName(name) : name;
    if (vfs.hasArchive(archiveName)) vfs.removeArchive(archiveName);
    vfs.addArchive(nested, archiveName);
    nestedNames.push(archiveName);
  }
  return nestedNames;
}

/** Same archive names and priority operation as the normal path, with only disk-backed indices retained. */
export async function mountDiskBackedWerhdexpArchive(
  vfs: Pick<VirtualFileSystem, 'replaceArchive' | 'hasArchive'>,
  blob: Blob,
  nestedMixNaming: WerhdexpNestedMixNaming = 'plain',
): Promise<string[]> {
  const archive = await IndexedMixArchive.fromBlob(blob, WERHDEXP_ARCHIVE_NAME);
  vfs.replaceArchive(WERHDEXP_ARCHIVE_NAME, archive);
  const nestedNames: string[] = [];
  for (const name of WERHDEXP_NESTED_MIX_NAMES) {
    if (!archive.containsFile(name)) continue;
    const nested = await IndexedMixArchive.fromBlob(archive.getFileBlob(name), name);
    const archiveName = nestedMixNaming === 'isolated' ? isolatedWerhdexpNestedArchiveName(name) : name;
    vfs.replaceArchive(archiveName, nested);
    nestedNames.push(archiveName);
  }
  return nestedNames;
}

export function mountOverlayArchive(vfs: VirtualFileSystemLike, files: readonly OverlayFileBytes[]): void {
  const archive = new MemArchive();
  for (const file of files) {
    archive.addFile(VirtualFile.fromBytes(file.bytes, file.fileName));
  }
  if (vfs.hasArchive(OVERLAY_ARCHIVE_NAME)) vfs.removeArchive(OVERLAY_ARCHIVE_NAME);
  vfs.addArchive(archive, OVERLAY_ARCHIVE_NAME);
}

/**
 * Werhd is a second overlay on official files.
 * `full` / no-mod: prepend so werhd covers official.
 * `fallback` / with-mod: leave natural add order so mod archives stay in front.
 */
export function prependCurrentGeneration(
  vfs: VirtualFileSystemLike,
  options: {
    nestedMixNames: readonly string[];
    extraAudioBagNames?: readonly CurrentGenAudioArchiveName[];
    scope: CurrentGenerationPrependScope;
  },
): void {
  if (options.scope === 'fallback') return;
  const extraAudioBagNames = options.extraAudioBagNames ?? [];
  prependArchivesByName(vfs, [
    ...extraAudioBagNames,
    OVERLAY_ARCHIVE_NAME,
    ...options.nestedMixNames,
    WERHDEXP_ARCHIVE_NAME,
  ]);
}

export function applyWerhdOverlayIniFallback(
  vfs: Pick<VirtualFileSystemLike, 'allArchives'>,
  rules: IniFile,
  art: IniFile,
  rulesFileName: string,
  artFileName: string,
  rotorSections: readonly string[] = [],
): { flyerHelperFilled: boolean; flyerHelperValue: string; artSectionFilled: boolean; animationCatalogFilled: boolean } {
  const overlay = vfs.allArchives.get(OVERLAY_ARCHIVE_NAME);
  const audioVisual = rules.getSection('AudioVisual');
  const result = {
    flyerHelperFilled: false,
    flyerHelperValue: audioVisual?.getString('FlyerHelper') ?? '',
    artSectionFilled: false,
    animationCatalogFilled: false,
  };
  if (!overlay) return result;

  if (overlay.containsFile(rulesFileName)) {
    const overlayFlyerHelper = new IniFile(overlay.openFile(rulesFileName)).getSection('AudioVisual')?.getString('FlyerHelper') ?? '';
    if (audioVisual && overlayFlyerHelper && !audioVisual.getString('FlyerHelper')) {
      audioVisual.set('FlyerHelper', overlayFlyerHelper);
      result.flyerHelperFilled = true;
    }
    result.flyerHelperValue = audioVisual?.getString('FlyerHelper') ?? '';
  }

  const helperName = result.flyerHelperValue;
  if (overlay.containsFile(artFileName) && ((helperName && !art.getSection(helperName)) || rotorSections.length)) {
    const overlayArt = new IniFile(overlay.openFile(artFileName));
    const overlayHelperArt = helperName && !art.getSection(helperName) ? overlayArt.getSection(helperName) : undefined;
    if (overlayHelperArt) {
      art.sections.set(overlayHelperArt.name, overlayHelperArt.clone());
      result.artSectionFilled = true;
    }
    for (const name of rotorSections) {
      const target = art.getSection(name);
      const source = overlayArt.getSection(name);
      if (!target || !source || target.has('Rotors')) continue;
      for (const [key, value] of source.entries) {
        if (/^Rotor(?:s|\d+(?:Axis|Rate|IdleRate))$/i.test(key)) target.set(key, value);
      }
    }
  }
  if (helperName) result.animationCatalogFilled = appendMissingCatalogId(rules, 'Animations', helperName);
  return result;
}

function appendMissingCatalogId(rules: IniFile, catalogName: string, id: string): boolean {
  const catalog = rules.getOrCreateSection(catalogName);
  for (const value of catalog.entries.values()) {
    if (typeof value === 'string' && value.toLowerCase() === id.toLowerCase()) return false;
  }
  let nextIndex = 0;
  for (const key of catalog.entries.keys()) {
    const numeric = Number(key);
    if (Number.isFinite(numeric)) nextIndex = Math.max(nextIndex, numeric + 1);
  }
  catalog.set(String(nextIndex), id);
  return true;
}
