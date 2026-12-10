import { Crc32 } from '../data/Crc32';
import type { DataStream } from '../data/DataStream';

/** Asset identities and measurements only. CRC32 is a content fingerprint, not a trust assertion. */
export interface VxlCacheDiagnostic {
  readonly schemaVersion: 1;
  readonly stage: 'open-directory' | 'open-cache' | 'read-cache' | 'deserialize-cache';
  readonly readPath: 'eager' | 'visible';
  readonly vxlFileName: string;
  readonly sectionName: string;
  readonly cacheFileName: string;
  readonly activeMod: string;
  readonly sourceIdentity: 'captured' | 'unknown';
  readonly sourceFileName?: string;
  readonly sourceArchive?: string;
  readonly sourceBytes?: number;
  readonly sourceCrc32?: number;
  readonly sectionIndex?: number;
  readonly cacheBytes?: number;
  readonly cacheCrc32?: number;
  readonly readStartPosition?: number;
  readonly streamPosition?: number;
  readonly streamByteLength?: number;
  readonly streamByteOffset?: number;
  readonly dataViewByteLength?: number;
  readonly cacheFormat?: 'legacy' | 'committed-v2' | 'indexeddb-v3';
  readonly cacheGeneration?: string;
  readonly cacheCommitStage?: 'read-marker' | 'read-manifest' | 'read-section' | 'validate-input' |
    'write-section' | 'verify-section' | 'write-manifest' | 'verify-manifest' |
    'publish-started' | 'published' | 'publication-unknown';
  readonly storedBytes?: number;
  readonly cacheAdapter?: 'native' | 'indexeddb' | 'cache';
  readonly cacheWriterStrategy?: 'async-create-writable' | 'native-sync-worker';
  readonly cacheSourceBinding?: 'captured' | 'legacy-unversioned';
  readonly legacyRepairReason?: 'zero-byte' | 'invalid-format' | 'requires-quality-rebuild';
  readonly cacheExpectedBytes?: number;
  readonly cacheMemberKind?: 'ready' | 'manifest' | 'section';
  readonly cacheSectionIndex?: number;
  readonly cachePriorVerification?: 'created-ready-verified-here' | 'reused-bytes-verified-here' |
    'publish-started-unconfirmed-here' | 'unavailable';
  readonly cachePriorAdapter?: 'native' | 'indexeddb' | 'cache';
  readonly cachePriorWriterStrategy?: 'async-create-writable' | 'native-sync-worker';
}

interface VxlSourceIdentity {
  readonly sourceIdentity: 'captured' | 'unknown';
  readonly sourceFileName?: string;
  readonly sourceArchive?: string;
  readonly sourceBytes?: number;
  readonly sourceCrc32?: number;
  readonly sectionIndex?: number;
}

const diagnosticSymbol = Symbol.for('ra2web.vxlCacheDiagnostic');
const errors = new WeakMap<object, Readonly<VxlCacheDiagnostic>>();
const archives = new WeakMap<object, string>();
const sections = new WeakMap<object, Readonly<VxlSourceIdentity>>();

function own(value: object, key: PropertyKey): unknown {
  const descriptor = Object.getOwnPropertyDescriptor(value, key);
  return descriptor && 'value' in descriptor ? descriptor.value : undefined;
}

function logicalName(value: unknown, max: number, allowHash = false): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= max &&
    value.trim() === value && !/[\x00-\x1f\x7f/\\:?*<>|]/.test(value) &&
    (allowHash || !value.includes('#')) && value !== '.' && value !== '..';
}

function archiveName(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 160 &&
    value.split('/').every(part => logicalName(part, 160, true));
}

/** Never runs accessors or retains an arbitrary supplied object graph. */
export function copyVxlCacheDiagnostic(value: unknown): Readonly<VxlCacheDiagnostic> | undefined {
  try {
    if (!value || typeof value !== 'object') return;
    const schemaVersion = own(value, 'schemaVersion'), stage = own(value, 'stage'), readPath = own(value, 'readPath');
    const vxlFileName = own(value, 'vxlFileName'), sectionName = own(value, 'sectionName');
    const cacheFileName = own(value, 'cacheFileName'), activeMod = own(value, 'activeMod'), sourceIdentity = own(value, 'sourceIdentity');
    if (schemaVersion !== 1 || typeof stage !== 'string' || !['open-directory', 'open-cache', 'read-cache', 'deserialize-cache'].includes(stage) ||
      (readPath !== 'eager' && readPath !== 'visible') || !logicalName(vxlFileName, 160, true) ||
      !vxlFileName.toLowerCase().endsWith('.vxl') || (sectionName !== '' && !logicalName(sectionName, 64, true)) ||
      !logicalName(cacheFileName, 256, true) ||
      (activeMod !== '<none>' && !logicalName(activeMod, 96, true)) ||
      (sourceIdentity !== 'captured' && sourceIdentity !== 'unknown')) return;
    const result: Record<string, string | number> = {
      schemaVersion, stage: stage as string, readPath, vxlFileName, sectionName, cacheFileName,
      activeMod: activeMod as string, sourceIdentity,
    };
    const sourceFileName = own(value, 'sourceFileName'), sourceArchive = own(value, 'sourceArchive');
    if (sourceFileName !== undefined) {
      if (!logicalName(sourceFileName, 160, true) || !sourceFileName.toLowerCase().endsWith('.vxl')) return;
      result.sourceFileName = sourceFileName;
    }
    if (sourceArchive !== undefined) {
      if (!archiveName(sourceArchive)) return;
      result.sourceArchive = sourceArchive;
    }
    for (const key of ['sourceBytes', 'sourceCrc32', 'sectionIndex', 'cacheBytes', 'cacheCrc32',
      'readStartPosition', 'streamPosition', 'streamByteLength', 'streamByteOffset', 'dataViewByteLength', 'storedBytes',
      'cacheExpectedBytes', 'cacheSectionIndex']) {
      const number = own(value, key);
      if (number === undefined) continue;
      const max = key.endsWith('Crc32') ? 0xffffffff : key === 'sectionIndex' ? 0xffff :
        key === 'cacheSectionIndex' ? 0xfffe : Number.MAX_SAFE_INTEGER;
      if (typeof number !== 'number' || !Number.isSafeInteger(number) || number < 0 || number > max) return;
      result[key] = number;
    }
    const scalarEnums: ReadonlyArray<readonly [string, readonly string[]]> = [
      ['cacheFormat', ['legacy', 'committed-v2', 'indexeddb-v3']],
      ['cacheCommitStage', ['read-marker', 'read-manifest', 'read-section', 'validate-input', 'write-section',
        'verify-section', 'write-manifest', 'verify-manifest', 'publish-started', 'published', 'publication-unknown']],
      ['cacheAdapter', ['native', 'indexeddb', 'cache']],
      ['cacheWriterStrategy', ['async-create-writable', 'native-sync-worker']],
      ['cacheSourceBinding', ['captured', 'legacy-unversioned']],
      ['legacyRepairReason', ['zero-byte', 'invalid-format', 'requires-quality-rebuild']],
      ['cacheMemberKind', ['ready', 'manifest', 'section']],
      ['cachePriorVerification', ['created-ready-verified-here', 'reused-bytes-verified-here',
        'publish-started-unconfirmed-here', 'unavailable']],
      ['cachePriorAdapter', ['native', 'indexeddb', 'cache']],
      ['cachePriorWriterStrategy', ['async-create-writable', 'native-sync-worker']],
    ];
    for (const [key, choices] of scalarEnums) {
      const field = own(value, key);
      if (field === undefined) continue;
      if (typeof field !== 'string' || !choices.includes(field)) return;
      result[key] = field;
    }
    const generation = own(value, 'cacheGeneration');
    if (generation !== undefined) {
      if (typeof generation !== 'string' || !/^[a-f0-9]{32}$/.test(generation)) return;
      result.cacheGeneration = generation;
    }
    if (sourceIdentity === 'captured' &&
      (result.sourceFileName === undefined || result.sourceBytes === undefined || result.sourceCrc32 === undefined)) return;
    return Object.freeze(result) as unknown as Readonly<VxlCacheDiagnostic>;
  } catch { return undefined; }
}

/** Preserve the original thrown error and stack, including non-extensible native errors. */
export function attachVxlCacheDiagnostic<T>(error: T, diagnostic: VxlCacheDiagnostic): T {
  try {
    if (!error || (typeof error !== 'object' && typeof error !== 'function')) return error;
    const copy = copyVxlCacheDiagnostic(diagnostic);
    if (!copy) return error;
    errors.set(error, copy);
    const existing = Object.getOwnPropertyDescriptor(error, diagnosticSymbol);
    if ((!existing && Object.isExtensible(error)) || existing?.configurable) {
      Object.defineProperty(error, diagnosticSymbol, { configurable: true, value: copy });
    }
  } catch { /* Optional diagnostics must not replace the operation's original failure. */ }
  return error;
}

export function getVxlCacheDiagnostic(error: unknown): Readonly<VxlCacheDiagnostic> | undefined {
  try {
    const visited = new Set<object>();
    let current = error;
    for (let depth = 0; depth < 8 && current && typeof current === 'object' && !visited.has(current); depth++) {
      visited.add(current);
      const diagnostic = errors.get(current) ?? copyVxlCacheDiagnostic(own(current, diagnosticSymbol));
      if (diagnostic) return diagnostic;
      current = own(current, 'cause');
    }
  } catch { return undefined; }
}

/** Called only for the actual winning VFS archive, before the resource is parsed. */
export function registerVxlFileArchive(file: object, name: string): void {
  try { if (archiveName(name)) archives.set(file, name); } catch { /* Metadata only. */ }
}

/** Reads existing resident bytes without a second I/O, allocation, seek, or stream.buffer getter. */
export function captureVxlSourceIdentity(file: { filename: string; stream: DataStream }): Readonly<VxlSourceIdentity> {
  const sourceArchive = archives.get(file);
  try {
    const { stream } = file;
    const bytes = new Uint8Array(stream.dataView.buffer, stream.byteOffset, stream.byteLength);
    return Object.freeze({ sourceIdentity: 'captured', sourceFileName: file.filename,
      sourceBytes: bytes.byteLength, sourceCrc32: Crc32.calculateCrc(bytes),
      ...(sourceArchive === undefined ? {} : { sourceArchive }) });
  } catch {
    return Object.freeze({ sourceIdentity: 'unknown', ...(sourceArchive === undefined ? {} : { sourceArchive }) });
  }
}

export function registerVxlSectionSource(section: object, source: Readonly<VxlSourceIdentity>, sectionIndex: number): void {
  sections.set(section, Object.freeze({ ...source, sectionIndex }));
}

export function getVxlSectionSource(section: object): Readonly<VxlSourceIdentity> {
  return sections.get(section) ?? { sourceIdentity: 'unknown' };
}

/** On failures only; never changes position or trims/copies the backing allocation. */
export function captureVxlCacheStream(stream: DataStream): Partial<VxlCacheDiagnostic> {
  const result: { -readonly [K in keyof VxlCacheDiagnostic]?: VxlCacheDiagnostic[K] } = {};
  try {
    result.streamPosition = stream.position;
    result.streamByteLength = stream.byteLength;
    result.streamByteOffset = stream.byteOffset;
    result.dataViewByteLength = stream.dataView.byteLength;
    result.cacheCrc32 = Crc32.calculateCrc(new Uint8Array(stream.dataView.buffer, stream.byteOffset, stream.byteLength));
  } catch { /* A detached/unreadable view retains any measurements captured before it failed. */ }
  return result;
}
