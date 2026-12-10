type SevenZipReadableFs = {
  chmod?(path: string, mode: number): void;
  readFile?(path: string): Uint8Array;
  lookupPath?(path: string): { node: unknown };
};

export function readSevenZipExtractedBytes(fs: SevenZipReadableFs, path: string): Uint8Array {
  fs.chmod?.(path, 448);
  const copied = fs.readFile?.(path);
  if (copied instanceof Uint8Array) return copied;
  const bytes = copyExtractedNodeBytes(fs.lookupPath?.(path)?.node);
  if (!bytes) {
    throw new Error(`Extracted file "${path}" is missing contents`);
  }
  return bytes;
}

export function copyExtractedNodeBytes(node: unknown): Uint8Array | undefined {
  if (!node || typeof node !== 'object' || !('contents' in node)) return undefined;
  const contents = (node as { contents: unknown }).contents;
  const usedBytes = (node as { usedBytes?: unknown }).usedBytes;
  const length = typeof usedBytes === 'number' ? usedBytes : undefined;
  if (contents instanceof Uint8Array) {
    return contents.subarray(0, length ?? contents.byteLength).slice();
  }
  if (ArrayBuffer.isView(contents)) {
    const view = contents;
    return new Uint8Array(view.buffer, view.byteOffset, length ?? view.byteLength).slice();
  }
  return undefined;
}
