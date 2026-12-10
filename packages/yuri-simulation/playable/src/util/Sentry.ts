import * as SentryBrowser from '@sentry/browser';
import { DEFAULT_SENTRY_TELEMETRY_SAMPLE_RATE, type SentryConfig } from '../Config';
import { copyResourceDiskSourceContext, getResourceLoadContext, type ResourceLoadContext } from '../engine/gameRes/ResourceLoadContext';
import { copyBattleInputSnapshot, type ClientIncidentReporter } from './ClientIncidentReporter';
import { ClientIncidentUploader, type ClientIncidentUploadContext } from './ClientIncidentUploader';
import { resolveDiagnosticBuildVersion } from './diagnosticBuildVersion';
import { buildRuntimeErrorSnapshot, isRuntimeClientError, redactDiagnosticText } from './RuntimeErrorSnapshot';
import { getVxlCacheDiagnostic } from '../diagnostics/VxlCacheDiagnostic';
import { getBinaryReadDiagnostic } from '../diagnostics/BinaryReadDiagnostic';
import { getStorageErrorDiagnostics, getToyResourceStorageDiagnostic } from './StorageErrorDiagnostics';
import { getToyGeometryEnvironment } from '../diagnostics/ToyGeometryEnvironment';
import { getGeometryCacheBodyDiagnostic } from '../diagnostics/GeometryCacheBodyDiagnostic';
import { isToyDiagnosticBuild, TOY_DIAGNOSTIC_BUILD } from '../diagnostics/ToyDiagnosticBuild';
import type { ToyGeometryRecoveryDiagnostic } from '../diagnostics/ToyGeometryRecovery';
import { getToyIndexedReadDiagnostic } from '../diagnostics/ToyIndexedReadDiagnostic';
import {
  lockstepSendLateFingerprint,
  lockstepSendLateSentryTags,
  lockstepWaitFingerprint,
  lockstepWaitSentryTags,
  shouldSendRuntimePerfHeartbeatToSentry,
  type MainThreadClientEventDetails,
} from './MainThreadWatchdogTypes';

type CaptureContext = Parameters<typeof SentryBrowser.captureException>[1];
type ScopeCallback = Parameters<typeof SentryBrowser.configureScope>[0];
export type SentryScope = Parameters<ScopeCallback>[0];
type TagMap = Record<string, string | number | boolean>;
type ExtraMap = Record<string, unknown>;

export { attachResourceLoadContext, getResourceLoadContext } from '../engine/gameRes/ResourceLoadContext';

export type SelectedRegionContext = {
  id?: string;
  label?: string;
  wolUrl?: string;
};

export type RouteContext = {
  kind?: string;
  path?: string;
  gameId?: string;
  gameTimestamp?: string | number;
  playerName?: string;
  create?: boolean;
  tournament?: boolean;
  replayId?: string;
  replayUrl?: string;
};

export type LobbyContext = {
  channelName?: string;
  channels?: unknown[];
};

export type GameContext = {
  gameId?: string;
  gameTimestamp?: string | number;
  gameChannel?: string;
  playerName?: string;
  create?: boolean;
  isObserver?: boolean;
  isSinglePlayer?: boolean;
  mapTransfer?: boolean;
  tournament?: boolean;
  gservUrl?: string;
  gservTransportKinds?: unknown[];
};

function isLocalHost(hostname: string): boolean {
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1';
}

function isLanHost(hostname: string): boolean {
  return hostname.endsWith('.local') || /^10\./.test(hostname) || /^192\.168\./.test(hostname) || /^172\.(1[6-9]|2\d|3[0-1])\./.test(hostname);
}

function resolveEnvironment(configEnvironment?: string): string {
  const hostname = window.location.hostname.toLowerCase();
  return isLocalHost(hostname) ? 'local' : isLanHost(hostname) ? 'lan' : configEnvironment || 'production';
}

function compactRecord(input: Record<string, unknown>): Record<string, unknown> {
  const output: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (value !== undefined && value !== null && value !== '') output[key] = value;
  }
  return output;
}

function compactTags(input: Record<string, unknown>): TagMap {
  const output: TagMap = {};
  for (const [key, value] of Object.entries(input)) {
    if (value !== undefined && value !== null && value !== '') output[key] = String(value);
  }
  return output;
}

function label(value: unknown, fallback = '<none>'): string {
  return value === undefined || value === null || value === '' ? fallback : String(value);
}

function compactStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item) => item !== undefined && item !== null && item !== '').map((item) => String(item)) : [];
}

function toError(value: unknown): Error {
  return value instanceof Error ? value : new Error(String(value ?? '') === '' ? 'Client incident' : String(value));
}

function normalizeSampleRate(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.min(value, 1) : fallback;
}

const CLIENT_INCIDENT_FALLBACK_MESSAGE = 'Client incident';

/** Used where the reported value has no usable signature of its own: either it carried
 * no message at all, or the message was synthesized here and every such event shares
 * the same stack, so Sentry's default grouping collapses unrelated causes into one
 * issue. The script probe outcome is the discriminator; the versioned script URL is
 * deliberately excluded so groups stay stable across deploys. */
function buildWorkerErrorFingerprint(phase: string, data?: ExtraMap): string[] {
  const outcome = typeof data?.scriptOutcome === 'string' ? data.scriptOutcome : undefined;
  const status = typeof data?.scriptStatus === 'number' ? String(data.scriptStatus) : undefined;
  // An HTTP failure separates further by status: a missing file and a server error are
  // different problems, while "reachable" and "fetch-failed" each stand on their own.
  const discriminator = outcome === 'http-error' && status ? `http-${status}` : outcome;
  return ['worker-error', phase, discriminator ?? '<none>'];
}

function buildResourceLoadTags(context: ResourceLoadContext): TagMap {
  return compactTags({
    resourceFamily: context.family,
    resourceSourceRole: context.sourceRole,
    resourceStage: context.stage,
    resourceBaseUrl: context.baseUrl,
    resourcePath: context.path,
    resourceFile: context.fileName,
    resourceKind: context.kind,
    resourceReleaseId: context.releaseId,
    resourceCacheStatus: context.cacheStatus,
    resourceP2pFallback: context.p2pFallback,
  });
}

const resourceDownloadKinds = new Set(['network', 'stream', 'status', 'mime', 'digest', 'stall', 'unknown']);

function resourceUrlForIncident(value?: string): string | undefined {
  if (!value) return undefined;
  try {
    const url = new URL(value, window.location.origin);
    if (!/^https?:$/.test(url.protocol)) return undefined;
    return (url.origin + url.pathname).slice(0, 512);
  } catch { return undefined; }
}

function resourceCounter(value?: number): number | undefined {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : undefined;
}

function buildResourceIncidentContext(context: ResourceLoadContext): Record<string, unknown> {
  const safeText = (value?: string) => value ? redactDiagnosticText(value).slice(0, 300) : undefined;
  const sourceAttempts = context.sourceAttempts?.slice(0, 8).flatMap(source => {
    const sourceUrl = resourceUrlForIncident(source.sourceUrl);
    if (!sourceUrl) return [];
    return [compactRecord({
      sourceUrl,
      outcome: source.outcome,
      bytesReceived: resourceCounter(source.bytesReceived),
      attempts: source.attempts?.slice(0, 8).map(({ attempt, kind, statusCode, bytesRead }) => compactRecord({
        attempt: resourceCounter(attempt),
        kind: resourceDownloadKinds.has(kind) ? kind : 'unknown',
        statusCode: resourceCounter(statusCode),
        bytesRead: resourceCounter(bytesRead),
      })),
    })];
  });
  return compactRecord({
    family: context.family,
    sourceRole: context.sourceRole,
    stage: safeText(context.stage),
    fileName: safeText(context.fileName),
    path: safeText(context.path?.split(/[?#]/, 1)[0]),
    baseUrl: resourceUrlForIncident(context.baseUrl),
    sourceUrl: resourceUrlForIncident(context.sourceUrl),
    releaseId: safeText(context.releaseId),
    cacheStatus: safeText(context.cacheStatus),
    p2pFallback: safeText(context.p2pFallback),
    candidates: context.candidates?.slice(0, 8).map(resourceUrlForIncident).filter(Boolean),
    sourceAttempts,
    attempts: resourceCounter(context.attempts),
    bytesReceived: resourceCounter(context.bytesReceived),
    receivedBytes: resourceCounter(context.receivedBytes),
    storedBytes: resourceCounter(context.storedBytes),
    checksum: resourceCounter(context.checksum),
    actualChecksum: resourceCounter(context.actualChecksum),
    attemptHistory: context.attemptHistory?.slice(0, 8).map(safeText),
    lastError: safeText(context.lastError),
    memoryCompression: context.memoryCompression,
    memoryCompressionAtMount: context.memoryCompressionAtMount,
  });
}

function buildResourceLoadExtra(context: ResourceLoadContext): Record<string, unknown> {
  const { memoryCompression, memoryCompressionAtMount, readOffset, readLength, diskSource } = context;
  return compactRecord({
    family: context.family,
    sourceRole: context.sourceRole,
    stage: context.stage,
    baseUrl: context.baseUrl,
    path: context.path,
    fileName: context.fileName,
    kind: context.kind,
    releaseId: context.releaseId,
    cacheStatus: context.cacheStatus,
    p2pFallback: context.p2pFallback,
    candidates: context.candidates ? [...context.candidates] : undefined,
    sourceAttempts: context.sourceAttempts,
    checksum: context.checksum,
    actualChecksum: context.actualChecksum,
    receivedBytes: context.receivedBytes,
    storedBytes: context.storedBytes,
    cacheName: context.cacheName,
    sourceUrl: context.sourceUrl,
    memoryCompression: typeof memoryCompression === 'boolean' ? memoryCompression : undefined,
    memoryCompressionAtMount: typeof memoryCompressionAtMount === 'boolean' ? memoryCompressionAtMount : undefined,
    readOffset: typeof readOffset === 'number' && Number.isSafeInteger(readOffset) && readOffset >= 0 ? readOffset : undefined,
    readLength: typeof readLength === 'number' && Number.isSafeInteger(readLength) && readLength >= 0 ? readLength : undefined,
    diskSource: diskSource ? copyResourceDiskSourceContext(diskSource) : undefined,
    attempts: context.attempts,
    bytesReceived: context.bytesReceived,
    attemptHistory: context.attemptHistory ? [...context.attemptHistory] : undefined,
    lastError: context.lastError,
  });
}

export function getResourceLoadCaptureContext(error: unknown): { tags: TagMap; extra: ExtraMap } | undefined {
  const context = getResourceLoadContext(error);
  const storageError = getStorageErrorDiagnostics(error);
  const indexedRead = TOY_DIAGNOSTIC_BUILD ? getToyIndexedReadDiagnostic(error) : undefined;
  if (!context && !storageError && !indexedRead) return undefined;
  const primary = storageError?.primaryFailure as Record<string, unknown> | undefined;
  return {
    tags: {
      ...(context ? buildResourceLoadTags(context) : {}),
      ...compactTags({ storageCode: primary?.code, storageOperation: primary?.operation,
        storageNativeName: primary?.nativeName, storageBackend: primary?.backend }),
      ...(indexedRead ? { 'toy-indexed-read-step': indexedRead.step, 'toy-indexed-read-reopen': indexedRead.reopenResult } : {}),
    },
    extra: {
      ...(context ? { resourceContext: buildResourceLoadExtra(context) } : {}),
      ...(storageError ? { storageError } : {}),
      ...(indexedRead ? { toyIndexedRead: indexedRead, toyIndexedReadEnvironment: getToyGeometryEnvironment() } : {}),
    },
  };
}

export class Sentry {
  private sdk?: typeof SentryBrowser;
  private incidentUploader?: ClientIncidentUploader;
  private telemetrySampleRate = DEFAULT_SENTRY_TELEMETRY_SAMPLE_RATE;
  private incidentBuildVersion = '';
  private incidentPlayer?: string;
  private incidentScreen?: string;
  private incidentRegionId?: string;
  private incidentChannel?: string;
  private incidentGameId?: string;
  private incidentWolUrl?: string;
  private incidentGservUrl?: string;
  private readonly sentRuntimeErrors = new Set<string>();
  private readonly recentRuntimeErrors = new Map<string, number>();

  init(config: SentryConfig, clientVersion: string): void {
    const initTime = new Date();
    const environment = resolveEnvironment(config.env);
    const buildVersion = resolveDiagnosticBuildVersion(clientVersion);
    this.incidentBuildVersion = buildVersion;
    this.incidentUploader = config.incidentUrl ? new ClientIncidentUploader(config.incidentUrl) : undefined;
    this.telemetrySampleRate = normalizeSampleRate(config.telemetrySampleRate, DEFAULT_SENTRY_TELEMETRY_SAMPLE_RATE);
    if (!config.dsn) {
      window.__ra2webClientIncidentReporter = this.createClientIncidentReporter();
      if (this.incidentUploader) {
        window.addEventListener('error', (event) => {
          if (isRuntimeClientError(event.error, window.location.origin, event.filename)) {
            this.reportRuntimeException(event.error ?? event.message, undefined, 'script_error');
          }
        });
        window.addEventListener('unhandledrejection', (event) => {
          if (isRuntimeClientError(event.reason, window.location.origin)) {
            this.reportRuntimeException(event.reason, undefined, 'script_error');
          }
        });
      }
      return;
    }
    const sdk = (this.sdk = SentryBrowser);
    const tracesSampleRate = Number.isFinite(config.tracesSampleRate) && config.tracesSampleRate > 0 ? config.tracesSampleRate : undefined;
    const profilesSampleRate =
      Number.isFinite(config.profilesSampleRate) && config.profilesSampleRate > 0 ? config.profilesSampleRate : undefined;
    const integrations = [];
    if (tracesSampleRate) integrations.push(sdk.browserTracingIntegration());
    if (tracesSampleRate && profilesSampleRate) integrations.push(sdk.browserProfilingIntegration());

    const tags = compactTags({
      locale: navigator.language,
      environment,
      clientVersion,
      buildVersion,
      sentryTracing: !!tracesSampleRate,
      sentryProfiling: !!(tracesSampleRate && profilesSampleRate),
      telemetrySampleRate: this.telemetrySampleRate,
    });
    const extras = compactRecord({
      initTime,
      clientVersion,
      buildVersion,
      configEnvironment: config.env,
      locationHref: window.location.href,
      locationOrigin: window.location.origin,
      userAgent: navigator.userAgent,
      tracesSampleRate: tracesSampleRate ?? null,
      profilesSampleRate: profilesSampleRate ?? null,
      telemetrySampleRate: this.telemetrySampleRate,
    });

    sdk.init({
      dsn: config.dsn,
      tunnel: config.tunnel,
      environment,
      release: buildVersion,
      integrations: integrations.length ? integrations : undefined,
      tracesSampleRate,
      profilesSampleRate: tracesSampleRate && profilesSampleRate ? profilesSampleRate : undefined,
      denyUrls: [/^file:/],
      ignoreErrors: [
        /init message from worker/,
        /itemsclipboard/,
        /The play\(\) request/,
        /^db$/,
      ],
      initialScope: (scope) => {
        scope.setTags(tags);
        for (const [key, value] of Object.entries(extras)) scope.setExtra(key, value);
        return scope;
      },
      ...(config.defaultIntegrations ? {} : { defaultIntegrations: false }),
      autoSessionTracking: config.autoSessionTracking,
    });

    window.__ra2webClientIncidentReporter = this.createClientIncidentReporter(sdk);
  }

  captureException(error: unknown, context?: CaptureContext | ScopeCallback): void {
    if (!this.sdk) {
      const details = context && typeof context === 'object' && 'extra' in context ? context.extra : undefined;
      this.reportRuntimeException(error, details?.battleError);
      return;
    }
    const vxlCacheDiagnostic = getVxlCacheDiagnostic(error);
    const binaryReadDiagnostic = getBinaryReadDiagnostic(error);
    const toy = TOY_DIAGNOSTIC_BUILD && isToyDiagnosticBuild();
    const geometryCacheBody = toy ? getGeometryCacheBodyDiagnostic(error) : undefined;
    const toyStorageOperation = TOY_DIAGNOSTIC_BUILD ? getToyResourceStorageDiagnostic(error) : undefined;
    if (vxlCacheDiagnostic || binaryReadDiagnostic || geometryCacheBody || toyStorageOperation) {
      this.sdk?.withScope((scope) => {
        // This temporary processor runs after a provided capture context is merged,
        // so a previous scope's identity cannot replace this failure's model.
        scope.addEventProcessor((event) => ({
          ...event,
          ...(toyStorageOperation ? {
            tags: { ...event.tags, 'toy-storage-phase': toyStorageOperation.phase, 'toy-storage-step': toyStorageOperation.step,
              ...(toyStorageOperation.namespace ? { 'toy-storage-namespace': toyStorageOperation.namespace } : {}) },
          } : {}),
          extra: { ...event.extra,
            ...(vxlCacheDiagnostic ? { vxlCacheDiagnostic } : {}),
            ...(binaryReadDiagnostic ? { binaryReadDiagnostic } : {}),
            ...(geometryCacheBody ? { geometryCacheBody, geometryEnvironment: getToyGeometryEnvironment() } : {}),
            ...(toyStorageOperation ? { toyStorageOperation, toyStorageEnvironment: getToyGeometryEnvironment() } : {}),
          },
        }));
        if (typeof context === 'function') {
          context(scope);
          this.sdk?.captureException(error);
        } else this.sdk?.captureException(error, context);
      });
      return;
    }
    if (typeof context === 'function') {
      this.sdk?.withScope((scope) => {
        context(scope);
        this.sdk?.captureException(error);
      });
      return;
    }
    this.sdk?.captureException(error, context);
  }

  captureToyGeometryRecovery(diagnostic: ToyGeometryRecoveryDiagnostic, error?: unknown): void {
    if (!TOY_DIAGNOSTIC_BUILD || !isToyDiagnosticBuild()) return;
    const tags = {
      'geometry-cache': `toy-recovery-${diagnostic.event}`,
      'geometry-rebuild-outcome': diagnostic.rebuildOutcome,
      'geometry-battle-status': diagnostic.battleStatus,
      ...(diagnostic.body?.integrityFailure ? { 'geometry-integrity-failure': diagnostic.body.integrityFailure } : {}),
    };
    const extra = { toyGeometryRecovery: diagnostic, geometryCacheBody: diagnostic.body, geometryEnvironment: getToyGeometryEnvironment() };
    if (diagnostic.event === 'required' && error) {
      this.captureException(error, { tags, extra });
      return;
    }
    // Different attempts may enter together. Keep SDK deduplication from dropping
    // sibling reports while the explicit fingerprint still groups each outcome.
    this.sdk?.captureMessage(`Toy geometry cache recovery ${diagnostic.event} (${diagnostic.id})`, {
      tags, extra,
      level: diagnostic.event === 'failed' ? 'warning' : 'info',
      fingerprint: ['toy-geometry-recovery', diagnostic.event],
    });
  }

  configureScope(callback: ScopeCallback): void {
    this.sdk?.configureScope(callback);
  }

  addBreadcrumb(breadcrumb: Parameters<typeof SentryBrowser.addBreadcrumb>[0]): void {
    this.sdk?.addBreadcrumb(breadcrumb);
  }

  setTag(key: string, value: unknown): void {
    if (value !== undefined && value !== null && value !== '') {
      this.sdk?.configureScope((scope) => {
        scope.setTag(key, String(value));
      });
    }
  }

  setTags(tags: Record<string, unknown>): void {
    this.sdk?.configureScope((scope) => {
      for (const [key, value] of Object.entries(tags)) {
        if (value !== undefined && value !== null && value !== '') scope.setTag(key, String(value));
      }
    });
  }

  setExtra(key: string, value: unknown): void {
    if (value !== undefined && value !== null) {
      this.sdk?.configureScope((scope) => {
        scope.setExtra(key, value);
      });
    }
  }

  setExtras(extras: ExtraMap): void {
    this.sdk?.configureScope((scope) => {
      for (const [key, value] of Object.entries(extras)) {
        if (value !== undefined && value !== null) scope.setExtra(key, value);
      }
    });
  }

  setResourceContext(context: ResourceLoadContext): void {
    this.setTags(buildResourceLoadTags(context));
    this.setExtra('resourceContext', buildResourceLoadExtra(context));
  }

  setTransport(service: string, transport: string, url: string): void {
    if (service === 'wol') this.incidentWolUrl = url;
    if (service === 'gserv') this.incidentGservUrl = url;
    this.setTags({
      transport,
      [`${service}Transport`]: transport,
    });
    this.setExtras({
      transport,
      transportService: service,
      transportUrl: url,
      [`${service}Transport`]: transport,
      [`${service}TransportUrl`]: url,
    });
  }

  setUserName(username?: string): void {
    this.incidentPlayer = username;
    this.sdk?.configureScope((scope) => {
      scope.setUser(username ? { username } : null);
      scope.setTag('currentUser', username || '<none>');
      scope.setExtra('currentUser', username || null);
    });
  }

  setSelectedRegion(region?: SelectedRegionContext): void {
    this.incidentRegionId = region?.id;
    this.incidentWolUrl = region?.wolUrl;
    this.sdk?.configureScope((scope) => {
      scope.setTag('selectedRegion', region?.id || '<none>');
      scope.setExtra('selectedRegion', region?.id || null);
      scope.setExtra('selectedRegionLabel', region?.label || null);
      scope.setExtra('selectedRegionWolUrl', region?.wolUrl || null);
    });
  }

  setActiveScreen(screen?: string, layer?: string): void {
    this.incidentScreen = screen;
    this.sdk?.configureScope((scope) => {
      scope.setTag('activeScreen', screen || '<none>');
      if (layer) scope.setTag('screenLayer', layer);
      scope.setExtra('activeScreen', screen || null);
      scope.setExtra('screenLayer', layer || null);
    });
  }

  setRoute(route: RouteContext): void {
    this.sdk?.configureScope((scope) => {
      scope.setTag('routeKind', route.kind || '<none>');
      scope.setTag('routePath', route.path || '<none>');
      scope.setTag('routeCreate', label(route.create));
      scope.setTag('routeTournament', label(route.tournament));
      scope.setExtra('routeKind', route.kind || null);
      scope.setExtra('routePath', route.path || null);
      scope.setExtra('routeGameId', route.gameId || null);
      scope.setExtra('routeGameTimestamp', route.gameTimestamp ?? null);
      scope.setExtra('routePlayerName', route.playerName || null);
      scope.setExtra('routeCreate', route.create ?? null);
      scope.setExtra('routeTournament', route.tournament ?? null);
      scope.setExtra('routeReplayId', route.replayId || null);
      scope.setExtra('routeReplayUrl', route.replayUrl || null);
    });
  }

  setLobbyContext(context?: LobbyContext): void {
    this.incidentChannel = context?.channelName || compactStringArray(context?.channels)[0];
    this.sdk?.configureScope((scope) => {
      const channels = compactStringArray(context?.channels);
      const channelName = context?.channelName || channels[0];
      const channelCount = channels.length;
      scope.setTag('lobbyChannel', label(channelName));
      scope.setTag('lobbyChannelCount', String(channelCount));
      scope.setExtra('lobbyChannel', channelName || null);
      scope.setExtra('lobbyChannels', channels.length ? channels : null);
      scope.setExtra('lobbyChannelCount', channelCount);
    });
  }

  setGameContext(context?: GameContext): void {
    this.incidentGameId = context?.gameId;
    this.incidentChannel = context?.gameChannel;
    this.incidentGservUrl = context?.gservUrl;
    this.sdk?.configureScope((scope) => {
      const sessionMode = context?.isSinglePlayer ? 'singleplayer' : context?.create ? 'multiplayer-host' : context?.create === false ? 'multiplayer-guest' : '<none>';
      const gservTransportKinds = compactStringArray(context?.gservTransportKinds);
      scope.setTag('gameId', label(context?.gameId));
      scope.setTag('gameChannel', label(context?.gameChannel));
      scope.setTag('sessionMode', sessionMode);
      scope.setTag('isObserver', label(context?.isObserver));
      scope.setTag('isSinglePlayer', label(context?.isSinglePlayer));
      scope.setTag('mapTransfer', label(context?.mapTransfer));
      scope.setTag('tournament', label(context?.tournament));
      scope.setExtra('gameId', context?.gameId || null);
      scope.setExtra('gameTimestamp', context?.gameTimestamp ?? null);
      scope.setExtra('gameChannel', context?.gameChannel || null);
      scope.setExtra('sessionMode', sessionMode === '<none>' ? null : sessionMode);
      scope.setExtra('isObserver', context?.isObserver ?? null);
      scope.setExtra('isSinglePlayer', context?.isSinglePlayer ?? null);
      scope.setExtra('createGame', context?.create ?? null);
      scope.setExtra('mapTransfer', context?.mapTransfer ?? null);
      scope.setExtra('tournament', context?.tournament ?? null);
      scope.setExtra('playerName', context?.playerName || null);
      scope.setExtra('gservUrl', context?.gservUrl || null);
      scope.setExtra('gservTransportKinds', gservTransportKinds.length ? gservTransportKinds : null);
    });
  }

  /** Watchdog telemetry is emitted per occurrence and dwarfs real errors, so only a
   * sample reaches Sentry. Every event still goes to the incident endpoint in full. */
  private shouldSampleTelemetry(): boolean {
    const rate = this.telemetrySampleRate;
    return rate >= 1 || (rate > 0 && Math.random() < rate);
  }

  private createClientIncidentReporter(sdk?: typeof SentryBrowser): ClientIncidentReporter {
    return {
      addBreadcrumb: (category, message, data) => {
        sdk?.addBreadcrumb({
          category,
          data,
          level: 'info',
          message,
        });
      },
      reportWorkerInitTimeout: (error, data) => {
        if (!sdk) this.reportRuntimeException(error, undefined, 'worker_init_timeout', data?.phase);
        sdk?.captureException(toError(error), {
          tags: {
            clientIncident: 'worker_init_timeout',
          },
          extra: {
            workerIncident: data,
          },
        });
      },
      reportWorkerError: (error, data) => {
        if (!sdk) this.reportRuntimeException(error, undefined, 'worker_error', data?.phase);
        const captured = toError(error);
        const phase = typeof data?.phase === 'string' ? data.phase : 'unknown';
        // Errors reported from inside the worker carry a real message and stack, so
        // Sentry groups them correctly on its own. The two synthesized cases do not:
        // one has no message, the other always has the same host-side stack.
        const needsExplicitFingerprint =
          phase === 'native-error-censored' || captured.message === CLIENT_INCIDENT_FALLBACK_MESSAGE;
        sdk?.captureException(captured, {
          ...(needsExplicitFingerprint ? { fingerprint: buildWorkerErrorFingerprint(phase, data) } : {}),
          tags: compactTags({
            clientIncident: 'worker_error',
            workerPhase: phase,
            workerScriptOutcome: data?.scriptOutcome,
            workerScriptStatus: data?.scriptStatus,
            workerVisibility: data?.visibilityState,
          }),
          extra: {
            workerIncident: data,
          },
        });
      },
      reportMapIncident: ({ reason, details, error, attachment }) => {
        const tags = compactTags({
          clientIncident: 'map_incident',
          mapIncidentReason: reason,
          mapTheater: details.theater,
          mapEngine: details.engine,
        });
        const extra = { mapIncident: details };
        const fingerprint = ['map-incident', reason];
        if (error === undefined) {
          sdk?.captureMessage(`Map rejected (${reason})`, { level: 'warning', fingerprint, tags, extra });
          return;
        }
        sdk?.withScope((scope) => {
          scope.setFingerprint(fingerprint);
          scope.setTags(tags);
          scope.setExtra('mapIncident', details);
          if (attachment) scope.addAttachment(attachment);
          sdk?.captureException(new Error(`Map incident (${reason})`, { cause: error }));
        });
      },
      reportPaletteMismatch: (phase, data) => {
        sdk?.captureMessage(`Batch palette missing (${phase})`, {
          level: 'warning',
          fingerprint: ['palette-mismatch', phase],
          tags: {
            clientIncident: 'palette_mismatch',
            palettePhase: phase,
          },
          extra: {
            paletteMismatch: data,
          },
        });
      },
      reportProtocolWarning: (message, kind, data) => {
        sdk?.captureMessage(message, {
          level: 'warning',
          fingerprint: ['protocol-warning', kind],
          tags: {
            clientIncident: 'protocol_warning',
            protocolWarningKind: kind,
          },
          extra: {
            protocolWarning: data,
          },
        });
      },
      reportLockstepWait: (data) => {
        if (this.shouldSampleTelemetry())
          sdk?.captureMessage('Lockstep wait segment', {
            level: 'warning',
            fingerprint: lockstepWaitFingerprint(data),
            tags: compactTags(lockstepWaitSentryTags(data)),
            extra: {
              lockstepWait: data,
            },
          });
        this.uploadClientEvent('lockstep_wait', 'Lockstep wait segment', data);
      },
      reportLockstepSendLate: (data) => {
        if (this.shouldSampleTelemetry())
          sdk?.captureMessage('Lockstep send late', {
            level: 'warning',
            fingerprint: lockstepSendLateFingerprint(data),
            tags: compactTags(lockstepSendLateSentryTags(data)),
            extra: {
              lockstepSendLate: data,
            },
          });
        this.uploadClientEvent('lockstep_send_late', 'Lockstep send late', data);
      },
      reportMainThreadHang: (data) => {
        sdk?.captureMessage('Main thread hang', {
          level: 'error',
          tags: {
            clientIncident: 'main_thread_hang',
            dominantStage: data.dominantStage || 'unknown',
            ...(data.sessionKind ? { sessionKind: data.sessionKind } : {}),
          },
          extra: {
            mainThreadHang: data,
          },
        });
        this.uploadClientEvent('main_thread_hang', 'Main thread hang', data);
      },
      reportMainThreadHangRecovered: (data) => {
        if (this.shouldSampleTelemetry())
          sdk?.captureMessage('Main thread hang recovered', {
            level: 'warning',
            tags: {
              clientIncident: 'main_thread_hang_recovered',
              dominantStage: data.dominantStage || 'unknown',
              ...(data.sessionKind ? { sessionKind: data.sessionKind } : {}),
            },
            extra: {
              mainThreadHang: data,
            },
          });
        this.uploadClientEvent('main_thread_hang_recovered', 'Main thread hang recovered', data);
      },
      reportMainThreadJank: (data) => {
        if (this.shouldSampleTelemetry())
          sdk?.captureMessage('Main thread jank', {
            level: 'warning',
            tags: {
              clientIncident: 'main_thread_jank',
              dominantStage: data.dominantStage,
              jankReason: data.reason,
              ...(data.sessionKind ? { sessionKind: data.sessionKind } : {}),
            },
            extra: {
              mainThreadJank: data,
            },
          });
        this.uploadClientEvent('main_thread_jank', 'Main thread jank', data);
      },
      reportBattleInputIncident: (data) => {
        const uploader = this.incidentUploader;
        if (!uploader) return;
        void uploader.uploadBattleInputIncident(data, {
          buildVersion: this.incidentBuildVersion,
          pageUrl: window.location.origin,
        }).catch((uploadError: unknown) => {
          console.warn('Failed to upload battle input incident', uploadError);
        });
      },
      reportRuntimePerfHeartbeat: (data) => {
        const { battleInput, ...heartbeat } = data;
        // Heartbeats are a 30s health curve and would drown real errors in Sentry
        // even at 100% telemetry sampling. They only go to the incident store.
        if (shouldSendRuntimePerfHeartbeatToSentry() && this.shouldSampleTelemetry())
          sdk?.captureMessage('Runtime performance heartbeat', {
            level: 'info',
            tags: {
              clientIncident: 'runtime_perf_heartbeat',
              ...(data.sessionKind ? { sessionKind: data.sessionKind } : {}),
            },
            extra: {
              runtimePerfHeartbeat: heartbeat,
            },
          });
        if (battleInput) {
          this.uploadClientEvent('runtime_perf_heartbeat', 'Runtime performance heartbeat', {
            ...heartbeat,
            battleInput: copyBattleInputSnapshot(battleInput),
          }, true);
        } else this.uploadClientEvent('runtime_perf_heartbeat', 'Runtime performance heartbeat', heartbeat);
      },
      reportProtocolError: (error, data) => {
        const replyCode = data.lastUnexpectedReply?.code;
        const command = data.command ?? '<none>';
        const capturedError = new Error(`Protocol incident ${data.service}.${data.stage}`, {
          cause: error,
        });
        sdk?.captureException(capturedError, {
          fingerprint: ['protocol-incident', data.eventType, data.service, data.stage, command, String(replyCode ?? '<none>')],
          tags: {
            clientIncident: data.eventType,
            protocolService: data.service,
            protocolStage: data.stage,
            protocolCommand: command,
            protocolReplyCode: String(replyCode ?? '<none>'),
            protocolIncidentId: data.protocolIncidentId,
            connectionAttemptId: data.connection.connectionAttemptId || '<none>',
          },
          extra: {
            protocolIncident: data,
          },
        });
        const uploader = this.incidentUploader;
        if (uploader) {
          const uploadContext: ClientIncidentUploadContext = {
            buildVersion: this.incidentBuildVersion,
            ...(this.incidentPlayer ? { reportedPlayer: this.incidentPlayer } : {}),
            ...(this.incidentScreen ? { screen: this.incidentScreen } : {}),
            ...(this.incidentRegionId ? { regionId: this.incidentRegionId } : {}),
            ...(this.incidentChannel ? { channel: this.incidentChannel } : {}),
            ...(this.incidentGameId ? { gameId: this.incidentGameId } : {}),
            ...(this.incidentWolUrl ? { wolUrl: this.incidentWolUrl } : {}),
            ...(this.incidentGservUrl ? { gservUrl: this.incidentGservUrl } : {}),
            pageUrl: window.location.href,
            visibilityState: document.visibilityState,
          };
          void uploader.upload(data, uploadContext).catch((uploadError: unknown) => {
            console.warn('Failed to upload protocol incident', uploadError);
          });
        }
      },
    };
  }

  private uploadClientEvent(
    eventType: Parameters<ClientIncidentUploader['uploadEvent']>[0],
    message: string,
    details: MainThreadClientEventDetails | Record<string, unknown>,
    anonymous = false,
  ): void {
    const uploader = this.incidentUploader;
    if (!uploader) return;
    const gameId = anonymous ? details.gameId : this.incidentGameId;
    const uploadContext: ClientIncidentUploadContext = {
      buildVersion: this.incidentBuildVersion,
      ...(!anonymous && this.incidentPlayer ? { reportedPlayer: this.incidentPlayer } : {}),
      ...(this.incidentScreen ? { screen: this.incidentScreen } : {}),
      ...(!anonymous && this.incidentRegionId ? { regionId: this.incidentRegionId } : {}),
      ...(!anonymous && this.incidentChannel ? { channel: this.incidentChannel } : {}),
      ...(typeof gameId === 'string' && gameId ? { gameId } : {}),
      ...(!anonymous && this.incidentWolUrl ? { wolUrl: this.incidentWolUrl } : {}),
      ...(!anonymous && this.incidentGservUrl ? { gservUrl: this.incidentGservUrl } : {}),
      pageUrl: anonymous ? window.location.origin : window.location.origin + window.location.pathname,
      visibilityState: document.visibilityState,
    };
    void uploader.uploadEvent(eventType, message, uploadContext, details).catch((uploadError: unknown) => {
      console.warn('Failed to upload client incident', uploadError);
    });
  }

  reportRuntimeException(
    error: unknown,
    options?: unknown,
    eventType: 'handled_error' | 'script_error' | 'worker_init_timeout' | 'worker_error' = 'handled_error',
    workerPhase?: unknown,
  ): void {
    if (this.sdk || !this.incidentUploader || typeof window === 'undefined') return;
    try {
      if (window.__ra2webStartupDiagnostic?.snapshot().clientUiReady === false && eventType === 'script_error') return;
      const details = buildRuntimeErrorSnapshot(error, options);
      if (!details || details.errors[0].name === 'OperationCanceledError') return;
      const { reportId, errors } = details;
      if (reportId && this.sentRuntimeErrors.has(reportId)) return;
      const primary = errors.at(-1)!;
      const message = String(primary.message || primary.name || 'Unhandled client error');
      const resource = getResourceLoadContext(error);
      const resourceContext = resource && buildResourceIncidentContext(resource);
      const resourceKey = resourceContext ? `:${resourceContext.stage ?? ''}:${resourceContext.path ?? resourceContext.fileName ?? ''}` : '';
      const key = `${eventType}:${this.incidentScreen}:${message}:${primary.stack ?? ''}${resourceKey}`;
      const now = Date.now();
      if (now - (this.recentRuntimeErrors.get(key) ?? -Infinity) < 5000) return;
      this.recentRuntimeErrors.delete(key);
      this.recentRuntimeErrors.set(key, now);
      if (this.recentRuntimeErrors.size > 32) this.recentRuntimeErrors.delete(this.recentRuntimeErrors.keys().next().value!);
      if (reportId) {
        this.sentRuntimeErrors.add(reportId);
        if (this.sentRuntimeErrors.size > 128) this.sentRuntimeErrors.delete(this.sentRuntimeErrors.values().next().value!);
      }
      this.uploadClientEvent(eventType, message, {
        ...details,
        ...(resourceContext ? { resourceContext } : {}),
        ...(typeof workerPhase === 'string' ? { workerPhase: redactDiagnosticText(workerPhase).slice(0, 64) } : {}),
      });
    } catch { /* A diagnostic failure must leave the original exception and error dialog available. */ }
  }
}
