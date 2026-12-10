import { attachBinaryParserDiagnostic } from '../diagnostics/BinaryReadDiagnostic';
import { Format3 } from './encoding/Format3';
import { ShpImage } from './ShpImage';
import { VirtualFile } from './vfs/VirtualFile';
import type { DataStream } from './DataStream';

interface ShpFrameHeader {
  x: number;
  y: number;
  width: number;
  height: number;
  compressionType: number;
  imageDataStartOffset: number;
}

export class ShpFile {
  filename?: string;
  height = 0;
  width = 0;
  numImages = 0;
  images: ShpImage[] = [];

  constructor(file?: VirtualFile) {
    if (file instanceof VirtualFile) this.fromVirtualFile(file);
  }

  fromVirtualFile(file: VirtualFile): void {
    try {
      this.filename = file.filename;
      const stream = file.stream;
      if (stream.readInt16() === 0) {
        this.width = stream.readInt16();
        this.height = stream.readInt16();
        this.numImages = stream.readInt16();
        const frameHeaders: ShpFrameHeader[] = [];
        for (let index = 0; index < this.numImages; ++index) frameHeaders.push(this.readFrameHeader(stream));
        this.images = [];
        for (let index = 0; index < this.numImages; ++index) {
          const {
            compressionType,
            imageDataStartOffset,
            x,
            y,
            width,
            height,
          } = frameHeaders[index];
          let nextImageOffset = index < this.numImages - 1 ? frameHeaders[index + 1].imageDataStartOffset : stream.byteLength;
          if (nextImageOffset < imageDataStartOffset) nextImageOffset = stream.byteLength;
          const imageByteLength = nextImageOffset - imageDataStartOffset;
          stream.seek(imageDataStartOffset);
          const imageData = this.readImageData(stream, width, height, compressionType, imageByteLength);
          const image = new ShpImage(imageData);
          image.x = x;
          image.y = y;
          image.width = width;
          image.height = height;
          this.images.push(image);
        }
      }
    } catch (error) {
      throw attachBinaryParserDiagnostic(error, file, 'shp-header', 'from-file');
    }
  }

  readFrameHeader(stream: DataStream): ShpFrameHeader {
    try {
      const x = stream.readInt16();
      const y = stream.readInt16();
      const width = stream.readInt16();
      const height = stream.readInt16();
      const compressionType = stream.readUint8();
      stream.readUint8();
      stream.readUint8();
      stream.readUint8();
      stream.readInt32();
      stream.readInt32();
      return {
        x,
        y,
        width,
        height,
        compressionType,
        imageDataStartOffset: stream.readInt32(),
      };
    } catch (error) {
      throw attachBinaryParserDiagnostic(error, { stream, file: this }, 'shp-header', 'frame-header');
    }
  }

  readImageData(stream: DataStream, width: number, height: number, compressionType: number, byteLength: number): Uint8Array {
    try {
      const imageByteLength = width * height;
      if (compressionType <= 1) {
        const imageData = new Uint8Array(stream.buffer, stream.byteOffset + stream.position, imageByteLength);
        stream.position += imageByteLength;
        return imageData;
      }
      if (compressionType === 2) {
        let targetOffset = 0;
        const imageData = new Uint8Array(imageByteLength);
        for (let row = 0; row < height; ++row) {
          const rowByteLength = stream.readUint16() - 2;
          imageData.set(new Uint8Array(stream.buffer, stream.byteOffset + stream.position, rowByteLength), targetOffset);
          stream.position += rowByteLength;
          targetOffset += rowByteLength;
        }
        return imageData;
      }
      if (compressionType !== 3) return new Uint8Array();
      const encodedData = new Uint8Array(stream.buffer, stream.byteOffset + stream.position, byteLength);
      stream.position += byteLength;
      return Format3.decode(encodedData, width, height);
    } catch (error) {
      throw attachBinaryParserDiagnostic(error, { stream, file: this }, 'shp-pixels', 'image-data');
    }
  }

  getImage(index: number): ShpImage {
    if (index < 0 || this.images.length <= index)
      throw new RangeError(`Image index out of bounds (file=${this.filename}, index=${index}, length=${this.images.length})`);
    return this.images[index];
  }

  addImage(image: ShpImage | Pick<ShpImage, 'width' | 'height' | 'x' | 'y' | 'imageData'>): void {
    this.images.push(image as ShpImage);
    this.numImages++;
  }

  clip(width: number, height: number): ShpFile {
    const shpFile = new ShpFile();
    shpFile.filename = this.filename;
    shpFile.width = Math.min(this.width, width);
    shpFile.height = Math.min(this.height, height);
    shpFile.images = this.images.map((image) => image.clip(shpFile.width, shpFile.height));
    shpFile.numImages = this.numImages;
    return shpFile;
  }
}
