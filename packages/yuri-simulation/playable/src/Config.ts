import { version } from './version';
import { setContentSafetyModeFromConfig } from './util/contentSafety';
import type { CampaignEdition } from './game/campaign/CampaignMission';

export type AppViewportConfig = {
  width: number;
  height: number;
};

/** Watchdog telemetry (`Main thread jank`, `Lockstep wait segment`) outnumbers real
 * errors roughly 30:1, so only a fraction is mirrored into Sentry. The self-hosted
 * incident endpoint still receives every event. */
export const DEFAULT_SENTRY_TELEMETRY_SAMPLE_RATE = 0.02;

export type SentryConfig = {
  dsn: string;
  tunnel?: string;
  incidentUrl?: string;
  env: string;
  defaultIntegrations: boolean;
  autoSessionTracking: boolean;
  tracesSampleRate: number;
  profilesSampleRate: number;
  telemetrySampleRate: number;
};

export type P2pCdnIceServerConfig = {
  urls: string | string[];
  credential?: string;
  username?: string;
};

export type SiteSentryJson = {
  dsn?: string;
  tunnel?: string;
  incidentUrl?: string;
  env?: string;
  defaultIntegrations?: boolean;
  autoSessionTracking?: boolean;
  tracesSampleRate?: number;
  profilesSampleRate?: number;
  telemetrySampleRate?: number;
};

type CampaignResourceSiteConfig = {
  autoLoadGameRes?: boolean;
  gameresBaseUrl?: string | string[];
  gameresBaseUrls?: string[];
  gameresMirrorBaseUrls?: Record<string, string>;
  toyResourceShardIndex?: string;
  campaignBaseUrl?: string;
  campaignBaseUrls?: string[];
  campaignPreferPrimary?: boolean;
  gameResArchiveUrl?: string;
};

export type SiteConfigJson = CampaignResourceSiteConfig & {
  serversUrl?: string;
  discordUrl?: string;
  ra2Campaign?: CampaignResourceSiteConfig;
  mapsBaseUrl?: string;
  mapsBaseUrls?: string[];
  mapsPreferPrimary?: boolean;
  mapsFileAliases?: Record<string, string>;
  modsBaseUrl?: string;
  modsBaseUrls?: string[];
  musicBaseUrl?: string;
  musicBaseUrls?: string[];
  gpuBenchmarksBaseUrl?: string;
  mainMenuVideoEnabled?: boolean;
  defaultFullyPackUrl?: string;
  patchNotesUrl?: string;
  ladderRulesUrl?: string;
  modSdkUrl?: string;
  donateUrl?: string;
  feedbackUrl?: string;
  breakingNewsUrl?: string;
  oldClientsBaseUrl?: string;
  quickMatchEnabled?: boolean;
  unrankedQueueEnabled?: boolean;
  botsEnabled?: boolean;
  stallReconnectEnabled?: boolean;
  contentSafetyMode?: boolean;
  debugLogging?: boolean | string;
  debugGameState?: boolean;
  defaultLanguage?: string;
  forcedModId?: string;
  p2pCdnEnabled?: boolean;
  p2pCdnTrackerUrl?: string;
  p2pCdnIceServers?: string[];
  replaysUrlWhitelist?: string[];
  viewport?: Partial<AppViewportConfig>;
  sentry?: SiteSentryJson;
  corsProxies?: Record<string, string>;
  dev?: boolean;
};

export class Config {
  corsProxies: Array<[string, string]> = [];
  viewport!: AppViewportConfig;
  sentry?: SentryConfig;
  private data: SiteConfigJson = {};
  private campaignEdition: CampaignEdition = 'yuri';

  load(config: SiteConfigJson) {
    if (!config || typeof config !== 'object' || Array.isArray(config)) {
      throw new Error('Missing site config');
    }

    this.data = config;
    this.campaignEdition = 'yuri';
    setContentSafetyModeFromConfig(config.contentSafetyMode === true);
    this.viewport = {
      width: optionalNumber(config.viewport?.width) ?? 0,
      height: optionalNumber(config.viewport?.height) ?? 0,
    };
    this.corsProxies = Object.entries(config.corsProxies ?? {});

    const localPreview = typeof window !== 'undefined' && /^(localhost|127\.[\d.]+|\[::1\])$/.test(window.location.hostname);
    const localIncidentUrl = localPreview ? queryParams().get('clientIncidentUrl') : undefined;
    if (config.sentry || localIncidentUrl) {
      const telemetry = config.sentry;
      this.sentry = {
        dsn: optionalString(telemetry?.dsn) ?? '',
        tunnel: optionalString(telemetry?.tunnel),
        incidentUrl: localPreview ? localIncidentUrl || undefined : optionalString(telemetry?.incidentUrl),
        env: optionalString(telemetry?.env) ?? '',
        defaultIntegrations: telemetry?.defaultIntegrations === true,
        autoSessionTracking: telemetry?.autoSessionTracking === true,
        tracesSampleRate: optionalNumber(telemetry?.tracesSampleRate) ?? 0,
        profilesSampleRate: optionalNumber(telemetry?.profilesSampleRate) ?? 0,
        telemetrySampleRate:
          optionalNumber(telemetry?.telemetrySampleRate) ?? DEFAULT_SENTRY_TELEMETRY_SAMPLE_RATE,
      };
    } else {
      this.sentry = undefined;
    }
  }

  get ra2CampaignAvailable(): boolean {
    const resources = this.data.ra2Campaign;
    return !!resources && (
      stringOrList(resources.gameresBaseUrl).length > 0 || stringList(resources.gameresBaseUrls).length > 0
    );
  }

  setCampaignEdition(edition: CampaignEdition): void {
    if (edition === 'ra2' && !this.ra2CampaignAvailable) {
      throw new Error('Red Alert 2 campaign resources are not configured');
    }
    this.campaignEdition = edition;
  }

  private get campaignResourceSite(): CampaignResourceSiteConfig {
    return this.campaignEdition === 'ra2' ? this.data.ra2Campaign! : this.data;
  }

  get defaultLocale() {
    return optionalString(this.data.defaultLanguage) ?? 'en-US';
  }

  get serversUrl() {
    const localOverride = queryParams().get('serversUrl');
    if (localOverride) return localOverride;
    const serversUrl = optionalString(this.data.serversUrl) ?? 'servers.json';
    return /^(https?:)?\/\//.test(serversUrl) || serversUrl.includes('?')
      ? serversUrl
      : serversUrl + '?v=' + encodeURIComponent(version);
  }

  get gameresBaseUrl() {
    return this.gameresPrimaryBaseUrls[0];
  }

  get gameresPrimaryBaseUrls() {
    return stringOrList(this.campaignResourceSite.gameresBaseUrl);
  }

  get gameresBackupBaseUrls() {
    const primarySet = new Set(this.gameresPrimaryBaseUrls);
    return dedupeStrings(stringList(this.campaignResourceSite.gameresBaseUrls).filter((url) => !primarySet.has(url)));
  }

  get gameresMirrorBaseUrls(): Readonly<Record<string, string>> {
    return this.campaignResourceSite.gameresMirrorBaseUrls ?? {};
  }

  get toyResourceShardIndex(): string | undefined {
    return optionalString(this.campaignResourceSite.toyResourceShardIndex);
  }

  get gameresBaseUrls() {
    return dedupeStrings([...this.gameresPrimaryBaseUrls, ...this.gameresBackupBaseUrls]);
  }

  get campaignBaseUrl() {
    const configured = optionalString(this.campaignResourceSite.campaignBaseUrl);
    if (configured) return configured;
    const primaryGameResources = this.gameresBaseUrl;
    return primaryGameResources ? appendPath(primaryGameResources, 'campaign/') : undefined;
  }

  get campaignBaseUrls() {
    const configured = combineBaseUrls(this.campaignBaseUrl, this.campaignResourceSite.campaignBaseUrls);
    if (configured.length) return configured;
    return this.gameresBaseUrls.map((url) => appendPath(url, 'campaign/'));
  }

  get campaignPreferPrimary(): boolean {
    return this.campaignResourceSite.campaignPreferPrimary === true;
  }

  get p2pCdnEnabled() {
    if (typeof this.data.p2pCdnEnabled === 'boolean') return this.data.p2pCdnEnabled;
    return !!this.p2pCdnTrackerUrl;
  }

  get p2pCdnTrackerUrl() {
    return optionalString(this.data.p2pCdnTrackerUrl);
  }

  get p2pCdnIceServers(): P2pCdnIceServerConfig[] | undefined {
    const entries = stringList(this.data.p2pCdnIceServers);
    if (!entries.length) return undefined;
    return entries.map((entry) => ({ urls: entry }));
  }

  get musicBaseUrl() {
    return optionalString(this.data.musicBaseUrl);
  }

  get musicBaseUrls() {
    return combineBaseUrls(this.musicBaseUrl, this.data.musicBaseUrls);
  }

  get gpuBenchmarksBaseUrl(): string {
    return appendPath(optionalString(this.data.gpuBenchmarksBaseUrl) ?? './gpu-benchmarks/', '');
  }

  get autoLoadGameRes() {
    return this.campaignResourceSite.autoLoadGameRes === true;
  }

  get mainMenuVideoEnabled() {
    return this.data.mainMenuVideoEnabled !== false;
  }

  get gameResArchiveUrl() {
    return optionalString(this.campaignResourceSite.gameResArchiveUrl) ?? '';
  }

  get mapsBaseUrl() {
    return optionalString(this.data.mapsBaseUrl) ?? '';
  }

  get mapsBaseUrls() {
    return combineBaseUrls(this.mapsBaseUrl, this.data.mapsBaseUrls);
  }

  get mapsPreferPrimary(): boolean {
    return this.data.mapsPreferPrimary === true;
  }

  get mapsFileAliases(): Readonly<Record<string, string>> {
    return this.data.mapsFileAliases ?? {};
  }

  get modsBaseUrl() {
    return optionalString(this.data.modsBaseUrl) ?? '';
  }

  get modsBaseUrls() {
    return combineBaseUrls(this.modsBaseUrl, this.data.modsBaseUrls);
  }

  get devMode() {
    return this.data.dev === true;
  }

  get discordUrl() {
    return optionalString(this.data.discordUrl);
  }

  get patchNotesUrl() {
    return optionalString(this.data.patchNotesUrl);
  }

  get ladderRulesUrl() {
    return optionalString(this.data.ladderRulesUrl);
  }

  get modSdkUrl() {
    return optionalString(this.data.modSdkUrl);
  }

  get donateUrl() {
    return optionalString(this.data.donateUrl);
  }

  get feedbackUrl() {
    return optionalString(this.data.feedbackUrl);
  }

  get replaysUrlWhitelist() {
    return stringList(this.data.replaysUrlWhitelist);
  }

  get breakingNewsUrl() {
    return optionalString(this.data.breakingNewsUrl);
  }

  get quickMatchEnabled() {
    return this.data.quickMatchEnabled === true;
  }

  get unrankedQueueEnabled() {
    return this.data.unrankedQueueEnabled !== false;
  }

  get botsEnabled() {
    return this.data.botsEnabled === true;
  }

  get stallReconnectEnabled() {
    return this.data.stallReconnectEnabled === true;
  }

  get contentSafetyMode() {
    return this.data.contentSafetyMode === true;
  }

  get oldClientsBaseUrl() {
    return optionalString(this.data.oldClientsBaseUrl);
  }

  get debugGameState() {
    return this.data.debugGameState === true;
  }

  get debugLogging() {
    const value = this.data.debugLogging;
    if (typeof value === 'string') {
      const trimmed = value.trim();
      return trimmed.length ? trimmed : undefined;
    }
    return value === true ? true : undefined;
  }

  get forcedModId() {
    return optionalString(this.data.forcedModId);
  }

  getCorsProxy(hostname: string) {
    let wildcardProxy: string | undefined;

    for (const [host, proxy] of this.corsProxies) {
      if (host.startsWith('.') ? hostname.endsWith(host) : hostname === host) return proxy;
      if (host === '*') wildcardProxy = proxy;
    }

    return wildcardProxy;
  }
}

function queryParams(): URLSearchParams {
  return typeof window === 'undefined' ? new URLSearchParams() : new URLSearchParams(window.location.search);
}

function optionalString(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed.length ? trimmed : undefined;
}

function optionalNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

function stringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((entry): entry is string => typeof entry === 'string' && entry.trim().length > 0).map((entry) => entry.trim());
}

function stringOrList(value: unknown): string[] {
  if (typeof value === 'string') {
    const single = optionalString(value);
    return single ? [single] : [];
  }
  return dedupeStrings(stringList(value));
}

function combineBaseUrls(primaryUrl: string | undefined, urls: string[] | undefined): string[] {
  return dedupeStrings([primaryUrl, ...stringList(urls)].filter((url): url is string => !!url));
}

function dedupeStrings(values: string[]): string[] {
  return [...new Set(values)];
}

function appendPath(baseUrl: string, path: string): string {
  return `${baseUrl.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`;
}
