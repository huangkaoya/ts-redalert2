/** Actual repair calls only. Manual reports never retain a model, handle or bytes. */
export interface GeometryCacheRepairDiagnostic {
  readonly schemaVersion: 1;
  readonly scope: 'geometry-repair-page-local';
  readonly readPath: 'eager' | 'visible';
  readonly status: 'unavailable' | 'queued' | 'awaiting-confirmation' | 'declined' | 'running' |
    'complete' | 'failed' | 'cancelled';
  readonly stage: 'availability' | 'queue' | 'confirmation' | 'generate' | 'persist' | 'prepare';
  readonly confirmation: 'not-requested' | 'pending' | 'accepted' | 'declined' | 'aborted' | 'failed';
  readonly selectionReadback: 'not-observed' | 'verified-here';
  readonly signalAborted: boolean;
  readonly unavailableReason?: 'confirmation-handler-missing' | 'worker-missing' | 'repair-writer-missing';
  readonly cancellationOrigin?: 'not-observed' | 'operation-signal' | 'session-signal' | 'residency-signal' | 'pool-cleared' |
    'progress-cancel' | 'already-aborted';
  readonly failureFeedback?: 'not-requested' | 'showing' | 'acknowledged' | 'dismissed' | 'session-ended' | 'unavailable';
  readonly operationLifetime?: 'caller-bound' | 'confirmed-repair';
  readonly operationSignalAborted?: boolean;
}

const records = new WeakMap<object, Readonly<GeometryCacheRepairDiagnostic>>();

/** Only declared own enum/boolean data properties may enter a report. */
export function copyGeometryCacheRepairDiagnostic(value: unknown): Readonly<GeometryCacheRepairDiagnostic> | undefined {
  try {
    if (!value || typeof value !== 'object') return;
    const own = (key: string): unknown => {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      return descriptor && 'value' in descriptor ? descriptor.value : undefined;
    };
    if (own('schemaVersion') !== 1 || own('scope') !== 'geometry-repair-page-local') return;
    const enums = {
      readPath: ['eager', 'visible'],
      status: ['unavailable', 'queued', 'awaiting-confirmation', 'declined', 'running', 'complete', 'failed', 'cancelled'],
      stage: ['availability', 'queue', 'confirmation', 'generate', 'persist', 'prepare'],
      confirmation: ['not-requested', 'pending', 'accepted', 'declined', 'aborted', 'failed'],
      selectionReadback: ['not-observed', 'verified-here'],
    } as const;
    const out: Record<string, unknown> = { schemaVersion: 1, scope: 'geometry-repair-page-local' };
    for (const [key, choices] of Object.entries(enums)) {
      const candidate = own(key);
      if (typeof candidate !== 'string' || !(choices as readonly string[]).includes(candidate)) return;
      out[key] = candidate;
    }
    const aborted = own('signalAborted');
    if (typeof aborted !== 'boolean') return;
    out.signalAborted = aborted;
    const reason = own('unavailableReason');
    if (typeof reason === 'string' && ['confirmation-handler-missing', 'worker-missing', 'repair-writer-missing'].includes(reason))
      out.unavailableReason = reason;
    const cancellation = own('cancellationOrigin');
    if (typeof cancellation === 'string' && ['not-observed', 'operation-signal', 'session-signal', 'residency-signal',
      'pool-cleared', 'progress-cancel', 'already-aborted'].includes(cancellation)) out.cancellationOrigin = cancellation;
    const feedback = own('failureFeedback');
    if (typeof feedback === 'string' && ['not-requested', 'showing', 'acknowledged', 'dismissed',
      'session-ended', 'unavailable'].includes(feedback)) out.failureFeedback = feedback;
    const lifetime = own('operationLifetime');
    if (lifetime === 'caller-bound' || lifetime === 'confirmed-repair') out.operationLifetime = lifetime;
    const operationAborted = own('operationSignalAborted');
    if (typeof operationAborted === 'boolean') out.operationSignalAborted = operationAborted;
    return Object.freeze(out) as unknown as Readonly<GeometryCacheRepairDiagnostic>;
  } catch { return; }
}

export function recordGeometryCacheRepairDiagnostic<T>(error: T, detail: GeometryCacheRepairDiagnostic): T {
  try {
    if (error && (typeof error === 'object' || typeof error === 'function')) {
      const safe = copyGeometryCacheRepairDiagnostic(detail);
      if (safe) records.set(error, safe);
    }
  } catch { /* Observations cannot change the actual repair result. */ }
  return error;
}

/** Called only after repairSet's existing full selection/section readback returned. */
export function noteGeometryRepairSelectionReadback(error: unknown): void {
  try {
    if (!error || (typeof error !== 'object' && typeof error !== 'function')) return;
    const previous = records.get(error);
    if (previous) records.set(error, Object.freeze({ ...previous, selectionReadback: 'verified-here' }));
  } catch { /* No extra storage access or success inference. */ }
}

export function getGeometryCacheRepairDiagnostic(error: unknown): Readonly<GeometryCacheRepairDiagnostic> | undefined {
  try {
    const seen = new Set<object>();
    for (let n = 0; n < 8 && error && (typeof error === 'object' || typeof error === 'function') && !seen.has(error); n++) {
      seen.add(error);
      const value = records.get(error);
      if (value) return value;
      const descriptor = Object.getOwnPropertyDescriptor(error, 'cause');
      error = descriptor && 'value' in descriptor ? descriptor.value : undefined;
    }
  } catch { /* Accessors and arbitrary object graphs are not diagnostic input. */ }
  return;
}
