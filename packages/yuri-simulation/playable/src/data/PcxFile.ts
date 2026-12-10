import Pcx from 'pcx-js';

import { CanvasUtils } from '../engine/gfx/CanvasUtils';
import type { VirtualFile } from './vfs/VirtualFile';

export class PcxFile {
  file: VirtualFile;
  width: number;
  height: number;
  data: Uint8Array;

  constructor(file: VirtualFile) {
    this.file = file;
    const stream = this.file.stream;
    const pcx = new Pcx(new Uint8Array(stream.buffer, stream.byteOffset, stream.byteLength));
    const decoded = pcx.decode();
    const pixelArray = decoded.pixelArray;
    this.fixAlpha(pixelArray);
    this.width = decoded.width;
    this.height = decoded.height;
    this.data = pixelArray;
  }

  async toPngBlob(): Promise<Blob> {
    return await CanvasUtils.canvasToBlob(this.toCanvas());
  }

  toDataUrl(): string {
    return this.toCanvas().toDataURL();
  }

  toCanvas(): HTMLCanvasElement {
    return CanvasUtils.canvasFromRgbaImageData(this.data, this.width, this.height);
  }

  fixAlpha(data: Uint8Array): void {
    for (let index = 0, length = data.length; index < length; index += 4) {
      if (data[index] === 255 && data[index + 1] === 0 && data[index + 2] === 255) {
        data[index + 3] = 0;
      }
    }
  }
}
