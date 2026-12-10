import {
  parseNativeDiskWriterRequest,
  isNativeDiskSyncFileHandle,
  serializeNativeDiskWriterError,
  type NativeDiskWriteContext,
  type NativeDiskWriteStage,
  type NativeDiskWriterRequest,
  type NativeDiskSyncAccessHandle,
  type NativeDiskWriterResponse,
} from '../data/vfs/NativeDiskWriterProtocol';
import {
  configureToyStorageOperationDiagnostics, isToyStorageOperationDiagnosticsEnabled, toyStorageNamespace, toyStorageTarget,
  type ToyStorageOperationState, type ToyStorageOperationStep,
} from '../data/vfs/ToyStorageOperationDiagnostic';

let access: NativeDiskSyncAccessHandle | undefined;
let state: 'initial' | 'open' | 'terminal' = 'initial';
let nextSequence = 0;
let offset = 0;
let tail: Promise<void> = Promise.resolve();
let pathDepth: number | null = null;
let basename: string | null = null;
let diagnostic: ToyStorageOperationState | undefined;
function step(value: ToyStorageOperationStep): void { if (diagnostic) diagnostic.step = value; }
function completed(value: ToyStorageOperationStep): void { if (diagnostic) diagnostic.lastCompletedStep = value; }

function context(stage: NativeDiskWriteStage, request?: NativeDiskWriterRequest): NativeDiskWriteContext {
  return { schemaVersion: 1, stage, requestType: request?.type ?? null, requestId: request?.requestId ?? null,
    pathDepth, basename, sequence: request?.type === 'write' ? request.sequence : null, offset };
}

function post(response: NativeDiskWriterResponse): void { self.postMessage(response); }

async function closeOwnedHandle(): Promise<void> {
  const owned = access;
  access = undefined;
  if (owned) await owned.close();
}

async function fail(reason: unknown, requestId?: number, operationContext?: NativeDiskWriteContext): Promise<void> {
  state = 'terminal';
  const failureDiagnostic = diagnostic && {...diagnostic};
  let cleanupError: unknown;
  try { await closeOwnedHandle(); } catch (error) { cleanupError = error; }
  const detail = {
    error: serializeNativeDiskWriterError(reason, operationContext, failureDiagnostic),
    ...(cleanupError === undefined ? {} : { cleanupError: serializeNativeDiskWriterError(cleanupError,
      operationContext && { ...operationContext, stage: 'cleanup-close', offset },
      failureDiagnostic && {...failureDiagnostic, step: 'cleanup-close'}) }),
  };
  post(requestId === undefined ? { type: 'fatal', ...detail } : { type: 'error', requestId, ...detail });
  self.close();
}

async function processRequest(data: unknown): Promise<void> {
  if (state === 'terminal') return;
  let requestId: number | undefined;
  let request: NativeDiskWriterRequest | undefined;
  let stage: NativeDiskWriteStage = 'parse-request';
  try {
    request = parseNativeDiskWriterRequest(data);
    requestId = request.requestId;
    stage = 'validate-state';
    if (request.type === 'open') {
      if (state === 'initial') {
        configureToyStorageOperationDiagnostics(request.toyStorageDiagnostics === true);
        if (isToyStorageOperationDiagnosticsEnabled()) diagnostic = {schemaVersion: 1, phase: 'worker-operation',
          step: 'get-root', lastCompletedStep: null, namespace: toyStorageNamespace(request.path[0]),
          ...toyStorageTarget(request.path[request.path.length - 1]), pathDepth: request.path.length,
          completedDirectories: 0, fileHandleReturned: false};
      }
      if (state !== 'initial') throw new Error('Native disk writer is already initialized');
      pathDepth = request.path.length;
      const name = request.path[request.path.length - 1]!;
      basename = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(name) ? name : null;
      stage = 'get-root';
      step('get-root');
      let directory = await navigator.storage.getDirectory();
      completed('get-root');
      for (const component of request.path.slice(0, -1)) {
        stage = 'get-directory';
        step('get-directory');
        directory = await directory.getDirectoryHandle(component);
        completed('get-directory');
        if (diagnostic) diagnostic.completedDirectories++;
      }
      const fileName = request.path[request.path.length - 1]!;
      stage = 'get-file';
      step('get-file');
      const file = await directory.getFileHandle(fileName);
      completed('get-file');
      if (diagnostic) diagnostic.fileHandleReturned = true;
      stage = 'create-sync-access-handle';
      step('check-sync-access-method');
      const supported = isNativeDiskSyncFileHandle(file);
      if (diagnostic) diagnostic.syncAccessAvailable = supported;
      completed('check-sync-access-method');
      if (!supported) throw new TypeError('Native OPFS synchronous access is unavailable in this worker');
      step('create-sync-access-handle');
      access = await file.createSyncAccessHandle();
      completed('create-sync-access-handle');
      stage = 'truncate';
      step('truncate');
      await access.truncate(0);
      completed('truncate');
      state = 'open';
      post({ type: 'ready', requestId });
      return;
    }
    if (state !== 'open' || !access) throw new Error('Native disk writer is not initialized');
    if (request.type === 'write') {
      stage = 'write';
      step('write');
      if (request.sequence !== nextSequence) throw new Error('Unexpected native disk writer chunk sequence');
      const chunk = new Uint8Array(request.chunk);
      let written = 0;
      while (written < chunk.byteLength) {
        const count = access.write(chunk.subarray(written), { at: offset });
        if (!Number.isSafeInteger(count) || count <= 0 || count > chunk.byteLength - written)
          throw new Error('Native OPFS write made invalid progress');
        if (!Number.isSafeInteger(offset + count)) throw new RangeError('Native OPFS file offset exceeds the supported range');
        offset += count;
        written += count;
      }
      nextSequence++;
      completed('write');
      post({ type: 'written', requestId, sequence: request.sequence, bytesWritten: written });
      return;
    }
    if (request.type === 'close') {
      stage = 'flush';
      step('flush');
      await access.flush();
      completed('flush');
      stage = 'close';
      step('close');
      await closeOwnedHandle();
      completed('close');
      state = 'terminal';
      post({ type: 'closed', requestId });
      self.close();
      return;
    }
    stage = 'abort-close';
    step('abort-close');
    await closeOwnedHandle();
    completed('abort-close');
    state = 'terminal';
    post({ type: 'aborted', requestId });
    self.close();
  } catch (error) { await fail(error, requestId, context(stage, request)); }
}

self.addEventListener('message', (event: MessageEvent<unknown>) => {
  tail = tail.then(() => processRequest(event.data));
});
self.addEventListener('messageerror', () => {
  tail = tail.then(() => fail(new Error('Native disk writer request could not be deserialized'), undefined, context('messageerror')));
});
