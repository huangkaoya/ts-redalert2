import type { ResourceDiskSourceContext } from '../engine/gameRes/ResourceLoadContext';
import { primaryErrorChain } from '../util/StorageErrorDiagnostics';
import { isToyDiagnosticBuild } from './ToyDiagnosticBuild';

const streamingNamespace = 'werhd-streaming-resources';
const probeTimeoutMs = 400;
const probeLimit = 3;
const probeByteLimit = 32 * 1024;
let probesStarted = 0;

type ReadKind = 'index' | 'entry';
type ReadStep = 'slice' | 'array-buffer' | 'length-check' | 'resident-install';
type ProbeStep = 'get-root' | 'get-directory' | 'get-file-handle' | 'get-file' | 'size-check' | 'range-read';
type ProbeResult = 'readable' | 'short-read' | 'different-size' | 'error' | 'timeout' | 'unavailable' | 'limited' | 'not-requested';

interface RootWitness {
  observedAt: number;
  lastModified?: number;
  lastReadAt?: number;
  indexReads: number;
  entryReads: number;
  probeStarted: boolean;
}

export interface IndexedReadWitness {
  readonly root: RootWitness;
  readonly depth: number;
}

interface IndexedReadLocation {
  readonly kind: ReadKind;
  readonly step: ReadStep;
  readonly sourceBytes: number;
  readonly readOffset: number;
  readonly readLength: number;
  readonly sliceBytes?: number;
  readonly receivedBytes?: number;
  readonly verifiedRefreshes?: number;
}

interface ReopenDiagnostic {
  readonly reopenResult: ProbeResult;
  readonly reopenStep?: ProbeStep;
  readonly reopenErrorName?: string;
  readonly reopenFileBytes?: number;
  readonly reopenReadBytes?: number;
  readonly reopenLastModifiedMatches?: boolean;
}

export type ToyIndexedReadDiagnostic = Readonly<IndexedReadLocation & ReopenDiagnostic & {
  schemaVersion: 1;
  rootReadOffset: number;
  nestedDepth: number;
  backingAgeMs: number;
  lastSuccessfulReadAgoMs?: number;
  priorIndexReads: number;
  priorEntryReads: number;
  originalErrorName?: string;
  visibility?: 'visible' | 'hidden';
}>;

const witnesses = new WeakMap<Blob, IndexedReadWitness>();
const diagnostics = new WeakMap<object, ToyIndexedReadDiagnostic>();

export function getIndexedReadWitness(blob: Blob, source?: Readonly<ResourceDiskSourceContext>): IndexedReadWitness | undefined {
  try {
    if (!isToyDiagnosticBuild() || source?.cacheNamespace !== streamingNamespace) return;
    const existing = witnesses.get(blob);
    if (existing || source.rootOffset !== 0 || source.parentArchive !== undefined) return existing;
    const modified = typeof File !== 'undefined' && blob instanceof File ? blob.lastModified : undefined;
    const witness = { root: { observedAt: performance.now(), lastModified: modified,
      indexReads: 0, entryReads: 0, probeStarted: false }, depth: 0 };
    witnesses.set(blob, witness);
    return witness;
  } catch { return; }
}

export function inheritIndexedReadWitness(child: Blob, witness: IndexedReadWitness): void {
  witnesses.set(child, { root: witness.root, depth: witness.depth + 1 });
}

export function noteIndexedReadSuccess(witness: IndexedReadWitness, kind: ReadKind): void {
  const root = witness.root;
  if (kind === 'index') root.indexReads++;
  else root.entryReads++;
  root.lastReadAt = performance.now();
}

function safeErrorName(error: unknown): string | undefined {
  try {
    const name = error instanceof Error || error instanceof DOMException ? error.name : undefined;
    return name && /^(?:[A-Za-z]{1,48}Error|Error)$/.test(name) ? name : undefined;
  } catch { return; }
}

async function observeFreshRead(source: Readonly<ResourceDiskSourceContext>, offset: number, length: number,
  rootWitness: RootWitness): Promise<ReopenDiagnostic> {
  if (rootWitness.probeStarted || probesStarted >= probeLimit || length < 1 || length > probeByteLimit ||
    !Number.isSafeInteger(offset) || offset < 0 || offset + length > source.storedBytes)
    return { reopenResult: 'limited' };
  if (typeof navigator === 'undefined' || typeof navigator.storage?.getDirectory !== 'function')
    return { reopenResult: 'unavailable' };

  // This read only observes the exact previously selected file. Its bytes are
  // never returned to the game, and it neither creates nor selects an entry.
  rootWitness.probeStarted = true;
  probesStarted++;
  let step: ProbeStep = 'get-root';
  let fileBytes: number | undefined;
  let lastModifiedMatches: boolean | undefined;
  let timedOut = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const observation = (reopenResult: ProbeResult, details?: Partial<ReopenDiagnostic>): ReopenDiagnostic => ({
    reopenResult, reopenStep: step, reopenFileBytes: fileBytes, reopenLastModifiedMatches: lastModifiedMatches, ...details,
  });
  try {
    return await Promise.race([
      (async () => {
        try {
          const opfs = await navigator.storage.getDirectory();
          if (timedOut) return observation('timeout');
          step = 'get-directory';
          const directory = await opfs.getDirectoryHandle(streamingNamespace);
          if (timedOut) return observation('timeout');
          step = 'get-file-handle';
          const handle = await directory.getFileHandle(source.dataBasename);
          if (timedOut) return observation('timeout');
          step = 'get-file';
          const file = await handle.getFile();
          if (timedOut) return observation('timeout');
          step = 'size-check';
          fileBytes = file.size;
          if (Number.isSafeInteger(rootWitness.lastModified) && Number.isSafeInteger(file.lastModified))
            lastModifiedMatches = rootWitness.lastModified === file.lastModified;
          if (fileBytes !== source.storedBytes) return observation('different-size');
          step = 'range-read';
          const bytes = await file.slice(offset, offset + length).arrayBuffer();
          return observation(bytes.byteLength === length ? 'readable' : 'short-read', { reopenReadBytes: bytes.byteLength });
        } catch (error) {
          return observation('error', { reopenErrorName: safeErrorName(error) });
        }
      })(),
      new Promise<ReopenDiagnostic>(resolve => {
        timer = setTimeout(() => {
          timedOut = true;
          resolve(observation('timeout'));
        }, probeTimeoutMs);
      }),
    ]);
  } finally { if (timer !== undefined) clearTimeout(timer); }
}

export async function noteToyIndexedReadFailure(error: unknown, source: Readonly<ResourceDiskSourceContext>,
  witness: IndexedReadWitness, location: IndexedReadLocation): Promise<void> {
  try {
    if (!error || typeof error !== 'object') return;
    const now = performance.now();
    const { root } = witness;
    const originalErrorName = safeErrorName(error);
    const rootReadOffset = source.rootOffset + location.readOffset;
    const visibility = typeof document !== 'undefined' && (document.visibilityState === 'visible' || document.visibilityState === 'hidden')
      ? document.visibilityState : undefined;
    const snapshot = {
      schemaVersion: 1 as const, ...location, rootReadOffset, nestedDepth: witness.depth, visibility, originalErrorName,
      backingAgeMs: Math.max(0, Math.round(now - root.observedAt)),
      lastSuccessfulReadAgoMs: root.lastReadAt === undefined ? undefined : Math.max(0, Math.round(now - root.lastReadAt)),
      priorIndexReads: root.indexReads, priorEntryReads: root.entryReads,
    };
    const reopen = location.step === 'array-buffer' && (originalErrorName === 'NotFoundError' || originalErrorName === 'NotReadableError')
      ? await observeFreshRead(source, rootReadOffset, location.readLength, root)
      : { reopenResult: 'not-requested' as const };
    diagnostics.set(error, Object.freeze({ ...snapshot, ...reopen }));
  } catch { /* The exact original failure remains the outcome of the archive read. */ }
}

export function getToyIndexedReadDiagnostic(error: unknown): ToyIndexedReadDiagnostic | undefined {
  if (!isToyDiagnosticBuild()) return;
  for (const cause of primaryErrorChain(error)) {
    const detail = diagnostics.get(cause);
    if (detail) return detail;
  }
}
