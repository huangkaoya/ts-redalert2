declare module 'pcx-js' {
  export interface PcxDecodeResult {
    width: number;
    height: number;
    pixelArray: Uint8Array;
  }

  export default class Pcx {
    constructor(bytes: Uint8Array);
    decode(): PcxDecodeResult;
  }
}
