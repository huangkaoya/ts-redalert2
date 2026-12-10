import { Crc32 } from '../data/Crc32';

type DigestSource = {
  getBytes(): Uint8Array;
};

let __export_MapDigest: typeof r;
class r {
  static compute(source: DigestSource): string {
    return Crc32.calculateCrc(source.getBytes()).toString(16);
  }
}
__export_MapDigest = r;
export { __export_MapDigest as MapDigest };
