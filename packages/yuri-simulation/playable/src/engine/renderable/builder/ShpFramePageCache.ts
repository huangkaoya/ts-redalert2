import { requireShpFrameSource, type ShpRenderSource, type ShpFrameLease } from '../../../data/ShpFrameSource';
import type { AtlasTexture } from '../../gfx/TextureAtlas';
import { ShpTextureAtlas } from './ShpTextureAtlas';
import { isMemoryCompressionEnabled } from '../../../util/MemoryCompressionRuntime';

const worldFrameTextures = new WeakSet<object>();

/** Batch staging accounts only for explicitly paged world textures. */
export function isWorldShpFrameTexture(texture: unknown): boolean {
  return typeof texture === 'object' && texture !== null && worldFrameTextures.has(texture);
}

export interface ShpFramePageLease {
  readonly pageId: number;
  readonly generation: number;
  readonly firstFrame: number;
  readonly texture: AtlasTexture;
  readonly textureArea: Readonly<ScreenRect>;
  release(): void;
}

interface FramePage {
  readonly pageId: number;
  readonly generation: number;
  readonly firstFrame: number;
  readonly atlas: InstanceType<typeof ShpTextureAtlas>;
  references: number;
}

/** Immutable current-frame layouts, shared only within one compressed world. */
export class ShpFramePageCache {
  // Each draw pins its exact frame; future animation frames are not prefetched.
  static readonly framesPerPage = 1;
  private readonly files = new Map<ShpRenderSource, Map<number, FramePage>>();
  private nextGeneration = 1;
  private disposed = false;

  constructor() {
    if (!isMemoryCompressionEnabled()) throw new Error('SHP frame pages require memory compression');
  }

  acquire(file: ShpRenderSource, imageIndex: number): ShpFramePageLease {
    if (this.disposed) throw new Error('Cannot acquire an SHP page after world disposal');
    if (!Number.isInteger(imageIndex) || imageIndex < 0 || imageIndex >= file.numImages)
      throw new RangeError(`SHP frame ${imageIndex} is outside 0..${file.numImages - 1}`);
    // Validate the requested image before allocating or altering any cache entry.
    const source = requireShpFrameSource(file);
    source.getFrameMetadata(imageIndex);
    const pageId = Math.floor(imageIndex / ShpFramePageCache.framesPerPage);
    let pages = this.files.get(file);
    let page = pages?.get(pageId);
    if (!page) {
      const firstFrame = pageId * ShpFramePageCache.framesPerPage;
      const frameCount = Math.min(ShpFramePageCache.framesPerPage, file.numImages - firstFrame);
      const pixels: ShpFrameLease[] = [];
      let atlas: InstanceType<typeof ShpTextureAtlas>;
      try {
        for (let index = 0; index < frameCount; index++) pixels.push(source.acquireFrame(firstFrame + index, 'world-upload'));
        atlas = new ShpTextureAtlas().fromShpFile({
          width: file.width, height: file.height, numImages: frameCount,
          getImage: index => pixels[index].image,
        }, {
          label: `world SHP page ${pageId} frames ${firstFrame}-${firstFrame + frameCount - 1}`,
          minimumDimension: 2,
        });
      } finally {
        // Compressed atlas packing copied these pixels and dropped source keys.
        // Only the atlas CPU/GPU copy lives beyond this explicit staging lease.
        for (const pixel of pixels) pixel.release();
      }
      page = { pageId, firstFrame, generation: this.nextGeneration++, atlas, references: 0 };
      worldFrameTextures.add(atlas.getTexture());
      if (!pages) this.files.set(file, pages = new Map());
      pages.set(pageId, page);
      const created = page;
      atlas.onDispose = () => {
        if (pages!.get(pageId) === created) pages!.delete(pageId);
        if (!pages!.size && this.files.get(file) === pages) this.files.delete(file);
      };
    }
    const lease = page.atlas.retain();
    if (!lease) throw new Error('An SHP frame page has no resource-budget lease');
    page.references++;
    page.atlas.dispose(); // Cache ownership ends; only actual draw leases pin it.
    const retained = page;
    let released = false;
    return {
      pageId, generation: page.generation, firstFrame: page.firstFrame,
      texture: page.atlas.getTexture(),
      textureArea: Object.freeze({ ...page.atlas.getTextureArea(imageIndex - page.firstFrame) }),
      release() {
        if (released) return;
        released = true;
        retained.references--;
        lease.release();
      },
    };
  }

  getDebugState(): { pages: number; references: number; bytes: number } {
    let pages = 0, references = 0, bytes = 0;
    for (const filePages of this.files.values()) for (const page of filePages.values()) {
      pages++;
      references += page.references;
      const image = page.atlas.getTexture().image;
      bytes += image.width * image.height * 5;
    }
    return { pages, references, bytes };
  }

  dispose(): void {
    if (this.disposed) return;
    if (this.getDebugState().references) throw new Error('Cannot dispose SHP pages with live draw leases');
    this.disposed = true;
    for (const filePages of [...this.files.values()]) for (const page of [...filePages.values()]) page.atlas.dispose();
    this.files.clear();
  }
}
