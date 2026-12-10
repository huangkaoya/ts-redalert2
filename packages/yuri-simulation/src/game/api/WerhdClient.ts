import { version } from '../../version';
import type {
  PlayerConsoleMissionInfo,
  WerhdClientEvent,
  WerhdClientPhase,
  WerhdClientPublicApi,
  WerhdGameOutcome,
} from './PlayerConsoleTypes';

const CAPABILITIES = Object.freeze([
  'phase',
  'battleId',
  'gameEnd',
  'messages',
  'missionInfo',
  'commandReceipt',
  'rules',
]);
const EVENT_LIMIT = 256;

interface WerhdClientState {
  phase: WerhdClientPhase;
  battleId?: string;
  mission?: PlayerConsoleMissionInfo;
  outcomeEmitted: boolean;
  seq: number;
  events: WerhdClientEvent[];
  handlers: Set<(event: WerhdClientEvent) => void>;
}

const state: WerhdClientState = {
  phase: 'boot',
  outcomeEmitted: false,
  seq: 0,
  events: [],
  handlers: new Set(),
};

function copyMission(mission: PlayerConsoleMissionInfo | undefined): PlayerConsoleMissionInfo | undefined {
  if (!mission) return undefined;
  return { ...mission };
}

function copyEvent(event: WerhdClientEvent): WerhdClientEvent {
  return { ...event };
}

const api: WerhdClientPublicApi = Object.freeze({
  get version() { return version; },
  get capabilities() { return CAPABILITIES; },
  get phase() { return state.phase; },
  get battleId() { return state.battleId; },
  get mission() { return copyMission(state.mission); },
  on(handler: (event: WerhdClientEvent) => void): () => void {
    state.handlers.add(handler);
    return () => { state.handlers.delete(handler); };
  },
  since(seq: number): WerhdClientEvent[] {
    return state.events.filter((event) => event.seq > seq).map(copyEvent);
  },
});

type WerhdClientEventInput =
  | { type: 'gameEnd'; outcome: WerhdGameOutcome }
  | { type: 'message'; channel: 'eva' | 'screen'; key?: string; text: string };

function publish(event: WerhdClientEventInput): void {
  const seq = ++state.seq;
  const battleId = state.battleId ? { battleId: state.battleId } : {};
  const stored: WerhdClientEvent = event.type === 'gameEnd'
    ? { seq, type: 'gameEnd', outcome: event.outcome, ...battleId }
    : { seq, type: 'message', channel: event.channel, text: event.text, ...(event.key ? { key: event.key } : {}), ...battleId };
  state.events.push(stored);
  if (state.events.length > EVENT_LIMIT) state.events.shift();
  for (const handler of [...state.handlers]) {
    try {
      handler(copyEvent(stored));
    } catch (error) {
      console.warn('werhdClient subscriber error', error);
    }
  }
}

export function installWerhdClient(target: Window & { werhdClient?: WerhdClientPublicApi }): WerhdClientPublicApi {
  target.werhdClient ??= api;
  return target.werhdClient;
}

export function getWerhdClient(): WerhdClientPublicApi | undefined {
  return typeof window === 'undefined' ? undefined : window.werhdClient;
}

export function noteWerhdPhase(phase: WerhdClientPhase): void {
  state.phase = phase;
}

export function beginWerhdBattle(battle: { battleId: string; mission?: PlayerConsoleMissionInfo }): void {
  state.battleId = battle.battleId;
  state.mission = copyMission(battle.mission);
  state.outcomeEmitted = false;
  state.phase = 'inGame';
}

export function noteWerhdGameEnd(outcome: WerhdGameOutcome): void {
  if (state.outcomeEmitted) return;
  state.outcomeEmitted = true;
  if (outcome !== 'disconnect') state.phase = 'score';
  publish({ type: 'gameEnd', outcome });
}

export function noteWerhdMessage(message: { channel: 'eva' | 'screen'; key?: string; text: string }): void {
  publish({
    type: 'message',
    channel: message.channel,
    text: message.text,
    ...(message.key ? { key: message.key } : {}),
  });
}

declare global {
  interface Window {
    werhdClient?: WerhdClientPublicApi;
  }
}
