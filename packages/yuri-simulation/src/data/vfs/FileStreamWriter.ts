/** One acknowledged chunk at a time; implementations must not accumulate a complete file. */
export interface FileStreamWriter {
  write(chunk: Uint8Array<ArrayBuffer>): Promise<void>;
  close(): Promise<void>;
  abort(reason?: unknown): Promise<void>;
}

export type FileStreamWriterFactory = (handle: FileSystemFileHandle) => Promise<FileStreamWriter>;

/** Existing asynchronous File System Access backend, including the ordinary filesystem adapters. */
export const openWritableFileStream: FileStreamWriterFactory = async (handle) => {
  const writable = await handle.createWritable();
  return {
    write(chunk) {
      // WebKit can write a view's entire backing buffer. Only expose the requested bytes.
      const exact = chunk.byteOffset === 0 && chunk.byteLength === chunk.buffer.byteLength ? chunk : chunk.slice();
      return writable.write(exact);
    },
    close: () => writable.close(),
    abort: (reason) => writable.abort(reason),
  };
};
