export enum PixelFormat {
  Rgb = 1,
  Rgba = 2,
  Indexed = 3,
}

function getBytesPerPixel(pixelFormat: PixelFormat): number {
  switch (pixelFormat) {
    case PixelFormat.Indexed:
      return 1;
    case PixelFormat.Rgb:
      return 3;
    case PixelFormat.Rgba:
      return 4;
    default:
      throw new Error('Unsupported pixel format ' + pixelFormat);
  }
}

export class Bitmap {
  data: Uint8Array;
  pixelFormat: PixelFormat;
  width: number;
  height: number;

  constructor(width: number, height: number, data?: Uint8Array, pixelFormat = PixelFormat.Rgba) {
    const bytesPerPixel = getBytesPerPixel(pixelFormat);
    this.data = data || new Uint8Array(bytesPerPixel * width * height);
    this.pixelFormat = pixelFormat;
    this.width = width;
    this.height = height;
  }

  drawIndexedImage(image: IndexedBitmap, x: number, y: number): void {
    const bytesPerPixel = getBytesPerPixel(this.pixelFormat);
    const targetData = this.data;
    const targetWidth = this.width;
    const rowByteLength = bytesPerPixel * targetWidth;
    const targetByteLength = bytesPerPixel * targetWidth * this.height;
    let targetOffset = rowByteLength * y + bytesPerPixel * x;
    let sourceOffset = 0;
    for (let row = 0; row < image.height; row++) {
      for (let column = 0; column < image.width; column++) {
        const colorIndex = image.data[sourceOffset];
        if (colorIndex !== 0 && 0 <= targetOffset && targetOffset < targetByteLength) {
          targetData[targetOffset] = colorIndex;
          if (3 <= bytesPerPixel) {
            targetData[targetOffset + 1] = 0;
            targetData[targetOffset + 2] = 0;
          }
          if (bytesPerPixel === 4) targetData[targetOffset + 3] = 255;
        }
        targetOffset += bytesPerPixel;
        sourceOffset++;
      }
      targetOffset += rowByteLength - image.width * bytesPerPixel;
    }
  }
}

export class IndexedBitmap extends Bitmap {
  constructor(width: number, height: number, data?: Uint8Array) {
    super(width, height, data, PixelFormat.Indexed);
  }
}

export class RgbBitmap extends Bitmap {
  constructor(width: number, height: number, data?: Uint8Array) {
    super(width, height, data, PixelFormat.Rgb);
  }
}

export class RgbaBitmap extends Bitmap {
  constructor(width: number, height: number, data?: Uint8Array) {
    super(width, height, data, PixelFormat.Rgba);
  }

  drawRgbaImage(image: RgbaBitmap, x: number, y: number): void {
    const targetData = this.data;
    const targetWidth = this.width;
    const rowByteLength = 4 * targetWidth;
    const targetByteLength = 4 * targetWidth * this.height;
    let targetOffset = rowByteLength * y + 4 * x;
    let sourceOffset = 0;
    for (let row = 0; row < image.height; row++) {
      for (let column = 0; column < image.width; column++) {
        if (0 <= targetOffset && targetOffset < targetByteLength) {
          targetData[targetOffset] = image.data[sourceOffset];
          targetData[targetOffset + 1] = image.data[sourceOffset + 1];
          targetData[targetOffset + 2] = image.data[sourceOffset + 2];
          targetData[targetOffset + 3] = image.data[sourceOffset + 3];
        }
        targetOffset += 4;
        sourceOffset += 4;
      }
      targetOffset += rowByteLength - 4 * image.width;
    }
  }
}
