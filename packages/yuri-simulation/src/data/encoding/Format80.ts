import { DataStream } from '../DataStream';
import { attachBinaryParserDiagnostic, type BinaryReadOperation } from '../../diagnostics/BinaryReadDiagnostic';

export class Format80 {
  static decode(input: Uint8Array, outputSize: number): Uint8Array {
    const output = new Uint8Array(outputSize);
    this.decodeInto(input, output);
    return output;
  }

  static decodeInto(input: Uint8Array, output: Uint8Array): number {
    let stream: DataStream | undefined;
    let view: DataView | undefined;
    let inputBuffer: ArrayBufferLike | undefined;
    let inputByteOffset: number | undefined;
    let stage = 'input-view';
    let readOperation: BinaryReadOperation | undefined = 'DataView';
    let readWidth: number | undefined;
    let outputOffset = 0;
    try {
      view = new DataView(inputBuffer = input.buffer, inputByteOffset = input.byteOffset, input.byteLength);
      stage = 'input-stream';
      stream = new DataStream(view);
      for (;;) {
        stage = 'control'; readOperation = 'readUint8'; readWidth = 1;
        let control = stream.readUint8();
        if ((control & 0x80) === 0) {
          stage = 'copy-distance';
          const srcLow = stream.readUint8();
          const length = 3 + ((control & 0x70) >> 4);
          stage = 'replicate'; readOperation = undefined; readWidth = undefined;
          this.replicatePrevious(output, outputOffset, outputOffset - (((control & 0x0f) << 8) + srcLow), length);
          outputOffset += length;
        } else if ((control & 0x40) === 0) {
          const length = control & 0x3f;
          if (length === 0) return outputOffset;
          stage = 'literal-read'; readOperation = 'readUint8Array'; readWidth = undefined;
          const literal = stream.readUint8Array(length);
          stage = 'literal-copy'; readOperation = undefined;
          output.set(literal, outputOffset);
          outputOffset += length;
        } else {
          control &= 0x3f;
          if (control === 62) {
            stage = 'fill-length'; readOperation = 'readInt16'; readWidth = 2;
            const length = stream.readInt16();
            stage = 'fill-value'; readOperation = 'readUint8'; readWidth = 1;
            const value = stream.readUint8();
            stage = 'fill-output'; readOperation = undefined; readWidth = undefined;
            const endOffset = outputOffset + length;
            for (; outputOffset < endOffset; outputOffset++) output[outputOffset] = value;
          } else if (control === 63) {
            stage = 'copy-length'; readOperation = 'readInt16'; readWidth = 2;
            const length = stream.readInt16();
            stage = 'copy-source';
            let srcIndex = stream.readInt16();
            stage = 'copy-output'; readOperation = undefined; readWidth = undefined;
            if (srcIndex >= outputOffset) throw new Error(`srcIndex >= destIndex  ${srcIndex}  ` + outputOffset);
            const endOffset = outputOffset + length;
            for (; outputOffset < endOffset; outputOffset++) output[outputOffset] = output[srcIndex++];
          } else {
            const length = 3 + control;
            stage = 'copy-source'; readOperation = 'readInt16'; readWidth = 2;
            let srcIndex = stream.readInt16();
            stage = 'copy-output'; readOperation = undefined; readWidth = undefined;
            if (srcIndex >= outputOffset) throw new Error(`srcIndex >= destIndex  ${srcIndex}  ` + outputOffset);
            const endOffset = outputOffset + length;
            for (; outputOffset < endOffset; outputOffset++) output[outputOffset] = output[srcIndex++];
          }
        }
      }
    } catch (error) {
      throw attachBinaryParserDiagnostic(error, { stream, view, buffer: inputBuffer }, 'format80', stage,
        readOperation ? { operation: readOperation, width: readWidth,
          ...(readOperation === 'DataView' ? { offset: inputByteOffset } : {}) } : undefined);
    }
  }

  static replicatePrevious(output: Uint8Array, destIndex: number, srcIndex: number, length: number): void {
    if (destIndex < srcIndex) throw new Error(`srcIndex > destIndex  ${srcIndex}  ` + destIndex);
    if (destIndex - srcIndex === 1) {
      for (let i = 0; i < length; i++) output[destIndex + i] = output[destIndex - 1];
    } else {
      for (let i = 0; i < length; i++) output[destIndex + i] = output[srcIndex + i];
    }
  }
}
