import { paletteShaderLib } from './paletteShaderLib';
import type { BatchMaterial } from '../batch/BatchMeshTypes';
import type {
  PaletteMaterialBase,
  PaletteMaterialParameters,
  PaletteShaderTemplate,
  ThreePaletteMaterialRuntime,
} from './PaletteMaterialTypes';

interface PaletteBasicMaterialParameters extends PaletteMaterialParameters {
  useVertexColorMult?: boolean;
}

const ThreeRuntime = THREE as never as ThreePaletteMaterialRuntime;
const shader: PaletteShaderTemplate = {
  uniforms: ThreeRuntime.UniformsUtils.merge([ThreeRuntime.ShaderLib.basic.uniforms, paletteShaderLib.uniforms]),
  vertexShader: ThreeRuntime.ShaderChunk.meshbasic_vert
    .replace(
      '#include <common>',
      '#include <common>\n' +
        [
          paletteShaderLib.instanceParsVertex,
          paletteShaderLib.paletteColorParsVertex,
          paletteShaderLib.vertexColorMultParsVertex,
        ].join('\n'),
    )
    .replace(
      'void main() {',
      'void main() {\n' +
        [paletteShaderLib.instanceVertex, paletteShaderLib.paletteColorVertex, paletteShaderLib.vertexColorMultVertex].join('\n'),
    ),
  fragmentShader: ThreeRuntime.ShaderChunk.meshbasic_frag
    .replace(
      '#include <common>',
      '#include <common>\n' + [paletteShaderLib.paletteColorParsFrag, paletteShaderLib.vertexColorMultParsFrag].join('\n'),
    )
    .replace(
      '#include <color_fragment>',
      '#include <color_fragment>\n' +
        [paletteShaderLib.paletteColorFrag, paletteShaderLib.paletteBasicLightFragment, paletteShaderLib.vertexColorMultFrag].join('\n'),
    )
    .replace('#include <encodings_fragment>', paletteShaderLib.colorAddFragment + '\n#include <encodings_fragment>'),
};

let __export_PaletteBasicMaterial: typeof r;
class r extends ThreeRuntime.MeshBasicMaterial implements BatchMaterial {
  declare uuid: string;
  declare map: ThreeTextureLike;
  declare opacity: number;
  declare depthTest: boolean;
  declare depthWrite: boolean;
  declare transparent: boolean;
  declare blending: unknown;
  declare blendEquation: unknown;
  declare blendSrc: unknown;
  declare blendDst: unknown;
  declare clone: () => BatchMaterial;
  declare dispose: () => void;

  get palette(): ThreeTextureLike | undefined {
    return this.uniforms.palette.value as ThreeTextureLike | undefined;
  }

  set palette(value: ThreeTextureLike | undefined) {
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

  get extraLight(): ThreeVector3Like {
    return this.uniforms.extraLight.value;
  }

  set extraLight(value: ThreeVector3Like) {
    this.uniforms.extraLight.value = value;
  }

  set useVertexColorMult(value: boolean) {
    value
      ? (this.defines ?? (this.defines = {}), (this.defines.USE_VERTEX_COLOR_MULT = ''))
      : this.defines && delete this.defines.USE_VERTEX_COLOR_MULT;
  }

  constructor({ palette, paletteCount, paletteOffset, extraLight, useVertexColorMult, ...parameters }: PaletteBasicMaterialParameters = {}) {
    (super(parameters),
      (this.uniforms = ThreeRuntime.UniformsUtils.clone(shader.uniforms)),
      palette && (this.palette = palette),
      paletteCount && (this.paletteCount = paletteCount),
      paletteOffset && (this.paletteOffset = paletteOffset),
      extraLight && this.extraLight.copy(extraLight),
      useVertexColorMult && (this.useVertexColorMult = useVertexColorMult),
      (this.vertexShader = shader.vertexShader),
      (this.fragmentShader = shader.fragmentShader),
      (this.type = 'PaletteBasicMaterial'));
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
__export_PaletteBasicMaterial = r;
export { __export_PaletteBasicMaterial as PaletteBasicMaterial };
