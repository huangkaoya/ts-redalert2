import { attachBinaryParserDiagnostic } from '../diagnostics/BinaryReadDiagnostic';
import { TmpImage } from './TmpImage';
import { VirtualFile } from './vfs/VirtualFile';
import { attachBinaryReadDiagnostic } from '../diagnostics/BinaryReadDiagnostic';

export class TmpFile {
  filename?: string;
  width = 0;
  height = 0;
  blockWidth = 0;
  blockHeight = 0;
  /** A zero offset is an absent slot; its original subTile index must remain absent. */
  images: Array<TmpImage | undefined> = [];

  /** The returned object retains headers/offsets only; it never retains the source stream or its pixels. */
  static fromMetadata(file: VirtualFile): TmpFile {
    const result = new TmpFile();
    try { result.fromVirtualFile(file, true); }
    catch (error) { throw attachBinaryReadDiagnostic(error, file, 'tmp-metadata'); }
    return result;
  }

  constructor(file?: VirtualFile) {
    if (file instanceof VirtualFile) {
      this.fromVirtualFile(file);
    }
  }

  fromVirtualFile(file: VirtualFile, metadataOnly = false): void {
    try {
      this.filename = file.filename;
      const stream = file.stream;
      stream.seek(0);
      this.width = stream.readInt32();
      this.height = stream.readInt32();
      this.blockWidth = stream.readInt32();
      this.blockHeight = stream.readInt32();

      const imageCount = this.width * this.height;
      if (!Number.isSafeInteger(imageCount) || imageCount < 0 || 16 + imageCount * 4 > stream.byteLength) {
        throw new Error(`TMP offset table outside "${file.filename}"`);
      }
      const offsets = new DataView(stream.buffer, stream.byteOffset + stream.position, 4 * imageCount);
      this.images = new Array<TmpImage | undefined>(imageCount);

      for (let index = 0; index < imageCount; index++) {
        let offset: number;
        try { offset = offsets.getUint32(4 * index, true); }
        catch (error) {
          throw attachBinaryParserDiagnostic(error, { view: offsets, file }, 'tmp-header', 'offset-table',
            { operation: 'readUint32', offset: 4 * index, width: 4 });
        }
        if (offset === 0) continue;
        if (offset < 16 + 4 * imageCount || offset + 52 > stream.byteLength) {
          throw new Error(`TMP image ${index} header outside "${file.filename}"`);
        }
        stream.seek(offset);
        this.images[index] = new TmpImage(stream, this.blockWidth, this.blockHeight, metadataOnly, file.filename);
      }
    } catch (error) {
      throw attachBinaryParserDiagnostic(error, file, 'tmp-header', 'from-file');
    }
  }

  attachPixels(file: VirtualFile): void {
    if (file.filename.toLowerCase() !== this.filename?.toLowerCase()) throw new Error(`TMP pixel source mismatch for "${this.filename}"`);
    for (const image of this.images) image?.validatePixelSource(file.stream);
    for (const image of this.images) image?.attachPixels(file.stream);
  }

  detachPixels(): void {
    for (const image of this.images) image?.detachPixels();
  }

  get hasResidentPixels(): boolean {
    return this.images.some((image) => image !== undefined) && this.images.every((image) => !image || image.hasResidentPixels);
  }
}
