import { TextureUtils } from '../../gfx/TextureUtils';
import { VxlBuilder } from './VxlBuilder';
import { setPaletteColorAddWord } from '../../gfx/material/PaletteColorAdd';
import { PalettePhongMaterial } from '../../gfx/material/PalettePhongMaterial';
import type { Palette } from '../../../data/Palette';
import type { VxlFile } from '../../../data/VxlFile';
import type { HvaFile } from '../../../data/HvaFile';
import type { VxlCamera, VxlGeometry, VxlGeometryPool, VxlMesh } from './VxlBuilderTypes';

interface VxlThreeRuntime {
  Mesh: new (geometry: VxlGeometry, material: InstanceType<typeof PalettePhongMaterial>) => VxlMesh;
  VertexColors: unknown;
}

const ThreeRuntime = THREE as never as VxlThreeRuntime;

export class VxlNonBatchedBuilder extends VxlBuilder {
  private clippingPlanes: ThreePlaneLike[] = [];
  private castShadow = true;
  private colorAddWord = 0;
  private extraLight: ThreeVector3Like | undefined;
  private material!: InstanceType<typeof PalettePhongMaterial>;

  constructor(
    private vxlFile: VxlFile,
    private hvaFile: HvaFile | undefined,
    private palette: Palette,
    private vxlGeometryPool: VxlGeometryPool,
    camera: VxlCamera,
  ) {
    super(camera);
  }

  createVxlMeshes = (): Map<unknown, VxlMesh> => {
    const paletteTexture = TextureUtils.textureFromPalette(this.palette);
    const material = (this.material = new PalettePhongMaterial({
      palette: paletteTexture,
      vertexColors: ThreeRuntime.VertexColors,
    }));
    if (this.extraLight) material.extraLight = this.extraLight;
    if (this.colorAddWord) setPaletteColorAddWord(material, this.colorAddWord);
    material.clippingPlanes = this.clippingPlanes;
    const meshes = new Map<unknown, VxlMesh>();
    this.vxlFile.sections.forEach((section, index) => {
      const geometry = this.vxlGeometryPool.get(section);
      const mesh = new ThreeRuntime.Mesh(geometry, material);
      let matrix = section.transfMatrix;
      const hvaSection = this.hvaFile?.sections[index];
      if (hvaSection) matrix = section.scaleHvaMatrix(hvaSection.getMatrix(0));
      mesh.applyMatrix(matrix);
      meshes.set(section.name, mesh);
      mesh.castShadow = this.castShadow;
    });
    return meshes;
  };

  setPalette(palette: Palette): void {
    this.palette = palette;
    if (this.object) this.material.palette = TextureUtils.textureFromPalette(palette);
  }

  setExtraLight(extraLight: ThreeVector3Like): void {
    this.extraLight = extraLight;
    if (this.object) this.material.extraLight = extraLight;
  }

  setColorAddWord(word: number): void {
    this.colorAddWord = word;
    if (this.object) setPaletteColorAddWord(this.material, word);
  }

  setShadow(castShadow: boolean): void {
    this.castShadow = castShadow;
    this.sections?.forEach((section) => { section.castShadow = castShadow; });
  }

  setClippingPlanes(clippingPlanes: ThreePlaneLike[]): void {
    this.clippingPlanes = clippingPlanes;
    if (this.object) this.material.clippingPlanes = clippingPlanes;
  }

  setOpacity(opacity: number): void {
    this.material.transparent = opacity < 1;
    this.material.opacity = opacity;
  }

  dispose(): void {
    if (this.object) this.material.dispose();
  }
}
