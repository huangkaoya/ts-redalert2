import { paletteShaderLib } from './paletteShaderLib';
import type {
  PaletteMaterialBase,
  PaletteMaterialParameters,
  PaletteShaderTemplate,
  ThreePaletteMaterialRuntime,
} from './PaletteMaterialTypes';

const ThreeRuntime = THREE as never as ThreePaletteMaterialRuntime;
const shader: PaletteShaderTemplate = {
  uniforms: ThreeRuntime.UniformsUtils.merge([ThreeRuntime.ShaderLib.phong.uniforms, paletteShaderLib.uniforms]),
  vertexShader: ThreeRuntime.ShaderChunk.meshphong_vert
    .replace('#include <common>', '#include <common>\n' + paletteShaderLib.instanceParsVertex)
    .replace('void main() {', 'void main() {\n' + paletteShaderLib.instanceVertex),
  fragmentShader: ThreeRuntime.ShaderChunk.meshphong_frag
    .replace('#include <common>', '#include <common>\n' + paletteShaderLib.paletteColorParsFrag)
    .replace('#include <color_fragment>', '#include <color_fragment>\n' + paletteShaderLib.paletteColorFrag)
    .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + paletteShaderLib.paletteFullLightFragment)
    .replace('#include <encodings_fragment>', paletteShaderLib.colorAddFragment + '\n#include <encodings_fragment>'),
};

let __export_PalettePhongMaterial: typeof r;
class r extends ThreeRuntime.MeshPhongMaterial {
  get palette(): unknown {
    return this.uniforms.palette.value;
  }

  set palette(value: unknown) {
    this.uniforms.palette.value = value;
  }

  get paletteOffset(): number {
    return this.uniforms.paletteOffsetCount.value[0];
  }

  set paletteOffset(value: number) {
    this.uniforms.paletteOffsetCount.value[0] = value;
  }

  get paletteCount(): number {
    return this.uniforms.paletteOffsetCount.value[1];
  }

  set paletteCount(value: number) {
    this.uniforms.paletteOffsetCount.value[1] = value;
  }

  get extraLight(): ThreeVector3Like | undefined {
    return this.uniforms?.extraLight.value;
  }

  set extraLight(value: ThreeVector3Like) {
    this.uniforms.extraLight.value = value;
  }

  constructor({ palette, paletteCount, paletteOffset, extraLight, ...parameters }: PaletteMaterialParameters = {}) {
    (super(parameters),
      (this.uniforms = ThreeRuntime.UniformsUtils.clone(shader.uniforms)),
      palette && (this.palette = palette),
      paletteCount && (this.paletteCount = paletteCount),
      paletteOffset && (this.paletteOffset = paletteOffset),
      extraLight && this.extraLight!.copy(extraLight),
      (this.vertexShader = shader.vertexShader),
      (this.fragmentShader = shader.fragmentShader),
      (this.type = 'PalettePhongMaterial'));
  }

  copy(source: r): this {
    return (
      super.copy(source as PaletteMaterialBase),
      (this.fragmentShader = source.fragmentShader),
      (this.vertexShader = source.vertexShader),
      (this.uniforms = ThreeRuntime.UniformsUtils.clone(source.uniforms)),
      (this.palette = source.palette),
      this
    );
  }
}
__export_PalettePhongMaterial = r;
export { __export_PalettePhongMaterial as PalettePhongMaterial };
