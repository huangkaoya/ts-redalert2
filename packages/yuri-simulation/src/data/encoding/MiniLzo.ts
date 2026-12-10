import { lzo1x, type LzoState } from './lzo1x';

const STORE_LITERAL_LIMIT = 238;

export class MiniLzo {
  static decompress(input: Uint8Array, outputSize: number): Uint8Array {
    const state: LzoState = {
      inputBuffer: input,
      outputBuffer: null,
    };
    const result = lzo1x.decompress(state, {
      outputSize,
    });
    if (result !== 0) throw new Error('MiniLzo decode failed with code ' + result);
    return state.outputBuffer!;
  }

  /** Literal-only LZO1X block used by dedicated race IsoMapPack5 encoding. */
  static compress(input: Uint8Array): Uint8Array {
    if (input.length < 4 || input.length > STORE_LITERAL_LIMIT) {
      throw new Error(`MiniLzo store chunk must be 4..${STORE_LITERAL_LIMIT} bytes, got ${input.length}`);
    }
    const output = new Uint8Array(1 + input.length + 3);
    output[0] = 17 + input.length;
    output.set(input, 1);
    output[1 + input.length] = 0x11;
    output[2 + input.length] = 0;
    output[3 + input.length] = 0;
    return output;
  }
}
