import { TextureUtils } from '../../gfx/TextureUtils';
import { SpriteUtils } from '../../gfx/SpriteUtils';
import { ShpTextureAtlas } from './ShpTextureAtlas';
import { setPaletteColorAddWord } from '../../gfx/material/PaletteColorAdd';
import { PaletteBasicMaterial } from '../../gfx/material/PaletteBasicMaterial';
import { BatchedMesh, BatchMode } from '../../gfx/batch/BatchedMesh';
import type { Palette } from '../../../data/Palette';
import { requireEagerShpFile, requireShpFrameSource, type ShpRenderSource } from '../../../data/ShpFrameSource';
import type {
  ShpBatchedSpriteMesh,
  ShpSpriteBuildMesh,
  ShpSpriteGeometry,
  ShpSpriteGeometryOptions,
  ShpSpriteMesh,
  ShpSpritePaletteMaterial,
  ShpSpriteTexture,
} from './ShpBuilderTypes';
import { isMemoryCompressionEnabled } from '../../../util/MemoryCompressionRuntime';
import { memoryCompressionResourceBudget, MemoryResourceLease, type MemoryReservation } from '../../../util/MemoryResourceBudget';
import type { ShpFramePageLease } from './ShpFramePageCache';
import type { PreparedWorldShpFrame, WorldShpFrameParticipant } from './WorldShpFrameResidency';
import { WorldShpFrameResidency } from './WorldShpFrameResidency';

interface ShpBuilderMaterialCacheEntry {
  material: ShpSpritePaletteMaterial;
  usages: number;
}

interface ShpGeometryAtlas {
  getTexture(): ShpSpriteTexture;
  getTextureArea(imageIndex: number): ScreenRect;
}

interface PagedShpBinding {
  readonly frameNo: number;
  readonly revision: number;
  readonly page: ShpFramePageLease;
  readonly geometry: ShpSpriteGeometry;
  readonly geometryLease: MemoryResourceLease;
  readonly material: ShpSpritePaletteMaterial;
  readonly materialCacheKey: string | undefined;
}

type ShpMeshConstructor = new (geometry: ShpSpriteGeometry, material: ShpSpritePaletteMaterial) => ShpSpriteBuildMesh;

const ShpMesh = THREE.Mesh as unknown as ShpMeshConstructor;

type BatchPalettePhase = 'build' | 'set-palette';

function reportPaletteMismatch(phase: BatchPalettePhase, data: Record<string, unknown>): void {
  if (typeof window === 'undefined') return;
  window.__ra2webClientIncidentReporter?.reportPaletteMismatch?.(phase, data);
}

export class ShpBuilder implements WorldShpFrameParticipant {
  static textureCache = new Map<ShpRenderSource, InstanceType<typeof ShpTextureAtlas>>();
  static geometryCache = new Map<ShpRenderSource, Map<string, ShpSpriteGeometry>>();
  private static readonly compressedTextureCache = new Map<ShpRenderSource, InstanceType<typeof ShpTextureAtlas>>();
  private static readonly compressedGeometryCache = new Map<ShpRenderSource, Map<string, ShpSpriteGeometry>>();
  static materialCache = new Map<string, ShpBuilderMaterialCacheEntry>();
  private static readonly budgetedGeometries = new Map<ShpSpriteGeometry, { references: number; disposeRequested: boolean }>();
  private readonly compressed = isMemoryCompressionEnabled();
  private textureLease: MemoryResourceLease | undefined;
  private geometryLease: MemoryResourceLease | undefined;
  private worldFrameResidency: WorldShpFrameResidency | undefined;
  private unregisterWorldFrame: (() => void) | undefined;
  private pagedBinding: PagedShpBinding | undefined;
  private pagedRevision = 0;
  private colorAddWord = 0;
  private unboundGeometry: ShpSpriteGeometry | undefined;
  private unboundMaterial: ShpSpritePaletteMaterial | undefined;

  scale: number;
  depth: boolean;
  depthOffset: number;
  batchPalettes: Palette[] = [];
  useMeshBatching = false;
  opacity = 1;
  forceTransparent = false;
  offset: { x: number; y: number } = { x: 0, y: 0 };
  frameOffset = 0;
  flat = false;
  shpSize: { width: number; height: number };
  frameNo: number | undefined;
  atlas: InstanceType<typeof ShpTextureAtlas> | undefined;
  mesh: ShpSpriteBuildMesh | undefined;
  materialCacheKey: string | undefined;
  extraLight: ThreeVector3Like | undefined;

  static prepareTexture(file: ShpRenderSource): void {
    const compressed = isMemoryCompressionEnabled();
    if (!ShpBuilder.getTextureCache(compressed).has(file)) {
      const atlas = ShpBuilder.createAtlas(file, compressed);
      if (atlas.compressed) atlas.dispose();
    }
  }

  private static getTextureCache(compressed: boolean): Map<ShpRenderSource, InstanceType<typeof ShpTextureAtlas>> {
    return compressed ? ShpBuilder.compressedTextureCache : ShpBuilder.textureCache;
  }

  private static getGeometryCacheForMode(compressed: boolean): Map<ShpRenderSource, Map<string, ShpSpriteGeometry>> {
    return compressed ? ShpBuilder.compressedGeometryCache : ShpBuilder.geometryCache;
  }

  private static createAtlas(file: ShpRenderSource, compressed: boolean): InstanceType<typeof ShpTextureAtlas> {
    const cache = ShpBuilder.getTextureCache(compressed);
    const atlas = new ShpTextureAtlas(compressed).fromShpFile(requireEagerShpFile(file));
    cache.set(file, atlas);
    if (atlas.compressed) atlas.onDispose = () => {
      if (cache.get(file) === atlas) cache.delete(file);
      ShpBuilder.clearFileGeometries(file, compressed);
    };
    return atlas;
  }

  private static clearFileGeometries(file: ShpRenderSource, compressed: boolean): void {
    const cache = ShpBuilder.getGeometryCacheForMode(compressed);
    const geometries = cache.get(file);
    if (!geometries) return;
    for (const [key, geometry] of [...geometries]) {
      const owner = ShpBuilder.budgetedGeometries.get(geometry);
      if (owner) {
        owner.disposeRequested = true;
        if (!owner.references) memoryCompressionResourceBudget.remove(geometry);
      } else { geometry.dispose(); geometries.delete(key); }
    }
    if (!geometries.size) cache.delete(file);
  }

  static clearCaches(): void {
    for (const compressed of [false, true]) {
      const textures = ShpBuilder.getTextureCache(compressed);
      for (const [file, atlas] of [...textures]) {
        atlas.dispose();
        if (!atlas.compressed) textures.delete(file);
      }
      for (const file of [...ShpBuilder.getGeometryCacheForMode(compressed).keys()])
        ShpBuilder.clearFileGeometries(file, compressed);
    }
  }

  constructor(
    readonly shpFile: ShpRenderSource,
    palette: Palette,
    readonly camera: { rotation: { y: number } },
    scale = 1,
    depth = false,
    depthOffset = 0,
  ) {
    this.scale = scale;
    this.depth = depth;
    this.depthOffset = depthOffset;
    this.palette = palette;
    this.shpSize = {
      width: shpFile.width,
      height: shpFile.height,
    };
    this.setFrame(0);
  }

  palette: Palette;

  private useMaterial(texture: ThreeTextureLike, palette: ThreeTextureLike, transparent: boolean): ShpSpritePaletteMaterial {
    const acquired = this.acquireSharedMaterial(texture, palette, transparent);
    this.materialCacheKey = acquired.key;
    return acquired.material;
  }

  private acquireSharedMaterial(texture: ThreeTextureLike, palette: ThreeTextureLike, transparent: boolean): { key: string; material: ShpSpritePaletteMaterial } {
    if (texture.format !== THREE.AlphaFormat) throw new Error('Texture must have format THREE.AlphaFormat');
    const key = texture.uuid + '_' + palette.uuid + '_' + Number(transparent);
    const cached = ShpBuilder.materialCache.get(key);
    if (cached) {
      cached.usages++;
      return { key, material: cached.material };
    }
    const material = new PaletteBasicMaterial({
      map: texture,
      palette,
      alphaTest: 0.05,
      paletteCount: this.batchPalettes.length,
      flatShading: true,
      transparent,
    });
    ShpBuilder.materialCache.set(key, {
      material,
      usages: 1,
    });
    return { key, material };
  }

  private freeMaterial(): void {
    if (!this.materialCacheKey) throw new Error('Material cache key not set');
    this.releaseSharedMaterial(this.materialCacheKey);
  }

  private releaseSharedMaterial(key: string): void {
    const cached = ShpBuilder.materialCache.get(key);
    if (cached) {
      if (cached.usages === 1) {
        ShpBuilder.materialCache.delete(key);
        cached.material.dispose();
      } else cached.usages--;
    }
  }

  private get batchedMesh(): ShpBatchedSpriteMesh | undefined {
    return this.useMeshBatching ? (this.mesh as unknown as ShpBatchedSpriteMesh) : undefined;
  }

  setBatched(batched: boolean): void {
    if (this.mesh) throw new Error('Batching can only be set before calling build()');
    this.useMeshBatching = batched;
  }

  /** Explicit world-only opt-in. GUI, pointers, alpha images and map batches keep whole-file atlases. */
  setWorldFrameResidency(residency: WorldShpFrameResidency): void {
    if (this.mesh) throw new Error('World SHP frame residency must be set before build()');
    if (!this.compressed) throw new Error('World SHP frame residency requires memory compression');
    this.worldFrameResidency = residency;
  }

  setOffset(offset: { x: number; y: number }): void {
    if (this.mesh) throw new Error('Offset can only be set before calling build()');
    this.offset = offset;
  }

  setFrameOffset(frameOffset: number): void {
    if (this.mesh) throw new Error('frameOffset can only be set before calling build()');
    this.frameOffset = frameOffset;
  }

  private initTexture(): void {
    // A queued UI sprite can build after the menu option changes. Both cache
    // selection and atlas ownership follow this builder's captured mode.
    const cache = ShpBuilder.getTextureCache(this.compressed);
    if (!this.compressed) {
      this.atlas = cache.get(this.shpFile) ?? ShpBuilder.createAtlas(this.shpFile, false);
      return;
    }
    this.atlas = cache.get(this.shpFile) ?? ShpBuilder.createAtlas(this.shpFile, true);
    this.textureLease = this.atlas.retain();
    // The cache may share this texture among live builders, but after the final
    // user its source-file key and pixels must not keep an old archive alive.
    this.atlas.dispose();
  }

  private getSpriteGeometryOptions(frameNo: number, atlas: ShpGeometryAtlas = this.atlas!): ShpSpriteGeometryOptions {
    const imageIndex = frameNo + this.frameOffset;
    const image = this.worldFrameResidency
      ? requireShpFrameSource(this.shpFile).getFrameMetadata(imageIndex)
      : requireEagerShpFile(this.shpFile).getImage(imageIndex);
    return {
      texture: atlas.getTexture(),
      textureArea: atlas.getTextureArea(imageIndex),
      flat: this.flat,
      align: {
        x: 1,
        y: -1,
      },
      offset: {
        x: image.x - Math.floor(this.shpSize.width / 2) + Math.floor(this.offset.x),
        y: image.y - Math.floor(this.shpSize.height / 2) + Math.floor(this.offset.y),
      },
      camera: this.camera,
      depth: this.depth,
      depthOffset: this.depthOffset,
      scale: this.scale,
    };
  }

  private getGeometryCacheKey(frameNo: number, pageIdentity?: string): string {
    const key = (
      frameNo +
      this.frameOffset +
      '_' +
      this.shpSize.width +
      '_' +
      this.shpSize.height +
      '_' +
      this.offset.x +
      '_' +
      this.offset.y +
      '_' +
      this.flat +
      '_' +
      this.depth +
      '_' +
      this.depthOffset
    );
    return pageIdentity === undefined ? key : `page:${pageIdentity}:${key}`;
  }

  setFrame(frameNo: number): void {
    if (this.frameNo === frameNo) return;
    if (this.worldFrameResidency) {
      this.frameNo = frameNo;
      return;
    }
    if (this.compressed && this.mesh) {
      const { geometry, lease } = this.acquireGeometry(frameNo);
      this.mesh.geometry = geometry;
      this.frameNo = frameNo;
      this.geometryLease?.release();
      this.geometryLease = lease;
      return;
    }
    this.frameNo = frameNo;
    if (this.mesh) {
      const geometries = this.getGeometryCache();
      const key = this.getGeometryCacheKey(frameNo);
      let geometry = geometries.get(key);
      if (!geometry) {
        geometry = SpriteUtils.createSpriteGeometry(this.getSpriteGeometryOptions(frameNo));
        geometries.set(key, geometry);
      }
      this.mesh.geometry = geometry;
    }
  }

  private acquireGeometry(frameNo: number, atlas?: ShpGeometryAtlas, pageIdentity?: string): { geometry: ShpSpriteGeometry; lease: MemoryResourceLease } {
    const key = this.getGeometryCacheKey(frameNo, pageIdentity);
    const geometries = this.getGeometryCache();
    const cache = ShpBuilder.getGeometryCacheForMode(this.compressed);
    let geometry = geometries.get(key);
    if (!geometry) {
      // SpriteUtils creates at most two indexed/non-indexed quads. Include
      // intermediate arrays as well as CPU + GPU copies before construction.
      let allocation: MemoryReservation | undefined;
      try {
        allocation = memoryCompressionResourceBudget.reserveNow(4096,
          { label: pageIdentity === undefined ? 'SHP frame geometry' : 'world SHP page frame geometry', stage: 'upload' });
        geometry = SpriteUtils.createSpriteGeometry(this.getSpriteGeometryOptions(frameNo, atlas));
        let bytes = geometry.index?.array.byteLength ?? 0;
        for (const attribute of Object.values(geometry.attributes)) bytes += attribute.array.byteLength;
        const retainedBytes = bytes * 2;
        if (retainedBytes > allocation.bytes) {
          geometry.dispose();
          throw new Error('SHP geometry exceeded its reserved quad bound');
        }
        const created = geometry;
        const owner = { references: 0, disposeRequested: pageIdentity !== undefined };
        ShpBuilder.budgetedGeometries.set(created, owner);
        geometries.set(key, created);
        const lease = allocation.commit(created, () => {
          created.dispose();
          for (const name of Object.keys(created.attributes)) delete created.attributes[name];
          created.index = null;
          geometries.delete(key);
          if (!geometries.size && cache.get(this.shpFile) === geometries)
            cache.delete(this.shpFile);
          ShpBuilder.budgetedGeometries.delete(created);
        }, retainedBytes);
        return { geometry: created, lease: this.wrapGeometryLease(created, lease) };
      } finally {
        allocation?.release();
        if (pageIdentity !== undefined && !geometries.size && cache.get(this.shpFile) === geometries)
          cache.delete(this.shpFile);
      }
    }
    const lease = memoryCompressionResourceBudget.retain(geometry);
    if (!lease) throw new Error('SHP frame has no memory-budget owner');
    return { geometry, lease: this.wrapGeometryLease(geometry, lease) };
  }

  private wrapGeometryLease(geometry: ShpSpriteGeometry, lease: MemoryResourceLease): MemoryResourceLease {
    const owner = ShpBuilder.budgetedGeometries.get(geometry)!;
    owner.references++;
    return new MemoryResourceLease(lease.bytes, () => {
      owner.references--;
      lease.release();
      if (!owner.references && owner.disposeRequested) memoryCompressionResourceBudget.remove(geometry);
    });
  }

  private getGeometryCache(): Map<string, ShpSpriteGeometry> {
    const cache = ShpBuilder.getGeometryCacheForMode(this.compressed);
    let geometries = cache.get(this.shpFile);
    if (!geometries) {
      geometries = new Map();
      cache.set(this.shpFile, geometries);
    }
    return geometries;
  }

  getFrame(): number {
    return this.frameNo!;
  }

  setSize(size: { width: number; height: number }): void {
    this.shpSize = {
      width: size.width,
      height: size.height,
    };
    if (this.worldFrameResidency) this.pagedRevision++;
  }

  getSize(): { width: number; height: number } {
    return this.shpSize;
  }

  get frameCount(): number {
    return this.shpFile.numImages;
  }

  /** Mirrors VxlBatchedBuilder.ensurePalette. A palette that is about to be drawn has to
   * be in the batch list; throwing instead took down the whole session whenever a map
   * overrode [Colors] and the owner colour therefore had no matching remap. Appending
   * keeps the game running, and the report keeps the underlying inconsistency visible. */
  private ensureBatchPalette(palette: Palette, phase: BatchPalettePhase): { index: number; added: boolean } {
    const index = this.batchPalettes.findIndex((candidate) => candidate.hash === palette.hash);
    if (index !== -1) return { index, added: false };
    reportPaletteMismatch(phase, {
      batchPaletteHashes: this.batchPalettes.map((candidate) => candidate.hash),
      batchSize: this.batchPalettes.length,
      paletteHash: palette.hash,
      shpFrames: this.shpFile.numImages,
      shpSize: `${this.shpFile.width}x${this.shpFile.height}`,
    });
    this.batchPalettes = [...this.batchPalettes, palette.clone()];
    return { index: this.batchPalettes.length - 1, added: true };
  }

  /** The palette texture and the material's paletteCount are both baked from
   * batchPalettes, so appending after the mesh exists requires rebuilding both. */
  private refreshBatchMaterial(): void {
    if (!this.mesh) return;
    const texture = this.mesh.material.map;
    const transparent = this.forceTransparent || this.opacity < 1;
    this.freeMaterial();
    this.mesh.material = this.useMaterial(texture, TextureUtils.textureFromPalettes(this.batchPalettes), transparent);
  }

  setPalette(palette: Palette): void {
    this.palette = palette;
    if (this.worldFrameResidency) {
      this.pagedRevision++;
      if (this.useMeshBatching && this.mesh) {
        this.ensureBatchPalette(palette, 'set-palette');
      }
      return;
    }
    if (!this.mesh) return;
    if (this.useMeshBatching) {
      const { index, added } = this.ensureBatchPalette(palette, 'set-palette');
      if (added) this.refreshBatchMaterial();
      this.batchedMesh!.setPaletteIndex(index);
    } else this.mesh.material.palette = TextureUtils.textureFromPalette(palette);
  }

  setBatchPalettes(palettes: Palette[]): void {
    if (!this.useMeshBatching) throw new Error("Can't use multiple palettes when not batching");
    if (this.mesh) throw new Error('Palettes must be set before creating 3DObject');
    this.batchPalettes = palettes;
  }

  setExtraLight(extraLight: ThreeVector3Like): void {
    this.extraLight = extraLight;
    if (this.worldFrameResidency) {
      this.pagedRevision++;
      return;
    }
    if (!this.mesh) return;
    if (this.useMeshBatching) this.batchedMesh!.setExtraLight(extraLight);
    else this.mesh.material.extraLight = extraLight;
  }

  setColorAddWord(word: number): void {
    if (this.colorAddWord === word) return;
    this.colorAddWord = word;
    this.applyColorAddWord();
  }

  private applyColorAddWord(): void {
    if (this.useMeshBatching) this.batchedMesh?.setColorAddWord(this.colorAddWord);
    else if (this.mesh) setPaletteColorAddWord(this.mesh.material, this.colorAddWord);
  }

  setOpacity(opacity: number): void {
    const previousOpacity = this.opacity;
    if (previousOpacity !== opacity) {
      this.opacity = opacity;
      this.updateOpacity();
    }
    if (Math.floor(previousOpacity) === Math.floor(opacity) || this.forceTransparent) return;
    this.updateTransparency();
  }

  setForceTransparent(forceTransparent: boolean): void {
    if (forceTransparent !== this.forceTransparent) {
      this.forceTransparent = forceTransparent;
      this.updateTransparency();
    }
  }

  private updateOpacity(): void {
    if (this.worldFrameResidency) {
      this.pagedRevision++;
      return;
    }
    if (!this.mesh) return;
    if (this.useMeshBatching) this.batchedMesh!.setOpacity(this.opacity);
    else this.mesh.material.opacity = this.opacity;
  }

  private updateTransparency(): void {
    if (this.worldFrameResidency) {
      this.pagedRevision++;
      return;
    }
    if (!this.mesh) return;
    const transparent = this.forceTransparent || this.opacity < 1;
    if (this.useMeshBatching) {
      const texture = this.mesh.material.map;
      const palette = this.mesh.material.palette;
      if (!palette) throw new Error('Batched SHP material is missing its palette texture');
      this.freeMaterial();
      this.mesh.material = this.useMaterial(texture, palette, transparent);
    } else this.mesh.material.transparent = transparent;
  }

  build(): ShpSpriteMesh {
    if (this.worldFrameResidency) return this.buildUnboundWorldMesh();
    try { return this.buildMesh(); }
    catch (error) {
      if (this.compressed) {
        this.geometryLease?.release(); this.geometryLease = undefined;
        this.textureLease?.release(); this.textureLease = undefined;
        this.atlas = undefined;
      }
      throw error;
    }
  }

  private buildUnboundWorldMesh(): ShpSpriteMesh {
    if (this.mesh) return this.mesh;
    // This mesh has no drawable geometry or texture. WorldScene must bind every
    // visible participant before render; hidden actions allocate no frame page.
    const geometry = new THREE.BufferGeometry() as unknown as ShpSpriteGeometry;
    let material: ShpSpritePaletteMaterial | undefined;
    try {
      material = new PaletteBasicMaterial();
      let mesh: ShpSpriteBuildMesh;
      if (this.useMeshBatching) {
        const { index } = this.ensureBatchPalette(this.palette, 'build');
        const batched = new BatchedMesh(geometry, material, BatchMode.Merging);
        batched.setPaletteIndex(index);
        mesh = batched as unknown as ShpSpriteBuildMesh;
        mesh.castShadow = false;
      } else mesh = new ShpMesh(geometry, material);
      mesh.matrixAutoUpdate = false;
      this.unregisterWorldFrame = this.worldFrameResidency!.register(mesh, this);
      this.unboundGeometry = geometry;
      this.unboundMaterial = material;
      this.mesh = mesh;
      if (this.colorAddWord) this.applyColorAddWord();
      this.updateOpacity();
      if (this.extraLight) this.setExtraLight(this.extraLight);
      return mesh;
    } catch (error) {
      this.unregisterWorldFrame?.();
      this.unregisterWorldFrame = undefined;
      geometry.dispose();
      material?.dispose();
      this.unboundGeometry = undefined;
      this.unboundMaterial = undefined;
      this.mesh = undefined;
      throw error;
    }
  }

  prepareVisibleFrame(): PreparedWorldShpFrame | undefined {
    const residency = this.worldFrameResidency;
    const mesh = this.mesh;
    if (!residency || !mesh) throw new Error('A world SHP draw must be built before preparation');
    const frameNo = this.frameNo!;
    const revision = this.pagedRevision;
    if (this.pagedBinding?.frameNo === frameNo && this.pagedBinding.revision === revision) return;
    let page: ShpFramePageLease | undefined;
    let geometryLease: MemoryResourceLease | undefined;
    let material: ShpSpritePaletteMaterial | undefined;
    let materialCacheKey: string | undefined;
    try {
      const imageIndex = frameNo + this.frameOffset;
      page = residency.pages.acquire(this.shpFile, imageIndex);
      const retainedPage = page;
      const pageAtlas: ShpGeometryAtlas = {
        getTexture: () => retainedPage.texture,
        getTextureArea: index => {
          if (index !== imageIndex) throw new Error('SHP geometry requested a different prepared frame');
          return retainedPage.textureArea;
        },
      };
      const acquired = this.acquireGeometry(frameNo, pageAtlas, `${page.pageId}:${page.generation}:${page.texture.uuid}`);
      geometryLease = acquired.lease;
      const transparent = this.forceTransparent || this.opacity < 1;
      if (this.useMeshBatching) {
        const palette = TextureUtils.textureFromPalettes(this.batchPalettes);
        const shared = this.acquireSharedMaterial(page.texture, palette, transparent);
        material = shared.material;
        materialCacheKey = shared.key;
      } else {
        material = new PaletteBasicMaterial({
          map: page.texture, palette: TextureUtils.textureFromPalette(this.palette),
          alphaTest: 0.5, flatShading: true, transparent,
        });
        material.opacity = this.opacity;
        if (this.extraLight) material.extraLight = this.extraLight;
        if (this.colorAddWord) setPaletteColorAddWord(material, this.colorAddWord);
      }
      const binding: PagedShpBinding = { frameNo, revision, page, geometry: acquired.geometry, geometryLease, material, materialCacheKey };
      let settled = false;
      return {
        commit: () => {
          if (settled) throw new Error('SHP frame preparation was already settled');
          settled = true;
          const previous = this.pagedBinding;
          mesh.geometry = binding.geometry;
          mesh.material = binding.material;
          if (this.useMeshBatching) {
            const index = this.batchPalettes.findIndex(palette => palette.hash === this.palette.hash);
            // ensureBatchPalette ran before preparation; commit does not extend
            // palette textures or mutate a shared material.
            this.batchedMesh!.setPaletteIndex(index);
            this.batchedMesh!.setOpacity(this.opacity);
            if (this.extraLight) this.batchedMesh!.setExtraLight(this.extraLight);
          }
          this.pagedBinding = binding;
          return previous ? () => this.releasePagedBinding(previous) : undefined;
        },
        rollback: () => {
          if (settled) throw new Error('SHP frame preparation was already settled');
          settled = true;
          this.releasePagedBinding(binding);
        },
      };
    } catch (error) {
      if (materialCacheKey) this.releaseSharedMaterial(materialCacheKey);
      else material?.dispose();
      geometryLease?.release();
      page?.release();
      throw error;
    }
  }

  leaveVisibleFrame(): (() => void) | undefined {
    const binding = this.pagedBinding;
    if (!binding) return;
    if (!this.mesh || !this.unboundGeometry || !this.unboundMaterial)
      throw new Error('A resident world SHP draw is missing its unbound state');
    this.mesh.geometry = this.unboundGeometry;
    this.mesh.material = this.unboundMaterial;
    this.pagedBinding = undefined;
    return () => this.releasePagedBinding(binding);
  }

  private releasePagedBinding(binding: PagedShpBinding): void {
    if (binding.materialCacheKey) this.releaseSharedMaterial(binding.materialCacheKey);
    else binding.material.dispose();
    binding.geometryLease.release();
    binding.page.release();
  }

  private buildMesh(): ShpSpriteMesh {
    if (this.mesh) return this.mesh;
    this.initTexture();
    const texture = this.atlas!.getTexture();
    const key = this.getGeometryCacheKey(this.frameNo!);
    const geometries = this.getGeometryCache();
    let geometry = geometries.get(key);
    if (this.compressed) {
      const acquired = this.acquireGeometry(this.frameNo!);
      geometry = acquired.geometry;
      this.geometryLease = acquired.lease;
    } else if (!geometry) {
      geometry = SpriteUtils.createSpriteGeometry(this.getSpriteGeometryOptions(this.frameNo!));
      geometries.set(key, geometry);
    }
    const transparent = this.opacity < 1 || this.forceTransparent;
    let mesh: ShpSpriteBuildMesh;
    if (this.useMeshBatching) {
      // Must run before the palette texture and the material's paletteCount are baked
      // from batchPalettes, otherwise setPalette below would have nothing to index into.
      this.ensureBatchPalette(this.palette, 'build');
      const palette = TextureUtils.textureFromPalettes(this.batchPalettes);
      const material = this.useMaterial(texture, palette, transparent);
      mesh = new BatchedMesh(geometry, material, BatchMode.Merging) as unknown as ShpSpriteBuildMesh;
      mesh.castShadow = false;
    } else {
      const palette = TextureUtils.textureFromPalette(this.palette);
      const material = new PaletteBasicMaterial({
        map: texture,
        palette,
        alphaTest: 0.5,
        flatShading: true,
        transparent,
      });
      mesh = new ShpMesh(geometry, material);
    }
    mesh.matrixAutoUpdate = false;
    this.mesh = mesh;
    if (this.colorAddWord) this.applyColorAddWord();
    this.setPalette(this.palette);
    this.updateOpacity();
    if (this.extraLight) this.setExtraLight(this.extraLight);
    return mesh;
  }

  dispose(): void {
    if (this.worldFrameResidency) {
      this.unregisterWorldFrame?.();
      this.unregisterWorldFrame = undefined;
      const release = this.leaveVisibleFrame();
      if (release) this.worldFrameResidency.retire(release);
      this.unboundGeometry?.dispose();
      this.unboundMaterial?.dispose();
      this.unboundGeometry = undefined;
      this.unboundMaterial = undefined;
      this.mesh = undefined;
      return;
    }
    if (!this.mesh) return;
    if (this.useMeshBatching) this.freeMaterial();
    else this.mesh.material.dispose();
    this.mesh = undefined;
    this.geometryLease?.release(); this.geometryLease = undefined;
    this.textureLease?.release(); this.textureLease = undefined;
    if (this.compressed) this.atlas = undefined;
  }
}
