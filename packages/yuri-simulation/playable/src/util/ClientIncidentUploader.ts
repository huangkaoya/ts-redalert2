import { getProtocolSessionIds, type ProtocolIncidentReport, type ProtocolTraceEntry } from '../network/ProtocolDiagnostics';
import { copyBattleInputSnapshot, type BattleInputIncident } from './ClientIncidentReporter';
import type {
  MainThreadClientEventDetails,
  MainThreadClientEventType,
} from './MainThreadWatchdogTypes';

export interface ClientIncidentUploadContext {
  buildVersion: string;
  reportedPlayer?: string;
  screen?: string;
  regionId?: string;
  channel?: string;
  gameId?: string;
  wolUrl?: string;
  gservUrl?: string;
  pageUrl: string;
  visibilityState: DocumentVisibilityState;
}

export interface ClientIncidentUploadResult {
  id: number;
  protocolIncidentId?: string;
}

interface ClientIncidentBreadcrumbPayload {
  timestamp: string;
  type: string;
  message?: string;
  details?: {
    direction: ProtocolTraceEntry['direction'];
    kind: ProtocolTraceEntry['kind'];
    byteLength: number;
    command?: string;
    numericCode?: number;
  };
}

function traceBreadcrumb(entry: ProtocolTraceEntry): ClientIncidentBreadcrumbPayload {
  return {
    timestamp: new Date(entry.timestamp).toISOString(),
    type: 'protocol',
    ...(entry.text ? { message: entry.text } : {}),
    details: {
      direction: entry.direction,
      kind: entry.kind,
      byteLength: entry.byteLength,
      ...(entry.command ? { command: entry.command } : {}),
      ...(entry.numericCode === undefined ? {} : { numericCode: entry.numericCode }),
    },
  };
}

export class ClientIncidentUploader {
  private readonly fetcher: typeof fetch;

  constructor(
    private readonly endpoint: string,
    fetcher: typeof fetch = fetch,
  ) {
    // Window.fetch must keep its `this`. Storing the unbound function makes later
    // `this.fetcher(...)` throw "Illegal invocation" and silently drop heartbeats.
    this.fetcher = fetcher.bind(globalThis);
  }

  async upload(report: ProtocolIncidentReport, context: ClientIncidentUploadContext): Promise<ClientIncidentUploadResult> {
    return this.post({
      eventType: report.eventType,
      reportedPlayer: context.reportedPlayer,
      clientSessionId: report.connection.clientSessionId,
      pageSessionId: report.connection.pageSessionId,
      protocolIncidentId: report.protocolIncidentId,
      connectionAttemptId: report.connection.connectionAttemptId,
      buildVersion: context.buildVersion,
      screen: context.screen,
      regionId: context.regionId,
      channel: report.context?.channel ?? context.channel,
      gameId: report.context?.gameId ?? context.gameId,
      wolUrl: context.wolUrl,
      gservUrl: context.gservUrl,
      pageUrl: context.pageUrl,
      visibilityState: context.visibilityState,
      message: report.errorMessage,
      context: {
        protocolIncident: report,
      },
      breadcrumbs: report.connection.trace.map(traceBreadcrumb),
    });
  }

  async uploadEvent(
    eventType: MainThreadClientEventType | 'handled_error' | 'script_error' | 'worker_init_timeout' | 'worker_error',
    message: string,
    context: ClientIncidentUploadContext,
    details: MainThreadClientEventDetails | Record<string, unknown>,
  ): Promise<ClientIncidentUploadResult> {
    return this.post({
      eventType,
      ...getProtocolSessionIds(),
      reportedPlayer: context.reportedPlayer,
      buildVersion: context.buildVersion,
      screen: context.screen,
      regionId: context.regionId,
      channel: context.channel,
      gameId: context.gameId,
      wolUrl: context.wolUrl,
      gservUrl: context.gservUrl,
      pageUrl: context.pageUrl,
      visibilityState: context.visibilityState,
      message,
      context: details,
    });
  }

  async uploadBattleInputIncident(
    data: BattleInputIncident,
    context: Pick<ClientIncidentUploadContext, 'buildVersion' | 'pageUrl'>,
  ): Promise<ClientIncidentUploadResult> {
    return this.post({
      eventType: 'handled_error',
      message: 'Battle input blocked',
      ...getProtocolSessionIds(),
      buildVersion: context.buildVersion,
      pageUrl: new URL(context.pageUrl).origin,
      screen: 'Game',
      gameId: data.gameId,
      context: {
        mapName: data.mapName,
        sessionKind: data.sessionKind,
        gameTick: data.gameTick,
        battleInput: { ...copyBattleInputSnapshot(data), signal: data.signal },
      },
    });
  }

  private async post(payload: Record<string, unknown>): Promise<ClientIncidentUploadResult> {
    const response = await this.fetcher(this.endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      credentials: 'omit',
      keepalive: true,
    });
    if (!response.ok) throw new Error(`Client incident upload failed with HTTP ${response.status}`);
    const body: ClientIncidentUploadResult = await response.json();
    return body;
  }
}
