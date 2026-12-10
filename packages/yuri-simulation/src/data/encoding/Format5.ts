import { Format80 } from './Format80';
import { MiniLzo } from './MiniLzo';

export class Format5 {
  static decode(input: Uint8Array, outputSize: number, format = 5): Uint8Array {
    const output = new Uint8Array(outputSize);
    this.decodeInto(input, output, format);
    return output;
  }

  static decodeInto(input: Uint8Array, output: Uint8Array, format = 5): void {
    const outputSize = output.length;
    let inputOffset = 0;
    let outputOffset = 0;

    while (outputOffset < outputSize) {
      const compressedSize = (input[inputOffset + 1] << 8) | input[inputOffset];
      inputOffset += 2;
      const uncompressedSize = (input[inputOffset + 1] << 8) | input[inputOffset];
      inputOffset += 2;

      if (!compressedSize || !uncompressedSize) break;

      const decoded =
        format === 80
          ? Format80.decode(input.subarray(inputOffset, inputOffset + compressedSize), uncompressedSize)
          : MiniLzo.decompress(input.subarray(inputOffset, inputOffset + compressedSize), uncompressedSize);
      for (let i = 0; i < uncompressedSize; ++i) output[outputOffset + i] = decoded[i];
      inputOffset += compressedSize;
      outputOffset += uncompressedSize;
    }
  }

  static encode(input: Uint8Array): Uint8Array {
    const chunks: Uint8Array[] = [];
    const maxChunk = 238;
    let offset = 0;
    while (offset < input.length) {
      let size = Math.min(maxChunk, input.length - offset);
      if (size < 4) {
        const padded = new Uint8Array(4);
        padded.set(input.subarray(offset));
        const compressed = MiniLzo.compress(padded);
        chunks.push(packFormat5Chunk(compressed, padded.length));
        break;
      }
      const compressed = MiniLzo.compress(input.subarray(offset, offset + size));
      chunks.push(packFormat5Chunk(compressed, size));
      offset += size;
    }
    let total = 0;
    for (const chunk of chunks) total += chunk.length;
    const output = new Uint8Array(total);
    let cursor = 0;
    for (const chunk of chunks) {
      output.set(chunk, cursor);
      cursor += chunk.length;
    }
    return output;
  }
}

function packFormat5Chunk(compressed: Uint8Array, uncompressedSize: number): Uint8Array {
  const chunk = new Uint8Array(4 + compressed.length);
  chunk[0] = compressed.length & 0xff;
  chunk[1] = (compressed.length >> 8) & 0xff;
  chunk[2] = uncompressedSize & 0xff;
  chunk[3] = (uncompressedSize >> 8) & 0xff;
  chunk.set(compressed, 4);
  return chunk;
}
