/**
 * Worker-to-host channel for failures the host cannot see.
 *
 * A worker `ErrorEvent` observed on the host is censored by the browser: message,
 * filename, lineno and colno all arrive empty, which collapses every worker failure
 * into one indistinguishable Sentry issue. Reporting from inside the worker scope,
 * where no such restriction applies, preserves the real message and stack.
 */
export const WORKER_INCIDENT_MESSAGE_TYPE = "ra2web:worker-incident";

export type WorkerIncidentKind = "error" | "unhandledrejection";

export type WorkerFailureDescription = {
  message: string;
  name: string;
  stack?: string;
};

export type WorkerIncidentMessage = WorkerFailureDescription & {
  colno?: number;
  filename?: string;
  kind: WorkerIncidentKind;
  lineno?: number;
  type: typeof WORKER_INCIDENT_MESSAGE_TYPE;
};

function readStringProperty(value: object, key: string): string | undefined {
  const candidate = (value as Record<string, unknown>)[key];
  return typeof candidate === "string" && candidate ? candidate : undefined;
}

export function describeWorkerFailure(value: unknown): WorkerFailureDescription {
  if (value instanceof Error) {
    return {
      message: value.message || value.name || "Worker error",
      name: value.name || "Error",
      ...(value.stack ? { stack: value.stack } : {}),
    };
  }
  if (typeof value === "string" && value) {
    return { message: value, name: "Error" };
  }
  if (value && typeof value === "object") {
    const message = readStringProperty(value, "message");
    const name = readStringProperty(value, "name");
    const stack = readStringProperty(value, "stack");
    if (message || name || stack) {
      return {
        message: message || name || "Worker error",
        name: name || "Error",
        ...(stack ? { stack } : {}),
      };
    }
  }
  return { message: "Worker error", name: "Error" };
}

export function isWorkerIncidentMessage(
  value: unknown,
): value is WorkerIncidentMessage {
  if (!value || typeof value !== "object") {
    return false;
  }
  const candidate = value as Partial<WorkerIncidentMessage>;
  return (
    candidate.type === WORKER_INCIDENT_MESSAGE_TYPE &&
    typeof candidate.message === "string" &&
    (candidate.kind === "error" || candidate.kind === "unhandledrejection")
  );
}
