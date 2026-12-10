import { IndexedBitmap } from '../../data/Bitmap';
import { GrowingPacker } from '../../runtime/growingpacker';
import { isMemoryCompressionEnabled } from '../../util/MemoryCompressionRuntime';
import { memoryCompressionResourceBudget, MemoryResourceLease } from '../../util/MemoryResourceBudget';

interface AtlasImageRect extends ScreenRect {}

export interface TextureAtlasPackingOptions {
  readonly label?: string;
  /** Empty logical frames still require a positive backing texture for finite UVs. */
  readonly minimumDimension?: number;
}

interface AtlasPackerBlock {
  w: number;
  h: number;
  image: IndexedBitmap;
  fit?: { x: number; y: number };
}

export interface AtlasTexture extends ThreeTextureLike {
  format: unknown;
  image: {
    width: number;
    height: number;
    readonly data: Uint8Array;
  };
  isDisposed?: boolean;
  needsUpdate: boolean;
  generateMipmaps?: boolean;
  flipY: boolean;
  minFilter: unknown;
  magFilter: unknown;
  onUpdate?: (texture: AtlasTexture) => void;
  addEventListener(type: 'dispose', listener: (event: { target: AtlasTexture }) => void): void;
  removeEventListener(type: 'dispose', listener: (event: { target: AtlasTexture }) => void): void;
  dispose(): void;
}

type DataTextureConstructor = new (data: Uint8Array, width: number, height: number, format: unknown) => AtlasTexture;

interface TextureAtlasThreeRuntime {
  DataTexture: DataTextureConstructor;
  AlphaFormat: unknown;
  NearestFilter: unknown;
}

const ThreeTextureRuntime = THREE as never as TextureAtlasThreeRuntime;
const DataTexture = ThreeTextureRuntime.DataTexture;

function markTextureDisposed(event: { target: AtlasTexture }): void {
  const texture = event.target;
  ((texture.isDisposed = !0), texture.removeEventListener('dispose', markTextureDisposed));
}

function drawAtlas(
  blocks: AtlasPackerBlock[],
  width: number,
  height: number,
  imageRects?: Map<IndexedBitmap, AtlasImageRect>,
): IndexedBitmap {
  const bitmap = new IndexedBitmap(width, height);
  return (
    blocks.forEach((block) => {
      if (!block.fit) throw new Error("Couldn't fit all images in a single texture");
      const image = block.image;
      const x = block.fit.x;
      const y = block.fit.y;
      (imageRects?.set(image, {
        x,
        y,
        width: block.w,
        height: block.h,
      }),
        bitmap.drawIndexedImage(image, x, y));
    }),
    bitmap
  );
}

let __export_TextureAtlas: typeof i;
class i {
  width!: number;
  height!: number;
  imageRects: Map<IndexedBitmap, AtlasImageRect> | undefined;
  texture: AtlasTexture | undefined;
  constructor(readonly compressed = isMemoryCompressionEnabled()) {}
  onDispose: (() => void) | undefined;
  private ownerLease: MemoryResourceLease | undefined;
  private references = 0;
  private disposeRequested = false;
  private disposed = false;
  private readonly disposeBudgetStorage = () => this.disposeStorage();

  retain(): MemoryResourceLease | undefined {
    if (!this.compressed) return;
    const lease = memoryCompressionResourceBudget.retain(this);
    if (!lease) throw new Error('Cannot retain a disposed texture atlas');
    this.references++;
    return this.wrapOwnedLease(lease);
  }

  private wrapOwnedLease(lease: MemoryResourceLease): MemoryResourceLease {
    return new MemoryResourceLease(lease.bytes, () => {
      this.references--;
      lease.release();
      if (this.disposeRequested && !this.references) memoryCompressionResourceBudget.remove(this);
    });
  }

  releaseOwner(): void {
    const owner = this.ownerLease;
    this.ownerLease = undefined;
    owner?.release();
  }

  /** SHP keeps numerical frame rectangles, so the atlas can drop source-image keys. */
  releaseSourceImages(): void {
    if (this.compressed) this.imageRects?.clear();
  }

  getTexture(): AtlasTexture {
    if (!this.texture) throw new Error('Texture atlas not initialized');
    return this.texture;
  }

  getImageRect(image: IndexedBitmap): AtlasImageRect {
    if (!this.imageRects) throw new Error('Texture atlas not initialized');
    const rect = this.imageRects.get(image);
    if (!rect) throw new Error('Image not found in atlas');
    return rect;
  }

  pack(images: IndexedBitmap[], options?: TextureAtlasPackingOptions): void {
    if (this.compressed && (this.texture || this.disposed)) throw new Error('A compressed texture atlas can only be packed once');
    const minimum = options?.minimumDimension;
    if (minimum !== undefined && (!Number.isInteger(minimum) || minimum < 1))
      throw new RangeError('Texture atlas minimum dimension must be a positive integer');
    const blocks: AtlasPackerBlock[] = [];
    (images.forEach((image) => {
      blocks.push({
        w: image.width + (image.width % 2),
        h: image.height + (image.height % 2),
        image,
      });
    }),
      blocks.sort((first, second) => 1e4 * (second.w - first.w) + second.h - first.h));
    const packer = new GrowingPacker();
    packer.fit(blocks);
    const width = minimum === undefined ? packer.root.w : Math.max(minimum, packer.root.w);
    const height = minimum === undefined ? packer.root.h : Math.max(minimum, packer.root.h);
    const imageRects = new Map<IndexedBitmap, AtlasImageRect>();
    if (this.compressed) {
      // Indexed CPU atlas plus conservative RGBA GPU storage. Minification is
      // nearest, so no mip-chain is needed. Reservation precedes pixel allocation.
      const allocation = memoryCompressionResourceBudget.reserveNow(width * height * 5,
        { label: options?.label ?? `texture atlas ${width}x${height}`, stage: 'upload' });
      try {
        const bitmap = drawAtlas(blocks, width, height, imageRects);
        const texture = new DataTexture(bitmap.data, width, height, ThreeTextureRuntime.AlphaFormat);
        texture.needsUpdate = true;
        texture.flipY = true;
        texture.minFilter = ThreeTextureRuntime.NearestFilter;
        texture.magFilter = ThreeTextureRuntime.NearestFilter;
        texture.generateMipmaps = false;
        this.width = width;
        this.height = height;
        this.imageRects = imageRects;
        this.texture = texture;
        this.references = 1;
        const lease = allocation.commit(this, this.disposeBudgetStorage);
        this.ownerLease = this.wrapOwnedLease(lease);
      } catch (error) {
        this.texture?.dispose();
        this.texture = undefined;
        imageRects.clear();
        throw error;
      } finally { allocation.release(); }
      return;
    }
    const bitmap = drawAtlas(blocks, width, height, imageRects);
    const texture = new DataTexture(bitmap.data, width, height, ThreeTextureRuntime.AlphaFormat);
    ((texture.needsUpdate = !0),
      (texture.flipY = !0),
      (texture.minFilter = ThreeTextureRuntime.NearestFilter),
      (texture.magFilter = ThreeTextureRuntime.NearestFilter),
      (texture.onUpdate = ((packedBlocks, textureWidth, textureHeight) => (currentTexture) => {
        ((currentTexture.image = {
          width: currentTexture.image.width,
          height: currentTexture.image.height,
          get data() {
            return currentTexture.isDisposed
              ? new Uint8Array(this.width * this.height)
              : (console.log('TextureAtlas: Rebuilding texture for upload to GPU...'),
                drawAtlas(packedBlocks, textureWidth, textureHeight).data);
          },
        }),
          currentTexture.addEventListener('dispose', markTextureDisposed));
      })(blocks, width, height)),
      (this.width = width),
      (this.height = height),
      (this.imageRects = imageRects),
      (this.texture = texture));
  }

  dispose(): void {
    if (!this.compressed) { this.texture?.dispose(); return; }
    this.disposeRequested = true;
    this.releaseOwner();
    if (!this.references) memoryCompressionResourceBudget.remove(this);
  }

  private disposeStorage(): void {
    if (this.disposed) return;
    const texture = this.texture;
    if (texture) {
      texture.onUpdate = undefined;
      texture.dispose();
      texture.image = { width: 0, height: 0, data: new Uint8Array(0) };
    }
    this.disposed = true;
    this.texture = undefined;
    this.imageRects?.clear();
    this.imageRects = undefined;
    const notify = this.onDispose;
    this.onDispose = undefined;
    notify?.();
  }
}
__export_TextureAtlas = i;
export { __export_TextureAtlas as TextureAtlas };
