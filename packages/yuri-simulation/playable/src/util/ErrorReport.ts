import { getResourceLoadCaptureContext } from './Sentry';
import { getToyResourceStorageDiagnostic } from './StorageErrorDiagnostics';
import { getActiveRuntimeBattleSnapshot, getRuntimeErrorId, readDiagnosticErrors, redactDiagnosticText } from './RuntimeErrorSnapshot';
import { getVxlCacheDiagnostic } from '../diagnostics/VxlCacheDiagnostic';
import { getCommittedGeometryLocalDiagnostic } from '../diagnostics/CommittedGeometryLocalDiagnostic';
import { getGeometryCacheRepairDiagnostic } from '../diagnostics/GeometryCacheRepairDiagnostic';
import { getBinaryReadDiagnostic } from '../diagnostics/BinaryReadDiagnostic';
import { getGeometryCacheBodyDiagnostic } from '../diagnostics/GeometryCacheBodyDiagnostic';
import { getToyGeometryEnvironment } from '../diagnostics/ToyGeometryEnvironment';
import { isToyDiagnosticBuild } from '../diagnostics/ToyDiagnosticBuild';
import { resolveDiagnosticBuildVersion } from './diagnosticBuildVersion';

/** Only diagnostic snapshots enter the report, never the error's arbitrary object graph. */
export function formatErrorReport(error: unknown, message: string, context?: unknown): string {
  let remaining = 48000, nodes = 0, truncated = false;
  const copy = (value: unknown, depth = 0): unknown => {
    if (++nodes > 600 || depth > 7) { truncated = true; return '[truncated]'; }
    if (typeof value === 'string') {
      let clean: string;
      const trimmed = value.trim();
      // Storage diagnostics encode their bounded error/cleanup summaries as JSON strings.
      // Redact decoded fields so credential lines cannot consume JSON delimiters or stacks.
      if (value.length <= 65536 && ((trimmed.startsWith('{') && trimmed.endsWith('}')) ||
        (trimmed.startsWith('[') && trimmed.endsWith(']')))) {
        try { clean = JSON.stringify(copy(JSON.parse(value), depth)); }
        catch { clean = redactDiagnosticText(value); }
      } else clean = redactDiagnosticText(value);
      const limit = Math.min(8192, remaining);
      remaining -= Math.min(clean.length, limit);
      if (clean.length > limit) { truncated = true; return clean.slice(0, limit) + '\n[truncated]'; }
      return clean;
    }
    if (value === null || typeof value === 'boolean') return value;
    if (typeof value === 'number') return Number.isFinite(value) ? value : String(value);
    if (!value || typeof value !== 'object') return undefined;
    if (ArrayBuffer.isView(value) || value instanceof ArrayBuffer) return '[binary omitted]';
    const out: Record<string, unknown> | unknown[] = Array.isArray(value) ? [] : {};
    // Descriptor reads prevent toJSON/accessor execution on a supplied diagnostic context.
    const keys = Object.keys(value).slice(0, 64);
    if (Object.keys(value).length > keys.length) truncated = true;
    for (const key of keys) {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !('value' in descriptor)) continue;
      if (/password|token|authorization|cookie|playerName|roomId|ownerId|handle/i.test(key) &&
        !(key === 'fileHandleReturned' && typeof descriptor.value === 'boolean')) continue;
      // Byte counts are useful diagnostics; byte payloads and actual buffers are not.
      if (/buffer|payload|bytes$/i.test(key) && typeof descriptor.value !== 'number') continue;
      const item = copy(descriptor.value, depth + 1);
      if (item !== undefined) (out as Record<string, unknown>)[key] = item;
    }
    return out;
  };
  try {
    const currentOptions: Record<string, unknown> = {};
    for (const key of ['clientVersion', 'memoryCompression', 'compactPathfinding', 'ultraLowResources']) {
      const descriptor = context && typeof context === 'object' ? Object.getOwnPropertyDescriptor(context, key) : undefined;
      const value = descriptor && 'value' in descriptor ? descriptor.value : undefined;
      if (key === 'clientVersion' ? typeof value === 'string' : typeof value === 'boolean') currentOptions[key] = value;
    }
    const vxlCache = getVxlCacheDiagnostic(error);
    const toy = isToyDiagnosticBuild();
    const toyGeometry = toy && vxlCache;
    const toyStorageOperation = getToyResourceStorageDiagnostic(error);
    const report = copy({
      schemaVersion: 1, buildVersion: resolveDiagnosticBuildVersion(), timestamp: new Date().toISOString(),
      page: typeof location === 'undefined' ? undefined : location.origin + location.pathname,
      message, reportId: getRuntimeErrorId(error), errors: readDiagnosticErrors(error), currentOptions,
      battle: getActiveRuntimeBattleSnapshot(),
      resource: getResourceLoadCaptureContext(error), vxlCache,
      binaryRead: getBinaryReadDiagnostic(error), geometryStorage: getCommittedGeometryLocalDiagnostic(error),
      geometryRepair: getGeometryCacheRepairDiagnostic(error),
      ...(toyGeometry ? {
        geometryCacheBody: getGeometryCacheBodyDiagnostic(error), geometryEnvironment: getToyGeometryEnvironment(),
      } : {}),
      ...(toyStorageOperation ? { toyStorageOperation, toyStorageEnvironment: getToyGeometryEnvironment() } : {}),
    }) as Record<string, unknown>;
    if (truncated) report.truncated = true;
    return 'RA2Web 错误信息\n' + JSON.stringify(report, null, 2);
  } catch {
    return 'RA2Web 错误信息\n' + redactDiagnosticText(message).slice(0, 2048) + '\n部分诊断信息无法读取。';
  }
}
