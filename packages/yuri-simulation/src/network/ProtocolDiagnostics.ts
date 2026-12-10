import type { TransportKind } from './IrcConnection';
import { createUuid } from '../util/createUuid';

export type ProtocolService = 'wol' | 'gserv';
export type ProtocolTraceDirection = 'send' | 'receive';
export type ProtocolTraceKind = 'text' | 'binary';

export interface ProtocolTraceEntry {
  timestamp: number;
  direction: ProtocolTraceDirection;
  kind: ProtocolTraceKind;
  byteLength: number;
  command?: string;
  numericCode?: number;
  text?: string;
}

export interface ProtocolUnexpectedReply {
  code: number;
  text: string;
}

export interface ProtocolConnectionDiagnostics {
  service: ProtocolService;
  pageSessionId: string;
  clientSessionId: string;
  connectionAttemptId: string;
  readyState: number;
  transportKind?: TransportKind;
  transportUrl?: string;
  closeCode?: number;
  closeReason?: string;
  closeWasClean?: boolean;
  trace: ProtocolTraceEntry[];
}

export interface ProtocolNoReplyDetails extends ProtocolConnectionDiagnostics {
  command: string;
  expectedReplyCodes: number[];
  durationMs: number;
  lastUnexpectedReply?: ProtocolUnexpectedReply;
}

export interface ProtocolSessionIds {
  pageSessionId: string;
  clientSessionId: string;
}

export type ProtocolIncidentEventType =
  | 'gserv_connect_failed'
  | 'gserv_no_reply'
  | 'queue_protocol_error'
  | 'handled_error';

export interface ProtocolIncidentContext {
  channel?: string;
  gameId?: string;
  gameTimestamp?: string | number;
  nodeId?: string;
}

export interface ProtocolIncidentReport {
  protocolIncidentId: string;
  eventType: ProtocolIncidentEventType;
  service: ProtocolService;
  stage: string;
  errorName: string;
  errorMessage: string;
  applicationErrorCode?: number;
  command?: string;
  expectedReplyCodes?: number[];
  durationMs?: number;
  lastUnexpectedReply?: ProtocolUnexpectedReply;
  connection: ProtocolConnectionDiagnostics;
  context?: ProtocolIncidentContext;
}

const pageSessionId = createUuid();
const clientSessionId = createUuid();

export function getProtocolSessionIds(): ProtocolSessionIds {
  return { pageSessionId, clientSessionId };
}

export function createProtocolCorrelationId(): string {
  return createUuid();
}

export function appendProtocolCorrelation(
  rawUrl: string,
  ids: ProtocolSessionIds,
  connectionAttemptId: string,
): string {
  const url = new URL(rawUrl);
  url.searchParams.set('ra2PageSessionId', ids.pageSessionId);
  url.searchParams.set('ra2ClientSessionId', ids.clientSessionId);
  url.searchParams.set('ra2ConnectionAttemptId', connectionAttemptId);
  return url.toString();
}

export function stripProtocolCorrelation(rawUrl: string): string {
  const url = new URL(rawUrl);
  url.searchParams.delete('ra2PageSessionId');
  url.searchParams.delete('ra2ClientSessionId');
  url.searchParams.delete('ra2ConnectionAttemptId');
  return url.toString();
}
