import * as __dep0 from 'file-system-access';
import * as __dep1 from 'file-system-access/lib/adapters/indexeddb';
import * as __dep2 from 'file-system-access/lib/adapters/cache';
import * as __dep3 from '../../data/DataStream';
import * as __dep4 from '../../data/MixFile';
import * as __dep5 from '../Engine';
import * as __dep6 from '../EngineType';
import * as __dep7 from '../ResourceLoader';
import * as __dep8 from '../../util/Logger';
import * as __dep9 from './GameResConfig';
import * as __dep10 from './importError/ChecksumError';
import * as __dep11 from './importError/FileNotFoundError';
import * as __dep12 from './importError/NoStorageError';
import * as __dep13 from '../../data/Crc32';
import * as __dep14 from '../../data/Palette';
import * as __dep15 from '../../data/ShpFile';
import * as __dep16 from '../../data/PcxFile';
import * as __dep17 from '../gfx/ImageUtils';
import * as __dep18 from '../../data/Bitmap';
import * as __dep19 from '../gfx/CanvasUtils';
import * as __dep20 from '../../gui/component/GameResBoxApi';
import * as __dep21 from './GameResSource';
import * as __dep22 from '../../data/vfs/RealFileSystem';
import * as __dep23 from '../resourceConfigs';
import * as __dep24 from './CdnResourceLoader';
import * as __dep25 from '../../LocalPrefs';
import * as __dep26 from './FileSystemUtil';
import * as __dep27 from '../../data/vfs/StorageQuotaError';
import * as __dep28 from '../../data/vfs/FileNotFoundError';
import * as __dep29 from '../../data/vfs/IOError';
import * as __dep30 from './GameResImporter';
import { CancellationTokenSource } from '@puzzl/core/lib/async/cancellation';
import {
  OVERLAY_FILE_NAMES,
  WERHDEXP_ARCHIVE_NAME,
  mountOverlayArchive,
  mountWerhdexpArchive,
  mountDiskBackedWerhdexpArchive,
  mountWerhdexpAudioBags,
  mountWerhdexpAudioBagsFromBlobs,
  prependCurrentGeneration,
  demoteCurrentGeneration,
  type OverlayFileBytes,
} from './CurrentGenResources';
import { OverlayResourceLoader } from './OverlayResourceLoader';
import { version as overlayVersion } from '../../version';
import { CdnResourceSourceSelector, type CdnResourceSource } from './CdnResourceSourceSelector';
import { ToyResourceShards } from './ToyResourceShards';
import { WebRtcP2pCdnClient } from './p2p/WebRtcP2pCdnClient';
import { attachResourceLoadContext, describeDownloadAttempts, getResourceLoadContext } from './ResourceLoadContext';
import { getRecoveredDownloadAttempts, type DownloadAttemptFailure } from '../../network/HttpRequest';
import { createDownloadGroup, type DownloadStateListener } from '../../network/downloadActivity';
import { classifyResourceRecovery, type ResourceRecoveryPhase, type ResourceRecoveryProblem } from './GameResRecovery';
import { consumeForcedGameResPrompt } from './forceGameResPrompt';
import { clearLocalGameResources } from './clearLocalGameResources';
import {
  DEFAULT_MIX_CHECKSUM_ALLOWLIST,
  allowlistToMap,
  isMixChecksumAllowlist,
  type MixChecksumAllowlist,
} from './mixChecksumAllowlist';
import { RouteHelper } from '../../RouteHelper';
import type { Config } from '../../Config';
import type { RealFileSystem } from '../../data/vfs/RealFileSystem';
import type { RealFileSystemDir } from '../../data/vfs/RealFileSystemDir';
import type { VirtualFileSystem } from '../../data/vfs/VirtualFileSystem';
import type { SplashScreen } from '../../gui/component/SplashScreen';
import { downloadInProgressText } from '../../gui/component/DownloadInProgress';
import type { BoxedVar } from '../../util/BoxedVar';
import type { Sentry } from '../../util/Sentry';
import type { EngineType } from '../EngineType';
import type { CdnResourceLoader } from './CdnResourceLoader';
import type { GameResConfig } from './GameResConfig';
import type { GameResImporter } from './GameResImporter';
import type { ResourceLoadContext } from './ResourceLoadContext';
import type { GameResProgressHandler } from './GameResContracts';
import { isMemoryCompressionEnabled } from '../../util/MemoryCompressionRuntime';
import { getNativeDiskResourceCache, NATIVE_DISK_RESOURCE_CACHE_DIRECTORY } from '../../data/vfs/NativeDiskResourceCache';
import { getAppArchiveIdentity, appArchiveContentValidation } from './AppArchiveIdentity';
import { attachStorageRuntimeDiagnostic, type StorageAdapter } from '../../data/vfs/StorageRuntimeDiagnostic';
import { observeGeometryIndexedDbFactory } from '../../data/vfs/GeometryIndexedDbObservation';
import { selectedCacheStorage as captureSelectedCacheStorage, type SelectedCacheStorage } from './SelectedCacheStorage';

/** True when the bytes have this SHA-256, or when this context cannot compute one (insecure origin). */
async function matchesSha256(bytes: Uint8Array, expectedHex: string): Promise<boolean> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) return true;
  const digest = new Uint8Array(await subtle.digest('SHA-256', bytes as Uint8Array<ArrayBuffer>));
  let hex = '';
  for (const byte of digest) hex += byte.toString(16).padStart(2, '0');
  return hex === expectedHex;
}

type GameResAppConfig = Pick<
  Config,
  'autoLoadGameRes' | 'gameResArchiveUrl' | 'gameresBaseUrls' | 'getCorsProxy' | 'p2pCdnEnabled' | 'p2pCdnIceServers' | 'p2pCdnTrackerUrl'
> &
  Partial<Pick<Config, 'gameresPrimaryBaseUrls' | 'gameresBackupBaseUrls' | 'gameresMirrorBaseUrls' | 'toyResourceShardIndex'>>;
type GameResSentry = Pick<Sentry, 'captureException' | 'setResourceContext'> & Partial<Pick<Sentry, 'addBreadcrumb'>>;
type GameResErrorHandler = (error: unknown, strings: StringLookup) => Promise<void>;
type GameResImportSource = Parameters<InstanceType<typeof GameResImporter>['import']>[0];
type GameResSplashScreen = InstanceType<typeof SplashScreen>;
type GameResInitResult = {
  kind: 'loaded';
  cdnResLoader: CdnResourceLoader | undefined;
  configToPersist: GameResConfig | undefined;
  selectedCacheStorage?: SelectedCacheStorage;
} | {
  kind: 'navigating';
};
type GameResStorageKind = 'fallback' | 'native';
type SiteArchive = { kind: 'disk'; file: File } | { kind: 'memory'; bytes: Uint8Array };
type SiteResources = { key: string; source: SiteArchive; overlayFiles: OverlayFileBytes[] };
type CdnEditionSource = { key: string; source: CdnResourceSource; toyShards?: ToyResourceShards };

const { YURI_CDN_BASE_MIXES } = __dep23;

type IterableDirectoryHandle = FileSystemDirectoryHandle & {
  keys(): AsyncIterableIterator<string>;
};

let __export_GameRes: typeof i;
let l: typeof __dep0;
let r: typeof __dep1;
let s: typeof __dep2;
let c: typeof __dep3;
let h: typeof __dep4;
let f: typeof __dep5;
let o: typeof __dep6;
let u: typeof __dep7;
let d: typeof __dep8;
let y: typeof __dep9;
let n: typeof __dep10;
let g: typeof __dep11;
let T: typeof __dep12;
let p: typeof __dep13;
let m: typeof __dep14;
let v: typeof __dep15;
let b: typeof __dep16;
let S: typeof __dep17;
let w: typeof __dep18;
let E: typeof __dep19;
let C: typeof __dep20;
let x: typeof __dep21;
let O: typeof __dep22;
let A: typeof __dep23;
let M: typeof __dep24;
let R: typeof __dep25;
let P: typeof __dep26;
let I: typeof __dep27;
let k: typeof __dep28;
let B: typeof __dep29;
let N: typeof __dep30;
(function (e) {
  l = e;
})(__dep0);
(function (e) {
  r = e;
})(__dep1);
(function (e) {
  s = e;
})(__dep2);
(function (e) {
  c = e;
})(__dep3);
(function (e) {
  h = e;
})(__dep4);
(function (e) {
  f = e;
})(__dep5);
(function (e) {
  o = e;
})(__dep6);
(function (e) {
  u = e;
})(__dep7);
(function (e) {
  d = e;
})(__dep8);
(function (e) {
  y = e;
})(__dep9);
(function (e) {
  n = e;
})(__dep10);
(function (e) {
  g = e;
})(__dep11);
(function (e) {
  T = e;
})(__dep12);
(function (e) {
  p = e;
})(__dep13);
(function (e) {
  m = e;
})(__dep14);
(function (e) {
  v = e;
})(__dep15);
(function (e) {
  b = e;
})(__dep16);
(function (e) {
  S = e;
})(__dep17);
(function (e) {
  w = e;
})(__dep18);
(function (e) {
  E = e;
})(__dep19);
(function (e) {
  C = e;
})(__dep20);
(function (e) {
  x = e;
})(__dep21);
(function (e) {
  O = e;
})(__dep22);
(function (e) {
  A = e;
})(__dep23);
(function (e) {
  M = e;
})(__dep24);
(function (e) {
  R = e;
})(__dep25);
(function (e) {
  P = e;
})(__dep26);
(function (e) {
  I = e;
})(__dep27);
(function (e) {
  k = e;
})(__dep28);
(function (e) {
  B = e;
})(__dep29);
(function (e) {
  N = e;
})(__dep30);
class i {
  // On a same-page transition the build and its site overlay are identical.
  // The compressed archive remains a disk-backed File.
  private static siteResources?: SiteResources;
  private static readonly cdnEditionSources = new Map<EngineType, CdnEditionSource>();

  declare appVersion: string;
  declare engineType: EngineType;
  declare modName: string | undefined;
  declare localPrefs: InstanceType<typeof R.LocalPrefs>;
  declare strings: StringLookup;
  declare rootEl: HTMLElement;
  declare splashScreen: GameResSplashScreen;
  declare viewport: BoxedVar<ScreenRect>;
  declare appConfig: GameResAppConfig;
  declare appResPath: string;
  declare sentry: GameResSentry | undefined;
  private readonly switchCancellation?: CancellationTokenSource;
  private readonly cssImageUrls = new Map<string, string>();
  private peer?: WebRtcP2pCdnClient;
  private loadedSiteResources?: SiteResources;

  constructor(
    e: string,
    t: EngineType,
    i: string | undefined,
    r: InstanceType<typeof R.LocalPrefs>,
    s: StringLookup,
    a: HTMLElement,
    n: GameResSplashScreen,
    o: BoxedVar<ScreenRect>,
    l: GameResAppConfig,
    c: string,
    h?: GameResSentry,
    private readonly editionSwitchSignal?: AbortSignal,
    private readonly browserStorageHandle?: FileSystemDirectoryHandle,
  ) {
    ((this.appVersion = e),
      (this.engineType = t),
      (this.modName = i),
      (this.localPrefs = r),
      (this.strings = s),
      (this.rootEl = a),
      (this.splashScreen = n),
      (this.viewport = o),
      (this.appConfig = l),
      (this.appResPath = c),
      (this.sentry = h));
    this.switchCancellation = editionSwitchSignal && new CancellationTokenSource();
  }

  async init(i: GameResConfig | undefined, _onLoadError: GameResErrorHandler, _onImportError: GameResErrorHandler): Promise<GameResInitResult> {
    const signal = this.editionSwitchSignal;
    const cancel = () => this.switchCancellation?.cancel();
    signal?.throwIfAborted();
    signal?.addEventListener('abort', cancel, { once: true });
    try {
      return await this.initResources(i);
    } finally {
      signal?.removeEventListener('abort', cancel);
    }
  }

  dispose(): void {
    this.switchCancellation?.cancel();
    this.peer?.dispose();
    this.peer = undefined;
    this.loadedSiteResources = undefined;
    for (const [variable, url] of this.cssImageUrls) {
      this.rootEl.style.removeProperty(variable);
      URL.revokeObjectURL(url);
    }
    this.cssImageUrls.clear();
  }

  private async initResources(i: GameResConfig | undefined): Promise<GameResInitResult> {
    let n = !1,
      o: string | undefined,
      l: GameResProgressHandler = (e, t, downloading) => {
        if (downloading !== undefined) this.splashScreen.setDownloadStatus(downloading ? downloadInProgressText(this.strings) : '');
        if ((e && this.splashScreen.setLoadingText(e), t)) {
          let e;
          ((e = 'string' == typeof t ? t : (o = URL.createObjectURL(t))), this.splashScreen.setBackgroundImage(e));
        }
      },
      e;
    let t = false;
    if (!this.editionSwitchSignal) {
      try {
        e = await this.getBrowserFsHandle('native');
      } catch (e) {
        if (!(e instanceof T.NoStorageError)) throw e;
      }
      try {
        t = !!e && (await this.migrateStorageToNative(e, l));
      } catch (e) {
        (console.warn('Storage migration to native failed', e),
          this.sentry?.captureException(
            new Error('Failed to migrate files to native file system', {
              cause: e,
            }),
          ));
      } finally {
        l(this.strings.get('GUI:LoadingEx'));
      }
    }
    let c;
    let unavailableCacheStorage: Exclude<SelectedCacheStorage, { state: 'available' }> = { state: 'unavailable' };
    let recoveryFailure: unknown;
    let hasRecoveryFailure = false;
    let storageKind: GameResStorageKind = t ? 'native' : 'fallback';
    try {
      const h = this.editionSwitchSignal ? this.browserStorageHandle : t ? e : await this.getBrowserFsHandle('fallback');
      h && (c = await f.Engine.initRfs(h));
    } catch (e) {
      if (!(e instanceof T.NoStorageError)) throw e;
      unavailableCacheStorage = { state: 'unavailable', failure: e };
      console.warn('No storage adapters available.');
    }
    let u: RealFileSystemDir | undefined;
    let recovery: ResourceRecoveryProblem | undefined;
    // 强制重新选源（例如对局里 CDN 资源失败后的入口），先清空已持久化的偏好。
    const forcePrompt = !this.editionSwitchSignal && consumeForcedGameResPrompt();
    if (forcePrompt) i = undefined;
    try {
      if (c) {
        u = await this.loadMod(c, await f.Engine.getModDir() as RealFileSystemDir);
        c.addDirectory((await f.Engine.getMapDir())!);
      }
      const hasMod = !!(this.modName || f.Engine.getActiveMod());
      // 完全体 = 当前引擎所需的基础 MIX 均已在 RFS 根目录（见 lookForGameFiles）。
      const hasFullPack = !!(c && await this.lookForGameFiles(c.getRootDirectory()!));

      // —— 资源源裁定（显式优先级，不依赖隐式兜底）——
      // 1) 本地已有完全体：一律 Local。覆盖「无偏好」与「残留 CDN」。
      //    Local/Archive 偏好保持不变（仍从本地 RFS 加载）。
      //    设置里没有资源源开关；若放任 CDN 偏好，玩家会卡在 CDN 且无法切换。
      // 2) 无完全体、但偏好是 CDN 且已加载 MOD：清空偏好，进入选源（MOD 禁止 CDN）。
      // 3) 强制弹窗且仍无完全体：保持清空，重新选源。
      if (hasFullPack && (!i || i.isCdn())) {
        i = this.createGameResConfig();
        i.source = x.GameResSource.Local;
        n = true;
      } else if (!hasFullPack && hasMod && i?.isCdn()) {
        i = undefined;
      }
      if (forcePrompt && !hasFullPack) i = undefined;
    } catch (error) {
      recovery = classifyResourceRecovery(error, 'storage');
      if (!recovery) throw error;
      recoveryFailure = error;
      hasRecoveryFailure = true;
    }
    // A menu switch is an explicit resource choice even if this site normally
    // shows the picker at cold startup before the player has a saved source.
    const useConfiguredCdn = this.editionSwitchSignal || this.appConfig.autoLoadGameRes;
    if (!forcePrompt && !i && !this.modName && useConfiguredCdn && this.appConfig.gameresBaseUrls.length) {
      i = this.createGameResConfig();
      i.source = x.GameResSource.Cdn;
      n = true;
    }
    if (!c && (!i || !i.isCdn())) recovery = { reason: 'storage', blocksImport: true };
    if (this.editionSwitchSignal) {
      this.editionSwitchSignal.throwIfAborted();
      if (!i || recovery) throw recoveryFailure ?? new T.NoStorageError('Game resources are unavailable for the selected edition');
    }
    let phase: ResourceRecoveryPhase = 'load';
    let lastAction = 'initial';
    let attempt = 0;
    const recoveries: Array<{ error: unknown; problem: ResourceRecoveryProblem; phase: ResourceRecoveryPhase }> = [];
    let recoveryReported = false;
    const reportOutcome = (outcome: 'recovered' | 'failed' | 'abandoned') => {
      if (recoveryReported || !recoveries.length) return;
      recoveryReported = true;
      this.reportResourceRecovery(recoveries, outcome, lastAction);
    };
    const reportAbandoned = () => reportOutcome('abandoned');
    if (typeof window !== 'undefined') window.addEventListener('pagehide', reportAbandoned, { once: true });
    let prompt: InstanceType<typeof C.GameResBoxApi> | undefined;
    let archiveUrl = this.appConfig.gameResArchiveUrl;
    let pendingImport: GameResImportSource | undefined;
    const cdnConfig = () => {
      const config = this.createGameResConfig();
      config.source = x.GameResSource.Cdn;
      return config;
    };
    try {
      for (;;) {
        try {
          if (!i || recovery) {
            this.splashScreen.setLoadingText('');
            this.splashScreen.setBackgroundImage('');
            if (o) { URL.revokeObjectURL(o); o = undefined; }
            const canUseCdn = !this.modName && this.appConfig.gameresBaseUrls.length > 0;
            prompt ??= new C.GameResBoxApi(this.viewport, this.strings, this.rootEl);
            const selection = await prompt.promptForGameRes(archiveUrl, {
              recovery,
              canUseCdn,
              canClearLocal: canUseCdn && !!recovery && !!c?.getRootDirectory() && (!recovery.blocksImport || recovery.reason === 'quota'),
              canRetry: !!i || !!recovery,
              canImport: !!c?.getRootDirectory() && !recovery?.blocksImport,
              modName: this.modName,
            });
            lastAction = typeof selection === 'string' ? selection : 'import';
            this.sentry?.addBreadcrumb?.({ category: 'resource-recovery', message: 'Resource recovery action', data: { action: lastAction, reason: recovery?.reason, attempt } });
            if (selection === 'leave-mod') {
              this.leaveActiveMod();
              return { kind: 'navigating' };
            }
            if (selection === 'retry') {
              if (recovery?.blocksImport) {
                phase = 'storage';
                let handle: FileSystemDirectoryHandle;
                try {
                  handle = await this.getBrowserFsHandle(storageKind);
                } catch (error) {
                  // Keep an existing store on its adapter so retry cannot switch
                  // away from the user's files. Probe another kind only if none opened.
                  if (c || !(error instanceof T.NoStorageError)) throw error;
                  const otherKind = storageKind === 'native' ? 'fallback' : 'native';
                  handle = await this.getBrowserFsHandle(otherKind);
                  storageKind = otherKind;
                }
                c = await f.Engine.initRfs(handle);
                u = await this.loadMod(c, await f.Engine.getModDir() as RealFileSystemDir);
                c.addDirectory((await f.Engine.getMapDir())!);
              }
              if (pendingImport) {
                phase = 'import';
                const root = c?.getRootDirectory();
                if (!root) throw new T.NoStorageError('No local resource directory available for import');
                await new N.GameResImporter(this.appConfig, this.strings, this.sentry).import(pendingImport, root, this.engineType, l);
                pendingImport = undefined;
              }
              if (i?.isCdn()) i = cdnConfig();
              if (!i) continue;
            } else if (selection === 'cdn' || selection === 'clear-cdn') {
              if (!canUseCdn || f.Engine.getActiveMod()) throw new Error('CDN recovery is unavailable while a MOD is active');
              if (selection === 'clear-cdn') {
                phase = 'cleanup';
                const root = c?.getRootDirectory();
                if (!root) throw new T.NoStorageError('No local resource directory to clear');
                const deleted = await clearLocalGameResources(root, f.Engine.getActiveMod());
                this.localPrefs.removeItem(R.StorageKey.GameRes);
                this.sentry?.addBreadcrumb?.({ category: 'resource-recovery', message: 'Imported base resources cleared', data: { deleted } });
              } else if (recovery?.blocksImport) {
                // CDN resources can run without writable browser storage.
                if (hasRecoveryFailure) unavailableCacheStorage = { state: 'blocked', failure: recoveryFailure };
                c = undefined;
                f.Engine.rfs = undefined;
              }
              pendingImport = undefined;
              i = cdnConfig();
              n = true;
            } else {
              phase = 'import';
              const root = c?.getRootDirectory();
              if (!root) throw new T.NoStorageError('No local resource directory available for import');
              i = this.createGameResConfig();
              i.source = selection instanceof URL || selection.kind === 'file' ? x.GameResSource.Archive : x.GameResSource.Local;
              if (selection instanceof URL) archiveUrl = selection.toString();
              n = true;
              pendingImport = selection as GameResImportSource;
              await new N.GameResImporter(this.appConfig, this.strings, this.sentry).import(pendingImport, root, this.engineType, l);
              pendingImport = undefined;
            }
          }
          recovery = undefined;
          phase = 'load';
          attempt++;
          this.splashScreen.setLoadingText(this.strings.get('GUI:LoadingEx'));
          // CDN splash art can live on another shard. loadResources resolves
          // its checksum and origin before showing it.
          const splash = i!.isCdn() ? undefined : await this.loadSplashScreenBackground(c?.getRootDirectory(), u, i!);
          if (typeof splash === 'string') this.splashScreen.setBackgroundImage(splash);
          else if (splash) { if (o) URL.revokeObjectURL(o); o = URL.createObjectURL(splash); this.splashScreen.setBackgroundImage(o); }
          const loader = await this.loadResources(c, i!, l, u);
          reportOutcome('recovered');
          return { kind: 'loaded', configToPersist: n ? i : undefined, cdnResLoader: loader,
            ...(typeof window !== 'undefined' && /^\/toy(?:\/|$)/i.test(window.location?.pathname ?? '')
              ? { selectedCacheStorage: captureSelectedCacheStorage(c?.getRootDirectory(), unavailableCacheStorage) } : {}),
          };
        } catch (error) {
          this.splashScreen.setDownloadStatus();
          if (this.editionSwitchSignal) {
            this.editionSwitchSignal.throwIfAborted();
            throw error;
          }
          recovery = classifyResourceRecovery(error, phase);
          if (!recovery) throw error;
          recoveryFailure = error;
          hasRecoveryFailure = true;
          console.warn('Game resources need recovery', { phase, reason: recovery.reason, fileName: recovery.fileName, error });
          // Bound diagnostics for repeated manual retries in a single startup.
          if (recoveries.length < 8) recoveries.push({ error, problem: recovery, phase });
          this.sentry?.addBreadcrumb?.({ category: 'resource-recovery', message: 'Waiting for resource recovery', level: 'warning', data: { phase, reason: recovery.reason, fileName: recovery.fileName, attempt } });
        }
      }
    } catch (error) {
      reportOutcome('failed');
      throw error;
    } finally {
      this.splashScreen.setDownloadStatus();
      if (typeof window !== 'undefined') window.removeEventListener('pagehide', reportAbandoned);
      if (o) URL.revokeObjectURL(o);
    }
  }
  reportResourceRecovery(
    recoveries: Array<{ error: unknown; problem: ResourceRecoveryProblem; phase: ResourceRecoveryPhase }>,
    outcome: 'recovered' | 'failed' | 'abandoned',
    action: string,
  ): void {
    if (!recoveries.length) return;
    const first = recoveries[0];
    this.sentry?.captureException(new Error('Game resource recovery (' + first.problem.reason + ')', { cause: first.error }), {
      level: outcome === 'failed' ? 'error' : 'warning',
      tags: { resourceRecovery: outcome, resourceRecoveryReason: first.problem.reason, resourceRecoveryAction: action },
      extra: { resourceContext: getResourceLoadContext(first.error), attempts: recoveries.map(entry => ({ reason: entry.problem.reason, phase: entry.phase, fileName: entry.problem.fileName })) },
    });
  }
  leaveActiveMod(): void {
    const url = new URL(location.href);
    url.searchParams.delete(RouteHelper.modQueryStringName);
    location.assign(url.href);
  }
  async loadMod(e: RealFileSystem, t: RealFileSystemDir): Promise<RealFileSystemDir | undefined> {
    let i = this.modName,
      r;
    return (
      i &&
        ((await t.containsEntry(i))
          ? (console.info(`Loading mod "${i}"...`),
            (r = await t.getDirectory(i)),
            e.addDirectory(r),
            f.Engine.setActiveMod(i))
          : (console.info(`Mod "${i}" not found. Ignoring.`), (i = this.modName = void 0))),
      r
    );
  }
  /** 当前引擎所需的基础 MIX 是否已齐全（完全体）。 */
  async lookForGameFiles(e: RealFileSystemDir): Promise<boolean> {
    let t = ['language.mix', 'multi.mix', 'ra2.mix'];
    this.engineType === o.EngineType.YurisRevenge && t.push('langmd.mix', 'multimd.mix', 'ra2md.mix');
    let i = await e.listEntries();
    return t.every((e) => i.includes(e));
  }
  async migrateStorageToNative(t: IterableDirectoryHandle, e: GameResProgressHandler): Promise<boolean> {
    var i = '_storage_migration_pending';
    if (this.localPrefs.getItem(i)) {
      for await (var r of t.keys()) {
        // This separate cache can still back indexed archives in another page.
        if (r === NATIVE_DISK_RESOURCE_CACHE_DIRECTORY) continue;
        await t.removeEntry(r, {
          recursive: !0,
        });
      }
      this.localPrefs.removeItem(i);
    } else {
      for await (const name of t.keys()) {
        if (name !== NATIVE_DISK_RESOURCE_CACHE_DIRECTORY) return !0;
      }
    }
    if (void 0 === this.localPrefs.getItem(R.StorageKey.LastGpuTier)) return !0;
    console.info('Migrating to new storage...');
    let s;
    try {
      s = await this.getBrowserFsHandle('fallback');
    } catch (e) {
      if (e instanceof T.NoStorageError) return (console.info('No existing storage found. Migration skipped.'), !1);
      throw e;
    }
    if (navigator.storage?.estimate) {
      var a = await navigator.storage.estimate();
      if (void 0 === a.usage || void 0 === a.quota) return !1;
      if (a.usage > (a.quota - 5242880) / 2)
        return (console.info('Migration to native storage skipped because of insufficient space.'), !1);
    }
    let n = await P.FileSystemUtil.listDir(s);
    (n.includes(f.Engine.rfsSettings.cacheDir) &&
      (await s.removeEntry(f.Engine.rfsSettings.cacheDir, {
        recursive: !0,
      })),
      this.localPrefs.setItem(i, '1'));
    try {
      await this.migrateDir(s, t, e);
    } catch (e) {
      for await (var o of t.keys()) {
        if (o === NATIVE_DISK_RESOURCE_CACHE_DIRECTORY) continue;
        await t.removeEntry(o, {
          recursive: !0,
        });
      }
      throw e;
    } finally {
      this.localPrefs.removeItem(i);
    }
    try {
      (indexedDB.deleteDatabase('fileSystem'),
        l.support.adapter.cache && (await globalThis.caches?.delete('sandboxed-fs')));
    } catch (e) {
      console.warn(e);
    }
    return (console.info('Migration done.'), !0);
  }
  async migrateDir(e: IterableDirectoryHandle, i: IterableDirectoryHandle, r: GameResProgressHandler): Promise<void> {
    var s;
    for (s of await P.FileSystemUtil.getDirContents(e))
      try {
        if ('directory' === s.kind) {
          var t = await i.getDirectoryHandle(s.name, {
            create: !0,
          });
          await this.migrateDir(s as IterableDirectoryHandle, t as IterableDirectoryHandle, r);
        } else {
          var a = s.name.replace(/\u200f/g, '');
          r(this.strings.get('TS:storage_migrating_file', i.name + '/' + s.name));
          let e = await i.getFileHandle(a, {
            create: !0,
          });
          var n = await e.createWritable();
          let t = await (s as FileSystemFileHandle).getFile();
          await t.stream().pipeTo(n);
        }
      } catch (e) {
        if ('QuotaExceededError' === (e as { name?: unknown }).name)
          throw new I.StorageQuotaError({
            cause: e,
          });
        throw new Error(`Failed migrating "${s.name}"`, {
          cause: e,
        });
      }
  }
  private createGameResConfig(): GameResConfig {
    const primary = this.appConfig.gameresPrimaryBaseUrls;
    const backup = this.appConfig.gameresBackupBaseUrls;
    if (primary !== undefined || backup !== undefined) {
      return new y.GameResConfig(primary ?? this.appConfig.gameresBaseUrls, backup, this.appConfig.gameresMirrorBaseUrls);
    }
    return new y.GameResConfig(this.appConfig.gameresBaseUrls);
  }
  async loadResources(t: RealFileSystem | undefined, i: GameResConfig, e: GameResProgressHandler, modDirectory?: RealFileSystemDir): Promise<CdnResourceLoader | undefined> {
    const token = this.switchCancellation?.token;
    token?.throwIfCancelled();
    f.Engine.resetGameResources();
    f.Engine.initGameResSource(i.source);
    let r;
    let cdnEditionSource: CdnEditionSource | undefined;
    let startupPeer: WebRtcP2pCdnClient | undefined;
    let loadStage = 'source-select';
    try {
      if (i.isCdn()) {
        const cdnBaseUrls = i.getCdnBaseUrls();
        const primaryUrls = typeof i.getPrimaryCdnBaseUrls === 'function' ? i.getPrimaryCdnBaseUrls() : cdnBaseUrls;
        const fallbackUrls = typeof i.getFallbackCdnBaseUrls === 'function' ? i.getFallbackCdnBaseUrls() : [];
        const mirrors = i.getCdnMirrorBaseUrls?.();
        const toyIndexPath = !i.cdnUrl ? this.appConfig.toyResourceShardIndex : undefined;
        const sourceKey = JSON.stringify([primaryUrls, fallbackUrls, mirrors, toyIndexPath]);
        let toyShards: ToyResourceShards | undefined;
        let selectedSource;
        try {
          if (toyIndexPath) {
            try {
              const shards = await ToyResourceShards.load(new URL(toyIndexPath, document.baseURI).href, token);
              selectedSource = shards.getCdnSource(primaryUrls, fallbackUrls, mirrors ?? {});
              toyShards = shards;
            } catch (error) {
              token?.throwIfCancelled();
              console.warn('[cdn] Toy resource index unavailable, checking CDN mirrors', error);
            }
          }
          selectedSource ??= await CdnResourceSourceSelector.select(primaryUrls, fallbackUrls, mirrors, token);
        } catch (error) {
          token?.throwIfCancelled();
          const previous = this.editionSwitchSignal && __export_GameRes.cdnEditionSources.get(this.engineType);
          if (previous && previous.key === sourceKey) {
            selectedSource = previous.source;
            toyShards = previous.toyShards;
          } else {
            const context: ResourceLoadContext = {
              candidates: cdnBaseUrls,
              family: 'cdn',
              fileName: 'manifest.json',
              path: 'manifest.json',
              sourceRole: 'resource-site',
              stage: 'source-select',
            };
            this.sentry?.setResourceContext(context);
            if (error instanceof Error) throw attachResourceLoadContext(error, context);
            throw error;
          }
        }
        token?.throwIfCancelled();
        cdnEditionSource = { key: sourceKey, source: selectedSource, toyShards };
        i.setCdnBaseUrl(selectedSource.baseUrl);
        i.setCdnResourceBaseUrls?.(selectedSource.resourceBaseUrls);
        i.setCdnResourceChecksums?.(selectedSource.manifest.checksums);
        const splashUrl =
          i.getCdnResourceUrl?.(f.Engine.rfsSettings.splashImgFileName) ??
          selectedSource.baseUrl + f.Engine.rfsSettings.splashImgFileName;
        e(void 0, splashUrl);
        var s = selectedSource.baseUrl;
        var a = selectedSource.manifest;
        const p2pCdnClient =
          this.appConfig.p2pCdnEnabled && this.appConfig.p2pCdnTrackerUrl
            ? new WebRtcP2pCdnClient({
                assetVersion:
                  typeof __RA2WEB_ASSET_VERSION__ === 'string' && __RA2WEB_ASSET_VERSION__ ? __RA2WEB_ASSET_VERSION__ : 'dev',
                iceServers: this.appConfig.p2pCdnIceServers,
                trackerUrl: this.appConfig.p2pCdnTrackerUrl,
              })
            : undefined;
        startupPeer = p2pCdnClient;
        p2pCdnClient && void p2pCdnClient.start();
        const loaderOptions: ConstructorParameters<typeof M.CdnResourceLoader>[5] = {
          fallbackBaseUrls: selectedSource.fallbackBaseUrls ?? cdnBaseUrls,
          toyShards,
          ...(selectedSource.resourceBaseUrls ? { resourceBaseUrls: selectedSource.resourceBaseUrls } : {}),
          ...(selectedSource.shardMirrorBaseUrls ? { shardMirrorBaseUrls: selectedSource.shardMirrorBaseUrls } : {}),
        };
        loadStage = 'browser-cache';
        ((t = t || new O.RealFileSystem()),
          (r = new M.CdnResourceLoader(s, a, await f.Engine.getCacheDir(), p2pCdnClient, this.sentry, loaderOptions)));
      } else {
        loadStage = 'local-integrity';
        if (!t) throw new T.NoStorageError('No available storage adapters');
        (console.info('Checking integrity of mix files...'),
          await this.checkMixesIntegrity(t.getRootDirectory()!),
          console.info('Mixes are valid.'));
      }
      token?.throwIfCancelled();
      const n = d.AppLogger.get('vfs');
      loadStage = 'local-overrides';
      n.info('Initializing virtual filesystem...');
      let o = await f.Engine.initVfs(t, n);
      const baseFileSystem = modDirectory ? t.withoutDirectory(modDirectory) : undefined;
      const engineType = f.Engine.getActiveEngine();
      const standaloneOptions = { exclude: ['keyboard.ini', 'theme.ini'].map(name => f.Engine.getFileNameVariant(name)) };
      if (modDirectory) await o.loadModFiles(engineType, modDirectory, standaloneOptions);
      await o.loadStandaloneFiles(standaloneOptions, baseFileSystem);
      await o.loadExtraMixFiles(engineType, baseFileSystem);
      token?.throwIfCancelled();
      loadStage = 'site-resources';
      await this.loadCustomMix(o, downloading => e(undefined, undefined, downloading));
      loadStage = i.isCdn() ? 'cdn-resources' : 'local-mixes';
      await this.loadMixes(i, r, o, e, baseFileSystem);
      token?.throwIfCancelled();
      loadStage = 'resource-initialize';
      if (f.Engine.getActiveMod()) demoteCurrentGeneration(o);
      await f.Engine.loadMapList();
      await this.initUiCssVariables(this.rootEl);
      token?.throwIfCancelled();
      this.peer = startupPeer;
      if (cdnEditionSource) __export_GameRes.cdnEditionSources.set(this.engineType, cdnEditionSource);
      if (this.loadedSiteResources) __export_GameRes.siteResources = this.loadedSiteResources;
      return r;
    } catch (error) {
      startupPeer?.dispose();
      f.Engine.resetGameResources();
      if (typeof error === 'object' && error !== null && !getResourceLoadContext(error)) {
        if (loadStage === 'site-resources') {
          attachResourceLoadContext(error, { family: 'werhd', sourceRole: 'main-site', stage: loadStage });
        } else if (loadStage.startsWith('local-')) {
          attachResourceLoadContext(error, {
            family: 'local', sourceRole: 'browser-storage', stage: loadStage,
            fileName: error instanceof g.FileNotFoundError || error instanceof n.ChecksumError ? error.file : undefined,
          });
        } else {
          attachResourceLoadContext(error, {
            family: loadStage === 'browser-cache' || !i.isCdn() ? 'local' : 'cdn',
            sourceRole: loadStage === 'browser-cache' || !i.isCdn() ? 'browser-storage' : 'resource-site',
            stage: loadStage,
          });
        }
      }
      throw error;
    }
  }
  private async loadMixChecksumAllowlist(): Promise<MixChecksumAllowlist> {
    try {
      const versionSuffix = this.appVersion ? '?v=' + encodeURIComponent(this.appVersion) : '';
      const payload = await new u.ResourceLoader('', { retry: true }).loadJson('mix-checksums.json' + versionSuffix, this.switchCancellation?.token);
      if (isMixChecksumAllowlist(payload)) return payload;
      console.warn('mix-checksums.json has unexpected shape; using built-in allowlist');
    } catch (error) {
      this.switchCancellation?.token.throwIfCancelled();
      console.warn('Failed to load mix-checksums.json; using built-in allowlist', error);
    }
    return DEFAULT_MIX_CHECKSUM_ALLOWLIST;
  }
  async checkMixesIntegrity(r: RealFileSystemDir): Promise<void> {
    const allowlist = await this.loadMixChecksumAllowlist();
    const e = allowlistToMap(allowlist, this.engineType === o.EngineType.YurisRevenge);
    for (var [s, a] of e.entries()) {
      this.switchCancellation?.token.throwIfCancelled();
      let e, t;
      try {
        ((e = await r.getRawFile(s, !0)), (t = await e.arrayBuffer()));
      } catch (e) {
        if (e instanceof k.FileNotFoundError) throw new g.FileNotFoundError(s);
        if (e instanceof DOMException)
          throw new B.IOError(`Failed to read file (${e.name})`, {
            cause: e,
          });
        throw e;
      }
      let i = p.Crc32.calculateCrc(new Uint8Array(t));
      if (!a.includes(i.toString(16).toUpperCase()))
        throw new n.ChecksumError(
          `Checksum mismatch for "${s}" (size: ${e.size}). ` + `Checksum "${i}" doesn't match known values`,
          s,
        );
    }
  }
  /**
   * A published build requests the archive by the SHA-256 of its bytes. The
   * address stays the same for as long as the archive does, so caches keep it
   * across client releases, and the received body is checked against it.
   */
  private async loadWerhdexpArchive(onDownloadStateChange?: DownloadStateListener): Promise<Uint8Array> {
    const expected =
      this.appVersion && typeof __RA2WEB_WERHDEXP_SHA256__ === 'string' ? __RA2WEB_WERHDEXP_SHA256__ : '';
    const versionSuffix = this.appVersion ? '?v=' + encodeURIComponent(this.appVersion) : '';
    const path = WERHDEXP_ARCHIVE_NAME + (expected ? '?v=' + expected : versionSuffix);
    const progress = { onDownloadStateChange };
    const token = this.switchCancellation?.token;
    const bytes = await new u.ResourceLoader(this.appResPath, { retry: true }).loadBinary(path, token, progress);
    if (!expected || (await matchesSha256(bytes, expected))) return bytes;
    const attempts: DownloadAttemptFailure[] = [];
    const appendAttempts = (items: readonly DownloadAttemptFailure[]) => {
      for (const item of items) attempts.push({ ...item, attempt: attempts.length + 1 });
    };
    const appendDigestFailure = (body: Uint8Array) => appendAttempts([{
      attempt: 0,
      kind: 'digest',
      message: `${WERHDEXP_ARCHIVE_NAME} content mismatch (received ${body.length} bytes)`,
      bytesRead: body.length,
    }]);
    appendAttempts(getRecoveredDownloadAttempts(bytes));
    appendDigestFailure(bytes);
    // Something between the site and this client answered a content address
    // with other bytes. Ask once more, past every HTTP cache, retaining both
    // batches of HTTP attempts if this integrity recovery also fails.
    let fresh: Uint8Array;
    try {
      fresh = await new u.ResourceLoader(this.appResPath, { retry: true, cache: 'reload' }).loadBinary(path, token, progress);
    } catch (error) {
      if (error instanceof u.DownloadError) {
        appendAttempts(error.attempts ?? [{
          attempt: 1, kind: error.kind ?? 'network', message: error.message,
          statusCode: error.statusCode, bytesRead: error.bytesRead ?? 0,
        }]);
        error.attempts = attempts;
      }
      throw error;
    }
    if (await matchesSha256(fresh, expected)) return fresh;
    appendAttempts(getRecoveredDownloadAttempts(fresh));
    appendDigestFailure(fresh);
    const error = new u.DownloadError(
      `${WERHDEXP_ARCHIVE_NAME} content mismatch (received ${fresh.length} bytes)`,
      undefined,
      undefined,
      'digest',
      fresh.length,
    );
    error.attempts = attempts;
    throw error;
  }
  async loadCustomMix(e: VirtualFileSystem, onDownloadStateChange?: DownloadStateListener): Promise<void> {
    const token = this.switchCancellation?.token;
    const compressed = isMemoryCompressionEnabled();
    const key = JSON.stringify([this.appVersion, this.appResPath, compressed]);
    const cached = this.editionSwitchSignal && __export_GameRes.siteResources;
    const { source, overlayFiles } = cached?.key === key
      ? cached
      : await this.downloadSiteResources(compressed, onDownloadStateChange);
    token?.throwIfCancelled();
    const hasActiveMod = !!f.Engine.getActiveMod();
    const nestedMixNames = source.kind === 'disk'
      ? await mountDiskBackedWerhdexpArchive(e, source.file, hasActiveMod ? 'isolated' : 'plain')
      : mountWerhdexpArchive(e, source.bytes, hasActiveMod ? 'isolated' : 'plain');
    mountOverlayArchive(e, overlayFiles);
    const extraAudioBagNames = compressed ? await mountWerhdexpAudioBagsFromBlobs(e) : mountWerhdexpAudioBags(e);
    prependCurrentGeneration(e, {
      nestedMixNames,
      extraAudioBagNames,
      scope: hasActiveMod ? 'fallback' : 'full',
    });
    this.loadedSiteResources = { key, source, overlayFiles };
  }

  private async downloadSiteResources(
    compressed: boolean,
    onDownloadStateChange?: DownloadStateListener,
  ): Promise<Omit<SiteResources, 'key'>> {
    const token = this.switchCancellation?.token;
    let watching = true;
    let downloading = false;
    const trackDownload = createDownloadGroup(active => {
      if (!watching) return;
      downloading = active;
      onDownloadStateChange?.(active);
    });
    const loadArchive = async (): Promise<SiteArchive> => {
      const reportDownload = trackDownload();
      try {
        if (compressed) {
          const cache = await getNativeDiskResourceCache();
          const assetVersion = this.appVersion ||
            (typeof __RA2WEB_ASSET_VERSION__ === 'string' ? __RA2WEB_ASSET_VERSION__ : undefined);
          if (!assetVersion) throw new Error('Disk-backed custom resources require an explicit asset version');
          const identity = getAppArchiveIdentity();
          const resourceLoader = new u.ResourceLoader(this.appResPath);
          const file = await resourceLoader.loadDiskFile(
            WERHDEXP_ARCHIVE_NAME + '?v=' + identity.sha256,
            cache,
            identity.cacheName,
            token, { onDownloadStateChange: reportDownload }, identity.crc32, appArchiveContentValidation(identity),
          );
          return { kind: 'disk', file };
        }
        return { kind: 'memory', bytes: await this.loadWerhdexpArchive(reportDownload) };
      } catch (error) {
        if (typeof error === 'object' && error !== null && !getResourceLoadContext(error)) attachResourceLoadContext(error, {
          family: 'werhd', sourceRole: 'main-site', stage: 'archive-download',
          baseUrl: this.appResPath, path: WERHDEXP_ARCHIVE_NAME, fileName: WERHDEXP_ARCHIVE_NAME,
          memoryCompression: compressed,
          ...describeDownloadAttempts(error),
        });
        throw error;
      }
    };
    const downloads = [
      loadArchive(),
      new OverlayResourceLoader(this.appResPath, overlayVersion).loadFiles(OVERLAY_FILE_NAMES, trackDownload(), token),
    ] as const;
    const [source, overlayFiles] = await Promise.all(downloads).catch(async error => {
      if (this.switchCancellation) {
        this.switchCancellation.cancel();
        await Promise.allSettled(downloads);
      }
      throw error;
    }).finally(() => {
      watching = false;
      if (downloading) onDownloadStateChange?.(false);
    });
    return { source, overlayFiles };
  }
  /**
   * YR base mixes that retail keeps beside language/ra2/multi. When the CDN
   * manifest lists them (Yuri min pack / full YR CDN), mount from CDN so a
   * standalone pack does not require a separate full-pack import.
   *
   * Game CDN for YurisRevenge = these md mixes (+ theater/ui from the same
   * manifest). Site `werhdexp.mix`/overlay stay the werhd-yuri engine
   * extension only — not a substitute for the RA2 full-pack.
   */
  static readonly YURI_CDN_BASE_MIXES = YURI_CDN_BASE_MIXES;

  async loadMixes(t: GameResConfig, i: CdnResourceLoader | undefined, r: VirtualFileSystem, s: GameResProgressHandler, baseFileSystem?: RealFileSystem): Promise<void> {
    if (t.isCdn()) {
      const splashUrl =
        t.getCdnResourceUrl?.(f.Engine.rfsSettings.splashImgFileName) ??
        t.getCdnBaseUrl() + f.Engine.rfsSettings.splashImgFileName;
      s(this.strings.get('TS:Downloading'), splashUrl);
      const resourceTypes = [A.ResourceType.Ini, A.ResourceType.Ui, A.ResourceType.Strings];
      const resources = await i!.loadResources(resourceTypes, this.switchCancellation?.token, (e) => {
        s(this.strings.get('TS:DownloadingPg', e));
      }, downloading => s(undefined, undefined, downloading));
      s(this.strings.get('GUI:LoadingEx'));
      for (const resourceType of resourceTypes) {
        const fileName = i!.getResourceFileName(resourceType);
        const archive = new h.MixFile(new c.DataStream(resources.pop(resourceType)!), fileName);
        r.addArchive(archive, fileName!);
      }
      if (this.engineType === o.EngineType.YurisRevenge) {
        await this.mountYuriCdnBaseMixes(i!, r, s);
      }
    } else {
      await r.loadImplicitMixFiles(f.Engine.getActiveEngine(), baseFileSystem);
      const cacheDir = this.editionSwitchSignal ? undefined : await f.Engine.getCacheDir();
      if (cacheDir)
        try {
          await M.CdnResourceLoader.clearCache(cacheDir);
        } catch (e) {
          if (!(e instanceof I.StorageQuotaError)) throw e;
        }
    }
  }

  /**
   * Download YR md base mixes from CDN (when listed) and run the same nested
   * loadImplicitMixFiles path used for local installs.
   */
  async mountYuriCdnBaseMixes(
    loader: CdnResourceLoader,
    vfs: VirtualFileSystem,
    progress: GameResProgressHandler,
  ): Promise<void> {
    const listed = YURI_CDN_BASE_MIXES.filter((name) => loader.hasResource(name));
    if (!listed.length) return;
    for (let index = 0; index < listed.length; index++) {
      const name = listed[index]!;
      // TS:DownloadingPg expects a numeric percent, not a filename.
      const percent = Math.round(((index + 1) / listed.length) * 100);
      progress(`${this.strings.get('TS:DownloadingPg', percent)} ${name}`);
      const resourceUrl = loader.getResourceUrl({ src: name, type: 'binary', id: name });
      const bytes = await loader.fetchResource(resourceUrl, this.switchCancellation?.token, {
        onDownloadStateChange: downloading => progress(undefined, undefined, downloading),
      });
      vfs.addArchive(new h.MixFile(new c.DataStream(bytes)), name);
    }
    await vfs.loadImplicitMixFiles(o.EngineType.YurisRevenge);
  }
  async initUiCssVariables(t: HTMLElement): Promise<void> {
    const images: Array<[string, string?]> = [
      ['pudlgbgn.shp', this.engineType === o.EngineType.YurisRevenge ? 'dialogn.pal' : 'dialog.pal'],
      ['mnbttn.shp', 'mainbttn.pal'],
      ['cue_i.pcx'],
      ['cce_i.pcx'],
      ['cce_il.pcx'],
      ['cce_ir.pcx'],
    ];
    const vfs = f.Engine.vfs!;
    const files = await this.convertImagesToPng(vfs, images);
    (files.set('menulogo.png', isMemoryCompressionEnabled()
      ? await vfs.getFileBlobWithRfs('menulogo.png')
      : vfs.openFile('menulogo.png').asFile('image/png')),
      files.set('icons24.pcx', await this.generateIconSprite(vfs)));
    const cssImages: Record<string, string> = {
        '--res-menu-logo': 'menulogo.png',
        '--res-icons-24': 'icons24.pcx',
        '--res-dlg-bgn': 'pudlgbgn.shp',
        '--res-mnbttn': 'mnbttn.shp',
        '--res-cue-i': 'cue_i.pcx',
        '--res-cce-i': 'cce_i.pcx',
        '--res-cce-il': 'cce_il.pcx',
        '--res-cce-ir': 'cce_ir.pcx',
      };
    this.switchCancellation?.token.throwIfCancelled();
    for (const [variable, name] of Object.entries(cssImages)) {
      const file = files.get(name);
      const previous = this.cssImageUrls.get(variable);
      if (previous) {
        URL.revokeObjectURL(previous);
        this.cssImageUrls.delete(variable);
        t.style.removeProperty(variable);
      }
      if (file) {
        const url = URL.createObjectURL(file);
        this.cssImageUrls.set(variable, url);
        t.style.setProperty(variable, `url("${url}")`);
      } else console.warn(`Image "${name}" not found in browser FS`);
    }
  }
  async loadSplashScreenBackground(t: RealFileSystemDir | undefined, i: RealFileSystemDir | undefined, e: GameResConfig): Promise<File | string | undefined> {
    const splashFileName: string = f.Engine.rfsSettings.splashImgFileName;
    if (e.isCdn()) return e.getCdnResourceUrl?.(splashFileName) ?? e.getCdnBaseUrl() + splashFileName;
    {
      let e;
      if (i)
        try {
          e = await i.getRawFile(splashFileName, !1, 'image/png');
        } catch (e) {
          e instanceof k.FileNotFoundError || console.warn('Failed to load splash image', e);
        }
      if (t && !e)
        try {
          e = await t.getRawFile(splashFileName, !1, 'image/png');
        } catch (e) {
          console.warn('Failed to load splash image', e);
        }
      return e;
    }
  }
  async getBrowserFsHandle(kind: GameResStorageKind): Promise<FileSystemDirectoryHandle> {
    const adapters: Array<{ name: string; module: unknown }> = [];
    if (kind !== 'fallback' && l.support.adapter.native) adapters.push({ name: 'native', module: undefined });
    if (kind !== 'native') {
      adapters.push({ name: 'indexeddb', module: observeGeometryIndexedDbFactory(r.default) });
      if (l.support.adapter.cache) adapters.push({ name: 'cache', module: s.default });
    }
    for (const adapter of adapters) {
      let terminalInitializationFailure = false;
      try {
        console.info(`Loading storage adapter "${adapter.name}"...`);
        const browserRoot = await l.getOriginPrivateDirectory(adapter.module as Parameters<typeof l.getOriginPrivateDirectory>[0]);
        const root = await browserRoot.getDirectoryHandle('ts-redalert2-yuri', { create: true });
        try {
          const file = await root.getFileHandle('browsercheck', { create: true });
          if (typeof file.createWritable !== 'function') throw new Error('createWritable not supported');
          if ((await file.getFile()).name !== file.name) P.FileSystemUtil.polyfillGetFile();
        } catch (error) {
          // An operational failure in an existing IDB store is terminal. Preserve
          // the original error and data; do not erase preferences or reload.
          terminalInitializationFailure = adapter.name === 'indexeddb' &&
            (error as { name?: unknown }).name === 'NotFoundError';
          if ((error as { name?: unknown }).name !== 'QuotaExceededError') throw error;
        } finally {
          try { await root.removeEntry('browsercheck'); } catch {}
        }
        console.info(`Storage adapter "${adapter.name}" loaded successfully.`);
        attachStorageRuntimeDiagnostic(root, { adapter: adapter.name as StorageAdapter });
        return root;
      } catch (error) {
        if (terminalInitializationFailure) throw error;
        console.warn("Couldn't load FS adapter " + adapter.name, [error]);
      }
    }
    throw new T.NoStorageError('No available FS adapters.');
  }
  async convertImagesToPng(i: VirtualFileSystem, e: Array<[string, string?]>): Promise<Map<string, Blob>> {
    const images = new Map<string, Blob>();
    for (const [fileName, paletteFileName] of e) {
      let image: Blob;
      if (fileName.endsWith('.shp')) {
        const shp = new v.ShpFile(i.openFile(fileName));
        if (!paletteFileName) throw new Error(`No palette specified for image "${fileName}"`);
        const palette = new m.Palette(i.openFile(paletteFileName));
        image = await S.ImageUtils.convertShpToPng(shp, palette);
      } else {
        if (!fileName.endsWith('.pcx')) {
          console.warn(`Unknown image type "${fileName}"`);
          continue;
        }
        {
          const pcx = new b.PcxFile(i.openFile(fileName));
          image = await pcx.toPngBlob();
        }
      }
      images.set(fileName, image);
    }
    return images;
  }
  async generateIconSprite(t: VirtualFileSystem): Promise<Blob> {
    let e = [
      'wouref.pcx',
      'wodref.pcx',
      'wouact.pcx',
      'wodact.pcx',
      'dnarrowr.pcx',
      'dnarrowp.pcx',
      'uparrowr.pcx',
      'uparrowp.pcx',
      'sbgript.pcx',
      'sbgripm.pcx',
      'sbgripb.pcx',
      'trakgrip.pcx',
    ];
    var i = e.map((e) => new b.PcxFile(t.openFile(e)));
    let r = new w.RgbaBitmap(24 * e.length, 24);
    for (let n = 0; n < i.length; n++) {
      var s = new w.RgbaBitmap(i[n].width, i[n].height, i[n].data);
      r.drawRgbaImage(s, 24 * n, 0);
    }
    var a = E.CanvasUtils.canvasFromRgbaImageData(r.data, r.width, r.height);
    return await E.CanvasUtils.canvasToBlob(a);
  }
}
__export_GameRes = i;
export { __export_GameRes as GameRes };
