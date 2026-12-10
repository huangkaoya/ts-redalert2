import { openWritableFileStream, type FileStreamWriter } from './FileStreamWriter';
import { StorageCleanupError } from './StorageOperationError';
import { attachStorageRuntimeDiagnostic, getStorageRuntimeDiagnostic } from './StorageRuntimeDiagnostic';
import {
  attachToyStorageOperationDiagnostic, getToyStorageOperationDiagnostic, isToyStorageOperationDiagnosticsEnabled,
  toyStorageNamespace, toyStorageTarget, type ToyStorageOperationState,
} from './ToyStorageOperationDiagnostic';
import {
  isNativeDiskWriterResponse,
  getNativeDiskWriteContext,
  restoreNativeDiskWriterError,
  serializeNativeDiskWriterError,
  validateNativeDiskWriterPath,
  type NativeDiskWriterRequest,
  type NativeDiskWriterResponse,
} from './NativeDiskWriterProtocol';

interface PendingRequest {
  readonly id: number;
  readonly resolve: (response: NativeDiskWriterResponse) => void;
  readonly reject: (reason: unknown) => void;
}

class NativeSyncDiskFileWriter implements FileStreamWriter {
  private nextRequestId = 1;
  private nextSequence = 0;
  private pending: PendingRequest | undefined;
  private tail: Promise<void> = Promise.resolve();
  private state: 'open' | 'closing' | 'closed' | 'aborting' | 'aborted' | 'failed' = 'open';
  private failure: unknown;
  private disposed = false;
  private closing: Promise<void> | undefined;
  private aborting: Promise<void> | undefined;
  private abortReason: unknown;

  constructor(private readonly worker: Worker) {
    worker.addEventListener('message', this.onMessage);
    worker.addEventListener('error', this.onError);
    worker.addEventListener('messageerror', this.onMessageError);
  }

  async open(path: readonly string[]): Promise<void> {
    const response = await this.request({ type: 'open', requestId: this.nextRequestId++, path,
      ...(isToyStorageOperationDiagnosticsEnabled() ? {toyStorageDiagnostics: true as const} : {}) });
    if (response.type !== 'ready') {
      const error = new Error('Unexpected native disk writer open acknowledgement');
      this.fail(error);
      throw error;
    }
  }

  write(chunk: Uint8Array<ArrayBuffer>): Promise<void> {
    if (this.state !== 'open') return Promise.reject(this.failure ?? new Error('Native disk writer is not open'));
    if (!(chunk instanceof Uint8Array) || !(chunk.buffer instanceof ArrayBuffer))
      return Promise.reject(new TypeError('Native disk writer requires an unshared Uint8Array'));
    return this.enqueue(async () => {
      // Transfer a copy: neither an offset view nor the caller's cached bytes are detached.
      const copy = chunk.slice();
      const sequence = this.nextSequence++;
      const response = await this.request({ type: 'write', requestId: this.nextRequestId++, sequence, chunk: copy.buffer }, [copy.buffer]);
      if (response.type !== 'written' || response.sequence !== sequence || response.bytesWritten !== chunk.byteLength)
        throw new Error('Invalid native disk writer chunk acknowledgement');
    }, true);
  }

  close(): Promise<void> {
    if (this.closing) return this.closing;
    if (this.state === 'closed') return Promise.resolve();
    if (this.state !== 'open') return Promise.reject(this.failure ?? new Error('Native disk writer is not open'));
    this.state = 'closing';
    this.closing = this.enqueue(async () => {
      const response = await this.request({ type: 'close', requestId: this.nextRequestId++ });
      if (response.type !== 'closed') throw new Error('Invalid native disk writer close acknowledgement');
      this.state = 'closed';
      this.dispose();
    });
    return this.closing;
  }

  abort(reason?: unknown): Promise<void> {
    if (this.aborting) return this.aborting;
    if (this.disposed) return Promise.resolve();
    this.abortReason = reason ?? new Error('Native disk write aborted');
    this.state = 'aborting';
    this.aborting = this.tail.then(async () => {
      if (this.disposed) return;
      try {
        const response = await this.request({ type: 'abort', requestId: this.nextRequestId++, reason: serializeNativeDiskWriterError(this.abortReason) });
        if (response.type !== 'aborted') throw new Error('Invalid native disk writer abort acknowledgement');
        this.state = 'aborted';
      } catch (error) {
        this.fail(error);
        throw error;
      } finally { this.dispose(); }
    });
    return this.aborting;
  }

  private enqueue(operation: () => Promise<void>, cancelOnAbort = false): Promise<void> {
    const task = this.tail.then(async () => {
      if (this.state === 'failed') throw this.failure;
      if (cancelOnAbort && (this.state === 'aborting' || this.state === 'aborted')) throw this.abortReason;
      try { await operation(); }
      catch (error) { this.fail(error); throw error; }
    });
    this.tail = task.then(() => undefined, () => undefined);
    return task;
  }

  private request(message: NativeDiskWriterRequest, transfer: Transferable[] = []): Promise<NativeDiskWriterResponse> {
    if (this.disposed) return Promise.reject(this.failure ?? new Error('Native disk worker is terminated'));
    if (this.pending) return Promise.reject(new Error('Native disk worker already has an in-flight request'));
    return new Promise((resolve, reject) => {
      this.pending = { id: message.requestId, resolve, reject };
      try { this.worker.postMessage(message, transfer); }
      catch (error) { this.fail(error); }
    });
  }

  private readonly onMessage = (event: MessageEvent<unknown>): void => {
    const response = event.data;
    if (!isNativeDiskWriterResponse(response)) { this.fail(new TypeError('Malformed native disk writer response')); return; }
    if (response.type === 'fatal') { this.fail(this.workerFailure(response)); return; }
    const pending = this.pending;
    if (!pending || pending.id !== response.requestId) { this.fail(new Error('Unexpected native disk writer response ID')); return; }
    if (response.type === 'error') { this.fail(this.workerFailure(response)); return; }
    this.pending = undefined;
    pending.resolve(response);
  };

  private workerFailure(response: Extract<NativeDiskWriterResponse, { type: 'error' | 'fatal' }>): Error {
    const original = restoreNativeDiskWriterError(response.error);
    const error = response.cleanupError
      ? new StorageCleanupError(original, [restoreNativeDiskWriterError(response.cleanupError)], 'Native disk write and cleanup failed')
      : original;
    const context = getNativeDiskWriteContext(original);
    if (error !== original && context) Object.defineProperty(error, 'nativeDiskWriteContext', { value: context, enumerable: true });
    return error;
  }

  private readonly onError = (event: ErrorEvent): void => {
    this.fail(event.error ?? new Error(event.message || 'Native disk worker failed'));
  };

  private readonly onMessageError = (): void => {
    this.fail(new Error('Native disk worker response could not be deserialized'));
  };

  private fail(reason: unknown): void {
    if (this.disposed) return;
    attachStorageRuntimeDiagnostic(reason, getStorageRuntimeDiagnostic(this));
    this.failure = reason;
    this.state = 'failed';
    const pending = this.pending;
    this.pending = undefined;
    pending?.reject(reason);
    this.dispose();
  }

  private dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.worker.removeEventListener('message', this.onMessage);
    this.worker.removeEventListener('error', this.onError);
    this.worker.removeEventListener('messageerror', this.onMessageError);
    this.worker.terminate();
  }
}

export async function openNativeSyncDiskFileWriter(handle: FileSystemFileHandle): Promise<FileStreamWriter> {
  attachStorageRuntimeDiagnostic(handle, { writerStrategy: 'native-sync-worker' });
  let writer: NativeSyncDiskFileWriter | undefined;
  let diagnostic: ToyStorageOperationState | undefined;
  if (isToyStorageOperationDiagnosticsEnabled()) {
    let name: unknown;
    try { name = handle.name; } catch { /* Optional metadata never replaces the storage operation. */ }
    diagnostic = {schemaVersion: 1, phase: 'window-open', step: 'get-root', lastCompletedStep: null, ...toyStorageTarget(name)};
  }
  try {
    const root = await navigator.storage.getDirectory();
    if (diagnostic) { diagnostic.lastCompletedStep = 'get-root'; diagnostic.step = 'resolve-path'; }
    attachStorageRuntimeDiagnostic(handle, { adapter: 'native' });
    const path = validateNativeDiskWriterPath(await root.resolve(handle));
    if (diagnostic) { diagnostic.lastCompletedStep = 'resolve-path'; diagnostic.step = 'create-worker';
      diagnostic.pathDepth = path.length; diagnostic.namespace = toyStorageNamespace(path[0]); }
    const worker = new Worker(new URL('../../worker/nativeDiskWriter.worker.ts', import.meta.url), {
      type: 'module', name: 'ra2web-native-disk-writer',
    });
    writer = new NativeSyncDiskFileWriter(worker);
    if (diagnostic) { diagnostic.lastCompletedStep = 'create-worker'; diagnostic.step = 'worker-open'; }
    attachStorageRuntimeDiagnostic(writer, getStorageRuntimeDiagnostic(handle));
    await writer.open(path);
    return writer;
  } catch (error) {
    if (diagnostic && !getToyStorageOperationDiagnostic(error)) attachToyStorageOperationDiagnostic(error, diagnostic);
    attachStorageRuntimeDiagnostic(error, getStorageRuntimeDiagnostic(handle));
    if (writer) {
      try { await writer.abort(error); }
      catch (cleanup) {
        attachStorageRuntimeDiagnostic(cleanup, getStorageRuntimeDiagnostic(handle));
        throw new StorageCleanupError(error, [cleanup], 'Opening native disk writer and cleanup failed');
      }
    }
    throw error;
  }
}

export async function openNativeDiskFileWriter(handle: FileSystemFileHandle): Promise<FileStreamWriter> {
  if (typeof handle.createWritable === 'function') {
    attachStorageRuntimeDiagnostic(handle, { writerStrategy: 'async-create-writable' });
    try {
      const writer = await openWritableFileStream(handle);
      const trace = async (operation: () => Promise<void>): Promise<void> => {
        try { await operation(); }
        catch (error) { attachStorageRuntimeDiagnostic(error, getStorageRuntimeDiagnostic(handle)); throw error; }
      };
      const traced: FileStreamWriter = {
        write: chunk => trace(() => writer.write(chunk)),
        close: () => trace(() => writer.close()),
        abort: reason => trace(() => writer.abort(reason)),
      };
      attachStorageRuntimeDiagnostic(traced, getStorageRuntimeDiagnostic(handle));
      return traced;
    } catch (error) { attachStorageRuntimeDiagnostic(error, getStorageRuntimeDiagnostic(handle)); throw error; }
  }
  return openNativeSyncDiskFileWriter(handle);
}
