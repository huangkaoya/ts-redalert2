import * as __dep0 from 'fontfaceobserver';
import { configureMemoryCompressionRuntime } from './util/MemoryCompressionRuntime';
import { configureToyStorageOperationDiagnostics } from './data/vfs/ToyStorageOperationDiagnostic';
import { campaignEntryUrl, readCampaignEntry, type CampaignEntry } from './game/campaign/CampaignEntry';
import type { CampaignEdition } from './game/campaign/CampaignMission';
import { isToyDiagnosticBuild, TOY_DIAGNOSTIC_BUILD } from './diagnostics/ToyDiagnosticBuild';
import type { SelectedCacheStorage } from './engine/gameRes/SelectedCacheStorage';
import { GeometryCacheCapabilityError } from './engine/gfx/geometry/CommittedVxlGeometryStore';
import { StorageCleanupError } from './data/vfs/StorageOperationError';
import { configureCompactPathfindingRuntime } from './util/CompactPathfindingRuntime';
import { getRuntimeDiagnostic } from './diagnostics/RuntimeDiagnostics';
import * as __dep1 from 'detect-gpu';
import * as __dep2 from '@puzzl/core/lib/async/cancellation';
import * as __dep3 from './engine/Engine';
import * as __dep4 from './engine/EngineType';
import * as __dep5 from './gui/component/SplashScreen';
import { downloadInProgressText } from './gui/component/DownloadInProgress';
import * as __dep6 from './network/WolConnection';
import * as __dep7 from './network/gameopt/Parser';
import * as __dep8 from './Config';
import * as __dep9 from './util/Routing';
import * as __dep10 from './tools/LobbyFormTester';
import * as __dep11 from './tools/VxlTester';
import * as __dep12 from './tools/ShpTester';
import * as __dep13 from './tools/BuildingTester';
import * as __dep14 from './data/IniFile';
import * as __dep15 from './util/time';
import * as __dep16 from './engine/ResourceLoader';
import * as __dep17 from './ConsoleVars';
import * as __dep18 from './util/Logger';
import * as __dep19 from './tools/DevToolsApi';
import * as __dep20 from './tools/VehicleTester';
import * as __dep21 from './tools/InfantryTester';
import * as __dep22 from './tools/AircraftTester';
import * as __dep23 from './tools/SoundTester';
import * as __dep24 from './LocalPrefs';
import * as __dep25 from './gui/FullScreen';
import * as __dep26 from './version';
import * as __dep27 from './data/Strings';
import * as __dep28 from './network/ServerRegions';
import * as __dep29 from './gui/screen/options/GeneralOptions';
import * as __dep30 from './engine/gameRes/GameResConfig';
import * as __dep31 from './gui/component/BasicErrorBoxApi';
import { getResourceLoadContext } from './engine/gameRes/ResourceLoadContext';
import { getStorageFailureMessageKey } from './engine/gameRes/GameResRecovery';
import * as __dep32 from './engine/gameRes/GameRes';
import * as __dep33 from './engine/gameRes/importError/FileNotFoundError';
import * as __dep34 from './engine/gameRes/importError/ArchiveDownloadError';
import * as __dep35 from './engine/gameRes/importError/InvalidArchiveError';
import * as __dep36 from './engine/gameRes/importError/ArchiveExtractionError';
import * as __dep37 from './engine/gameRes/importError/ChecksumError';
import * as __dep38 from './engine/gameRes/importError/NoStorageError';
import * as __dep39 from './data/MapFile';
import * as __dep40 from './gui/component/ImageContext';
import * as __dep41 from './util/BoxedVar';
import * as __dep42 from './gui/replay/ReplayStorageFileSystem';
import * as __dep43 from './gui/replay/ReplayStorageMigration';
import * as __dep44 from './data/vfs/StorageQuotaError';
import * as __dep45 from './Gui';
import * as __dep46 from './data/vfs/IOError';
import * as __dep47 from './network/WolService';
import * as __dep48 from './data/vfs/FileNotFoundError';
import * as __dep49 from './RouteHelper';
import { loadGameStringResources } from './engine/gameRes/GameStringResources';
import * as __dep51 from './util/Sentry';
import * as __dep52 from './engine/gameRes/importError/NoWebAssemblyError';
import * as __dep53 from './network/WolConfig';
import { isDesktopShell } from './util/userAgent';
import { getOnContentSafetyChange, isContentSafetyMode, setContentSafetyModeFromConsole } from './util/contentSafety';
import { blockUntilGenerationMatches } from './pwa/generationGuard';
import { archivedClientResPath, currentClientOwnsArchivedPath } from './pwa/oldClientScope';
import { consumeGenerationApplyFlag, notifyGenerationBooted, requestDeferredPrecache } from './pwa/registerServiceWorker';
import type { Config, SentryConfig, SiteConfigJson } from './Config';
import type { CdnResourceLoader } from './engine/gameRes/CdnResourceLoader';
import type { GameResConfig } from './engine/gameRes/GameResConfig';
import type { Strings, StringTable } from './data/Strings';
import type { BoxedVar } from './util/BoxedVar';
import type { Sentry } from './util/Sentry';
import type { RootReplayRouteOptions } from './gui/screen/ScreenParamsMap';
let __export_Application;
var h: typeof __dep0,
  i: typeof __dep1,
  s: typeof __dep2,
  u: typeof __dep3,
  d: typeof __dep4,
  g: typeof __dep5,
  p: typeof __dep6,
  m: typeof __dep7,
  r: typeof __dep8,
  a: typeof __dep9,
  n: typeof __dep10,
  o: typeof __dep11,
  l: typeof __dep12,
  c: typeof __dep13,
  f: typeof __dep14,
  y: typeof __dep15,
  T: typeof __dep16,
  v: typeof __dep17,
  b: typeof __dep18,
  S: typeof __dep19,
  w: typeof __dep20,
  E: typeof __dep21,
  C: typeof __dep22,
  x: typeof __dep23,
  O: typeof __dep24,
  A: typeof __dep25,
  M: typeof __dep26,
  R: typeof __dep27,
  P: typeof __dep28,
  I: typeof __dep29,
  k: typeof __dep30,
  B: typeof __dep31,
  N: typeof __dep32,
  j: typeof __dep33,
  L: typeof __dep34,
  D: typeof __dep35,
  F: typeof __dep36,
  _: typeof __dep37,
  U: typeof __dep38,
  H: typeof __dep39,
  G: typeof __dep40,
  V: typeof __dep41,
  W: typeof __dep42,
  z: typeof __dep43,
  K: typeof __dep44,
  q: typeof __dep45,
  $: typeof __dep46,
  Q: typeof __dep47,
  Y: typeof __dep48,
  Z: typeof __dep49,
  J: typeof __dep51,
  ee: typeof __dep52,
  te: typeof __dep53,
  ie;

type ApplicationErrorDetails = {
  cause?: unknown;
  message?: string;
  name?: string;
};

type ApplicationReplayRouteOptions = RootReplayRouteOptions;

type GpuBenchmarkLoader = NonNullable<
  NonNullable<Parameters<typeof __dep1.getGPUTier>[0]>['override']
>['loadBenchmarks'];
type GpuBenchmarkEntries = Awaited<ReturnType<NonNullable<GpuBenchmarkLoader>>>;

function getApplicationErrorDetails(error: unknown): ApplicationErrorDetails {
  if (!error || typeof error !== 'object') return {};
  const details = error as Record<string, unknown>;
  return {
    cause: details.cause,
    message: typeof details.message === 'string' ? details.message : undefined,
    name: typeof details.name === 'string' ? details.name : undefined,
  };
}
(function (e) {
  h = e;
})(__dep0);
(function (e) {
  i = e;
})(__dep1);
(function (e) {
  s = e;
})(__dep2);
(function (e) {
  u = e;
})(__dep3);
(function (e) {
  d = e;
})(__dep4);
(function (e) {
  g = e;
})(__dep5);
(function (e) {
  p = e;
})(__dep6);
(function (e) {
  m = e;
})(__dep7);
(function (e) {
  r = e;
})(__dep8);
(function (e) {
  a = e;
})(__dep9);
(function (e) {
  n = e;
})(__dep10);
(function (e) {
  o = e;
})(__dep11);
(function (e) {
  l = e;
})(__dep12);
(function (e) {
  c = e;
})(__dep13);
(function (e) {
  f = e;
})(__dep14);
(function (e) {
  y = e;
})(__dep15);
(function (e) {
  T = e;
})(__dep16);
(function (e) {
  v = e;
})(__dep17);
(function (e) {
  b = e;
})(__dep18);
(function (e) {
  S = e;
})(__dep19);
(function (e) {
  w = e;
})(__dep20);
(function (e) {
  E = e;
})(__dep21);
(function (e) {
  C = e;
})(__dep22);
(function (e) {
  x = e;
})(__dep23);
(function (e) {
  O = e;
})(__dep24);
(function (e) {
  A = e;
})(__dep25);
(function (e) {
  M = e;
})(__dep26);
(function (e) {
  R = e;
})(__dep27);
(function (e) {
  P = e;
})(__dep28);
(function (e) {
  I = e;
})(__dep29);
(function (e) {
  k = e;
})(__dep30);
(function (e) {
  B = e;
})(__dep31);
(function (e) {
  N = e;
})(__dep32);
(function (e) {
  j = e;
})(__dep33);
(function (e) {
  L = e;
})(__dep34);
(function (e) {
  D = e;
})(__dep35);
(function (e) {
  F = e;
})(__dep36);
(function (e) {
  _ = e;
})(__dep37);
(function (e) {
  U = e;
})(__dep38);
(function (e) {
  H = e;
})(__dep39);
(function (e) {
  G = e;
})(__dep40);
(function (e) {
  V = e;
})(__dep41);
(function (e) {
  W = e;
})(__dep42);
(function (e) {
  z = e;
})(__dep43);
(function (e) {
  K = e;
})(__dep44);
(function (e) {
  q = e;
})(__dep45);
(function (e) {
  $ = e;
})(__dep46);
(function (e) {
  Q = e;
})(__dep47);
(function (e) {
  Y = e;
})(__dep48);
(function (e) {
  Z = e;
})(__dep49);
(function (e) {
  J = e;
})(__dep51);
(function (e) {
  ee = e;
})(__dep52);
(function (e) {
  te = e;
})(__dep53);
((__export_Application = ie =
  class ie {
    static resPath: string;

    declare cdnResourceLoader: CdnResourceLoader | undefined;
    declare selectedCacheStorage: SelectedCacheStorage | undefined;
    declare config: Config;
    private originalCampaign = false;
    private campaignTransitionInProgress = false;
    private gameResources?: InstanceType<typeof __dep32.GameRes>;
    private routing?: InstanceType<typeof __dep9.Routing>;
    private readonly pageTranslations = new Map<string, StringTable>();
    private releaseGuiOptions?: () => void;
    declare fullScreen: InstanceType<typeof __dep25.FullScreen>;
    declare gameResConfig: GameResConfig | undefined;
    declare gpuTier: Awaited<ReturnType<typeof __dep1.getGPUTier>> | undefined;
    declare gui: InstanceType<typeof __dep45.Gui> | undefined;
    declare locale: string;
    declare localPrefs: InstanceType<typeof __dep24.LocalPrefs>;
    private startupGeneralOptions: InstanceType<typeof __dep29.GeneralOptions> | undefined;
    declare rootEl: HTMLElement;
    declare runtimeVars: InstanceType<typeof __dep17.ConsoleVars>;
    declare sentry: Sentry | undefined;
    declare splashScreen: InstanceType<typeof __dep5.SplashScreen> | undefined;
    declare strings: Strings;
    declare viewport: BoxedVar<{ height: number; width: number; x: number; y: number }>;

    constructor() {
      this.viewport = new V.BoxedVar({
        x: 0,
        y: 0,
        width: 0,
        height: 0,
      });
    }
    getVersion() {
      return M.version;
    }
    getAssetVersion() {
      return typeof __RA2WEB_ASSET_VERSION__ === 'string' && __RA2WEB_ASSET_VERSION__
        ? __RA2WEB_ASSET_VERSION__
        : this.getVersion();
    }
    getEngineVersion() {
      return u.Engine.getVersion();
    }
    getEngineModHash() {
      return u.Engine.getModHash();
    }
    async main() {
      if (!currentClientOwnsArchivedPath(this.getVersion(), window.location.pathname)) {
        return;
      }
      if (TOY_DIAGNOSTIC_BUILD && isToyDiagnosticBuild()) configureToyStorageOperationDiagnostics(true);
      let endStartupDownload: (() => void) | undefined;
      const onStartupDownloadStateChange = (downloading: boolean) => {
        if (downloading) endStartupDownload ??= window.__ra2webStartupLoadCheck?.beginDownload?.();
        else {
          endStartupDownload?.();
          endStartupDownload = undefined;
        }
      };
      window.__ra2webStartupLoadCheck?.setPhase('正在读取客户端配置...', undefined, 30);
      let campaignEntry: CampaignEntry | undefined;
      try {
        await this.loadConfig(onStartupDownloadStateChange);
        campaignEntry = readCampaignEntry(window.location);
        if (campaignEntry === 'ra2' && !this.config.ra2CampaignAvailable) {
          campaignEntry = 'single-player';
          this.updateCampaignUrl(window.location.href, campaignEntry);
        }
      } catch (e) {
        window.__ra2webStartupLoadCheck?.fail('无法加载客户端配置', e);
        return void console.error('Missing config.json. Please see README.md');
      }
      const defaultLocale = this.config.defaultLocale;
      let defaultTranslations: StringTable;
      window.__ra2webStartupLoadCheck?.setPhase('正在加载界面语言...', undefined, 55);
      try {
        defaultTranslations = await this.loadTranslations(defaultLocale, onStartupDownloadStateChange);
        this.pageTranslations.set(defaultLocale, defaultTranslations);
      } catch (e) {
        window.__ra2webStartupLoadCheck?.fail('无法加载界面语言', e);
        return void console.error(`Missing translation ${defaultLocale}.`, e);
      }
      const r = new R.Strings(defaultTranslations);
      window.__ra2webStartupLoadCheck?.setPhase('正在检查客户端组件...', undefined, 75);
      try {
        this.checkGlobalLibs();
      } catch (e) {
        window.__ra2webStartupLoadCheck?.fail('客户端组件加载失败', e);
        return (console.error(e), void alert(r.get('TS:DownloadFailed')));
      }
      this.localPrefs = new O.LocalPrefs(localStorage);
      var s = document.getElementById('ra2web-root');
      if (!s) throw new Error('Missing root element');
      ((this.rootEl = s),
        (this.runtimeVars = new v.ConsoleVars()),
        S.DevToolsApi.registerCommand('help', () => {
          (console.info('Available commands: '),
            [...S.DevToolsApi.listCommands()].forEach((e) => console.info('> ' + e)),
            console.info('Available variables: '),
            [...S.DevToolsApi.listVars()].forEach((e) => console.info('> ' + e)));
        }),
        S.DevToolsApi.registerVar('freecamera', this.runtimeVars.freeCamera),
        S.DevToolsApi.registerCommand('version', () => {
          (console.info('Client version: ' + this.getVersion()),
            console.info('Engine version: ' + this.getEngineVersion()),
            console.info('Mod hash: ' + u.Engine.getModHash()));
        }),
        this.runtimeVars.forceResolution.onChange.subscribe((e) => {
          var t, i;
          isDesktopShell()
            ? this.setPreferredViewportSize(void 0)
            : e?.match(/^\d+x\d+$/) &&
            (([t, i] = e.split('x').map(Number)),
            this.setPreferredViewportSize({
              width: t,
              height: i,
            }));
        }),
        S.DevToolsApi.registerVar('forcesize', this.runtimeVars.forceResolution),
        S.DevToolsApi.registerVar('debug_wireframes', this.runtimeVars.debugWireframes),
        S.DevToolsApi.registerVar('debug_paths', this.runtimeVars.debugPaths),
        S.DevToolsApi.registerVar('debug_text', this.runtimeVars.debugText),
        S.DevToolsApi.registerVar('debug_bot', this.runtimeVars.debugBotIndex),
        (this.runtimeVars.contentSafety.value = isContentSafetyMode()),
        this.runtimeVars.contentSafety.onChange.subscribe((enabled) => {
          setContentSafetyModeFromConsole(Boolean(enabled));
        }),
        getOnContentSafetyChange().subscribe((enabled) => {
          if (this.runtimeVars.contentSafety.value !== enabled) {
            this.runtimeVars.contentSafety.value = enabled;
          }
        }),
        S.DevToolsApi.registerVar('content_safety', this.runtimeVars.contentSafety),
        this.initLogging(),
        (this.fullScreen = new A.FullScreen(document)),
        this.fullScreen.init(),
        this.fullScreen.onChange.subscribe((e) => {
          (this.onFullScreenChange(e), this.updateViewportSize(e));
        }),
        window.addEventListener('resize', () => this.updateViewportSize(this.fullScreen.isFullScreen())),
        this.updateViewportSize(this.fullScreen.isFullScreen()));
      let a = new g.SplashScreen(this.viewport.value.width, this.viewport.value.height, this.config.feedbackUrl);
      ((this.splashScreen = a),
        a.render(this.rootEl),
        a.setVersionText(this.getAssetVersion()),
        a.setProgress(18),
        a.setLoadingText(r.get('GUI:LoadingEx')),
        a.setCopyrightText(r.get('TXT_COPYRIGHT') + '\n' + r.get('GUI:WWBrand')),
        a.setDisclaimerText(r.get('TS:Disclaimer')));
      window.__ra2webStartupLoadCheck?.ready();
      const startupDelay = y.sleep(this.config.devMode ? 0 : 5e3);
      void this.loadGpuBenchmarkData()
        .then((gpuTier) => (this.gpuTier = gpuTier))
        .catch((error) => this.sentry?.captureException(error));
      let startupOptions: InstanceType<typeof __dep29.GeneralOptions>;
      try {
        startupOptions = I.loadGeneralOptions(this.localPrefs, O.StorageKey.Options);
      } catch (error) {
        console.warn("Couldn't read options from local storage", [error]);
        startupOptions = new I.GeneralOptions();
      }
      this.startupGeneralOptions = startupOptions;
      configureMemoryCompressionRuntime(() => startupOptions.memoryCompression.value);
      configureCompactPathfindingRuntime(() => startupOptions.compactPathfinding.value);
      try {
        if (!(await blockUntilGenerationMatches())) {
          a.setLoadingText(r.get('TS:MustUpdateToPlayOnline'));
          return;
        }
        this.selectCampaignEdition(campaignEntry === 'ra2' ? 'ra2' : 'yuri');
        if (!(await this.loadEditionResources(a, r))) return;
        consumeGenerationApplyFlag();
        notifyGenerationBooted();
        requestDeferredPrecache();
      } catch (error) {
        console.error(error);
        a.setLoadingText('');
        a.setBackgroundImage('');
        await this.handleGameResLoadError(error, r, true);
        return;
      }
      a.setProgress(98);
      try {
        (await new h.default('Fira Sans Condensed').load(),
          await new h.default('Fira Sans Condensed', {
            weight: 'bold',
          }).load());
      } catch (e) {
        console.error('Failed to load font', e);
      }
      try {
        await this.migrateReplayStorage(this.localPrefs, a, this.strings);
      } catch (e) {
        (a.setLoadingText(''),
          e instanceof K.StorageQuotaError ||
            e instanceof $.IOError ||
            e instanceof Y.FileNotFoundError ||
            this.sentry?.captureException(
              new Error('Failed to migrate replays to new storage', {
                cause: e,
              }),
            ),
          console.error('Failed to migrate replays to new storage', e));
      }
      a.setProgress(100);
      await startupDelay;
      a.destroy();
      this.splashScreen = undefined;
      await this.initRouting(campaignEntry);
    }

    private selectCampaignEdition(edition: CampaignEdition): void {
      this.config.setCampaignEdition(edition);
      this.originalCampaign = edition === 'ra2';
      u.Engine.setActiveEngine(this.originalCampaign ? d.EngineType.RedAlert2 : d.EngineType.YurisRevenge);
      u.Engine.rfsSettings.cacheDir = this.originalCampaign ? 'cache-ra2-campaign' : 'cache';
    }

    private async loadEditionResources(
      splash: InstanceType<typeof __dep5.SplashScreen>,
      startupStrings: Strings,
      signal?: AbortSignal,
      storageHandle?: FileSystemDirectoryHandle,
    ): Promise<boolean> {
      getRuntimeDiagnostic()?.setPhase('初始化游戏资源');
      const modName = this.originalCampaign
        ? undefined
        : new URLSearchParams(location.search).get(Z.RouteHelper.modQueryStringName) || undefined;
      let resourceConfig = this.originalCampaign ? undefined : this.loadGameResConfig(this.localPrefs);
      const resources = this.gameResources = new N.GameRes(
        import.meta.env.DEV ? '' : this.getAssetVersion(),
        u.Engine.getActiveEngine(),
        modName,
        this.localPrefs,
        startupStrings,
        this.rootEl,
        splash,
        this.viewport,
        this.config,
        ie.resPath,
        this.sentry,
        signal,
        storageHandle,
      );
      const initialized = await resources.init(
        resourceConfig,
        (error, strings) => this.handleGameResLoadError(error, strings),
        (error, strings) => this.handleGameResImportError(error, strings),
      );
      if (initialized.kind === 'navigating') {
        if (signal) throw new Error('Campaign mode initialization attempted to navigate');
        return false;
      }
      signal?.throwIfAborted();
      this.selectedCacheStorage = initialized.selectedCacheStorage;
      this.cdnResourceLoader = initialized.cdnResLoader;
      if (initialized.configToPersist) {
        resourceConfig = initialized.configToPersist;
        if (!this.originalCampaign && !signal) {
          this.localPrefs.setItem(O.StorageKey.GameRes, resourceConfig.isCdn() ? String(resourceConfig.source) : resourceConfig.serialize());
        }
      }
      if (!resourceConfig) throw new Error('Game resource configuration was not initialized');
      this.gameResConfig = resourceConfig;
      splash.setProgress(85);

      getRuntimeDiagnostic()?.setPhase('读取游戏规则');
      const vfs = u.Engine.vfs!;
      G.ImageContext.cdnBaseUrl = resourceConfig.isCdn() ? resourceConfig.getCdnBaseUrl() : undefined;
      G.ImageContext.cdnResourceUrlResolver = resourceConfig.isCdn()
        ? (path: string) => resourceConfig.getCdnResourceUrl(path)
        : undefined;
      G.ImageContext.vfs = vfs;
      const gameStrings = loadGameStringResources(vfs, u.Engine.getFileNameVariant('ra2.csf'), u.Engine.getActiveMod());
      const defaultLocale = this.config.defaultLocale;
      let locale = gameStrings.locale ?? defaultLocale;
      let translations = this.pageTranslations.get(locale);
      if (!translations) {
        try {
          translations = await this.loadTranslations(locale, downloading => {
            splash.setDownloadStatus(downloading ? downloadInProgressText(startupStrings) : '');
          }, signal);
          this.pageTranslations.set(locale, translations);
        } catch (error) {
          signal?.throwIfAborted();
          console.warn(`Failed to load translation ${locale}. Falling back to ${defaultLocale}.`, error);
          locale = defaultLocale;
          translations = this.pageTranslations.get(defaultLocale)!;
        }
      }
      signal?.throwIfAborted();
      this.locale = locale;
      this.strings = gameStrings.createStrings(translations);
      u.Engine.loadRules();
      splash.setProgress(94);
      window.gtag?.('event', 'app_init', {
        res: resourceConfig.source,
        modName: u.Engine.getActiveMod() || '<none>',
      });
      this.sentry?.setTags({
        engineVersion: this.getEngineVersion(),
        mod: u.Engine.getActiveMod() || '<none>',
      });
      this.sentry?.setExtras({
        engineVersion: this.getEngineVersion(),
        mod: u.Engine.getActiveMod() || '<none>',
        modHash: this.getEngineModHash(),
        engineModHash: this.getEngineModHash(),
      });
      return true;
    }

    private updateCampaignUrl(href: string, entry: CampaignEntry): void {
      history.replaceState(history.state, '', campaignEntryUrl(href, entry));
    }

    private requestCampaignEntry(entry: CampaignEntry, campaignError?: unknown): void {
      if (this.campaignTransitionInProgress || !this.gui || this.originalCampaign === (entry === 'ra2')) return;
      this.campaignTransitionInProgress = true;
      void this.switchCampaignEntry(entry, campaignError)
        .catch(error => console.error('Campaign mode transition failed', error))
        .finally(() => { this.campaignTransitionInProgress = false; });
    }

    private async switchCampaignEntry(entry: CampaignEntry, campaignError?: unknown): Promise<void> {
      const previousUrl = location.href;
      const previousEntry = this.originalCampaign ? 'ra2' : 'single-player';
      const previousStrings = this.strings;
      const storage = u.Engine.rfs?.getRootDirectoryHandle();
      const cancellation = new AbortController();
      const { width, height } = this.viewport.value;
      const splash = this.splashScreen = new g.SplashScreen(width, height);
      splash.render(this.rootEl);
      splash.el.dataset.testid = 'campaign-mode-transition';
      Object.assign(splash.el.style, { position: 'absolute', inset: '0', zIndex: '20000' });
      splash.setVersionText(this.getAssetVersion());
      splash.setLoadingText(previousStrings.get('GUI:CampaignModeSwitching'));
      const actions = document.createElement('div');
      actions.className = 'campaign-resource-actions';
      const cancel = document.createElement('button');
      cancel.type = 'button';
      cancel.dataset.testid = 'campaign-mode-cancel';
      cancel.textContent = previousStrings.get('GUI:CampaignResourceCancel');
      cancel.addEventListener('click', () => {
        cancel.disabled = true;
        cancellation.abort();
        splash.setDownloadStatus();
        splash.setLoadingText(previousStrings.get('GUI:CampaignModeReturning'));
      });
      actions.append(cancel);
      splash.el.append(actions);

      const mount = async (destination: CampaignEntry, signal: AbortSignal) => {
        signal.throwIfAborted();
        this.updateCampaignUrl(previousUrl, destination);
        this.selectCampaignEdition(destination === 'ra2' ? 'ra2' : 'yuri');
        await this.loadEditionResources(splash, previousStrings, signal, storage);
        await this.initRouting(destination, true);
        signal.throwIfAborted();
      };
      let transitionError = campaignError;
      let restoreError: unknown;
      try {
        await this.releaseEdition();
        await mount(entry, cancellation.signal);
      } catch (error) {
        if (!cancellation.signal.aborted) transitionError = error;
        cancel.disabled = true;
        splash.setDownloadStatus();
        splash.setLoadingText(previousStrings.get('GUI:CampaignModeReturning'));
        try {
          await this.releaseEdition();
          await mount(previousEntry, new AbortController().signal);
        } catch (rollbackError) {
          restoreError = new AggregateError([error, rollbackError], 'Could not restore the previous campaign mode');
          await this.releaseEdition().catch(cleanup => console.error('Campaign mode cleanup failed', cleanup));
        }
      } finally {
        splash.destroy();
        this.splashScreen = undefined;
      }

      if (restoreError) {
        console.error(restoreError);
        await this.handleGameResLoadError(restoreError, previousStrings, true);
      } else if (transitionError) {
        this.sentry?.captureException(transitionError, J.getResourceLoadCaptureContext(transitionError));
        void new B.BasicErrorBoxApi(this.viewport, this.strings, this.rootEl).showError(
          transitionError,
          this.strings.get('GUI:CampaignModeRestored'),
        );
      }
    }

    private async releaseEdition(): Promise<void> {
      const routing = this.routing;
      this.routing = undefined;
      try {
        await routing?.destroy();
      } finally {
        try {
          await this.destroyGui();
        } finally {
          const resources = this.gameResources;
          this.gameResources = undefined;
          this.gameResConfig = undefined;
          this.cdnResourceLoader = undefined;
          this.selectedCacheStorage = undefined;
          try {
            resources?.dispose();
          } finally {
            G.ImageContext.reset();
            u.Engine.releaseEdition();
          }
        }
      }
    }

    async loadTranslations(
      locale: string,
      onDownloadStateChange?: (downloading: boolean) => void,
      signal?: AbortSignal,
    ): Promise<StringTable> {
      signal?.throwIfAborted();
      const cancellation = signal && new s.CancellationTokenSource();
      const cancel = () => cancellation?.cancel();
      signal?.addEventListener('abort', cancel, { once: true });
      try {
        return (await new T.ResourceLoader(ie.resPath, { retry: true }).loadJson(
          `locale/${locale}.json?v=` + encodeURIComponent(this.getAssetVersion()),
          cancellation?.token,
          { onDownloadStateChange },
        )) as StringTable;
      } finally {
        signal?.removeEventListener('abort', cancel);
      }
    }
    checkGlobalLibs() {
      var t, i;
      for ([t, i] of new Map([
        ['THREE', () => window.THREE],
        ['Octree', () => window.Octree],
        ['SimplexNoise', () => window.SimplexNoise],
        ['LightningStrike', () => window.THREE.LightningStrike],
        ['TrailRenderer', () => window.THREE.TrailRenderer],
        ['SPE', () => window.SPE],
        ['GrowingPacker', () => window.GrowingPacker],
        ['lzo1x', () => window.lzo1x],
      ])) {
        let e = !1;
        try {
          void 0 !== i() && (e = !0);
        } catch (e) {}
        if (!e) throw new Error(`Library "${t}" was not found on window scope`);
      }
    }
    async loadConfig(onDownloadStateChange?: (downloading: boolean) => void) {
      const payload = await new T.ResourceLoader('', { retry: true }).loadJson(
        'config.json?v=' + encodeURIComponent(this.getAssetVersion()),
        undefined,
        { onDownloadStateChange },
      );
      ((this.config = new r.Config()), this.config.load(payload as SiteConfigJson));
    }
    initLogging() {
      (b.AppLogger.useDefaults(),
        this.config.debugLogging && (this.runtimeVars.debugLogging.value = this.config.debugLogging),
        S.DevToolsApi.registerVar('debug_logging', this.runtimeVars.debugLogging));
      const setLoggingLevel = (value: boolean | string) => {
        if ('string' != typeof value) b.AppLogger.setLevel(value ? b.AppLogger.DEBUG : b.AppLogger.INFO);
        else for (const loggerName of value.split(',')) b.AppLogger.get(loggerName).setLevel(b.AppLogger.DEBUG);
      };
      (setLoggingLevel(!1),
        this.runtimeVars.debugLogging.value && setLoggingLevel(this.runtimeVars.debugLogging.value),
        this.runtimeVars.debugLogging.onChange.subscribe((value) => setLoggingLevel(value)),
        this.config.debugGameState && (this.runtimeVars.debugGameState.value = this.config.debugGameState),
        S.DevToolsApi.registerVar('debug_game_state', this.runtimeVars.debugGameState));
      const sentryConfig: SentryConfig | undefined = this.config.sentry;
      if (sentryConfig)
        try {
          ((this.sentry = new J.Sentry()),
            this.sentry.init(sentryConfig, this.getVersion()),
            this.sentry.setTags({
              clientVersion: this.getVersion(),
            }),
            this.sentry.setExtras({
              clientVersion: this.getVersion(),
            }));
        } catch (e) {
          console.error(e);
        }
    }
    loadGameResConfig(e: InstanceType<typeof __dep24.LocalPrefs>): GameResConfig | undefined {
      var t = e.getItem(O.StorageKey.GameRes);
      if (t) {
        let e = new k.GameResConfig(
          this.config.gameresPrimaryBaseUrls,
          this.config.gameresBackupBaseUrls,
          this.config.gameresMirrorBaseUrls,
        );
        return (e.unserialize(t), e.isCdn() && !e.getCdnBaseUrl() ? void 0 : e);
      }
    }
    async handleGameResLoadError(e: unknown, t: StringLookup, i = !1): Promise<void> {
      getRuntimeDiagnostic()?.fail('resource', '游戏资源加载失败', e);
      let r = new B.BasicErrorBoxApi(this.viewport, t, this.rootEl),
        s = t.get('ts:import_load_files_failed');
      const reloadActions = [{ label: t.get('ts:res_reload_page'), onClick: () => location.reload() }];
      if (this.originalCampaign) reloadActions.push({ label: t.get('GUI:Back'), onClick: () => {
        location.assign(campaignEntryUrl(location.href, 'single-player'));
      } });
      const resourceContext = getResourceLoadContext(e);
      const storageMessageKey = getStorageFailureMessageKey(e);
      if (storageMessageKey) {
        this.sentry?.captureException(new Error('Game resource storage operation failed', { cause: e }), J.getResourceLoadCaptureContext(e));
        await r.showError(e, s + '\n\n' + t.get(storageMessageKey), true, reloadActions);
        return;
      }
      if (resourceContext?.sourceRole === 'main-site') {
        this.sentry?.captureException(new Error('Site game resource load failed', { cause: e }), J.getResourceLoadCaptureContext(e));
        await r.showError(e, t.get('ts:res_site_failed', resourceContext.path ?? resourceContext.fileName ?? ''), true, reloadActions);
        return;
      }
      const errorDetails = getApplicationErrorDetails(e);
      (e instanceof _.ChecksumError
        ? (s += '\n\n' + t.get('ts:import_checksum_mismatch', e.file))
        : e instanceof j.FileNotFoundError
          ? (s += '\n\n' + t.get('ts:import_file_not_found', e.file))
          : e instanceof T.DownloadError || errorDetails.message?.match(/XHR error|Failed to fetch/i)
            ? (s += '\n\n' + t.get('ts:downloadfailed'))
            : e instanceof U.NoStorageError
              ? (s += '\n\n' + t.get('ts:import_no_storage'))
              : errorDetails.message?.match(/out of memory|allocation/i)
                ? (s += '\n\n' + t.get('ts:gameinitoom'))
                : 'QuotaExceededError' === errorDetails.name || e instanceof K.StorageQuotaError
                  ? (s += '\n\n' + t.get('ts:storage_quota_exceeded'))
                  : e instanceof $.IOError
                    ? ((s += '\n\n' + t.get('ts:storage_io_error')), (i = !0))
                    : e instanceof Y.FileNotFoundError ||
                      this.sentry?.captureException(
                        new Error(`Game res load failed (${errorDetails.message ?? errorDetails.name})`, {
                          cause: e,
                        }),
                        J.getResourceLoadCaptureContext(e),
                      ),
        await r.showError(e, s, i, i ? reloadActions : []));
    }
    async handleGameResImportError(e: unknown, t: StringLookup): Promise<void> {
      let i = new B.BasicErrorBoxApi(this.viewport, t, this.rootEl),
        r = t.get('ts:import_failed');
      const errorDetails = getApplicationErrorDetails(e);
      const causeDetails = getApplicationErrorDetails(errorDetails.cause);
      (e instanceof j.FileNotFoundError
        ? (r += '\n\n' + t.get('ts:import_file_not_found', e.file))
        : e instanceof D.InvalidArchiveError
          ? (r += '\n\n' + t.get('ts:import_invalid_archive'))
          : e instanceof F.ArchiveExtractionError
            ? causeDetails.message?.match(/out of memory|allocation/i)
              ? (r += '\n\n' + t.get('ts:import_out_of_memory'))
              : ((r += '\n\n' + t.get('ts:import_archive_extract_failed')),
                this.sentry?.captureException(
                  new Error(`Game res import failed (${errorDetails.message ?? errorDetails.name})`, {
                    cause: e,
                  }),
                ))
            : e instanceof ee.NoWebAssemblyError
              ? (r += '\n\n' + t.get('ts:import_no_web_assembly'))
              : e instanceof _.ChecksumError
                ? (r += '\n\n' + t.get('ts:import_checksum_mismatch', e.file))
                : e instanceof T.DownloadError ||
                    errorDetails.message?.match(
                      /XHR error|Failed to fetch|CompileError: WebAssembly|NetworkError|Load failed/i,
                    )
                  ? (r += '\n\n' + t.get('ts:downloadfailed'))
                  : e instanceof L.ArchiveDownloadError
                    ? (r = t.get('ts:import_archive_download_failed', e.url))
                    : e instanceof U.NoStorageError
                      ? (r += '\n\n' + t.get('ts:import_no_storage'))
                      : errorDetails.message?.match(/out of memory|allocation/i) ||
                          errorDetails.name?.match(/NS_ERROR_FAILURE|NS_ERROR_OUT_OF_MEMORY/)
                        ? (r += '\n\n' + t.get('ts:import_out_of_memory'))
                      : 'QuotaExceededError' === errorDetails.name || e instanceof K.StorageQuotaError
                          ? (r += '\n\n' + t.get('ts:storage_quota_exceeded'))
                          : e instanceof $.IOError ||
                            e instanceof Y.FileNotFoundError ||
                            'AbortError' === errorDetails.name ||
                            this.sentry?.captureException(
                              new Error('Game res import failed ' + (errorDetails.message ?? errorDetails.name), {
                                cause: e,
                              }),
                            ),
        await i.showError(e, r));
    }
    async loadGpuBenchmarkData() {
      let didBenchmarkLoadFail = !1;
      const gpuTier = await i.getGPUTier({
        override: {
          loadBenchmarks: async (file) => {
            const cancellationSource = new s.CancellationTokenSource();
            const timeout = setTimeout(() => cancellationSource.cancel(), 5e3);
            try {
              const benchmarkEntries = (await new T.ResourceLoader(this.config.gpuBenchmarksBaseUrl).loadJson(
                file,
                cancellationSource.token,
              )) as GpuBenchmarkEntries;
              return (benchmarkEntries.shift(), benchmarkEntries);
            } catch (error) {
              didBenchmarkLoadFail = !0;
              throw error;
            } finally {
              clearTimeout(timeout);
            }
          },
        },
      });
      return didBenchmarkLoadFail ? void 0 : gpuTier;
    }
    async migrateReplayStorage(
      e: InstanceType<typeof __dep24.LocalPrefs>,
      t: InstanceType<typeof __dep5.SplashScreen>,
      i: Strings,
    ): Promise<void> {
      var r,
        s = await u.Engine.getReplayDir();
      s &&
        ((r = new W.ReplayStorageFileSystem(s, this.sentry)),
        await new z.ReplayStorageMigration(t, i, s, e, r).migrate());
    }
    async initRouting(entry?: CampaignEntry, strict = false): Promise<void> {
      if (this.originalCampaign) {
        this.gui = await this.initGui(new P.ServerRegions(), this.strings, undefined, entry, strict);
        return;
      }
      const routing = this.routing = new a.Routing();
      const guiRoute = { destroy: () => this.destroyGui() };
      let initialEntry = entry;
      let strictInitialRoute = strict;
      let activeRoute: { destroy(): void | Promise<void> } | undefined;
      routing.addRoute('*', async () => {
        const previousRoute = activeRoute;
        activeRoute = undefined;
        await previousRoute?.destroy();
      });
      routing.addRoute('/', async () => {
        const serverRegions = new P.ServerRegions();
        const campaignEntry = initialEntry;
        const strictRoute = strictInitialRoute;
        initialEntry = undefined;
        strictInitialRoute = false;
        this.gui = await this.initGui(serverRegions, this.strings, undefined, campaignEntry, strictRoute);
        activeRoute = guiRoute;
      });
      routing.addRoute('/game', async (routeParams) => {
        const serverRegions = new P.ServerRegions();
        if (((this.gui = await this.initGui(serverRegions, this.strings)), this.gui)) {
          const rootController = this.gui.getRootController();
          if (((activeRoute = guiRoute), await y.sleep(1e3), 1 < routeParams.length)) throw new Error('Unsupported number of URL parameters');
          const wolConnection = p.WolConnection.factory(b.AppLogger.get('net'), ({ service, kind, url }) => {
            this.sentry?.setTransport(service, kind, url);
          });
          const wolConfig = te.WolConfig.factory(te.ClientType.Cdral2);
          const wolService = new Q.WolService(wolConfig, wolConnection, this.getVersion(), this.locale);
          serverRegions.load(await wolService.loadServerList(this.config.serversUrl));
          const preferredRegionId = this.localPrefs.getItem(O.StorageKey.PreferredServerRegion);
          const selectedRegion = preferredRegionId && serverRegions.isAvailable(preferredRegionId) ? serverRegions.get(preferredRegionId) : serverRegions.getFirstAvailable();
          serverRegions.setSelectedRegion(selectedRegion.id);
          const {
            gameId,
            gameTimestamp,
            gservUrl,
            gservTransports,
            playerName,
            gameOpts,
            tournament = !1,
          } = Z.RouteHelper.extractGameParams(routeParams[0]);
          (this.sentry?.setUserName(playerName),
            this.sentry?.setRoute({
              kind: 'game',
              path: window.location.hash || '#/game',
              gameId,
              gameTimestamp,
              playerName,
              create: !!gameOpts,
              tournament,
            }));
          const gameServer = gservTransports ? { gservUrl, gservTransports } : gservUrl;
          gameOpts
            ? rootController.createGame(gameId, gameTimestamp, gameServer, playerName, new m.Parser().parseOptions(gameOpts), !1, tournament)
            : rootController.joinGame(gameId, gameTimestamp, gameServer, playerName, tournament);
        }
      });
      routing.addRoute('/replay', async (routeParams) => {
        activeRoute = guiRoute;
        const [replayParam] = routeParams;
        let replayOptions: ApplicationReplayRouteOptions | undefined;
        if (void 0 !== replayParam) {
          const decodedReplayParam = decodeURIComponent(replayParam);
          replayOptions = decodedReplayParam.match(/^https?:\/\//i) ? { replayUrl: decodedReplayParam } : { replayId: replayParam };
        }
        (this.sentry?.setUserName(void 0),
          this.sentry?.setRoute({
            kind: 'replay',
            path: window.location.hash || '#/replay',
            replayId: replayOptions?.replayId,
            replayUrl: replayOptions?.replayUrl,
          }));
        const serverRegions = new P.ServerRegions();
        this.gui = await this.initGui(serverRegions, this.strings, replayOptions);
      });
      routing.addRoute('/lobbytest', async () => {
          if (!u.Engine.vfs) throw new Error('Original game files must be provided.');
          (n.LobbyFormTester.main(this.rootEl, this.strings), (activeRoute = n.LobbyFormTester));
      });
      routing.addRoute('/vxltest', async () => {
          if (!u.Engine.vfs) throw new Error('Original game files must be provided.');
          (o.VxlTester.main(u.Engine.vfs, this.runtimeVars, this.cdnResourceLoader), (activeRoute = o.VxlTester));
      });
      routing.addRoute('/shptest', async () => {
          if (!u.Engine.vfs) throw new Error('Original game files must be provided.');
          const mapFile = new H.MapFile(u.Engine.vfs.openFile('mp03t4.map'));
          (l.ShpTester.main(u.Engine.vfs, mapFile, this.rootEl, this.strings), (activeRoute = l.ShpTester));
      });
      routing.addRoute('/buildtest', async () => {
          if (!u.Engine.vfs) throw new Error('Original game files must be provided.');
          (c.BuildingTester.main(this.runtimeVars), (activeRoute = c.BuildingTester));
      });
      routing.addRoute('/vehicletest', async () => {
          if (!u.Engine.vfs) throw new Error('Original game files must be provided.');
          (w.VehicleTester.main(this.runtimeVars), (activeRoute = w.VehicleTester));
      });
      routing.addRoute('/airtest', async () => {
          if (!u.Engine.vfs) throw new Error('Original game files must be provided.');
          (C.AircraftTester.main(this.runtimeVars), (activeRoute = C.AircraftTester));
      });
      routing.addRoute('/inftest', async () => {
          if (!u.Engine.vfs) throw new Error('Original game files must be provided.');
          (E.InfantryTester.main(this.runtimeVars), (activeRoute = E.InfantryTester));
      });
      routing.addRoute('/soundtest', async () => {
          if (!u.Engine.vfs) throw new Error('Original game files must be provided.');
          (x.SoundTester.main(u.Engine.vfs, this.runtimeVars), (activeRoute = x.SoundTester));
      });
      await routing.init();
    }
    async initGui(
      e: InstanceType<typeof __dep28.ServerRegions>,
      i: Strings,
      t?: Parameters<InstanceType<typeof __dep45.Gui>['init']>[0],
      campaignEntry?: CampaignEntry,
      strict = false,
    ) {
      getRuntimeDiagnostic()?.setPhase('初始化游戏界面');
      let storedOptions = this.localPrefs.getItem(O.StorageKey.Options);
      const options = this.startupGeneralOptions;
      if (!options) throw new Error('General options must be initialized before GUI resources');
      {
        const storedResolution = options.graphics.resolution.value;
        if (
          storedResolution &&
          storedResolution.width === this.config.viewport.width &&
          storedResolution.height === this.config.viewport.height
        ) {
          options.graphics.resolution.value = undefined;
          this.localPrefs.setItem(O.StorageKey.Options, options.serialize());
        }
      }
      (isDesktopShell() &&
          options.graphics.resolution.value &&
          (console.info('[resolution] forcing adaptive resolution for desktop shell'),
          (options.graphics.resolution.value = void 0),
          (storedOptions = options.serialize()),
          this.localPrefs.setItem(O.StorageKey.Options, storedOptions)),
        isDesktopShell() &&
          storedOptions !== options.serialize() &&
          (console.info('[resolution] normalizing stored resolution for desktop shell'),
          this.localPrefs.setItem(O.StorageKey.Options, options.serialize())),
        this.setPreferredViewportSize(options.graphics.resolution.value));
      const updateResolution = (resolution: typeof options.graphics.resolution.value) => {
        if (isDesktopShell()) {
          if (options.graphics.resolution.value) options.graphics.resolution.value = undefined;
          this.setPreferredViewportSize(undefined);
        } else {
          this.setPreferredViewportSize(resolution);
        }
      };
      options.graphics.resolution.onChange.subscribe(updateResolution);
      this.releaseGuiOptions = () => options.graphics.resolution.onChange.unsubscribe(updateResolution);
      let a = new q.Gui(
        this.getVersion(),
        this.locale,
        this.getEngineVersion(),
        this.getEngineModHash(),
        this.gpuTier,
        this.config,
        this.gameResConfig,
        ie.resPath,
        this.localPrefs,
        options,
        this.rootEl,
        this.viewport,
        this.fullScreen,
        i,
        this.cdnResourceLoader,
        e,
        this.runtimeVars,
        this.sentry,
        this.selectedCacheStorage,
        {
          edition: this.originalCampaign ? 'ra2' : 'yuri',
          entry: campaignEntry,
          switchTo: (entry, error) => this.requestCampaignEntry(entry, error),
          strict,
        },
      );
      try {
        await a.init(t);
      } catch (e) {
        const geometryCapability = e instanceof GeometryCacheCapabilityError ? e : undefined;
        this.releaseGuiOptions?.();
        this.releaseGuiOptions = undefined;
        try { await a.destroy(); }
        catch (cleanup) { e = new StorageCleanupError(e, [cleanup], 'GUI initialization and cleanup failed'); }
        if (strict) throw e;
        getRuntimeDiagnostic()?.fail('javascript', '游戏界面初始化失败', e);
        console.error('Failed to initialize GUI', [e]);
        if (geometryCapability) this.sentry?.captureException(e);
        let t;
        return (
          geometryCapability
            ? (t = geometryCapability.message)
            : e instanceof K.StorageQuotaError || e instanceof $.IOError || e instanceof Y.FileNotFoundError
            ? (t = i.get('TS:GUIInitFSError'))
            : ((t = i.get('TS:GUIInitUnknownError')),
              this.sentry?.captureException(
              new Error(`Failed to initialize GUI (${getApplicationErrorDetails(e).name})`, {
                  cause: e,
                }),
              )),
          void await new B.BasicErrorBoxApi(this.viewport, i, this.rootEl).showError(e, t)
        );
      }
      return a;
    }
    setPreferredViewportSize(e: { height: number; width: number } | undefined) {
      ((this.config.viewport.width = e?.width ?? Number.POSITIVE_INFINITY),
        (this.config.viewport.height = e?.height ?? Number.POSITIVE_INFINITY),
        this.updateViewportSize(this.fullScreen.isFullScreen()));
    }
    onFullScreenChange(e: boolean) {
      navigator.keyboard &&
        (e
          ? navigator.keyboard
              .lock(['Escape', ...(this.config.devMode ? [] : ['F5', 'F12']), 'F11'])
              ?.catch?.((e) => console.warn('Keyboard lock failed', e))
          : navigator.keyboard.unlock());
    }
    updateViewportSize(e: boolean) {
      let t, i;
      ((i = e
        ? ((t = window.innerWidth), window.innerHeight)
        : ((t = Math.min(window.innerWidth, this.config.viewport.width)),
          Math.min(window.innerHeight, this.config.viewport.height))),
        (t = Math.max(800, t - (t % 2))),
        (i = Math.max(600, i - (i % 2))),
        this.setViewportSize(t, i),
        this.splashScreen?.setSize(t, i));
    }
    setViewportSize(e: number, t: number) {
      this.viewport.value = {
        x: this.viewport.value.x,
        y: this.viewport.value.y,
        width: e,
        height: t,
      };
    }
    private async destroyGui(): Promise<void> {
      const gui = this.gui;
      this.gui = undefined;
      this.releaseGuiOptions?.();
      this.releaseGuiOptions = undefined;
      await gui?.destroy();
    }
  }),
  (ie.resPath = archivedClientResPath(typeof window === 'undefined' ? '' : window.location.pathname)));
export { __export_Application as Application };
