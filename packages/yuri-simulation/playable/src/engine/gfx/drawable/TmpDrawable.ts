import { IndexedBitmap } from '../../../data/Bitmap';
import type { TmpImage } from '../../../data/TmpImage';

export function getTmpDrawableDimensions(image: TmpImage, width: number, height: number): { width: number; height: number; offsetX: number; offsetY: number } {
  const offsetX = image.hasExtraData ? Math.max(0, image.x - image.extraX) : 0;
  const offsetY = image.hasExtraData ? Math.max(0, image.y - image.extraY) : 0;
  return { width: width + offsetX, height: height + offsetY, offsetX, offsetY };
}

let __export_TmpDrawable: typeof i;
class i {
  drawTileBlock(image: TmpImage, bitmap: IndexedBitmap, blockWidth: number, blockHeight: number, offsetX: number, offsetY: number): void {
    const data = bitmap.data;
    const halfHeight = blockHeight / 2;
    let targetIndex = blockWidth / 2 - 2 + bitmap.width * offsetY + offsetX;
    const targetLength = bitmap.width * bitmap.height;
    let sourceIndex = 0;
    let row = 0;
    let rowWidth = 0;
    for (; row < halfHeight; row++) {
      rowWidth += 4;
      for (let column = 0; column < rowWidth; column++) {
        const colorIndex = image.tileData[sourceIndex];
        (0 !== colorIndex && 0 <= targetIndex && targetIndex < targetLength && (data[targetIndex] = colorIndex),
          targetIndex++,
          sourceIndex++);
      }
      targetIndex += bitmap.width - (rowWidth + 2);
    }
    for (targetIndex += 4; row < blockHeight; row++) {
      rowWidth -= 4;
      for (let column = 0; column < rowWidth; column++) {
        const colorIndex = image.tileData[sourceIndex];
        (0 <= targetIndex && targetIndex < targetLength && (data[targetIndex] = colorIndex), (targetIndex += 1), sourceIndex++);
      }
      targetIndex += bitmap.width - (rowWidth - 2);
    }
  }

  draw(image: TmpImage, width: number, height: number): IndexedBitmap {
    const { width: bitmapWidth, height: bitmapHeight, offsetX, offsetY } = getTmpDrawableDimensions(image, width, height);
    const bitmap = new IndexedBitmap(bitmapWidth, bitmapHeight);
    return (this.drawTileBlock(image, bitmap, width, height, offsetX, offsetY), image.hasExtraData && this.drawExtraData(image, bitmap), bitmap);
  }

  drawExtraData(image: TmpImage, bitmap: IndexedBitmap): void {
    if (image.hasExtraData) {
      const data = bitmap.data;
      const width = bitmap.width;
      const height = bitmap.height;
      const offsetX = Math.max(0, image.extraX - image.x);
      const rowWidth = width;
      const targetLength = width * height;
      let targetIndex = rowWidth * Math.max(0, image.extraY - image.y) + offsetX;
      let sourceIndex = 0;
      for (let row = 0; row < image.extraHeight; row++) {
        for (let column = 0; column < image.extraWidth; column++) {
          const colorIndex = image.extraData![sourceIndex];
          (0 !== colorIndex && 0 <= targetIndex && targetIndex < targetLength && (data[targetIndex] = colorIndex),
            (targetIndex += 1),
            sourceIndex++);
        }
        targetIndex += rowWidth - image.extraWidth;
      }
    }
  }
}
__export_TmpDrawable = i;
export { __export_TmpDrawable as TmpDrawable };
