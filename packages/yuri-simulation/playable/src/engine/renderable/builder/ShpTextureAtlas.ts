import { IndexedBitmap } from '../../../data/Bitmap';
import type { ShpFileLike } from '../../gfx/ImageUtils';
import * as TextureAtlasModule from '../../gfx/TextureAtlas';
import type { AtlasTexture, TextureAtlasPackingOptions } from '../../gfx/TextureAtlas';
import { isMemoryCompressionEnabled } from '../../../util/MemoryCompressionRuntime';
import type { MemoryResourceLease } from '../../../util/MemoryResourceBudget';

interface TextureAtlasBackend {
  pack(images: IndexedBitmap[], options?: TextureAtlasPackingOptions): void;
  getImageRect(image: IndexedBitmap): ScreenRect;
  getTexture(): AtlasTexture;
  dispose(): void;
  readonly compressed?: boolean;
  onDispose?: () => void;
  retain?(): MemoryResourceLease | undefined;
  releaseOwner?(): void;
  releaseSourceImages?(): void;
}

let __export_ShpTextureAtlas: typeof i;
class i {
  images!: IndexedBitmap[];
  atlas!: TextureAtlasBackend;
  private textureAreas: ScreenRect[] | undefined;
  constructor(readonly compressed = isMemoryCompressionEnabled()) {}
  onDispose: (() => void) | undefined;
  private readonly handleAtlasDisposed = () => {
    this.images = [];
    this.textureAreas = undefined;
    const notify = this.onDispose;
    this.onDispose = undefined;
    notify?.();
  };

  fromShpFile(file: ShpFileLike, options?: TextureAtlasPackingOptions): this {
    const images: IndexedBitmap[] = [];
    for (let imageIndex = 0; imageIndex < file.numImages; imageIndex++) {
      const image = file.getImage(imageIndex);
      images.push(new IndexedBitmap(image.width, image.height, image.imageData));
    }
    const TextureAtlas = TextureAtlasModule.TextureAtlas as new (compressed?: boolean) => TextureAtlasBackend;
    const atlas = new TextureAtlas(this.compressed);
    atlas.pack(images, options);
    this.atlas = atlas;
    this.images = images;
    if (this.compressed) {
      this.textureAreas = images.map((image) => ({ ...atlas.getImageRect(image) }));
      this.images = [];
      atlas.releaseSourceImages?.();
      atlas.onDispose = this.handleAtlasDisposed;
    }
    return this;
  }

  getTextureArea(imageIndex: number) {
    return this.textureAreas ? this.textureAreas[imageIndex] : this.atlas.getImageRect(this.images[imageIndex]);
  }

  getTexture(): AtlasTexture {
    return this.atlas.getTexture();
  }

  dispose(): void {
    this.atlas.dispose();
  }
  retain(): MemoryResourceLease | undefined { return this.atlas.retain?.(); }
  releaseOwner(): void { this.atlas.releaseOwner?.(); }
}
__export_ShpTextureAtlas = i;
export { __export_ShpTextureAtlas as ShpTextureAtlas };
