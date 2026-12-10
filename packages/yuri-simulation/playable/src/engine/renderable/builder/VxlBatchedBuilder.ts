import { TextureUtils } from '../../gfx/TextureUtils';
import { BatchedMesh } from '../../gfx/batch/BatchedMesh';
import { PalettePhongMaterial } from '../../gfx/material/PalettePhongMaterial';
import { VxlBuilder } from './VxlBuilder';
import type { Palette } from '../../../data/Palette';
import type { VxlFile } from '../../../data/VxlFile';
import type { HvaFile } from '../../../data/HvaFile';
import type { VxlBatchedMesh, VxlCamera, VxlGeometryPool } from './VxlBuilderTypes';

interface VxlThreeRuntime { VertexColors: unknown; }

const ThreeRuntime = THREE as never as VxlThreeRuntime;

export class VxlBatchedBuilder extends VxlBuilder {
  private static readonly materialCache = new Map<ThreeTextureLike, { material: InstanceType<typeof PalettePhongMaterial>; usages: number }>();
  private clippingPlanes: ThreePlaneLike[] = [];
  private opacity = 1;
  private colorAddWord = 0;
  private castShadow = true;
  private extraLight: ThreeVector3Like | undefined;
  private materialCacheKey: ThreeTextureLike | undefined;
  declare sections: Map<unknown, VxlBatchedMesh> | undefined;

  constructor(
    private vxlFile: VxlFile,
    private hvaFile: HvaFile | undefined,
    private palettes: Palette[],
    private palette: Palette,
    private vxlGeometryPool: VxlGeometryPool,
    camera: VxlCamera,
  ) {
    super(camera);
  }

  createVxlMeshes = (): Map<unknown, VxlBatchedMesh> => {
    const paletteIndex = this.ensurePalette(this.palette).index;
    const paletteTexture = TextureUtils.textureFromPalettes(this.palettes);
    const material = this.useMaterial(paletteTexture);
    this.materialCacheKey = paletteTexture;
    const meshes = new Map<unknown, VxlBatchedMesh>();
    this.vxlFile.sections.forEach((section, index) => {
      const geometry = this.vxlGeometryPool.get(section);
      const mesh: VxlBatchedMesh = new BatchedMesh(geometry, material);
      let matrix = section.transfMatrix;
      const hvaSection = this.hvaFile?.sections[index];
      if (hvaSection) matrix = section.scaleHvaMatrix(hvaSection.getMatrix(0));
      mesh.applyMatrix(matrix);
      meshes.set(section.name, mesh);
      mesh.castShadow = this.castShadow;
      mesh.setPaletteIndex(paletteIndex);
      if (this.extraLight) mesh.setExtraLight(this.extraLight);
      if (this.colorAddWord) mesh.setColorAddWord(this.colorAddWord);
      mesh.setOpacity(this.opacity);
      mesh.setClippingPlanes(this.clippingPlanes);
    });
    return meshes;
  };

  private useMaterial(texture: ThreeTextureLike): InstanceType<typeof PalettePhongMaterial> {
    const cached = VxlBatchedBuilder.materialCache.get(texture);
    if (cached) {
      cached.usages++;
      return cached.material;
    }
    const material = new PalettePhongMaterial({
      palette: texture,
      paletteCount: this.palettes.length,
      vertexColors: ThreeRuntime.VertexColors,
      transparent: true,
    });
    VxlBatchedBuilder.materialCache.set(texture, { material, usages: 1 });
    return material;
  }

  private freeMaterial(texture = this.materialCacheKey): void {
    if (!texture) return;
    const cached = VxlBatchedBuilder.materialCache.get(texture);
    if (!cached) return;
    if (cached.usages === 1) {
      VxlBatchedBuilder.materialCache.delete(texture);
      cached.material.dispose();
    } else cached.usages--;
  }

  private ensurePalette(palette: Palette): { index: number; added: boolean } {
    let index = this.palettes.findIndex((candidate) => candidate.hash === palette.hash);
    let added = false;
    if (index === -1) {
      added = true;
      index = this.palettes.length;
      this.palettes = [...this.palettes, typeof palette.clone === 'function' ? palette.clone() : palette];
    }
    return { index, added };
  }

  getPaletteIndex(palette: Palette): number { return this.ensurePalette(palette).index; }

  private refreshMaterial(): void {
    const previousTexture = this.materialCacheKey;
    const paletteTexture = TextureUtils.textureFromPalettes(this.palettes);
    const material = this.useMaterial(paletteTexture);
    this.materialCacheKey = paletteTexture;
    this.sections?.forEach((section) => { section.material = material; });
    if (previousTexture) this.freeMaterial(previousTexture);
  }

  setPalette(palette: Palette): void {
    this.palette = palette;
    if (!this.object) return;
    const result = this.ensurePalette(palette);
    if (result.added) this.refreshMaterial();
    this.sections!.forEach((section) => section.setPaletteIndex(result.index));
  }

  setExtraLight(extraLight: ThreeVector3Like): void {
    this.extraLight = extraLight;
    this.sections?.forEach((section) => section.setExtraLight(extraLight));
  }

  setColorAddWord(word: number): void {
    this.colorAddWord = word;
    this.sections?.forEach(section => section.setColorAddWord(word));
  }

  setShadow(castShadow: boolean): void {
    this.castShadow = castShadow;
    this.sections?.forEach((section) => { section.castShadow = castShadow; });
  }

  setClippingPlanes(clippingPlanes: ThreePlaneLike[]): void {
    this.clippingPlanes = clippingPlanes;
    this.sections?.forEach((section) => section.setClippingPlanes(clippingPlanes));
  }

  setOpacity(opacity: number): void {
    this.opacity = opacity;
    this.sections?.forEach((section) => section.setOpacity(opacity));
  }

  dispose(): void {
    if (this.object) {
      this.freeMaterial();
      this.object = undefined;
    }
  }
}
