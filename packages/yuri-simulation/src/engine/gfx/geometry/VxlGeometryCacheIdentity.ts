import type { VxlFile } from '../../../data/VxlFile';
import type { VirtualFile } from '../../../data/vfs/VirtualFile';
import { StreamingSha256 } from '../../../util/StreamingSha256';

/** Bump these only when the builder meaning or serialized codec changes. */
export const VXL_GEOMETRY_NORMAL_BUILDER_VERSION = 1;
export const VXL_GEOMETRY_COMPACT_BUILDER_VERSION = 2;
export const VXL_GEOMETRY_BUILDER_VERSION = VXL_GEOMETRY_NORMAL_BUILDER_VERSION;
export const VXL_GEOMETRY_CODEC_VERSION = 1;
export const MAX_GEOMETRY_CACHE_SECTIONS = 0xffff;

export interface VxlGeometrySourceIdentity {
  readonly sha256: string;
  readonly bytes: number;
}

export interface VxlGeometryCacheSectionIdentity {
  readonly index: number;
  readonly name: string;
}

export interface VxlGeometryCacheIdentity {
  readonly schema: 2;
  readonly key: string;
  readonly sourceSha256: string;
  readonly sourceBytes: number;
  readonly vxlFileName: string;
  readonly modIdentity: string;
  readonly modelQuality: number;
  readonly builderVersion: number;
  readonly codecVersion: number;
  readonly sections: readonly VxlGeometryCacheSectionIdentity[];
}

export class VxlGeometryCacheIdentityError extends Error {
  override name = 'VxlGeometryCacheIdentityError';
}

const sources = new WeakMap<object, Readonly<VxlGeometrySourceIdentity>>();
const encoder = new TextEncoder();

/** The view is borrowed for this call only; no input bytes or handles are retained. */
export function geometryCacheSha256(input: ArrayBuffer | ArrayBufferView): string {
  const bytes = input instanceof ArrayBuffer
    ? new Uint8Array(input)
    : new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  if (!(bytes.buffer instanceof ArrayBuffer))
    throw new VxlGeometryCacheIdentityError('Geometry cache identity requires unshared bytes');
  const hash = new StreamingSha256();
  hash.update(bytes);
  return hash.digestHex();
}

/**
 * Capture the actual winning logical file, before the parser advances its cursor.
 * dataView.buffer intentionally avoids DataStream.buffer's trimming getter.
 * An unreadable view leaves identity unknown; it does not change parser behavior.
 */
export function captureVxlGeometrySourceIdentity(owner: object, file: VirtualFile): void {
  sources.delete(owner);
  try {
    const stream = file.stream;
    const bytes = new Uint8Array(stream.dataView.buffer, stream.byteOffset, stream.byteLength);
    sources.set(owner, Object.freeze({ sha256: geometryCacheSha256(bytes), bytes: bytes.byteLength }));
  } catch { /* A missing source binding cannot be invented from filename or CRC32. */ }
}

/** Reusing a VxlFile with plain worker data must not retain another source's hash. */
export function forgetVxlGeometrySourceIdentity(owner: object): void {
  sources.delete(owner);
}

export function getVxlGeometrySourceIdentity(owner: object): Readonly<VxlGeometrySourceIdentity> | undefined {
  return sources.get(owner);
}

function logicalName(value: unknown, maximum: number, empty = false): value is string {
  return typeof value === 'string' && (empty || value.length > 0) && value.length <= maximum &&
    !/[\x00-\x1f\x7f/\\]/.test(value);
}

function identityFields(identity: Omit<VxlGeometryCacheIdentity, 'key'>): Omit<VxlGeometryCacheIdentity, 'key'> {
  if (identity.schema !== 2 || !/^[0-9a-f]{64}$/.test(identity.sourceSha256) ||
    !Number.isSafeInteger(identity.sourceBytes) || identity.sourceBytes < 1 ||
    !logicalName(identity.vxlFileName, 160) || !identity.vxlFileName.toLowerCase().endsWith('.vxl') ||
    !logicalName(identity.modIdentity, 96, true) ||
    !Number.isSafeInteger(identity.modelQuality) || identity.modelQuality < 0 || identity.modelQuality > 1 ||
    (identity.builderVersion !== VXL_GEOMETRY_NORMAL_BUILDER_VERSION && identity.builderVersion !== VXL_GEOMETRY_COMPACT_BUILDER_VERSION) ||
    identity.codecVersion !== VXL_GEOMETRY_CODEC_VERSION ||
    !Array.isArray(identity.sections) || identity.sections.length < 1 || identity.sections.length > MAX_GEOMETRY_CACHE_SECTIONS)
    throw new VxlGeometryCacheIdentityError('Invalid source-bound VXL geometry cache identity');
  const sections = identity.sections.map((section, index) => {
    if (!section || section.index !== index || !logicalName(section.name, 64, true))
      throw new VxlGeometryCacheIdentityError('Geometry sections must preserve the source index and logical name');
    return Object.freeze({ index, name: section.name });
  });
  return {
    schema: 2, sourceSha256: identity.sourceSha256, sourceBytes: identity.sourceBytes,
    vxlFileName: identity.vxlFileName, modIdentity: identity.modIdentity,
    modelQuality: identity.modelQuality, builderVersion: identity.builderVersion,
    codecVersion: identity.codecVersion, sections: Object.freeze(sections),
  };
}

/** Canonical field order is part of the version-2 key and manifest contract. */
export function geometryCacheIdentityJson(identity: Omit<VxlGeometryCacheIdentity, 'key'>): string {
  return JSON.stringify(identityFields(identity));
}

export function validateVxlGeometryCacheIdentity(identity: VxlGeometryCacheIdentity): VxlGeometryCacheIdentity {
  const fields = identityFields(identity);
  const key = geometryCacheSha256(encoder.encode(JSON.stringify(fields)));
  if (identity.key !== key) throw new VxlGeometryCacheIdentityError('Geometry cache key differs from its source identity');
  return Object.freeze({ ...fields, key });
}

export function createGeometryCacheIdentity(
  file: VxlFile,
  vxlFileName: string,
  activeMod: string | undefined,
  modelQuality: number,
  builderVersion = VXL_GEOMETRY_NORMAL_BUILDER_VERSION,
): VxlGeometryCacheIdentity {
  const source = sources.get(file);
  if (!source) throw new VxlGeometryCacheIdentityError('Actual VXL source bytes are unavailable for geometry cache publication');
  const fields = identityFields({
    schema: 2, sourceSha256: source.sha256, sourceBytes: source.bytes,
    vxlFileName, modIdentity: activeMod ?? '', modelQuality,
    builderVersion, codecVersion: VXL_GEOMETRY_CODEC_VERSION,
    sections: file.sections.map((section, index) => ({ index, name: section.name })),
  });
  return Object.freeze({ ...fields, key: geometryCacheSha256(encoder.encode(JSON.stringify(fields))) });
}
