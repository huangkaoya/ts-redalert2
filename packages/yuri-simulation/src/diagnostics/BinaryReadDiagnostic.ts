export type BinaryReadPhase = 'lazy-resource-parse' | 'tmp-metadata' | 'mix-index' | 'mix-entry';
export type BinaryParser = 'format80' | 'format5' | 'mix-header' | 'mix-decrypted-header' |
  'indexed-mix-header' | 'shp-header' | 'shp-pixels' | 'vxl' | 'hva' | 'tmp-header' | 'virtual-file-view';
export type BinaryReadOperation = 'readUint8' | 'readInt8' | 'readUint16' | 'readInt16' |
  'readUint32' | 'readInt32' | 'readFloat32' | 'readFloat64' | 'readUint8Array' | 'readUint32Array' | 'DataView';

export interface BinaryReadDiagnostic {
  readonly schemaVersion: 1 | 2;
  readonly phase: BinaryReadPhase | 'binary-parser';
  readonly resourceName?: string;
  readonly byteOffset?: number;
  readonly logicalBytes?: number;
  /** Input parser cursor; a nested decoder may use a separate view, identified by the original stack. */
  readonly position?: number;
  readonly dataViewBytes?: number;
  readonly requestedOffset?: number;
  readonly requestedLength?: number;
  /** Schema 2 is a flat snapshot of the actual failed parser, never an inferred native read. */
  readonly parser?: BinaryParser;
  readonly parserStage?: string;
  readonly readOperation?: BinaryReadOperation;
  readonly readWidth?: number;
  readonly readOffset?: number;
  readonly bufferBytes?: number;
  readonly viewByteOffset?: number;
  readonly outerPhase?: BinaryReadPhase;
  readonly outerPosition?: number;
  readonly outerLogicalBytes?: number;
  readonly outerByteOffset?: number;
  readonly outerResourceName?: string;
}

const diagnostics = new WeakMap<object, Readonly<BinaryReadDiagnostic>>();
const phases = new Set<BinaryReadPhase>(['lazy-resource-parse', 'tmp-metadata', 'mix-index', 'mix-entry']);
const parsers = new Set<BinaryParser>(['format80', 'format5', 'mix-header', 'mix-decrypted-header',
  'indexed-mix-header', 'shp-header', 'shp-pixels', 'vxl', 'hva', 'tmp-header', 'virtual-file-view']);
const operations = new Set<BinaryReadOperation>(['readUint8', 'readInt8', 'readUint16', 'readInt16',
  'readUint32', 'readInt32', 'readFloat32', 'readFloat64', 'readUint8Array', 'readUint32Array', 'DataView']);
const viewByteLength = Object.getOwnPropertyDescriptor(DataView.prototype, 'byteLength')!.get!;
const viewByteOffset = Object.getOwnPropertyDescriptor(DataView.prototype, 'byteOffset')!.get!;
const viewBuffer = Object.getOwnPropertyDescriptor(DataView.prototype, 'buffer')!.get!;
const bufferByteLength = Object.getOwnPropertyDescriptor(ArrayBuffer.prototype, 'byteLength')!.get!;

function object(value: unknown): value is object {
  return (typeof value === 'object' && value !== null) || typeof value === 'function';
}

function own(value: unknown, key: string): unknown {
  if (!object(value)) return undefined;
  const descriptor = Object.getOwnPropertyDescriptor(value, key);
  return descriptor && 'value' in descriptor ? descriptor.value : undefined;
}

function size(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : undefined;
}

function offset(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isSafeInteger(value) ? value : undefined;
}

function resourceName(source: unknown): string | undefined {
  const filename = own(source, 'filename') ?? own(own(source, 'file'), 'filename');
  return typeof filename === 'string' && /^[A-Za-z0-9][A-Za-z0-9_.#-]{0,127}$/.test(filename) ? filename : undefined;
}

function streamSnapshot(source: unknown): Pick<BinaryReadDiagnostic, 'byteOffset' | 'logicalBytes' | 'position' | 'dataViewBytes'> {
  const stream = own(source, 'stream');
  const byteOffset = size(own(stream, '_byteOffset'));
  const end = size(own(stream, '_byteLength'));
  const logicalBytes = end !== undefined && byteOffset !== undefined ? size(end - byteOffset) : undefined;
  const position = offset(own(stream, 'position'));
  let dataViewBytes: number | undefined;
  const view = own(stream, '_dataView') ?? own(source, 'view');
  if (object(view)) {
    try { dataViewBytes = size(viewByteLength.call(view)); } catch { /* Not a native DataView. */ }
  }
  return {
    ...(byteOffset === undefined ? {} : { byteOffset }),
    ...(logicalBytes === undefined ? {} : { logicalBytes }),
    ...(position === undefined ? {} : { position }),
    ...(dataViewBytes === undefined ? {} : { dataViewBytes }),
  };
}

/** Add only existing scalars after failure; never read bytes, invoke accessors or replace the error. */
export function attachBinaryReadDiagnostic<T>(
  error: T,
  source: unknown,
  phase: BinaryReadPhase,
  range?: { offset: number; length: number },
): T {
  try {
    if (!object(error) || !phases.has(phase)) return error;
    const existing = diagnostics.get(error);
    if (existing) {
      // The actual inner view stays authoritative. A later resource boundary can
      // still supply its filename and a separately labelled outer cursor.
      if (existing.schemaVersion === 2 && existing.outerPhase === undefined) {
        const name = resourceName(source), snapshot = streamSnapshot(source);
        const requestedOffset = offset(own(range, 'offset')), requestedLength = size(own(range, 'length'));
        diagnostics.set(error, Object.freeze({ ...existing, outerPhase: phase,
          ...(existing.resourceName || !name ? {} : { resourceName: name }),
          ...(name === undefined ? {} : { outerResourceName: name }),
          ...(snapshot.position === undefined ? {} : { outerPosition: snapshot.position }),
          ...(snapshot.logicalBytes === undefined ? {} : { outerLogicalBytes: snapshot.logicalBytes }),
          ...(snapshot.byteOffset === undefined ? {} : { outerByteOffset: snapshot.byteOffset }),
          ...(requestedOffset === undefined ? {} : { requestedOffset }),
          ...(requestedLength === undefined ? {} : { requestedLength }),
        }));
      } else if (existing.schemaVersion === 2 && !existing.resourceName) {
        const name = resourceName(source);
        if (name) diagnostics.set(error, Object.freeze({ ...existing, resourceName: name }));
      }
      return error;
    }
    const stream = own(source, 'stream');
    const filename = own(source, 'filename');
    const byteOffset = size(own(stream, '_byteOffset'));
    const end = size(own(stream, '_byteLength'));
    const logicalBytes = end !== undefined && byteOffset !== undefined ? size(end - byteOffset) : undefined;
    const position = offset(own(stream, 'position'));
    let dataViewBytes: number | undefined;
    const view = own(stream, '_dataView');
    if (object(view)) {
      try { dataViewBytes = size(viewByteLength.call(view)); } catch { /* Not a native DataView. */ }
    }
    const requestedOffset = offset(own(range, 'offset'));
    const requestedLength = size(own(range, 'length'));
    diagnostics.set(error, Object.freeze({
      schemaVersion: 1, phase,
      ...(typeof filename === 'string' && /^[A-Za-z0-9][A-Za-z0-9_.#-]{0,127}$/.test(filename) ? { resourceName: filename } : {}),
      ...(byteOffset === undefined ? {} : { byteOffset }),
      ...(logicalBytes === undefined ? {} : { logicalBytes }),
      ...(position === undefined ? {} : { position }),
      ...(dataViewBytes === undefined ? {} : { dataViewBytes }),
      ...(requestedOffset === undefined ? {} : { requestedOffset }),
      ...(requestedLength === undefined ? {} : { requestedLength }),
    }));
  } catch { /* Diagnostic enrichment must not replace the caller's original failure. */ }
  return error;
}

/** Called only in a parser's catch. It changes no bytes, cursor, read or thrown object. */
export function attachBinaryParserDiagnostic<T>(
  error: T,
  source: unknown,
  parser: BinaryParser,
  parserStage?: string,
  read?: { operation: BinaryReadOperation; width?: number; offset?: number },
): T {
  try {
    if (!object(error) || !parsers.has(parser)) return error;
    const existing = diagnostics.get(error);
    if (existing?.schemaVersion === 2) {
      const name = resourceName(source);
      if (!existing.resourceName && name) diagnostics.set(error, Object.freeze({ ...existing, resourceName: name }));
      return error;
    }
    const snapshot = streamSnapshot(source), stream = own(source, 'stream');
    const view = own(stream, '_dataView') ?? own(source, 'view');
    let buffer = own(stream, '_buffer') ?? own(source, 'buffer');
    if (buffer === undefined && object(view)) {
      try { buffer = viewBuffer.call(view); } catch { /* Not a native DataView. */ }
    }
    let bufferBytes: number | undefined, actualViewOffset: number | undefined;
    try { bufferBytes = size(bufferByteLength.call(buffer)); } catch { /* No native ArrayBuffer. */ }
    try { actualViewOffset = size(viewByteOffset.call(view)); } catch { /* No native DataView. */ }
    const name = resourceName(source) ?? existing?.resourceName;
    const operation = own(read, 'operation');
    const validRead = operations.has(operation as BinaryReadOperation);
    const width = validRead ? size(own(read, 'width')) : undefined;
    const explicitOffset = own(read, 'offset');
    const readOffset = validRead ? explicitOffset === undefined ? snapshot.position : offset(explicitOffset) : undefined;
    diagnostics.set(error, Object.freeze({ schemaVersion: 2, phase: 'binary-parser', parser,
      ...(name === undefined ? {} : { resourceName: name }), ...snapshot,
      ...(typeof parserStage === 'string' && /^[a-z][a-z0-9-]{0,47}$/.test(parserStage) ? { parserStage } : {}),
      ...(validRead ? { readOperation: operation as BinaryReadOperation } : {}),
      ...(width === undefined ? {} : { readWidth: width }),
      ...(readOffset === undefined ? {} : { readOffset }),
      ...(bufferBytes === undefined ? {} : { bufferBytes }),
      ...(actualViewOffset === undefined ? {} : { viewByteOffset: actualViewOffset }),
      ...(existing ? { outerPhase: existing.phase as BinaryReadPhase,
        ...(existing.resourceName === undefined ? {} : { outerResourceName: existing.resourceName }),
        ...(existing.position === undefined ? {} : { outerPosition: existing.position }),
        ...(existing.logicalBytes === undefined ? {} : { outerLogicalBytes: existing.logicalBytes }),
        ...(existing.byteOffset === undefined ? {} : { outerByteOffset: existing.byteOffset }),
        ...(existing.requestedOffset === undefined ? {} : { requestedOffset: existing.requestedOffset }),
        ...(existing.requestedLength === undefined ? {} : { requestedLength: existing.requestedLength }),
      } : {}),
    }));
  } catch { /* Preserve the original error even if diagnostic metadata is hostile. */ }
  return error;
}

export function getBinaryReadDiagnostic(error: unknown): Readonly<BinaryReadDiagnostic> | undefined {
  const visited = new Set<object>();
  try {
    for (let current = error; object(current) && visited.size < 8 && !visited.has(current); current = own(current, 'cause')) {
      visited.add(current);
      const diagnostic = diagnostics.get(current);
      if (diagnostic) return diagnostic;
    }
  } catch { /* A hostile cause descriptor is not part of the diagnostic payload. */ }
  return undefined;
}
