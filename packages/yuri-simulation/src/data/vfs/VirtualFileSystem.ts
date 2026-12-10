import { AudioBagFile } from '../AudioBagFile';
import { IdxFile } from '../IdxFile';
import { MixFile } from '../MixFile';
import * as engineTypeModule from '../../engine/EngineType';
import * as stringUtils from '../../util/string';
import type { Archive } from './Archive';
import type { ArchiveFileLease, ArchiveLeaseGroup } from './Archive';
import { FileNotFoundError } from './FileNotFoundError';
import { IndexedMixArchive } from './IndexedMixArchive';
import { MixEntry } from '../MixEntry';
import type { MemoryReservation, MemoryResourceBudget } from '../../util/MemoryResourceBudget';
import { MemArchive } from './MemArchive';
import type { VirtualFile } from './VirtualFile';
import { isMemoryCompressionEnabled } from '../../util/MemoryCompressionRuntime';
import { memoryCompressionResourceBudget } from '../../util/MemoryResourceBudget';
import { DataStream } from '../DataStream';
import { registerVxlFileArchive } from '../../diagnostics/VxlCacheDiagnostic';
import { isToyDiagnosticBuild, TOY_DIAGNOSTIC_BUILD } from '../../diagnostics/ToyDiagnosticBuild';

interface EngineTypeValues {
  YurisRevenge: number;
}

const EngineType: EngineTypeValues = engineTypeModule.EngineType;
const pad: (value: string | number, mask?: string) => string = stringUtils.pad;

interface RealFileSystemLike {
  openFile(fileName: string, readOnly?: boolean): Promise<VirtualFile>;
  getRawFile?(fileName: string): Promise<File>;
  getEntries(): AsyncIterable<string>;
}

interface LoggerLike {
  info(message: string): void;
}

interface StandaloneFileOptions {
  exclude?: Iterable<string>;
}

const MOD_ARCHIVE_PREFIX = 'mod::';
const MOD_LOOSE_ARCHIVE = `${MOD_ARCHIVE_PREFIX}loose`;
const LEGACY_IMPLICIT_MIXES = [
  'language.mix', 'ra2.mix', 'cache.mix', 'load.mix', 'local.mix', 'neutral.mix', 'audio.mix',
  'conquer.mix', 'generic.mix', 'isogen.mix', 'cameo.mix', 'multi.mix',
];
const YURI_IMPLICIT_MIXES = [
  'langmd.mix', 'ra2md.mix', 'cachemd.mix', 'loadmd.mix', 'localmd.mix', 'ntrlmd.mix', 'audiomd.mix',
  'conqmd.mix', 'genermd.mix', 'isogenmd.mix', 'cameomd.mix', 'multimd.mix',
];
const AUDIO_BAG_EXCLUDE_PREFIX = 'werhd::';
const AUDIO_BAG_SHADOW_ARCHIVE_NAMES = new Set([
  'overlay',
  'werhdexp.mix',
  'expand01.mix',
  'expand02.mix',
  'Ecache01.mix',
  'aim1.mix',
  'cameocd.mix',
  'sidec01cd.mix',
  'sidec02cd.mix',
]);

export class VirtualFileSystem {
  readonly allArchives = new Map<string, Archive>();
  readonly archivesByPriority: Archive[] = [];
  private readonly stockMixes = new Set<string>();
  private readonly modArchives = new Set<string>();

  constructor(
    private readonly rfs: RealFileSystemLike,
    private readonly logger: LoggerLike,
  ) {}

  fileExists(fileName: string): boolean {
    for (const archive of this.archivesByPriority) if (archive.containsFile(fileName)) return true;
    return false;
  }

  openFile(fileName: string): VirtualFile {
    const archive = this.requireFileArchive(fileName);
    const sourceArchive = this.vxlArchiveName(fileName, archive);
    const file = archive.openFile(fileName);
    if (sourceArchive !== undefined) registerVxlFileArchive(file, sourceArchive);
    return file;
  }

  /** Finds a file supplied by the mounted Mod, independently of base and site fallbacks. */
  openModFile(fileName: string): VirtualFile | undefined {
    return this.findModArchive(fileName)?.openFile(fileName);
  }

  /** Finds the selected engine's retail copy, even if an active Mod replaces it. */
  openStockFile(fileName: string): VirtualFile | undefined {
    return this.openFileInLayer(fileName, name => this.stockMixes.has(name));
  }

  private openFileInLayer(fileName: string, includesArchive: (name: string) => boolean): VirtualFile | undefined {
    return this.archivesByPriority.find(archive =>
      includesArchive(this.getArchiveName(archive)) && archive.containsFile(fileName))?.openFile(fileName);
  }

  private findModArchive(fileName: string, excludedArchivePrefix?: string): Archive | undefined {
    for (const name of this.modArchives) {
      const archive = this.allArchives.get(name)!;
      if ((!excludedArchivePrefix || !name.startsWith(excludedArchivePrefix)) && archive.containsFile(fileName)) return archive;
    }
  }

  private requireFileArchive(fileName: string, excludedArchivePrefix?: string): Archive {
    // The media layer overrides retail artwork without moving any simulation INIs.
    const modArchive = this.modArchives.size && /\.(pcx|shp|pal)$/i.test(fileName)
      ? this.findModArchive(fileName, excludedArchivePrefix)
      : undefined;
    const archive = modArchive ?? this.archivesByPriority.find(candidate =>
      !this.archiveIsExcluded(candidate, excludedArchivePrefix) && candidate.containsFile(fileName));
    if (!archive) throw new FileNotFoundError(`File "${fileName}" not found in VFS`);
    return archive;
  }

  /** Resolves the exact same winning archive as openFile, without falling through an unloaded override. */
  async leaseFile(fileName: string): Promise<ArchiveFileLease> {
    const archive = this.requireFileArchive(fileName);
    const sourceArchive = this.vxlArchiveName(fileName, archive);
    const lease = archive.leaseFile ? await archive.leaseFile(fileName) : { file: archive.openFile(fileName), release: () => {} };
    if (sourceArchive !== undefined) registerVxlFileArchive(lease.file, sourceArchive);
    return lease;
  }

  async ensureFiles(fileNames: Iterable<string>): Promise<ArchiveLeaseGroup> {
    const leases: ArchiveFileLease[] = [];
    const files = new Map<string, VirtualFile>();
    const plan: Array<{ fileName: string; archive: Archive; readBytes: number; sourceArchive?: string }> = [];
    const plannedEntries = new Map<IndexedMixArchive, Set<number>>();
    let totalBytes = 0;
    let budget: MemoryResourceBudget | undefined;
    for (const fileName of new Set(fileNames)) {
      const archive = this.requireFileArchive(fileName);
      let readBytes = 0;
      if (archive instanceof IndexedMixArchive) {
        const archiveBudget = archive.getMemoryBudget();
        if (budget && budget !== archiveBudget) throw new Error('An archive lease group must share one memory budget');
        budget = archiveBudget;
        const planned = plannedEntries.get(archive) ?? new Set<number>();
        const hash = MixEntry.hashFilename(fileName);
        if (!planned.has(hash)) readBytes = archive.getReadReservationBytes(fileName);
        planned.add(hash);
        plannedEntries.set(archive, planned);
        totalBytes += readBytes;
      }
      plan.push({ fileName, archive, readBytes, sourceArchive: this.vxlArchiveName(fileName, archive) });
    }
    // One atomic, fail-fast reservation prevents partial-group waits and hidden oversubscription.
    let allocation: MemoryReservation | undefined;
    try {
      allocation = budget?.reserveNow(totalBytes, { label: 'VFS resource group', stage: 'read' });
      for (const { fileName, archive, readBytes, sourceArchive } of plan) {
        const lease = archive instanceof IndexedMixArchive
          ? await archive.leaseFile(fileName, allocation!.split(readBytes, `${archive.name}/${fileName}`, 'read'))
          : archive.leaseFile
            ? await archive.leaseFile(fileName)
            : { file: archive.openFile(fileName), release: () => {} };
        leases.push(lease);
        if (sourceArchive !== undefined) registerVxlFileArchive(lease.file, sourceArchive);
        files.set(fileName, lease.file);
      }
    } catch (error) {
      for (const lease of leases) lease.release();
      throw error;
    } finally {
      allocation?.release();
    }
    let released = false;
    return {
      files,
      release: () => {
        if (released) return;
        released = true;
        files.clear();
        for (const lease of leases) lease.release();
        leases.length = 0;
      },
    };
  }

  private vxlArchiveName(fileName: string, archive: Archive): string | undefined {
    if (!fileName.toLowerCase().endsWith('.vxl')) return;
    try { return this.getArchiveName(archive); }
    catch { return undefined; }
  }

  /** Unlike openFileWithRfs this keeps a disk File/slice and never arrayBuffers an enclosing archive. */
  async getFileBlobWithRfs(fileName: string, excludedArchivePrefix?: string): Promise<Blob> {
    if (!this.rfs.getRawFile) throw new Error('Disk-backed archives require RFS.getRawFile');
    try {
      return await this.rfs.getRawFile(fileName);
    } catch (error) {
      if (!(error instanceof FileNotFoundError)) throw error;
    }
    return this.getFileBlob(fileName, excludedArchivePrefix);
  }

  /** Matches openFile priority exactly; it intentionally does not consult loose RFS files first. */
  getFileBlob(fileName: string, excludedArchivePrefix?: string): Blob {
    const archive = this.requireFileArchive(fileName, excludedArchivePrefix);
    return archive.getFileBlob ? archive.getFileBlob(fileName) : archive.openFile(fileName).asFile();
  }

  isFileAsync(fileName: string): boolean {
    return this.requireFileArchive(fileName).requiresAsyncRead === true;
  }

  /** Names are supplied by the existing MIX database; hashes cannot be reversed to filenames. */
  getFileNames(candidates: Iterable<string>): string[] {
    return [...new Set(candidates)].filter((fileName) => this.fileExists(fileName));
  }

  async addIndexedMixFile(fileName: string, blob?: Blob): Promise<void> {
    const mounted = this.allArchives.get(fileName);
    if (mounted instanceof IndexedMixArchive) {
      if (TOY_DIAGNOSTIC_BUILD && blob && isToyDiagnosticBuild()) mounted.refreshVerifiedBacking(blob);
      return;
    }
    const source = blob ?? await this.getFileBlobWithRfs(fileName);
    this.replaceArchive(fileName, await IndexedMixArchive.fromBlob(source, fileName));
  }

  /** Switching the option off restores every indexed override in its existing priority slot. */
  async materializeIndexedArchives(): Promise<void> {
    for (const [name, archive] of this.allArchives) {
      if (archive instanceof IndexedMixArchive) {
        const bytes = await archive.getBackingBlob().arrayBuffer();
        this.replaceArchive(name, new MixFile(new DataStream(bytes), name));
      } else if (archive instanceof AudioBagFile && archive.isDiskBacked) {
        this.replaceArchive(name, await archive.materialize());
      }
    }
  }

  addArchive(archive: Archive, name: string): void {
    if (!this.allArchives.has(name)) {
      this.allArchives.set(name, archive);
      this.archivesByPriority.push(archive);
      if (name.startsWith(MOD_ARCHIVE_PREFIX)) this.modArchives.add(name);
    }
    this.logger.info(`Added archive "${name}" to VFS`);
  }

  /** Replacing a storage implementation must not change overlay/mod precedence. */
  replaceArchive(name: string, archive: Archive): void {
    const previous = this.allArchives.get(name);
    if (!previous) {
      this.addArchive(archive, name);
      return;
    }
    const index = this.archivesByPriority.indexOf(previous);
    if (index < 0) throw new Error(`Archive "${name}" is missing from the priority list`);
    this.allArchives.set(name, archive);
    this.archivesByPriority[index] = archive;
  }

  hasArchive(name: string): boolean {
    return this.allArchives.has(name);
  }

  removeArchive(name: string): void {
    const archive = this.allArchives.get(name);
    if (archive) {
      this.allArchives.delete(name);
      this.modArchives.delete(name);
      this.archivesByPriority.splice(this.archivesByPriority.indexOf(archive), 1);
      this.logger.info(`Removed archive "${name}" from VFS`);
    }
  }

  listArchives({ includeModNamespace = true } = {}): string[] {
    const names = [...this.allArchives.keys()];
    if (includeModNamespace) return names;
    return [...new Set(names.map(name => name.startsWith(MOD_ARCHIVE_PREFIX) ? name.slice(MOD_ARCHIVE_PREFIX.length) : name))];
  }

  async addMixFile(fileName: string): Promise<void> {
    const indexed = this.allArchives.get(fileName);
    if (indexed instanceof IndexedMixArchive) {
      // Explicitly leaving compressed mode restores the original synchronous representation.
      const blob = indexed.getBackingBlob();
      this.replaceArchive(fileName, new MixFile(new DataStream(await blob.arrayBuffer()), fileName));
      return;
    }
    await this.addArchiveByFilename(fileName, (file) => new MixFile(file.stream, fileName));
  }

  async addBagFile(fileName: string): Promise<void> {
    const baseAudio = fileName.toLowerCase() === 'audio.bag';
    const excludedArchivePrefix = baseAudio ? AUDIO_BAG_EXCLUDE_PREFIX : undefined;
    const indexName = fileName.replace('.bag', '.idx');
    const hasPair = (archive: Archive | undefined): archive is Archive =>
      !!archive?.containsFile(fileName) && archive.containsFile(indexName);
    const yuriSource = baseAudio
      ? [this.allArchives.get(`${MOD_ARCHIVE_PREFIX}audiomd.mix`), this.allArchives.get('audiomd.mix')].find(hasPair)
      : undefined;
    if (!yuriSource) {
      await this.mountAudioBag(fileName, fileName, indexName, excludedArchivePrefix);
      return;
    }

    // Older CDN packs can contain both a legacy Sounds bucket and the native
    // YR language bag. Keep the original pairs together and prefer YR samples.
    await this.mountAudioBag(fileName, fileName, indexName, excludedArchivePrefix, yuriSource);
    const legacy = this.archivesByPriority.find(archive =>
      archive !== yuriSource && !this.archiveIsExcluded(archive, excludedArchivePrefix) && hasPair(archive));
    if (legacy) {
      await this.mountAudioBag('audio.bag::legacy', fileName, indexName, excludedArchivePrefix, legacy,
        this.allArchives.get(fileName));
    }
  }

  private async mountAudioBag(archiveName: string, fileName: string, indexName: string,
    excludedArchivePrefix?: string, source?: Archive, omitSamplesFrom?: Archive): Promise<void> {
    const compressed = isMemoryCompressionEnabled();
    const current = this.allArchives.get(archiveName);
    if (current && (!compressed || (current instanceof AudioBagFile && current.isDiskBacked))) return;

    const readBlob = (name: string) => source
      ? source.getFileBlob?.(name) ?? source.openFile(name).asFile()
      : this.getFileBlobWithRfs(name, excludedArchivePrefix);
    const readFile = (name: string) => source ? source.openFile(name) : this.openFileWithRfs(name, excludedArchivePrefix);
    let idx: IdxFile;
    if (compressed) {
      const idxBlob = await readBlob(indexName);
      const reservation = await memoryCompressionResourceBudget.reserve(idxBlob.size,
        { label: `${fileName} index`, stage: 'read' });
      try { idx = new IdxFile(new DataStream(await idxBlob.arrayBuffer())); }
      finally { reservation.release(); }
    } else {
      idx = new IdxFile((await readFile(indexName)).stream);
    }
    if (omitSamplesFrom) {
      for (const name of idx.entries.keys()) if (omitSamplesFrom.containsFile(name)) idx.entries.delete(name);
      if (idx.entries.size === 0) return;
    }
    const bag = compressed ? new AudioBagFile().fromBlob(await readBlob(fileName), idx)
      : new AudioBagFile().fromVirtualFile(await readFile(fileName), idx);
    this.replaceArchive(archiveName, bag);
  }

  async addArchiveByFilename(fileName: string, factory: (file: VirtualFile) => Archive, excludedArchivePrefix?: string): Promise<void> {
    if (!this.allArchives.has(fileName)) {
      const file = await this.openFileWithRfs(fileName, excludedArchivePrefix);
      if (file) {
        this.addArchive(factory(file), fileName);
      }
    }
  }

  getArchiveName(archive: Archive): string {
    for (const [name, candidate] of this.allArchives.entries()) if (candidate === archive) return name;
    return '';
  }

  archiveIsExcluded(archive: Archive, excludedArchivePrefix?: string): boolean {
    if (!excludedArchivePrefix) return false;
    const archiveName = this.getArchiveName(archive);
    if (archiveName.startsWith(excludedArchivePrefix)) return true;
    return excludedArchivePrefix === AUDIO_BAG_EXCLUDE_PREFIX && AUDIO_BAG_SHADOW_ARCHIVE_NAMES.has(archiveName);
  }

  fileExistsInArchives(fileName: string, excludedArchivePrefix?: string): boolean {
    for (const archive of this.archivesByPriority)
      if (!this.archiveIsExcluded(archive, excludedArchivePrefix) && archive.containsFile(fileName)) return true;
    return false;
  }

  openFileFromArchives(fileName: string, excludedArchivePrefix?: string): VirtualFile {
    for (const archive of this.archivesByPriority)
      if (!this.archiveIsExcluded(archive, excludedArchivePrefix) && archive.containsFile(fileName)) return archive.openFile(fileName);
    throw new FileNotFoundError(`File "${fileName}" not found in VFS`);
  }

  async openFileWithRfs(fileName: string, excludedArchivePrefix?: string): Promise<VirtualFile> {
    let file: VirtualFile | undefined;
    try {
      file = await this.rfs.openFile(fileName);
    } catch (error) {
      if (!(error instanceof FileNotFoundError)) throw error;
    }
    if (!file) {
      if (!this.fileExistsInArchives(fileName, excludedArchivePrefix)) throw new FileNotFoundError(`File "${fileName}" not found`);
      file = this.openFileFromArchives(fileName, excludedArchivePrefix);
    }
    return file;
  }

  /**
   * Mount retail nested mixes. For YurisRevenge, *md mixes are required when
   * present; RA2 (non-md) counterparts are optional so a Yuri-only CDN min pack
   * does not need language.mix / ra2.mix / multi.mix.
   */
  async loadImplicitMixFiles(engineType: number, baseFileSystem?: RealFileSystemLike): Promise<void> {
    this.logger.info('Initializing implicit mix files...');
    const yuri = engineType === EngineType.YurisRevenge;
    const patchName = yuri ? 'expandmd01.mix' : 'expand01.mix';
    if (baseFileSystem && this.hasArchive(patchName)) this.stockMixes.add(patchName);
    const requireMix = async (name: string) => {
      await this.mountStockMix(name, baseFileSystem);
    };
    const optionalMix = async (name: string) => {
      try {
        await this.mountStockMix(name, baseFileSystem);
      } catch (error) {
        if (error instanceof FileNotFoundError) {
          this.logger.info(`Skipping missing optional mix "${name}"`);
          return;
        }
        throw error;
      }
    };
    if (yuri) await requireMix('langmd.mix');
    await (yuri ? optionalMix : requireMix)('language.mix');
    if (yuri) await requireMix('ra2md.mix');
    await (yuri ? optionalMix : requireMix)('ra2.mix');
    if (yuri) await optionalMix('cachemd.mix');
    await optionalMix('cache.mix');
    if (yuri) await optionalMix('loadmd.mix');
    await optionalMix('load.mix');
    if (yuri) await optionalMix('localmd.mix');
    await optionalMix('local.mix');
    if (yuri) await optionalMix('ntrlmd.mix');
    await optionalMix('neutral.mix');
    if (yuri) await optionalMix('audiomd.mix');
    await optionalMix('audio.mix');
    try {
      await this.addBagFile('audio.bag');
    } catch (error) {
      if (!(error instanceof FileNotFoundError)) throw error;
      this.logger.info('Skipping missing optional audio.bag');
    }
    if (yuri) await optionalMix('conqmd.mix');
    await optionalMix('conquer.mix');
    if (yuri) await optionalMix('genermd.mix');
    await optionalMix('generic.mix');
    if (yuri) await optionalMix('isogenmd.mix');
    await optionalMix('isogen.mix');
    if (yuri) await optionalMix('cameomd.mix');
    await optionalMix('cameo.mix');
    if (yuri) await requireMix('multimd.mix');
    await (yuri ? optionalMix : requireMix)('multi.mix');
    // YR localmd/loadmd/expandmd carry the Revenge UI + loading art/palettes.
    // They are mounted after RA2 ui.mix; without prepending, openFile resolves
    // RA2 pudlgbgn.shp first and pairs it with YR dialogn.pal (wrong colors).
    if (yuri) {
      this.prependArchivesByName(['expandmd01.mix', 'localmd.mix', 'loadmd.mix']);
    }
  }

  /**
   * Move existing archives to the front of the search order (first = highest
   * priority). Names missing from the VFS are skipped.
   */
  prependArchivesByName(archiveNamesInPriorityOrder: readonly string[]): number {
    const archiveObjects: Archive[] = [];
    for (const archiveName of archiveNamesInPriorityOrder) {
      const archive = this.allArchives.get(archiveName);
      if (archive) archiveObjects.push(archive);
    }
    if (!archiveObjects.length) return 0;
    for (const archiveObject of archiveObjects) {
      const index = this.archivesByPriority.indexOf(archiveObject);
      if (index >= 0) this.archivesByPriority.splice(index, 1);
    }
    this.archivesByPriority.unshift(...archiveObjects);
    return archiveObjects.length;
  }

  private async mountStockMix(fileName: string, baseFileSystem?: RealFileSystemLike): Promise<void> {
    if (baseFileSystem && !this.hasArchive(fileName)) {
      let file: VirtualFile | undefined;
      try { file = await baseFileSystem.openFile(fileName); }
      catch (error) {
        if (!(error instanceof FileNotFoundError)) throw error;
      }
      file ??= this.openStockFile(fileName);
      if (!file) throw new FileNotFoundError(`File "${fileName}" not found in retail MIXes`);
      this.addArchive(new MixFile(file.stream, fileName), fileName);
    } else {
      await this.addMixFile(fileName);
    }
    this.stockMixes.add(fileName);
  }

  async loadModFiles(engineType: number, directory: RealFileSystemLike, options?: StandaloneFileOptions): Promise<void> {
    // Separate namespace allows a Mod's partial cache/load/local MIX to coexist with the retail one.
    await this.loadStandaloneFiles(options, directory, MOD_LOOSE_ARCHIVE);
    await this.loadExtraMixFiles(engineType, directory, MOD_ARCHIVE_PREFIX);
    const implicitNames = engineType === EngineType.YurisRevenge
      ? [...YURI_IMPLICIT_MIXES, ...LEGACY_IMPLICIT_MIXES]
      : LEGACY_IMPLICIT_MIXES;
    const files = new Map<string, string>();
    for await (const name of directory.getEntries()) files.set(name.toLowerCase(), name);
    for (const fileName of implicitNames) {
      const actualName = files.get(fileName);
      const file = actualName ? await directory.openFile(actualName, true) : this.openModFile(fileName);
      if (!file) continue;
      const archiveName = MOD_ARCHIVE_PREFIX + fileName;
      this.addArchive(new MixFile(file.stream, archiveName), archiveName);
    }
  }

  async loadExtraMixFiles(engineType: number, source = this.rfs, archivePrefix = ''): Promise<void> {
    const files = new Map<string, string>();
    for await (const name of source.getEntries()) files.set(name.toLowerCase(), name);
    const mount = async (fileName: string, actualName: string) => {
      if (source === this.rfs && !archivePrefix) {
        await this.addMixFile(fileName);
        return;
      }
      const name = archivePrefix + fileName;
      const file = await source.openFile(actualName, true);
      this.addArchive(new MixFile(file.stream, name), name);
    };
    const yuri = engineType === EngineType.YurisRevenge;
    for (const prefix of ['ecache', 'expand', 'elocal'])
      for (let index = 99; 0 <= index; index--) {
        const suffix = pad(index, '00') + '.mix';
        const fileNames = yuri ? [prefix + suffix, prefix + 'md' + suffix] : [prefix + suffix];
        for (const fileName of fileNames) {
          const actualName = files.get(fileName);
          if (actualName) await mount(fileName, actualName);
        }
      }
    for (const extension of yuri ? ['.mmx', '.yro'] : ['.mmx'])
      for (const [fileName, actualName] of files)
        if (fileName.endsWith(extension)) await mount(fileName, actualName);
  }

  async loadStandaloneFiles(options?: StandaloneFileOptions, source = this.rfs, archiveName = 'mem.archive'): Promise<void> {
    const extensions = archiveName === MOD_LOOSE_ARCHIVE ? ['ini', 'csf', 'pal', 'pcx', 'shp'] : ['ini', 'csf', 'pal'];
    const excludedFileNames = new Set(options?.exclude);
    const filesByLowerName = new Map<string, string>();
    for await (const fileName of source.getEntries()) {
      const lowerFileName = fileName.toLowerCase();
      if (!extensions.some(extension => lowerFileName.endsWith('.' + extension))) continue;
      if (excludedFileNames.has(lowerFileName)) continue;
      filesByLowerName.set(lowerFileName, fileName);
    }
    if (!filesByLowerName.size) return;
    const archive = new MemArchive();
    for (const actualName of filesByLowerName.values()) archive.addFile(await source.openFile(actualName, true));
    this.addArchive(archive, archiveName);
  }
}
