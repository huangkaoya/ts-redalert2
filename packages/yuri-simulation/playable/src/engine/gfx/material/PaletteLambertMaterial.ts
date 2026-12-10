import { paletteShaderLib } from './paletteShaderLib';
import type {
  PaletteMaterialBase,
  PaletteMaterialParameters,
  PaletteShaderTemplate,
  ThreePaletteMaterialRuntime,
} from './PaletteMaterialTypes';

const ThreeRuntime = THREE as never as ThreePaletteMaterialRuntime;
const shader: PaletteShaderTemplate = {
  uniforms: ThreeRuntime.UniformsUtils.merge([ThreeRuntime.ShaderLib.lambert.uniforms, paletteShaderLib.uniforms]),
  vertexShader: ThreeRuntime.ShaderChunk.meshlambert_vert
    .replace('#include <common>', '#include <common>\n' + paletteShaderLib.instanceParsVertex)
    .replace('void main() {', 'void main() {\n' + paletteShaderLib.instanceVertex),
  fragmentShader: ThreeRuntime.ShaderChunk.meshlambert_frag
    .replace('#include <common>', '#include <common>\n' + paletteShaderLib.paletteColorParsFrag)
    .replace('#include <color_fragment>', '#include <color_fragment>\n' + paletteShaderLib.paletteColorFrag)
    .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + paletteShaderLib.paletteFullLightFragment),
};

let __export_PaletteLambertMaterial: typeof r;
class r extends ThreeRuntime.MeshLambertMaterial {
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
      (this.type = 'PaletteLambertMaterial'));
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
__export_PaletteLambertMaterial = r;
export { __export_PaletteLambertMaterial as PaletteLambertMaterial };
