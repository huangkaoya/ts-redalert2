import { OperationCanceledError, type CancellationToken } from '@puzzl/core/lib/async/cancellation';
import { Crc32 } from '../../data/Crc32';
import { DataStream } from '../../data/DataStream';
import { IniFile } from '../../data/IniFile';
import { MixEntry } from '../../data/MixEntry';
import { MixFile } from '../../data/MixFile';
import type { Archive } from '../../data/vfs/Archive';
import type { RealFileSystemDir } from '../../data/vfs/RealFileSystemDir';
import { VirtualFile } from '../../data/vfs/VirtualFile';
import type { VirtualFileSystem } from '../../data/vfs/VirtualFileSystem';
import { ResourceLoader } from '../ResourceLoader';
import { downloadWithSlowFallback, SLOW_FALLBACK_MIN_BYTES, SLOW_FALLBACK_WAIT_MS } from '../downloadWithSlowFallback';
import type { DownloadStateListener } from '../../network/downloadActivity';
import { version as clientVersion } from '../../version';
import { mergeLegacyCampaignAi } from './CampaignAiMerger';
import {
  campaignRuleCatalogSections,
  mergeCampaignIniFallback,
} from './CampaignIniFallbackMerger';
import {
  campaignPackSchema,
  normalizeCampaignPath,
  validateCampaignReleaseManifest,
  type CampaignBasePackDescriptor,
  type CampaignOverlayPackDescriptor,
  type CampaignPackEntry,
  type CampaignReleaseManifest,
} from './CampaignManifest';

const baseArchiveName = 'ra2web-campaign-base.mix';
const overlayArchiveName = 'ra2web-campaign-mod-overlay.mix';
const metadataFileName = 'campaign.json';
const cachePrefix = 'campaigncache_';
const campaignPackTargetDownloadMs = 60_000;
const retailRa2PackId = 'ra2-1.006';
const retailRa2RulesSha256 = 'fd1e95cea0306ea78049dc81c8cd816e18c28c496872a1ff02edd50bd082062f';
const retailRa2ArtSha256 = 'b477f861063a9509e87b7836b78190204c73bea5ea5595a842c456f5920ea223';

export interface CampaignCacheDirectory {
  containsEntry(name: string): Promise<boolean>;
  deleteFile(name: string): Promise<void>;
  getRawFile(name: string): Promise<File>;
  writeFile(file: VirtualFile): Promise<void>;
}

type CampaignCacheSource =
  | { cacheDir?: CampaignCacheDirectory; getCacheDir?: never }
  | { cacheDir?: never; getCacheDir: () => Promise<CampaignCacheDirectory | undefined> };

export type CampaignResourceEnvironment = CampaignCacheSource & {
  preferPrimary?: boolean;
  preserveOriginalTypeCatalog?: boolean;
  vfs: Pick<VirtualFileSystem, 'addArchive' | 'removeArchive' | 'allArchives' | 'archivesByPriority'>;
  activeMod?: string;
  activeModDirectory?: Pick<RealFileSystemDir, 'containsEntry' | 'getRawFile'> &
    Partial<Pick<RealFileSystemDir, 'getEntries'>>;
};

export class CampaignResourceIntegrityError extends Error {
  override readonly name = 'CampaignResourceIntegrityError';

  constructor(readonly code: 'size-mismatch' | 'crc32-mismatch' | 'sha256-mismatch', message: string) {
    super(message);
  }
}

export interface CampaignResourceInspection {
  state: 'ready' | 'download-required';
  releaseId: string;
  totalBytes: number;
  modOverride?: string;
}

export interface CampaignResourceInstallOptions {
  cancelToken?: CancellationToken;
  onProgress?(loadedBytes: number, totalBytes: number, percent: number): void;
  onDownloadStateChange?: DownloadStateListener;
  slowAfterMs?: number;
  minBytesBeforeSlow?: number;
}

export interface LegacyCampaignRulesArt {
  art: IniFile;
  rules: IniFile;
  authoredRules?: IniFile;
}

type SelectedManifest = { baseUrl: string; manifest: CampaignReleaseManifest };

class FilteredArchive implements Archive {
  constructor(
    private readonly source: Archive,
    private readonly allowedPaths: ReadonlySet<string>,
  ) {}

  containsFile(fileName: string): boolean {
    const normalized = normalizeCampaignPath(fileName);
    return this.allowedPaths.has(normalized) && this.source.containsFile(normalized);
  }

  openFile(fileName: string): VirtualFile {
    const normalized = normalizeCampaignPath(fileName);
    if (!this.allowedPaths.has(normalized)) throw new Error(`Campaign resource "${fileName}" is not exposed`);
    return this.source.openFile(normalized);
  }
}

/**
 * Presents legacy RA2 Mod files under the isolated campaign namespace.
 *
 * Traditional Mods put ALL01T.MAP in an expand*.mix and keep ai.ini loose at
 * the Mod root.  Those native names deliberately are not exposed to the
 * campaign VFS.  Only entries which also exist in the verified base pack are
 * inserted into this map.
 */
class MappedArchive implements Archive {
  private readonly files = new Map<string, VirtualFile>();

  addFile(logicalPath: string, file: VirtualFile): void {
    const normalized = normalizeCampaignPath(logicalPath);
    if (!this.files.has(normalized)) {
      this.files.set(normalized, VirtualFile.fromBytes(file.getBytes(), normalized));
    }
  }

  containsFile(fileName: string): boolean {
    return this.files.has(normalizeCampaignPath(fileName));
  }

  openFile(fileName: string): VirtualFile {
    const normalized = normalizeCampaignPath(fileName);
    const file = this.files.get(normalized);
    if (!file) throw new Error(`File "${fileName}" not found`);
    return file;
  }
}

export class CampaignResourceManager {
  private static readonly loadedManifests = new Map<boolean, { key: string; selected: SelectedManifest }>();

  private selectedManifest?: SelectedManifest;
  private baseArchive?: MixFile;
  private loadedReleaseId?: string;
  private baseMountedArchive?: FilteredArchive;
  private baseDescriptor?: CampaignBasePackDescriptor;
  private baseEntries = new Map<string, CampaignPackEntry>();
  private overlayArchive?: Archive;
  private overlayMountedArchive?: Archive;
  private overlayDescriptor?: CampaignOverlayPackDescriptor;
  private legacyOverlay = false;
  private readonly objectUrls = new Map<string, string>();
  private mounted = false;
  private inspectPromise?: Promise<CampaignResourceInspection>;
  private installPromise?: Promise<void>;
  private cacheDirectoryPromise?: Promise<CampaignCacheDirectory | undefined>;

  constructor(
    private readonly baseUrls: readonly string[],
    private readonly environment: CampaignResourceEnvironment,
  ) {}

  get releaseId(): string | undefined {
    return this.loadedReleaseId;
  }

  get overlayId(): string | undefined {
    return this.overlayDescriptor?.overlayId;
  }

  get isReady(): boolean {
    return !!this.baseArchive && this.loadedReleaseId !== undefined;
  }

  /** Campaign map operands use the object order of the INI catalog they were authored against. */
  async getLegacyCampaignRulesArt(
    primaryRules: IniFile,
    primaryArt: IniFile,
    rulesFileName: string,
    artFileName: string,
    mapName: string,
  ): Promise<LegacyCampaignRulesArt | undefined> {
    if (!this.mounted) return undefined;
    const normalizedMapName = normalizeCampaignPath(mapName);
    const usesOriginalCatalog = this.environment.preserveOriginalTypeCatalog === true &&
      this.baseDescriptor?.packId === retailRa2PackId && this.baseEntries.has(normalizedMapName) && !this.overlayDescriptor;
    if (!this.legacyOverlay && !usesOriginalCatalog) return undefined;

    // The original source is the CDN's retail INI bucket or the local install's
    // nested archive; selecting it by name keeps runtime overlays out of the catalog.
    const originalArchive = usesOriginalCatalog
      ? this.environment.vfs.allArchives.get('ini.mix') ?? this.environment.vfs.allArchives.get('local.mix')
      : undefined;
    const rulesArchive = usesOriginalCatalog ? originalArchive : this.lowestPriorityArchive(rulesFileName);
    const artArchive = usesOriginalCatalog ? originalArchive : this.lowestPriorityArchive(artFileName);
    if (!rulesArchive?.containsFile(rulesFileName) || !artArchive?.containsFile(artFileName)) {
      if (usesOriginalCatalog) throw new Error('Retail RA2 1.006 rules/art sources are unavailable for the original campaign');
      throw new Error('Official rules/art fallback is unavailable for the legacy Mod campaign');
    }
    const usesLegacyModMap = this.overlayDescriptor?.overrides.includes(normalizedMapName) ?? false;
    const officialRules = await readArchiveIni(rulesArchive, rulesFileName, usesOriginalCatalog ? retailRa2RulesSha256 : undefined);
    const officialArt = await readArchiveIni(artArchive, artFileName, usesOriginalCatalog ? retailRa2ArtSha256 : undefined);
    return {
      rules: mergeCampaignIniFallback(
        primaryRules,
        officialRules,
        campaignRuleCatalogSections,
        usesLegacyModMap ? 'primary' : 'fallback',
      ),
      art: mergeCampaignIniFallback(primaryArt, officialArt),
      authoredRules: usesOriginalCatalog ? officialRules : undefined,
    };
  }

  async inspect(cancelToken?: CancellationToken): Promise<CampaignResourceInspection> {
    if (this.installPromise) await this.installPromise;
    cancelToken?.throwIfCancelled();
    if (this.inspectPromise) return await this.inspectPromise;
    this.inspectPromise = this.inspectInternal(cancelToken);
    try {
      return await this.inspectPromise;
    } finally {
      this.inspectPromise = undefined;
    }
  }

  private async inspectInternal(cancelToken?: CancellationToken): Promise<CampaignResourceInspection> {
    const selected = await this.selectManifest(cancelToken);
    cancelToken?.throwIfCancelled();
    this.selectedManifest = selected;
    if (this.releaseId === selected.manifest.releaseId && this.baseArchive) {
      return this.inspection('ready', selected.manifest);
    }
    const cacheName = this.getCacheName(selected.manifest);
    const cached = await this.readValidCache(cacheName, selected.manifest);
    cancelToken?.throwIfCancelled();
    if (!cached) return this.inspection('download-required', selected.manifest);
    await this.loadBytes(cached, selected.manifest);
    return this.inspection('ready', selected.manifest);
  }

  async install(options: CampaignResourceInstallOptions = {}): Promise<void> {
    if (this.installPromise) return await this.installPromise;
    this.installPromise = this.installInternal(options);
    try {
      await this.installPromise;
    } finally {
      this.installPromise = undefined;
    }
  }

  private async installInternal(options: CampaignResourceInstallOptions): Promise<void> {
    const selected = this.selectedManifest ?? (await this.selectManifest(options.cancelToken));
    options.cancelToken?.throwIfCancelled();
    this.selectedManifest = selected;
    if (this.releaseId === selected.manifest.releaseId && this.baseArchive) return;
    const cached = await this.readValidCache(this.getCacheName(selected.manifest), selected.manifest);
    options.cancelToken?.throwIfCancelled();
    if (cached) {
      await this.loadBytes(cached, selected.manifest);
      options.onProgress?.(selected.manifest.resource.size, selected.manifest.resource.size, 100);
      return;
    }
    const totalBytes = selected.manifest.resource.size;
    const slowAfterMs = options.slowAfterMs ?? SLOW_FALLBACK_WAIT_MS;
    const { bytes } = await downloadWithSlowFallback({
      urls: this.packDownloadUrls(selected),
      cancelToken: options.cancelToken,
      slowAfterMs,
      minBytesBeforeSlow: options.minBytesBeforeSlow ??
        Math.max(SLOW_FALLBACK_MIN_BYTES, Math.ceil(totalBytes * slowAfterMs / campaignPackTargetDownloadMs)),
      logLabel: 'campaign',
      onDownloadStateChange: options.onDownloadStateChange,
      validate: async (candidate) => await this.assertReleaseBytes(candidate, selected.manifest),
      onProgress: (loadedBytes) => {
        const capped = Math.min(totalBytes, loadedBytes);
        options.onProgress?.(capped, totalBytes, Math.floor((100 * capped) / totalBytes));
      },
    });
    const cache = await this.getCacheDirectory();
    options.cancelToken?.throwIfCancelled();
    await cache?.writeFile(VirtualFile.fromBytes(bytes, this.getCacheName(selected.manifest)));
    options.cancelToken?.throwIfCancelled();
    // Publish readiness only after persistence, so a concurrent inspection cannot
    // enter a campaign whose pending install may still fail.
    await this.loadBytes(bytes, selected.manifest);
    options.onProgress?.(totalBytes, totalBytes, 100);
  }

  openFile(path: string): VirtualFile {
    const normalized = normalizeCampaignPath(path);
    if (!this.baseArchive || !this.baseDescriptor) throw new Error('Campaign resources are not loaded');
    if (this.overlayDescriptor?.overrides.includes(normalized)) return this.overlayArchive!.openFile(normalized);
    if (!this.baseEntries.has(normalized)) throw new Error(`Campaign resource "${path}" is not in the base manifest`);
    return this.baseArchive.openFile(normalized);
  }

  getObjectUrl(path: string, mimeType?: string): string {
    const normalized = normalizeCampaignPath(path);
    const existing = this.objectUrls.get(normalized);
    if (existing) return existing;
    const entry = this.baseEntries.get(normalized);
    const url = URL.createObjectURL(this.openFile(normalized).asFile(mimeType ?? entry?.mimeType ?? inferMimeType(normalized)));
    this.objectUrls.set(normalized, url);
    return url;
  }

  activateForCampaign(): void {
    if (!this.baseMountedArchive) throw new Error('Campaign resources are not loaded');
    this.deactivateForNonCampaign();
    this.environment.vfs.addArchive(this.baseMountedArchive, baseArchiveName);
    if (this.overlayMountedArchive) this.environment.vfs.addArchive(this.overlayMountedArchive, overlayArchiveName);
    this.promoteArchive(baseArchiveName);
    this.promoteArchive(overlayArchiveName);
    this.mounted = true;
  }

  deactivateForNonCampaign(): void {
    this.environment.vfs.removeArchive(overlayArchiveName);
    this.environment.vfs.removeArchive(baseArchiveName);
    this.mounted = false;
  }

  async waitForPendingOperations(): Promise<void> {
    await Promise.allSettled([this.installPromise, this.inspectPromise]);
  }

  dispose(): void {
    this.deactivateForNonCampaign();
    for (const url of this.objectUrls.values()) URL.revokeObjectURL(url);
    this.objectUrls.clear();
    this.baseArchive = undefined;
    this.loadedReleaseId = undefined;
    this.baseMountedArchive = undefined;
    this.baseDescriptor = undefined;
    this.baseEntries.clear();
    this.overlayArchive = undefined;
    this.overlayMountedArchive = undefined;
    this.overlayDescriptor = undefined;
    this.legacyOverlay = false;
  }

  private async loadBytes(bytes: Uint8Array, manifest: CampaignReleaseManifest): Promise<void> {
    await this.assertReleaseBytes(bytes, manifest);
    const archive = new MixFile(new DataStream(bytes), manifest.resource.path.split('/').pop());
    const descriptor = this.readBaseDescriptor(archive);
    const entries = new Map<string, CampaignPackEntry>();
    for (const rawEntry of descriptor.entries) {
      const path = normalizeCampaignPath(rawEntry.path);
      if (entries.has(path)) throw new Error(`Duplicate campaign pack entry "${path}"`);
      if (!archive.containsFile(path)) throw new Error(`Campaign pack entry "${path}" is missing`);
      const file = archive.openFile(path);
      if (file.getSize() !== rawEntry.size || Crc32.calculateCrc(file.getBytes()) !== rawEntry.crc32) {
        throw new Error(`Campaign pack entry "${path}" failed integrity validation`);
      }
      entries.set(path, { ...rawEntry, path });
    }
    this.revokeObjectUrls();
    this.deactivateForNonCampaign();
    this.loadedReleaseId = undefined;
    this.baseArchive = archive;
    this.baseDescriptor = descriptor;
    this.baseEntries = entries;
    this.baseMountedArchive = new FilteredArchive(archive, new Set(entries.keys()));
    try {
      await this.loadModOverlay(descriptor);
      this.loadedReleaseId = manifest.releaseId;
      if (this.selectedManifest?.manifest === manifest) {
        CampaignResourceManager.loadedManifests.set(
          this.environment.preserveOriginalTypeCatalog === true,
          { key: this.manifestKey(), selected: this.selectedManifest },
        );
      }
    } catch (error) {
      // Loading is transactional: an invalid active-Mod overlay must not leave
      // the verified base archive looking ready on the next inspection.
      this.baseArchive = undefined;
      this.baseMountedArchive = undefined;
      this.baseDescriptor = undefined;
      this.baseEntries.clear();
      this.overlayArchive = undefined;
      this.overlayMountedArchive = undefined;
      this.overlayDescriptor = undefined;
      this.legacyOverlay = false;
      throw error;
    }
  }

  private readBaseDescriptor(archive: MixFile): CampaignBasePackDescriptor {
    if (!archive.containsFile(metadataFileName)) throw new Error('Campaign pack metadata is missing');
    const descriptor = JSON.parse(archive.openFile(metadataFileName).readAsString('utf-8')) as Partial<CampaignBasePackDescriptor>;
    if (
      descriptor.schema !== campaignPackSchema ||
      descriptor.kind !== 'base' ||
      !descriptor.packId ||
      !Array.isArray(descriptor.entries)
    ) {
      throw new Error('Invalid campaign base pack metadata');
    }
    return descriptor as CampaignBasePackDescriptor;
  }

  private async loadModOverlay(base: CampaignBasePackDescriptor): Promise<void> {
    this.overlayArchive = undefined;
    this.overlayMountedArchive = undefined;
    this.overlayDescriptor = undefined;
    this.legacyOverlay = false;
    const directory = this.environment.activeModDirectory;
    if (!this.environment.activeMod || !directory || !(await directory.containsEntry('modcd.ini'))) return;
    const modIni = new IniFile(await (await directory.getRawFile('modcd.ini')).text());
    const packageName = modIni.getSection('Campaign')?.getString('Package').trim();
    if (!packageName) {
      await this.loadLegacyModOverlay(base, directory);
      return;
    }
    if (!/^[a-z0-9][a-z0-9._-]*\.mix$/i.test(packageName)) throw new Error('Invalid Mod campaign package name');
    if (!(await directory.containsEntry(packageName))) throw new Error(`Mod campaign package "${packageName}" is missing`);
    const bytes = new Uint8Array(await (await directory.getRawFile(packageName)).arrayBuffer());
    const archive = new MixFile(new DataStream(bytes), packageName);
    if (!archive.containsFile(metadataFileName)) throw new Error('Mod campaign metadata is missing');
    const descriptor = JSON.parse(archive.openFile(metadataFileName).readAsString('utf-8')) as Partial<CampaignOverlayPackDescriptor>;
    if (
      descriptor.schema !== campaignPackSchema ||
      descriptor.kind !== 'overlay' ||
      !descriptor.overlayId ||
      descriptor.basePackId !== base.packId ||
      !Array.isArray(descriptor.overrides)
    ) {
      throw new Error('Mod campaign package is incompatible with the installed base pack');
    }
    const allowed = new Set(this.baseEntries.keys());
    const overrides = new Set<string>();
    for (const rawPath of descriptor.overrides) {
      const path = normalizeCampaignPath(rawPath);
      if (!allowed.has(path)) throw new Error(`Mod campaign override "${path}" is not allowed by the base pack`);
      if (overrides.has(path)) throw new Error(`Duplicate Mod campaign override "${path}"`);
      if (!archive.containsFile(path)) throw new Error(`Declared Mod campaign override "${path}" is missing`);
      overrides.add(path);
    }
    this.overlayArchive = archive;
    this.overlayDescriptor = { ...(descriptor as CampaignOverlayPackDescriptor), overrides: [...overrides] };
    this.overlayMountedArchive = new FilteredArchive(archive, overrides);
  }

  /**
   * Compatibility adapter for established RA2 Mods which predate the explicit
   * campaign.mix contract.  Discovery is intentionally limited to the active
   * Mod directory and to campaign map basenames already allow-listed by the
   * official pack.  It never scans the global VFS or exposes arbitrary assets.
   */
  private async loadLegacyModOverlay(
    base: CampaignBasePackDescriptor,
    directory: NonNullable<CampaignResourceEnvironment['activeModDirectory']>,
  ): Promise<void> {
    if (!directory.getEntries) return;

    const actualNames = new Map<string, string>();
    for await (const name of directory.getEntries()) actualNames.set(name.toLowerCase(), name);

    const campaignMaps = [...this.baseEntries.keys()]
      .filter((path) => /^campaign\/[a-z0-9._-]+\.map$/i.test(path))
      .map((path) => ({ logicalPath: path, nativeName: path.slice('campaign/'.length) }));
    const mapped = new MappedArchive();
    const provenance = new Map<string, string>();
    let legacyAiFile: VirtualFile | undefined;
    let legacyAiProvenance: string | undefined;

    // RealFileSystem.openFileWithRfs gives loose Mod files priority over MIX
    // archives. Mirror that behavior for the isolated campaign namespace.
    for (const candidate of campaignMaps) {
      const actualName = actualNames.get(candidate.nativeName.toLowerCase());
      if (!actualName) continue;
      const file = await VirtualFile.fromRealFile(await directory.getRawFile(actualName, true));
      mapped.addFile(candidate.logicalPath, file);
      provenance.set(candidate.logicalPath, `loose:${actualName}`);
    }
    const looseAiName = actualNames.get('ai.ini');
    if (looseAiName && this.baseEntries.has('ai.ini')) {
      legacyAiFile = await VirtualFile.fromRealFile(await directory.getRawFile(looseAiName, true));
      legacyAiProvenance = `loose:${looseAiName}`;
    }

    // Inspect only the small MIX index first, then read a full archive only
    // when it contains an allow-listed campaign entry. Read from the active
    // Mod directory itself: the global RFS searches the installed game before
    // the appended Mod directory and can otherwise return a same-named base
    // archive instead of the Mod's file.
    for (const archiveName of this.getLegacyArchiveNames(actualNames)) {
      const actualName = actualNames.get(archiveName)!;
      const rawFile = await directory.getRawFile(actualName, true);
      const nativeCandidates = campaignMaps
        .filter((candidate) => !mapped.containsFile(candidate.logicalPath))
        .map((candidate) => candidate.nativeName);
      if (!legacyAiFile && this.baseEntries.has('ai.ini')) nativeCandidates.push('ai.ini');
      if (!nativeCandidates.length || !(await mixMayContainAny(rawFile, nativeCandidates))) continue;
      let archive: MixFile;
      try {
        archive = new MixFile(new DataStream(await rawFile.arrayBuffer()), actualName);
      } catch (error) {
        console.warn(`Unable to inspect legacy Mod campaign archive "${actualName}"`, error);
        continue;
      }
      for (const candidate of campaignMaps) {
        if (mapped.containsFile(candidate.logicalPath) || !archive.containsFile(candidate.nativeName)) continue;
        mapped.addFile(candidate.logicalPath, archive.openFile(candidate.nativeName));
        provenance.set(candidate.logicalPath, actualName);
      }
      if (!legacyAiFile && this.baseEntries.has('ai.ini') && archive.containsFile('ai.ini')) {
        legacyAiFile = archive.openFile('ai.ini');
        legacyAiProvenance = actualName;
      }
    }

    const mapOverrideCount = campaignMaps.reduce(
      (count, candidate) => count + Number(mapped.containsFile(candidate.logicalPath)),
      0,
    );
    if (!mapOverrideCount) return;

    if (legacyAiFile && this.baseEntries.has('ai.ini')) {
      const officialAi = new IniFile(this.baseArchive!.openFile('ai.ini'));
      const modAi = new IniFile(legacyAiFile);
      const mergedAi = mergeLegacyCampaignAi(officialAi, modAi);
      mapped.addFile('ai.ini', VirtualFile.fromBytes(new TextEncoder().encode(mergedAi.toString()), 'ai.ini'));
      provenance.set('ai.ini', `merged:official+${legacyAiProvenance}`);
    }

    // A legacy campaign map is authored against the Mod's AI definitions, but
    // a partial overlay can leave official missions selected. Merge by catalog
    // id so Mod definitions win while original definitions remain available to
    // fallback maps. The merged file remains scoped to campaign games.
    const overrides = [...provenance.keys()];
    this.overlayArchive = mapped;
    this.overlayDescriptor = {
      schema: campaignPackSchema,
      kind: 'overlay',
      overlayId: `legacy-${mapOverrideCount}-maps`,
      basePackId: base.packId,
      overrides,
    };
    this.overlayMountedArchive = mapped;
    this.legacyOverlay = true;
    console.info(
      `Loaded ${mapOverrideCount} legacy campaign map override(s) from Mod "${this.environment.activeMod}"`,
      Object.fromEntries(provenance),
    );
  }

  private getLegacyArchiveNames(actualNames: ReadonlyMap<string, string>): string[] {
    const result: string[] = [];
    for (const prefix of ['ecache', 'expand', 'elocal']) {
      for (let index = 99; index >= 0; index--) {
        const canonical = `${prefix}${String(index).padStart(2, '0')}.mix`;
        if (actualNames.has(canonical)) result.push(canonical);
      }
    }
    for (const name of actualNames.keys()) if (name.endsWith('.mmx')) result.push(name);
    return result;
  }

  private async selectManifest(cancelToken?: CancellationToken): Promise<SelectedManifest> {
    const candidates = [...new Set(this.baseUrls.map(ensureTrailingSlash).filter(Boolean))];
    if (!candidates.length) throw new Error('No campaign resource site is configured');
    let selected: SelectedManifest;
    try {
      const loadManifest = async (baseUrl: string): Promise<SelectedManifest> => ({
        baseUrl,
        manifest: validateCampaignReleaseManifest(await new ResourceLoader(baseUrl).loadJson('manifest.json', cancelToken)),
      });
      selected = this.environment.preferPrimary
        ? await this.selectPreferredManifest(candidates, loadManifest, cancelToken)
        : await Promise.any(candidates.map(loadManifest));
    } catch (error) {
      if (error instanceof OperationCanceledError) throw error;
      cancelToken?.throwIfCancelled();
      const cached = CampaignResourceManager.loadedManifests.get(this.environment.preserveOriginalTypeCatalog === true);
      if (!cached || cached.key !== this.manifestKey()) {
        throw new Error('No campaign resource site is available', { cause: error });
      }
      // The pack following an offline menu return still needs normal
      // size/CRC/SHA validation from browser storage before it can mount.
      selected = cached.selected;
    }
    if (compareVersions(clientVersion, selected.manifest.minClientVersion) < 0) {
      throw new Error(
        `Campaign resources require client ${selected.manifest.minClientVersion} or newer (current ${clientVersion})`,
      );
    }
    return selected;
  }

  private manifestKey(): string {
    return JSON.stringify([this.baseUrls, this.environment.preferPrimary]);
  }

  private async selectPreferredManifest(
    candidates: readonly string[],
    loadManifest: (baseUrl: string) => Promise<SelectedManifest>,
    cancelToken?: CancellationToken,
  ): Promise<SelectedManifest> {
    const errors: unknown[] = [];
    for (const baseUrl of candidates) {
      cancelToken?.throwIfCancelled();
      try {
        return await loadManifest(baseUrl);
      } catch (error) {
        if (error instanceof OperationCanceledError) throw error;
        errors.push(error);
      }
    }
    throw new AggregateError(errors);
  }

  private async readValidCache(cacheName: string, manifest: CampaignReleaseManifest): Promise<Uint8Array | undefined> {
    const cache = await this.getCacheDirectory();
    if (!cache || !(await cache.containsEntry(cacheName))) return undefined;
    // A failed storage read is not evidence that the cached bytes are corrupt.
    const bytes = new Uint8Array(await (await cache.getRawFile(cacheName)).arrayBuffer());
    try {
      await this.assertReleaseBytes(bytes, manifest);
      return bytes;
    } catch (error) {
      if (!(error instanceof CampaignResourceIntegrityError)) throw error;
      console.warn('Discarding invalid cached campaign resource pack', error);
      try { await cache.deleteFile(cacheName); }
      catch (cleanupError) {
        throw new AggregateError([error, cleanupError], 'Invalid campaign cache cleanup failed', { cause: error });
      }
      return undefined;
    }
  }

  private getCacheDirectory(): Promise<CampaignCacheDirectory | undefined> {
    if (!this.cacheDirectoryPromise) {
      const opening = Promise.resolve().then(() => this.environment.getCacheDir
        ? this.environment.getCacheDir()
        : this.environment.cacheDir);
      this.cacheDirectoryPromise = opening;
      void opening.catch(() => {
        if (this.cacheDirectoryPromise === opening) this.cacheDirectoryPromise = undefined;
      });
    }
    return this.cacheDirectoryPromise;
  }

  private async assertReleaseBytes(bytes: Uint8Array, manifest: CampaignReleaseManifest): Promise<void> {
    if (bytes.length !== manifest.resource.size) throw new CampaignResourceIntegrityError('size-mismatch', 'Campaign resource size mismatch');
    if (Crc32.calculateCrc(bytes) !== manifest.resource.crc32) throw new CampaignResourceIntegrityError('crc32-mismatch', 'Campaign resource CRC32 mismatch');
    const sha256 = await sha256Hex(bytes);
    if (sha256 !== manifest.resource.sha256.toLowerCase()) throw new CampaignResourceIntegrityError('sha256-mismatch', 'Campaign resource SHA-256 mismatch');
  }

  private getCacheName(manifest: CampaignReleaseManifest): string {
    return `${cachePrefix}${manifest.releaseId}_${manifest.resource.crc32.toString(16).padStart(8, '0')}.mix`;
  }

  private packDownloadUrls(selected: SelectedManifest): string[] {
    const bases = [...new Set(this.baseUrls.map(ensureTrailingSlash).filter(Boolean))];
    const primary = ensureTrailingSlash(selected.baseUrl);
    return [primary, ...bases.filter((baseUrl) => baseUrl !== primary)].map(
      (baseUrl) => baseUrl + selected.manifest.resource.path,
    );
  }

  private inspection(state: CampaignResourceInspection['state'], manifest: CampaignReleaseManifest): CampaignResourceInspection {
    return {
      state,
      releaseId: manifest.releaseId,
      totalBytes: manifest.resource.size,
      modOverride: this.overlayDescriptor ? `${this.environment.activeMod}:${this.overlayDescriptor.overlayId}` : undefined,
    };
  }

  private promoteArchive(name: string): void {
    const archive = this.environment.vfs.allArchives.get(name);
    if (!archive) return;
    const index = this.environment.vfs.archivesByPriority.indexOf(archive);
    if (index >= 0) this.environment.vfs.archivesByPriority.splice(index, 1);
    this.environment.vfs.archivesByPriority.unshift(archive);
  }

  private lowestPriorityArchive(fileName: string): Archive | undefined {
    for (let index = this.environment.vfs.archivesByPriority.length - 1; index >= 0; index--) {
      const archive = this.environment.vfs.archivesByPriority[index];
      if (archive.containsFile(fileName)) return archive;
    }
  }

  private revokeObjectUrls(): void {
    for (const url of this.objectUrls.values()) URL.revokeObjectURL(url);
    this.objectUrls.clear();
  }
}

function ensureTrailingSlash(value: string): string {
  const trimmed = value.trim();
  return trimmed && !trimmed.endsWith('/') ? `${trimmed}/` : trimmed;
}

/** An indexed archive must lease an INI before reading or checking its bytes. */
async function readArchiveIni(archive: Archive, fileName: string, expectedSha256?: string): Promise<IniFile> {
  const lease = archive.leaseFile ? await archive.leaseFile(fileName) : { file: archive.openFile(fileName), release: () => {} };
  try {
    if (expectedSha256 && await sha256Hex(lease.file.getBytes()) !== expectedSha256) {
      throw new Error(`Retail RA2 1.006 ${fileName} failed SHA-256 verification`);
    }
    return new IniFile(lease.file);
  } finally {
    lease.release();
  }
}

function inferMimeType(path: string): string {
  if (path.endsWith('.png')) return 'image/png';
  if (path.endsWith('.wav')) return 'audio/wav';
  if (path.endsWith('.mp3')) return 'audio/mpeg';
  if (path.endsWith('.json')) return 'application/json';
  return 'application/octet-stream';
}

/** Reads a classic TD/RA MIX index without materializing the archive body. */
async function mixMayContainAny(file: File, fileNames: readonly string[]): Promise<boolean> {
  if (file.size < 10) return true;
  const prefix = new DataView(await file.slice(0, 10).arrayBuffer());
  const flags = prefix.getUint32(0, true);
  const encryptedFlag = 0x20000;
  const knownRaFlags = 0x10000 | encryptedFlag;
  const hasRaHeader = (flags & ~knownRaFlags) === 0;
  // Encrypted RA headers need Blowfish and are uncommon for Mod expansion
  // archives. Let MixFile perform the full parse only for that case.
  if (hasRaHeader && (flags & encryptedFlag) !== 0) return true;

  // RA MIX files carry a four-byte flags prefix even when flags == 0; classic
  // TD MIX files start directly with the six-byte count/data-size header.
  const headerOffset = hasRaHeader ? 4 : 0;
  const fileCount = prefix.getUint16(headerOffset, true);
  const indexByteLength = fileCount * MixEntry.size;
  const indexOffset = headerOffset + 6;
  if (!Number.isSafeInteger(indexByteLength) || indexOffset + indexByteLength > file.size) return true;
  const index = new DataView(await file.slice(indexOffset, indexOffset + indexByteLength).arrayBuffer());
  const wanted = new Set(fileNames.map((name) => MixEntry.hashFilename(name)));
  for (let offset = 0; offset < index.byteLength; offset += MixEntry.size) {
    if (wanted.has(index.getUint32(offset, true))) return true;
  }
  return false;
}

async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes as BufferSource);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

function compareVersions(left: string, right: string): number {
  const leftParts = left.split(/[.-]/).map((part) => Number(part) || 0);
  const rightParts = right.split(/[.-]/).map((part) => Number(part) || 0);
  for (let index = 0; index < Math.max(leftParts.length, rightParts.length); index++) {
    const difference = (leftParts[index] ?? 0) - (rightParts[index] ?? 0);
    if (difference) return difference;
  }
  return 0;
}
