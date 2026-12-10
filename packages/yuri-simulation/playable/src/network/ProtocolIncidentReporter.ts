import { IrcConnection } from './IrcConnection';
import {
  createProtocolCorrelationId,
  type ProtocolConnectionDiagnostics,
  type ProtocolIncidentContext,
  type ProtocolIncidentEventType,
  type ProtocolIncidentReport,
  type ProtocolService,
} from './ProtocolDiagnostics';

export interface ReportProtocolIncidentOptions {
  eventType: ProtocolIncidentEventType;
  service: ProtocolService;
  stage: string;
  diagnostics: ProtocolConnectionDiagnostics;
  applicationErrorCode?: number;
  context?: ProtocolIncidentContext;
}

function describeError(error: unknown): { name: string; message: string } {
  if (error instanceof Error) {
    return {
      name: error.name || error.constructor.name,
      message: error.message,
    };
  }
  return {
    name: typeof error,
    message: String(error),
  };
}

export function reportProtocolIncident(error: unknown, options: ReportProtocolIncidentOptions): ProtocolIncidentReport {
  const described = describeError(error);
  const timeoutDetails = error instanceof IrcConnection.NoReplyError ? error.details : undefined;
  const report: ProtocolIncidentReport = {
    protocolIncidentId: createProtocolCorrelationId(),
    eventType: timeoutDetails && options.service === 'gserv' ? 'gserv_no_reply' : options.eventType,
    service: options.service,
    stage: options.stage,
    errorName: described.name,
    errorMessage: described.message,
    ...(options.applicationErrorCode === undefined ? {} : { applicationErrorCode: options.applicationErrorCode }),
    ...(timeoutDetails
      ? {
          command: timeoutDetails.command,
          expectedReplyCodes: [...timeoutDetails.expectedReplyCodes],
          durationMs: timeoutDetails.durationMs,
          ...(timeoutDetails.lastUnexpectedReply ? { lastUnexpectedReply: { ...timeoutDetails.lastUnexpectedReply } } : {}),
        }
      : {}),
    connection: timeoutDetails ?? options.diagnostics,
    ...(options.context ? { context: { ...options.context } } : {}),
  };
  window.__ra2webClientIncidentReporter?.reportProtocolError?.(error, report);
  return report;
}
