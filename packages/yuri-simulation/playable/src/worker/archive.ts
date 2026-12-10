import createSevenZip from "../runtime/7z-wasm";
import type { WorkerBinaryInput } from "./WorkerApi";

function toBytes(input: WorkerBinaryInput): Uint8Array {
  if (typeof input === "string") {
    return new TextEncoder().encode(input);
  }
  if (input instanceof Uint8Array) {
    return input;
  }
  if (input instanceof ArrayBuffer) {
    return new Uint8Array(input);
  }
  return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
}

function safeFileName(fileName: string): string {
  return fileName.replace(/[\\/]/g, "_");
}

export async function compressFile(
  input: WorkerBinaryInput,
  fileName: string,
): Promise<Uint8Array> {
  let exitCode: number | undefined;
  const sevenZip = await createSevenZip({
    quit(code: number) {
      exitCode = code;
    },
  });

  const sourceName = safeFileName(fileName);
  const archiveName = sourceName + ".7z";
  const bytes = toBytes(input);

  sevenZip.FS.chdir("/tmp");
  const file = sevenZip.FS.open(sourceName, "w+");
  sevenZip.FS.write(file, bytes, 0, bytes.length);
  sevenZip.FS.close(file);
  sevenZip.callMain(["a", archiveName, sourceName]);

  if (exitCode) {
    throw new Error("State dump archiving failed");
  }

  sevenZip.FS.unlink(sourceName);
  try {
    const archive = sevenZip.FS.readFile(archiveName);
    sevenZip.FS.unlink(archiveName);
    return archive;
  } catch (error) {
    if ((error as { code?: string }).code === "ENOENT") {
      throw new Error("Compressed file not found");
    }
    throw error;
  }
}
