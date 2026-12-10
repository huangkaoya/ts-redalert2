import type {
  MainThreadHangIncident,
  WatchdogBeatPayload,
  WatchdogFrameStage,
  WatchdogWorkerInbound,
  WatchdogWorkerOutbound,
} from './MainThreadWatchdogTypes';

const POLL_MS = 1000;
const WORKER_PAUSE_MS = 4000;
const PAGE_HEARTBEAT_MAX_AGE_MS = 3000;
const UPLOAD_TIMEOUT_MS = 5000;

let armed = false;
let hangThresholdMs = 8000;
let lastBeatMs = 0;
let lastProgressAt = performance.now();
let lastPageHeartbeatAt = lastProgressAt;
let lastPollAt = lastProgressAt;
let incidentUrl: string | undefined;
let sessionIds: Extract<WatchdogWorkerInbound, { type: 'start' }>['sessionIds'] | undefined;
let payload: WatchdogBeatPayload = { buildVersion: '' };
let inFlightStage: WatchdogFrameStage | undefined;
let inFlightSimulationStage: MainThreadHangIncident['inFlightSimulationStage'];
let inFlightGameTick: number | undefined;
let inFlightStartedMs: number | undefined;
let episode: MainThreadHangIncident | undefined;

function post(report: WatchdogWorkerOutbound): void {
  self.postMessage(report);
}

async function uploadHang(incident: MainThreadHangIncident): Promise<boolean> {
  if (!incidentUrl) return false;
  const body = JSON.stringify({
    eventType: 'main_thread_hang' as const,
    reportedPlayer: incident.playerName,
    buildVersion: incident.buildVersion,
    screen: incident.screen,
    gameId: incident.gameId,
    ...sessionIds,
    pageUrl: incident.pageUrl,
    visibilityState: 'visible',
    message: 'Main thread hang',
    context: incident,
  });
  if (body.length > 16 * 1024) return false;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), UPLOAD_TIMEOUT_MS);
  try {
    const response = await fetch(incidentUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      credentials: 'omit',
      keepalive: true,
      signal: controller.signal,
    });
    return response.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timeout);
  }
}

function checkHang(): void {
  const now = performance.now();
  const pollGap = now - lastPollAt;
  lastPollAt = now;
  if (!armed || episode) return;
  // If the watchdog stopped running too, its clock gap cannot establish a page stall.
  if (pollGap >= WORKER_PAUSE_MS) {
    lastProgressAt = now;
    return;
  }
  const durationMs = Math.round(now - lastProgressAt);
  if (durationMs < hangThresholdMs) return;
  const incident: MainThreadHangIncident = {
    ...payload,
    kind: 'hang',
    hangId: crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    stallKind: now - lastPageHeartbeatAt < PAGE_HEARTBEAT_MAX_AGE_MS ? 'game_loop' : 'main_thread',
    inFlightStage,
    inFlightSimulationStage,
    inFlightGameTick,
    inFlightStartedMs,
    durationMs,
    lastBeatMs,
  };
  episode = incident;
  void uploadHang(incident).then((accepted) => {
    if (!accepted) post({ type: 'hangUploadFailed', incident });
  });
}

function acceptProgress(timestamp: number): void {
  const now = performance.now();
  if (episode) {
    const incident = {
      ...episode,
      kind: 'recovered' as const,
      durationMs: Math.max(episode.durationMs, Math.round(now - lastProgressAt)),
    };
    episode = undefined;
    post({ type: 'hangRecovered', incident });
  }
  lastBeatMs = timestamp;
  lastProgressAt = now;
  lastPageHeartbeatAt = now;
}

self.addEventListener('message', (event: MessageEvent<WatchdogWorkerInbound>) => {
  const message = event.data;
  if (!message || typeof message !== 'object') return;
  if (message.type === 'start') {
    armed = false;
    episode = undefined;
    hangThresholdMs = message.hangThresholdMs;
    incidentUrl = message.incidentUrl;
    sessionIds = message.sessionIds;
    payload = message.payload;
    lastBeatMs = Date.now();
    return;
  }
  if (message.type === 'arm') {
    armed = true;
    acceptProgress(Date.now());
    return;
  }
  if (message.type === 'beat') {
    if (!armed) return;
    acceptProgress(message.lastBeatMs);
    payload = message.payload;
    inFlightStage = undefined;
    inFlightSimulationStage = undefined;
    inFlightGameTick = undefined;
    inFlightStartedMs = undefined;
    return;
  }
  if (message.type === 'checkpoint') {
    if (!armed) return;
    inFlightStage = message.stage;
    inFlightSimulationStage = message.simulationStage;
    inFlightGameTick = message.gameTick;
    inFlightStartedMs = message.startedMs;
    return;
  }
  if (message.type === 'pageHeartbeat') {
    lastPageHeartbeatAt = performance.now();
    return;
  }
  if (message.type === 'updateContext') {
    payload = { ...payload, ...message.payload };
    return;
  }
  if (message.type === 'disarm') {
    armed = false;
    episode = undefined;
    inFlightStage = undefined;
    inFlightSimulationStage = undefined;
    inFlightGameTick = undefined;
    inFlightStartedMs = undefined;
  }
});

setInterval(checkHang, POLL_MS);
