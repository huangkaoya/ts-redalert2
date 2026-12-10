import * as stringUtils from '../util/string';
import { Crc32 } from './Crc32';

const binaryStringToUint8Array: (value: string) => Uint8Array = stringUtils.binaryStringToUint8Array;

export class MixEntry {
  static readonly size = 12;

  static hashFilename(fileName: string): number {
    let normalizedFileName = fileName.toUpperCase();
    const fileNameLength = normalizedFileName.length;
    const blocks = fileNameLength >> 2;
    if (0 !== (3 & fileNameLength)) {
      normalizedFileName += String.fromCharCode(fileNameLength - (blocks << 2));
      let paddingLength = 3 - (3 & fileNameLength);
      for (; 0 !== paddingLength--; ) normalizedFileName += normalizedFileName[blocks << 2];
    }
    return Crc32.calculateCrc(binaryStringToUint8Array(normalizedFileName));
  }

  constructor(
    readonly hash: number,
    readonly offset: number,
    readonly length: number,
  ) {}
}
