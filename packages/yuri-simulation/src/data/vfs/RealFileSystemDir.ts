import * as stringUtils from '../../util/string';
import { FileNotFoundError } from './FileNotFoundError';
import { IOError } from './IOError';
import { NameNotAllowedError } from './NameNotAllowedError';
import { StorageQuotaError } from './StorageQuotaError';
import { VirtualFile } from './VirtualFile';
import { openWritableFileStream, type FileStreamWriter, type FileStreamWriterFactory } from './FileStreamWriter';
import { StorageCleanupError, StorageOperationError, StreamReadError, getNativeErrorName, storageOperationError } from './StorageOperationError';
import { attachStorageRuntimeDiagnostic, getStorageRuntimeDiagnostic, type StorageRuntimeDiagnostic } from './StorageRuntimeDiagnostic';
import { inheritGeometryFileReadScope, observeGeometryManifestFileRead } from './GeometryFileReadObservation';
import {
  attachToyStorageOperationDiagnostic, attachToyStorageTarget, getToyStorageOperationDiagnostic,
  isToyStorageOperationDiagnosticsEnabled, toyStorageNamespace, toyStorageTarget,
  type ToyStorageOperationState, type ToyStorageOperationStep,
} from './ToyStorageOperationDiagnostic';

const equalsIgnoreCase = stringUtils.equalsIgnoreCase as (left: string, right: string) => boolean;

interface IterableDirectoryHandle extends FileSystemDirectoryHandle {
  keys(): AsyncIterableIterator<string>;
  values(): AsyncIterableIterator<FileSystemDirectoryHandle | FileSystemFileHandle>;
}

function hasErrorName(error: unknown, name: string): boolean {
  return (
    error instanceof DOMException
      ? error.name === name
      : typeof error === 'object' &&
        error !== null &&
        'name' in error &&
        (error as { name: unknown }).name === name
  );
}

function isNotAllowedNameError(error: unknown): boolean {
  return error instanceof TypeError && error.message.includes('not allowed');
}

type WritableFileData = File | VirtualFile;

/** Observe the same iterator operations, retaining for-await's async/sync value semantics. */
function observedDirectoryIterator<T>(source: AsyncIterable<T>, stage: (value: 'get-iterator' | 'next' | 'return') => void,
  diagnostic?: ToyStorageOperationState): AsyncIterable<T> {
  const step = (value: ToyStorageOperationStep): void => { if (diagnostic) diagnostic.step = value; };
  const completed = (value: ToyStorageOperationStep): void => { if (diagnostic) diagnostic.lastCompletedStep = value; };
  stage('get-iterator');
  step('get-async-iterator-method');
  const asyncMethod = source[Symbol.asyncIterator];
  completed('get-async-iterator-method');
  const wrap = (iterator: Iterator<T> | AsyncIterator<T>) => {
    step('get-next-method');
    const next = iterator.next;
    completed('get-next-method');
    return {
      next(...args: [] | [undefined]) {
        stage('next'); step('call-next');
        if (diagnostic) diagnostic.nextCalls = Math.min(Number.MAX_SAFE_INTEGER, diagnostic.nextCalls + 1);
        const result = next.apply(iterator, args);
        completed('call-next'); step('await-next'); return result;
      },
      return(...args: [] | [unknown]) {
        stage('return');
        step('get-return-method');
        const close = iterator.return;
        completed('get-return-method');
        if (close == null) return { done: true, value: args[0] };
        step('call-return'); const result = close.apply(iterator, args);
        completed('call-return'); step('await-return'); return result;
      },
    };
  };
  if (asyncMethod != null) {
    step('call-async-iterator'); const raw = asyncMethod.call(source); completed('call-async-iterator');
    const iterator = wrap(raw);
    return { [Symbol.asyncIterator]: () => iterator as AsyncIterator<T> };
  }
  // for-await also accepts a synchronous iterable. Let the language perform its
  // AsyncFromSync conversion so rejected yielded values keep their semantics.
  step('get-sync-iterator-method'); const syncMethod = (source as unknown as Iterable<T>)[Symbol.iterator];
  completed('get-sync-iterator-method'); step('call-sync-iterator');
  const raw = syncMethod.call(source); completed('call-sync-iterator'); const iterator = wrap(raw);
  return { [Symbol.iterator]: () => iterator } as unknown as AsyncIterable<T>;
}

export class RealFileSystemDir {
  private readonly handle: IterableDirectoryHandle;

  constructor(
    handle: FileSystemDirectoryHandle,
    private readonly caseSensitive = false,
    private readonly openStreamWriter: FileStreamWriterFactory = openWritableFileStream,
  ) {
    this.handle = handle as IterableDirectoryHandle;
    attachStorageRuntimeDiagnostic(this, getStorageRuntimeDiagnostic(handle));
  }

  private noteFailure(error: unknown, detail?: Partial<StorageRuntimeDiagnostic>): void {
    attachStorageRuntimeDiagnostic(error, { ...getStorageRuntimeDiagnostic(this), ...getStorageRuntimeDiagnostic(error), ...detail });
  }

  private toyDirectoryDiagnostic(method: 'keys' | 'values'): ToyStorageOperationState | undefined {
    if (!isToyStorageOperationDiagnosticsEnabled()) return;
    let name: unknown;
    try { name = this.handle.name; } catch { /* Optional names never replace an operation. */ }
    return {schemaVersion: 1, phase: 'directory-enumeration', step: 'create-iterator', lastCompletedStep: null,
      namespace: toyStorageNamespace(name), iteratorMethod: method, nextCalls: 0, fulfilledNextCalls: 0,
      returnedEntries: 0, yieldedEntries: 0, emptySoFar: true};
  }

  get name(): string {
    return this.handle.name;
  }

  async *getEntries(): AsyncGenerator<string> {
    let directoryStage: StorageRuntimeDiagnostic['directoryStage'] = 'create-iterator';
    let returned = 0;
    let consumerFailure: unknown;
    const diagnostic = this.toyDirectoryDiagnostic('keys');
    try {
      const source = this.handle.keys();
      if (diagnostic) diagnostic.lastCompletedStep = 'create-iterator';
      const entries = observedDirectoryIterator(source, stage => { directoryStage = stage; }, diagnostic);
      for await (const entry of entries) {
        returned = Math.min(Number.MAX_SAFE_INTEGER, returned + 1);
        if (diagnostic) { diagnostic.lastCompletedStep = 'await-next'; diagnostic.step = 'yield-entry';
          diagnostic.fulfilledNextCalls = returned; diagnostic.returnedEntries = returned;
          diagnostic.yieldedEntries = returned; diagnostic.emptySoFar = false; }
        try { yield entry; }
        catch (error) { consumerFailure = error; throw error; }
      }
    } catch (error) {
      if (diagnostic && error !== consumerFailure) attachToyStorageOperationDiagnostic(error, diagnostic);
      this.noteFailure(error, error === consumerFailure ? undefined : {
        directoryMethod: 'keys', directoryStage, directoryReturnedEntries: returned, directoryYieldedEntries: returned,
      });
      if (hasErrorName(error, 'NotFoundError'))
        throw new FileNotFoundError(`Directory "${this.handle.name}" not found`, {
          cause: error,
        });
      if (error instanceof DOMException)
        throw new IOError(`Directory "${this.handle.name}" could not be read (${error.name})`, {
          cause: error,
        });
      throw error;
    }
  }

  async listEntries(): Promise<string[]> {
    const entries: string[] = [];
    for await (const entry of this.getEntries()) entries.push(entry);
    return entries;
  }

  async *getFileHandles(): AsyncGenerator<FileSystemFileHandle> {
    let directoryStage: StorageRuntimeDiagnostic['directoryStage'] = 'create-iterator';
    let returned = 0;
    let yielded = 0;
    let consumerFailure: unknown;
    const diagnostic = this.toyDirectoryDiagnostic('values');
    try {
      const source = this.handle.values();
      if (diagnostic) diagnostic.lastCompletedStep = 'create-iterator';
      const entries = observedDirectoryIterator(source, stage => { directoryStage = stage; }, diagnostic);
      for await (const entry of entries) {
        returned = Math.min(Number.MAX_SAFE_INTEGER, returned + 1);
        if (diagnostic) { diagnostic.lastCompletedStep = 'await-next'; diagnostic.step = 'filter-entry-kind';
          diagnostic.fulfilledNextCalls = returned; diagnostic.returnedEntries = returned; diagnostic.emptySoFar = false; }
        if (entry.kind === 'file') {
          yielded = Math.min(Number.MAX_SAFE_INTEGER, yielded + 1);
          if (diagnostic) { diagnostic.step = 'yield-entry'; diagnostic.yieldedEntries = yielded; }
          try { yield entry as FileSystemFileHandle; }
          catch (error) { consumerFailure = error; throw error; }
        }
      }
    } catch (error) {
      if (diagnostic && error !== consumerFailure) attachToyStorageOperationDiagnostic(error, diagnostic);
      this.noteFailure(error, error === consumerFailure ? undefined : {
        directoryMethod: 'values', directoryStage, directoryReturnedEntries: returned, directoryYieldedEntries: yielded,
      });
      if (hasErrorName(error, 'NotFoundError'))
        throw new FileNotFoundError(`Directory "${this.handle.name}" not found`, {
          cause: error,
        });
      if (error instanceof DOMException)
        throw new IOError(`Directory "${this.handle.name}" could not be read (${error.name})`, {
          cause: error,
        });
      throw error;
    }
  }

  async *getRawFiles(): AsyncGenerator<File> {
    for await (const handle of this.getFileHandles()) {
      try { yield await handle.getFile(); }
      catch (error) { this.noteFailure(error); throw error; }
    }
  }

  async containsEntry(name: string): Promise<boolean> {
    return (await this.resolveEntryName(name)) !== undefined;
  }

  async resolveEntryName(name: string): Promise<string | undefined> {
    if (this.caseSensitive) {
      try {
        return (await this.handle.getFileHandle(name)).name;
      } catch (error) {
        this.noteFailure(error);
        if (!hasErrorName(error, 'NotFoundError') && !hasErrorName(error, 'TypeMismatchError')) throw error;
      }
      try {
        return (await this.handle.getDirectoryHandle(name)).name;
      } catch (error) {
        this.noteFailure(error);
        if (hasErrorName(error, 'NotFoundError')) return undefined;
        throw error;
      }
    }

    for await (const entry of this.getEntries()) {
      if (equalsIgnoreCase(entry, name)) return entry;
    }
  }

  async fixEntryCase(name: string): Promise<string> {
    if (!this.caseSensitive) {
      for await (const entry of this.getEntries()) {
        if (equalsIgnoreCase(entry, name)) {
          name = entry;
          break;
        }
      }
    }
    return name;
  }

  async getRawFile(name: string, caseSensitive = false, type?: string): Promise<File> {
    let fileHandle: FileSystemFileHandle;
    try {
      const resolvedName = caseSensitive ? name : await this.fixEntryCase(name);
      fileHandle = await this.handle.getFileHandle(resolvedName);
    } catch (error) {
      this.noteFailure(error);
      if (hasErrorName(error, 'NotFoundError'))
        throw new FileNotFoundError(`File "${name}" not found in directory "${this.handle.name}"`, {
          cause: error,
        });
      if (isNotAllowedNameError(error))
        throw new NameNotAllowedError(`File name "${name}" is not allowed`, {
          cause: error,
        });
      if (error instanceof DOMException)
        throw new IOError(`File "${name}" could not be read (${error.name})`, {
          cause: error,
        });
      throw error;
    }

    let file: File;
    try { file = await fileHandle.getFile(); }
    catch (error) { this.noteFailure(error); throw storageOperationError(error, 'read-file', name); }
    if (!type) observeGeometryManifestFileRead(file, fileHandle, this, getStorageRuntimeDiagnostic(this)?.adapter);
    return type
      ? new File([file], file.name, {
          type,
        })
      : file;
  }

  async openFile(name: string, caseSensitive = false): Promise<VirtualFile> {
    const file = await this.getRawFile(name, caseSensitive);
    return VirtualFile.fromRealFile(file);
  }

  /** Publish an already verified resource without opening an exclusive writer. */
  async createEmptyFile(name: string): Promise<void> {
    try {
      const entryName = await this.fixEntryCase(name);
      const handle = await this.handle.getFileHandle(entryName, { create: true });
      if ((await handle.getFile()).size !== 0) throw new Error('A resource commit marker must be empty');
    } catch (error) { this.noteFailure(error); throw error; }
  }

  /**
   * Streams a caller-owned file without accumulating a complete ArrayBuffer.
   * This layer releases stream/writer handles; the caller owns namespace rollback.
   */
  async writeFileStream(
    name: string,
    source: ReadableStream<Uint8Array>,
    onChunk?: (chunk: Uint8Array) => void,
  ): Promise<File> {
    const reader = source.getReader();
    let entryName: string | undefined;
    let fileHandle: FileSystemFileHandle | undefined;
    let writable: FileStreamWriter | undefined;
    let writerOpeningStarted = false;
    let closed = false;
    const diagnostic: ToyStorageOperationState | undefined = isToyStorageOperationDiagnosticsEnabled()
      ? {schemaVersion: 1, phase: 'stream-write', step: 'resolve-target-name', lastCompletedStep: null,
        inputName: toyStorageTarget(name).targetName, ...toyStorageTarget(name)} : undefined;
    try {
      try { entryName = await this.fixEntryCase(name); }
      catch (error) { throw storageOperationError(error, 'enumerate-directory', this.handle.name); }
      if (diagnostic) { diagnostic.lastCompletedStep = 'resolve-target-name'; diagnostic.step = 'create-target';
        Object.assign(diagnostic, toyStorageTarget(entryName)); }
      try { fileHandle = await this.handle.getFileHandle(entryName, { create: true }); }
      catch (error) { throw storageOperationError(error, 'create-file', name); }
      attachStorageRuntimeDiagnostic(fileHandle, getStorageRuntimeDiagnostic(this));
      if (diagnostic) { diagnostic.lastCompletedStep = 'create-target'; diagnostic.step = 'open-writer'; }
      try { writerOpeningStarted = true; writable = await this.openStreamWriter(fileHandle); }
      catch (error) { throw storageOperationError(error, 'open-writer', name); }
      if (diagnostic) diagnostic.lastCompletedStep = 'open-writer';
      for (;;) {
        let chunk: ReadableStreamReadResult<Uint8Array>;
        if (diagnostic) diagnostic.step = 'read-source';
        try { chunk = await reader.read(); }
        catch (error) { throw new StreamReadError(name, error); }
        if (diagnostic) diagnostic.lastCompletedStep = 'read-source';
        const { done, value } = chunk;
        if (done) break;
        onChunk?.(value);
        const buffer = value.buffer;
        if (!(buffer instanceof ArrayBuffer)) throw new Error('Native file streams require an unshared ArrayBuffer');
        if (diagnostic) diagnostic.step = 'write-chunk';
        try { await writable.write(new Uint8Array(buffer, value.byteOffset, value.byteLength)); }
        catch (error) { throw storageOperationError(error, 'write-stream', name); }
        if (diagnostic) diagnostic.lastCompletedStep = 'write-chunk';
      }
      if (diagnostic) diagnostic.step = 'close-writer';
      try { await writable.close(); }
      catch (error) { throw storageOperationError(error, 'close-writer', name); }
      closed = true;
      if (diagnostic) { diagnostic.lastCompletedStep = 'close-writer'; diagnostic.step = 'readback-file'; }
      try {
        const file = await fileHandle.getFile();
        // Only a successfully opened/closed writer can attest its strategy.
        // The original File/API result is retained; this is scalar side-table metadata.
        try {
          attachStorageRuntimeDiagnostic(file, {
            ...getStorageRuntimeDiagnostic(this),
            ...(this.openStreamWriter === openWritableFileStream ? { writerStrategy: 'async-create-writable' as const } : {}),
            ...getStorageRuntimeDiagnostic(fileHandle), ...getStorageRuntimeDiagnostic(writable),
          });
        } catch { /* Success metadata cannot turn a completed write into a failure. */ }
        return file;
      }
      catch (error) { throw storageOperationError(error, 'read-file', name); }
    } catch (error) {
      if (diagnostic) {
        if (!getToyStorageOperationDiagnostic(error)) attachToyStorageOperationDiagnostic(error, diagnostic);
        attachToyStorageTarget(error, name, entryName);
      }
      this.noteFailure(error, {
        ...(writerOpeningStarted && this.openStreamWriter === openWritableFileStream ? { writerStrategy: 'async-create-writable' as const } : {}),
        ...getStorageRuntimeDiagnostic(fileHandle), ...getStorageRuntimeDiagnostic(writable),
        ...getStorageRuntimeDiagnostic(error),
      });
      const cleanup = await Promise.allSettled([
        reader.cancel(error),
        ...(writable && !closed ? [writable.abort(error)] : []),
      ]);
      const failures: unknown[] = [];
      const primaryCauses = new Set<unknown>();
      let primary = error;
      while (primary !== undefined && !primaryCauses.has(primary)) {
        primaryCauses.add(primary);
        primary = primary instanceof Error ? primary.cause : undefined;
      }
      for (const result of cleanup) {
        if (result.status === 'rejected' && !primaryCauses.has(result.reason) && !failures.includes(result.reason)) {
          this.noteFailure(result.reason, getStorageRuntimeDiagnostic(error));
          failures.push(result.reason);
        }
      }
      // Only the owning cache transaction can decide whether the data may be
      // deleted. It also handles failures after close and publication races.
      if (failures.length) throw new StorageCleanupError(error, failures, `Streaming file "${name}" failed: ${String(error)}`);
      throw error;
    } finally {
      reader.releaseLock();
    }
  }

  async writeFile(file: WritableFileData, filename?: string): Promise<void> {
    const resolvedFilename = filename ?? (file instanceof File ? file.name : file.filename);
    try {
      const entryName = await this.fixEntryCase(resolvedFilename);
      await this.deleteFile(entryName, true);
      const fileHandle = await this.handle.getFileHandle(entryName, {
        create: true,
      });
      const writable = await fileHandle.createWritable();
      try {
        await writable.write(
          file instanceof File ? file : new Uint8Array(file.stream.buffer, file.stream.byteOffset, file.stream.byteLength),
        );
        await writable.close();
      } catch (error) {
        await writable.abort();
        throw error;
      }
    } catch (error) {
      this.noteFailure(error);
      if (hasErrorName(error, 'QuotaExceededError'))
        throw new StorageQuotaError({
          cause: error,
        });
      if (hasErrorName(error, 'NotFoundError'))
        throw new FileNotFoundError(`Directory "${this.handle.name}" not found`, {
          cause: error,
        });
      if (isNotAllowedNameError(error))
        throw new NameNotAllowedError(`File name "${resolvedFilename}" is not allowed`, {
          cause: error,
        });
      if (error instanceof DOMException)
        throw new IOError(`File "${resolvedFilename}" could not be written (${error.name})`, {
          cause: error,
        });
      throw error;
    }
  }

  async deleteFile(name: string, caseSensitive = false): Promise<void> {
    const resolvedName = caseSensitive ? name : await this.resolveEntryName(name);
    if (!resolvedName) return;

    try {
      await this.handle.removeEntry(resolvedName);
    } catch (error) {
      this.noteFailure(error);
      if (caseSensitive && hasErrorName(error, 'NotFoundError')) return;
      if (hasErrorName(error, 'QuotaExceededError'))
        throw new StorageQuotaError({
          cause: error,
        });
      if (isNotAllowedNameError(error))
        throw new NameNotAllowedError(`File name "${resolvedName}" is not allowed`, {
          cause: error,
        });
      if (error instanceof DOMException)
        throw new IOError(`File "${resolvedName}" could not be deleted (${error.name})`, {
          cause: error,
        });
      throw error;
    }
  }

  async getDirectory(name: string, caseSensitive = this.caseSensitive): Promise<RealFileSystemDir> {
    const resolvedName = caseSensitive ? name : await this.fixEntryCase(name);
    let directoryHandle: FileSystemDirectoryHandle;
    try {
      directoryHandle = await this.handle.getDirectoryHandle(resolvedName);
    } catch (error) {
      this.noteFailure(error);
      if (hasErrorName(error, 'NotFoundError'))
        throw new FileNotFoundError(`Directory "${name}" not found or parent directory "${this.handle.name}" is gone`, {
          cause: error,
        });
      if (isNotAllowedNameError(error))
        throw new NameNotAllowedError(`Directory name "${name}" is not allowed`, {
          cause: error,
        });
      if (error instanceof DOMException)
        throw new IOError(`Directory "${name}" could not be read (${error.name})`, {
          cause: error,
        });
      throw error;
    }
    attachStorageRuntimeDiagnostic(directoryHandle, getStorageRuntimeDiagnostic(this));
    const directory = new RealFileSystemDir(directoryHandle, caseSensitive, this.openStreamWriter);
    inheritGeometryFileReadScope(directory, this);
    return directory;
  }

  async getOrCreateDirectory(name: string, caseSensitive = this.caseSensitive): Promise<RealFileSystemDir> {
    const resolvedName = caseSensitive ? name : await this.fixEntryCase(name);
    try {
      const directoryHandle = await this.handle.getDirectoryHandle(resolvedName, { create: true });
      attachStorageRuntimeDiagnostic(directoryHandle, getStorageRuntimeDiagnostic(this));
      const directory = new RealFileSystemDir(
        directoryHandle,
        caseSensitive,
        this.openStreamWriter,
      );
      inheritGeometryFileReadScope(directory, this);
      return directory;
    } catch (error) {
      this.noteFailure(error);
      if (hasErrorName(error, 'QuotaExceededError'))
        throw new StorageQuotaError({
          cause: error,
        });
      if (hasErrorName(error, 'NotFoundError'))
        throw new FileNotFoundError(`Directory "${this.handle.name}" not found"`, {
          cause: error,
        });
      if (isNotAllowedNameError(error))
        throw new NameNotAllowedError(`Directory name "${name}" is not allowed`, {
          cause: error,
        });
      throw new StorageOperationError({ operation: 'create-directory', resourceName: name, cause: error,
        message: `Directory "${name}" could not be created (${getNativeErrorName(error) || 'storage operation failed'})` });
    }
  }

  async deleteDirectory(name: string, recursive = false): Promise<void> {
    const resolvedName = await this.resolveEntryName(name);
    if (!resolvedName) return;

    try {
      await this.handle.removeEntry(resolvedName, {
        recursive,
      });
    } catch (error) {
      this.noteFailure(error);
      if (hasErrorName(error, 'QuotaExceededError'))
        throw new StorageQuotaError({
          cause: error,
        });
      if (hasErrorName(error, 'InvalidModificationError'))
        throw new IOError("Can't delete non-empty directory when recursive = false");
      if (isNotAllowedNameError(error))
        throw new NameNotAllowedError(`Directory name "${resolvedName}" is not allowed`, {
          cause: error,
        });
      if (error instanceof DOMException)
        throw new IOError(`Directory "${resolvedName}" could not be deleted (${error.name})`, {
          cause: error,
        });
      throw error;
    }
  }
}
