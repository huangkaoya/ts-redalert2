import { primaryErrorChain } from '../util/StorageErrorDiagnostics';

export interface GeometryCacheBodyDiagnostic {
  readonly memberKind: 'manifest' | 'section';
  readonly status: 'read' | 'empty' | 'error' | 'limit' | 'timeout' | 'unavailable';
  readonly actualBytes?: number;
  readonly expectedBytes?: number;
  readonly integrityFailure?: 'type' | 'length' | 'sha256' | 'format';
  readonly errorName?: string;
}

const observations = new WeakMap<object, Readonly<GeometryCacheBodyDiagnostic>>();

export function geometryCacheBodyError(error: unknown): Pick<GeometryCacheBodyDiagnostic, 'status' | 'errorName'> {
  const name = error instanceof Error || error instanceof DOMException ? error.name : '';
  return { status: 'error', errorName: /^(?:[A-Za-z]{1,48}Error|Error)$/.test(name) ? name : 'Error' };
}

export function noteGeometryCacheBodyDiagnostic(error: unknown, observation: GeometryCacheBodyDiagnostic): void {
  if (error && typeof error === 'object') observations.set(error, Object.freeze(observation));
}

export function getGeometryCacheBodyDiagnostic(error: unknown): Readonly<GeometryCacheBodyDiagnostic> | undefined {
  for (const candidate of primaryErrorChain(error)) {
    if (candidate && typeof candidate === 'object') {
      const observation = observations.get(candidate);
      if (observation) return observation;
    }
  }
}

/** Probe the exact returned File, even when its metadata reports zero bytes. */
export async function probeGeometryCacheBody(file: File, memberKind: 'manifest' | 'section'): Promise<GeometryCacheBodyDiagnostic> {
  const limit = 64 * 1024;
  if (file.size > limit || typeof file.stream !== 'function')
    return { memberKind, status: file.size > limit ? 'limit' : 'unavailable' };
  let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
  let timeout: ReturnType<typeof setTimeout> | undefined;
  let bytes = 0;
  try {
    reader = file.stream().getReader();
    const read = reader;
    return await Promise.race([
      (async (): Promise<GeometryCacheBodyDiagnostic> => {
        for (;;) {
          const chunk = await read.read();
          if (chunk.done) return { memberKind, status: bytes ? 'read' : 'empty', actualBytes: bytes };
          bytes += chunk.value.byteLength;
          if (bytes > limit) return { memberKind, status: 'limit' };
        }
      })(),
      new Promise<GeometryCacheBodyDiagnostic>(resolve => {
        timeout = setTimeout(() => resolve({ memberKind, status: 'timeout' }), 400);
      }),
    ]);
  } catch (error) {
    return { memberKind, ...geometryCacheBodyError(error) };
  } finally {
    if (timeout !== undefined) clearTimeout(timeout);
    void reader?.cancel().catch(() => {});
  }
}
