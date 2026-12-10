export interface PaletteMaterialUniforms {
  palette: { value: unknown };
  paletteOffsetCount: { value: [number, number] };
  extraLight: { value: ThreeVector3Like };
  colorAddBits: { value: ThreeVector3Like };
}

export interface PaletteMaterialBase {
  uuid: string;
  uniforms: PaletteMaterialUniforms;
  vertexShader: string;
  fragmentShader: string;
  defines?: Record<string, string>;
  needsUpdate?: boolean;
  type: string;
  transparent: boolean;
  opacity: number;
  clippingPlanes?: ThreePlaneLike[] | null;
  dispose(): void;
  copy(source: PaletteMaterialBase): PaletteMaterialBase;
}

export type PaletteMaterialConstructor = new (parameters?: Record<string, unknown>) => PaletteMaterialBase;

export interface PaletteMaterialParameters {
  palette?: ThreeTextureLike;
  paletteCount?: number;
  paletteOffset?: number;
  extraLight?: ThreeVector3Like;
  [parameter: string]: unknown;
}

export interface PaletteShaderTemplate {
  uniforms: unknown;
  vertexShader: string;
  fragmentShader: string;
}

export interface ThreePaletteMaterialRuntime {
  UniformsUtils: {
    merge(uniforms: unknown[]): unknown;
    clone(uniforms: unknown): PaletteMaterialUniforms;
  };
  ShaderLib: {
    basic: { uniforms: unknown };
    phong: { uniforms: unknown };
    lambert: { uniforms: unknown };
  };
  ShaderChunk: {
    meshbasic_vert: string;
    meshbasic_frag: string;
    meshphong_vert: string;
    meshphong_frag: string;
    meshlambert_vert: string;
    meshlambert_frag: string;
  };
  MeshBasicMaterial: PaletteMaterialConstructor;
  MeshPhongMaterial: PaletteMaterialConstructor;
  MeshLambertMaterial: PaletteMaterialConstructor;
}
