/** Flat manual-copy scalars only. No native access, object identities or byte payloads. */
export const geometryNativeEnums = {
  nativeObservation: ['observed', 'current-unavailable', 'unsupported', 'limited', 'invalid'],
  nativeGetCall: ['pending', 'fulfilled', 'rejected', 'unavailable'],
  nativeGetRequest: ['not-observed', 'pending', 'success', 'error', 'call-threw', 'unsupported'],
  nativeGetTransaction: ['not-observed', 'pending', 'complete', 'abort', 'unsupported'],
  nativeGetTransactionError: ['not-observed', 'observed'],
  nativeGetRequestMetadata: ['observed', 'missing', 'null', 'unsupported', 'invalid', 'failed', 'limited'],
  nativeGetCompleteMetadata: ['observed', 'missing', 'null', 'unsupported', 'invalid', 'failed', 'limited'],
  nativeGetReturnedMetadata: ['observed', 'missing', 'null', 'unsupported', 'invalid', 'failed', 'limited'],
  nativeGetRequestCompleteObjectRelation: ['same-js-object', 'different-js-object', 'unavailable'],
  nativeGetRequestReturnedObjectRelation: ['same-js-object', 'different-js-object', 'unavailable'],
  nativeGetCompleteReturnedObjectRelation: ['same-js-object', 'different-js-object', 'unavailable'],
  nativePutObservation: ['observed', 'prior-unavailable', 'current-unavailable', 'scope-changed',
    'connection-changed', 'different-slot', 'evicted', 'unsupported', 'limited', 'invalid'],
  nativePutRelativeToVerification: ['at-or-before-verification', 'after-verification', 'unavailable'],
  nativePutCall: ['not-observed', 'returned', 'threw'],
  nativePutRequest: ['not-observed', 'pending', 'success', 'error', 'unsupported'],
  nativePutTransaction: ['not-observed', 'pending', 'complete', 'abort', 'unsupported'],
  nativePutTransactionError: ['not-observed', 'observed'],
  nativePutArgumentMetadata: ['observed', 'missing', 'null', 'unsupported', 'invalid', 'failed', 'limited'],
} as const;

export const geometryNativeNumbers = [
  'nativeGetRequestSize', 'nativeGetRequestLastModified',
  'nativeGetCompleteSize', 'nativeGetCompleteLastModified',
  'nativeGetReturnedSize', 'nativeGetReturnedLastModified',
  'nativePutArgumentSize', 'nativePutArgumentLastModified',
] as const;

/** same-js-object is a private JavaScript reference comparison, never physical File identity. */
export interface GeometryIndexedDbNativeDiagnostic {
  readonly nativeObservation?: typeof geometryNativeEnums.nativeObservation[number];
  readonly nativeGetCall?: typeof geometryNativeEnums.nativeGetCall[number];
  readonly nativeGetRequest?: typeof geometryNativeEnums.nativeGetRequest[number];
  readonly nativeGetTransaction?: typeof geometryNativeEnums.nativeGetTransaction[number];
  readonly nativeGetTransactionError?: typeof geometryNativeEnums.nativeGetTransactionError[number];
  readonly nativeGetRequestMetadata?: typeof geometryNativeEnums.nativeGetRequestMetadata[number];
  readonly nativeGetCompleteMetadata?: typeof geometryNativeEnums.nativeGetCompleteMetadata[number];
  readonly nativeGetReturnedMetadata?: typeof geometryNativeEnums.nativeGetReturnedMetadata[number];
  readonly nativeGetRequestCompleteObjectRelation?: typeof geometryNativeEnums.nativeGetRequestCompleteObjectRelation[number];
  readonly nativeGetRequestReturnedObjectRelation?: typeof geometryNativeEnums.nativeGetRequestReturnedObjectRelation[number];
  readonly nativeGetCompleteReturnedObjectRelation?: typeof geometryNativeEnums.nativeGetCompleteReturnedObjectRelation[number];
  readonly nativePutObservation?: typeof geometryNativeEnums.nativePutObservation[number];
  readonly nativePutRelativeToVerification?: typeof geometryNativeEnums.nativePutRelativeToVerification[number];
  readonly nativePutCall?: typeof geometryNativeEnums.nativePutCall[number];
  readonly nativePutRequest?: typeof geometryNativeEnums.nativePutRequest[number];
  readonly nativePutTransaction?: typeof geometryNativeEnums.nativePutTransaction[number];
  readonly nativePutTransactionError?: typeof geometryNativeEnums.nativePutTransactionError[number];
  readonly nativePutArgumentMetadata?: typeof geometryNativeEnums.nativePutArgumentMetadata[number];
  readonly nativeGetRequestSize?: number;
  readonly nativeGetRequestLastModified?: number;
  readonly nativeGetCompleteSize?: number;
  readonly nativeGetCompleteLastModified?: number;
  readonly nativeGetReturnedSize?: number;
  readonly nativeGetReturnedLastModified?: number;
  readonly nativePutArgumentSize?: number;
  readonly nativePutArgumentLastModified?: number;
}

const nativeErrorRecords = new WeakMap<object, Readonly<GeometryIndexedDbNativeDiagnostic>>();

/** Copy declared own data scalars only; no getter or native observation is invoked. */
export function copyGeometryIndexedDbNativeDiagnostic(value: unknown): Readonly<GeometryIndexedDbNativeDiagnostic> | undefined {
  try {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return;
    const own = (key: string): unknown => {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      return descriptor && 'value' in descriptor ? descriptor.value : undefined;
    };
    const out: Record<string, string | number> = {};
    for (const [key, choices] of Object.entries(geometryNativeEnums)) {
      const scalar = own(key);
      if (typeof scalar === 'string' && (choices as readonly string[]).includes(scalar)) out[key] = scalar;
    }
    for (const key of geometryNativeNumbers) {
      const scalar = own(key);
      if (typeof scalar === 'number' && Number.isSafeInteger(scalar) && scalar >= 0) out[key] = scalar;
    }
    if (Object.keys(out).length) return Object.freeze(out) as Readonly<GeometryIndexedDbNativeDiagnostic>;
  } catch { return; }
}

/** First valid error-time snapshot wins without changing the original thrown value. */
export function attachGeometryIndexedDbNativeDiagnostic<T>(error: T, value: unknown): T {
  try {
    if (error && (typeof error === 'object' || typeof error === 'function') && !nativeErrorRecords.has(error)) {
      const safe = copyGeometryIndexedDbNativeDiagnostic(value);
      if (safe) nativeErrorRecords.set(error, safe);
    }
  } catch { /* Manual observations never replace an I/O outcome. */ }
  return error;
}

/** At most eight own-data cause nodes. Cycles or deeper object chains are unknown. */
export function getGeometryIndexedDbNativeDiagnostic(error: unknown): Readonly<GeometryIndexedDbNativeDiagnostic> | undefined {
  try {
    const seen = new Set<object>();
    let found: Readonly<GeometryIndexedDbNativeDiagnostic> | undefined;
    for (let depth = 0; depth < 8; depth++) {
      if (!error || (typeof error !== 'object' && typeof error !== 'function')) return found;
      if (seen.has(error)) return;
      seen.add(error);
      found ??= nativeErrorRecords.get(error);
      const cause = Object.getOwnPropertyDescriptor(error, 'cause');
      if (!cause || !('value' in cause)) return found;
      error = cause.value;
    }
    return !error || (typeof error !== 'object' && typeof error !== 'function') ? found : undefined;
  } catch { return; }
}
