import { Mesh } from 'three';
import { Palette } from '../../data/Palette';
import { DebugUtils } from '../gfx/DebugUtils';
import { TextureUtils } from '../gfx/TextureUtils';
import { PaletteBasicMaterial } from '../gfx/material/PaletteBasicMaterial';
import { BatchedMesh, BatchMode } from '../gfx/batch/BatchedMesh';

interface DebugFoundation { width: number; height: number; }
interface DebugOptions { centerFoundation?: boolean; }
type DebugGeometry = ThreeBufferGeometryLike;
type DebugTexture = ThreeTextureLike;
type DebugPaletteTexture = ThreeTextureLike;
type DebugMaterial = InstanceType<typeof PaletteBasicMaterial> & {
  opacity: number;
  palette: DebugPaletteTexture | undefined;
  transparent: boolean;
};
interface DebugMesh extends ThreeObject3DLike {
  geometry: DebugGeometry;
  material: DebugMaterial;
}
type DebugBatchedMesh = InstanceType<typeof BatchedMesh>;
interface DebugMaterialCacheEntry { material: DebugMaterial; usages: number; }

type DebugBatchPalettePhase = 'build' | 'set-palette';

function reportPaletteMismatch(phase: DebugBatchPalettePhase, data: Record<string, unknown>): void {
  if (typeof window === 'undefined') return;
  window.__ra2webClientIncidentReporter?.reportPaletteMismatch?.(phase, data);
}

export class DebugRenderable {
  static checkerboardTex: DebugTexture | undefined;
  static readonly geometryCache = new Map<string, DebugGeometry>();
  static readonly materialCache = new Map<string, DebugMaterialCacheEntry>();

  private batchPalettes: Palette[] = [];
  private useMeshBatching = false;
  private opacity = 1;
  private materialCacheKey: string | undefined;
  private mesh: DebugMesh | DebugBatchedMesh | undefined;

  static getOrCreateTexture(): DebugTexture {
    let texture = DebugRenderable.checkerboardTex;
    if (!texture) {
      texture = DebugUtils.createIndexedCheckerTex(Palette.REMAP_START_IDX - 1, Palette.REMAP_START_IDX);
      DebugRenderable.checkerboardTex = texture;
    }
    return texture;
  }

  static clearCaches(): void {
    DebugRenderable.checkerboardTex?.dispose();
    DebugRenderable.geometryCache.forEach((geometry) => geometry.dispose());
    DebugRenderable.geometryCache.clear();
  }

  constructor(
    private foundation: DebugFoundation,
    private height: number,
    private palette: Palette,
    private options: DebugOptions | undefined = undefined,
  ) {}

  private useMaterial(paletteTexture: DebugPaletteTexture): DebugMaterial {
    this.materialCacheKey = paletteTexture.uuid;
    const cached = DebugRenderable.materialCache.get(this.materialCacheKey);
    if (cached) {
      cached.usages++;
      return cached.material;
    }
    const material = new PaletteBasicMaterial({
      map: DebugRenderable.getOrCreateTexture(),
      palette: paletteTexture,
      alphaTest: 0.05,
      paletteCount: this.batchPalettes.length,
      flatShading: true,
      transparent: true,
    }) as DebugMaterial;
    DebugRenderable.materialCache.set(this.materialCacheKey, { material, usages: 1 });
    return material;
  }

  private freeMaterial(): void {
    if (!this.materialCacheKey) throw new Error('Material cache key not set');
    const cached = DebugRenderable.materialCache.get(this.materialCacheKey);
    if (!cached) return;
    if (cached.usages === 1) {
      DebugRenderable.materialCache.delete(this.materialCacheKey);
      cached.material.dispose();
    } else cached.usages--;
  }

  private getGeometryCacheKey(): string {
    return this.foundation.width + '_' + this.foundation.height + '_' + this.height;
  }

  setBatched(batched: boolean): void {
    if (this.mesh) throw new Error('Batching can only be set before calling build()');
    this.useMeshBatching = batched;
  }

  /** Same contract as ShpBuilder.ensureBatchPalette: this renderable draws the building
   * placeholder in real games, so a missing remap must not take the session down. */
  private ensureBatchPalette(palette: Palette, phase: DebugBatchPalettePhase): { index: number; added: boolean } {
    const index = this.batchPalettes.findIndex((candidate) => candidate.hash === palette.hash);
    if (index !== -1) return { index, added: false };
    reportPaletteMismatch(phase, {
      batchPaletteHashes: this.batchPalettes.map((candidate) => candidate.hash),
      batchSize: this.batchPalettes.length,
      paletteHash: palette.hash,
      renderable: 'debug-placeholder',
    });
    this.batchPalettes = [...this.batchPalettes, palette.clone()];
    return { index: this.batchPalettes.length - 1, added: true };
  }

  private refreshBatchMaterial(): void {
    if (!this.mesh) return;
    this.freeMaterial();
    this.getBatchedMesh().material = this.useMaterial(TextureUtils.textureFromPalettes(this.batchPalettes));
  }

  setPalette(palette: Palette): void {
    this.palette = palette;
    if (!this.mesh) return;
    if (this.useMeshBatching) {
      const { index, added } = this.ensureBatchPalette(palette, 'set-palette');
      if (added) this.refreshBatchMaterial();
      this.getBatchedMesh().setPaletteIndex(index);
    } else this.getMesh().material.palette = TextureUtils.textureFromPalette(palette);
  }

  setBatchPalettes(palettes: Palette[]): void {
    if (!this.useMeshBatching) throw new Error("Can't use multiple palettes when not batching");
    if (this.mesh) throw new Error('Palettes must be set before creating 3DObject');
    this.batchPalettes = palettes;
  }

  setOpacity(opacity: number): void {
    if (this.opacity !== opacity) {
      this.opacity = opacity;
      this.updateOpacity();
    }
  }

  private updateOpacity(): void {
    if (!this.mesh) return;
    if (this.useMeshBatching) this.getBatchedMesh().setOpacity(this.opacity);
    else this.getMesh().material.opacity = this.opacity;
  }

  create3DObject(): void {
    if (this.mesh) return;
    const key = this.getGeometryCacheKey();
    let geometry = DebugRenderable.geometryCache.get(key);
    if (!geometry) {
      geometry = DebugUtils.createBoxGeometry(this.foundation, this.height, this.options?.centerFoundation);
      DebugRenderable.geometryCache.set(key, geometry);
    }
    let mesh: DebugMesh | DebugBatchedMesh;
    if (this.useMeshBatching) {
      // Must run before the palette texture and paletteCount are baked from batchPalettes.
      this.ensureBatchPalette(this.palette, 'build');
      const paletteTexture = TextureUtils.textureFromPalettes(this.batchPalettes);
      const material = this.useMaterial(paletteTexture);
      const batchedMesh = new BatchedMesh(geometry, material, BatchMode.Merging);
      batchedMesh.castShadow = false;
      mesh = batchedMesh;
    } else {
      const paletteTexture = TextureUtils.textureFromPalette(this.palette);
      const material = new PaletteBasicMaterial({
        palette: paletteTexture,
        map: DebugRenderable.getOrCreateTexture(),
        alphaTest: 0.05,
        transparent: true,
      }) as DebugMaterial;
      mesh = new Mesh(geometry, material) as DebugMesh;
    }
    mesh.matrixAutoUpdate = false;
    this.mesh = mesh;
    this.setPalette(this.palette);
    this.updateOpacity();
  }

  get3DObject(): DebugMesh | DebugBatchedMesh | undefined { return this.mesh; }

  update(_time: number): void {}

  dispose(): void {
    if (!this.mesh) return;
    if (this.useMeshBatching) this.freeMaterial();
    else this.getMesh().material.dispose();
    this.mesh = undefined;
  }

  private getMesh(): DebugMesh { return this.mesh as DebugMesh; }
  private getBatchedMesh(): DebugBatchedMesh { return this.mesh as DebugBatchedMesh; }
}
