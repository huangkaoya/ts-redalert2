export interface PaletteShaderUniforms {
  palette: {
    type: 't';
    value: null;
  };
  paletteOffsetCount: {
    value: number[];
  };
  colorAddBits: { value: ThreeVector3Like };
  extraLight: {
    value: ThreeVector3Like;
  };
}

export interface PaletteShaderLibrary {
  uniforms: PaletteShaderUniforms;
  instanceParsVertex: string;
  instanceVertex: string;
  paletteColorParsVertex: string;
  paletteColorVertex: string;
  paletteColorParsFrag: string;
  paletteColorFrag: string;
  paletteBasicLightFragment: string;
  colorAddFragment: string;
  paletteFullLightFragment: string;
  vertexColorMultParsVertex: string;
  vertexColorMultVertex: string;
  vertexColorMultParsFrag: string;
  vertexColorMultFrag: string;
}

const paletteShaderLib: PaletteShaderLibrary = {
  uniforms: {
    palette: {
      type: 't',
      value: null,
    },
    paletteOffsetCount: {
      value: [0, 1],
    },
    extraLight: {
      value: new THREE.Vector3(0, 0, 0),
    },
    colorAddBits: { value: new THREE.Vector3(0, 0, 0) },
  },
  instanceParsVertex: `
#ifdef INSTANCE_TRANSFORM
    attribute float instancePaletteOffset;
    varying float vInstancePaletteOffset;
    attribute vec3 instanceExtraLight;
    varying vec3 vInstanceExtraLight;
#endif
`,
  instanceVertex: `
  #ifdef INSTANCE_TRANSFORM
    vInstancePaletteOffset = instancePaletteOffset;
    vInstanceExtraLight = instanceExtraLight;
  #endif
`,
  paletteColorParsVertex: `
#ifdef VERTEX_PALETTE_OFFSET
    attribute float vertexPaletteOffset;
    varying float vVertexPaletteOffset;
#endif
`,
  paletteColorVertex: `
  #ifdef VERTEX_PALETTE_OFFSET
    vVertexPaletteOffset = vertexPaletteOffset;
  #endif
`,
  paletteColorParsFrag: `
uniform sampler2D palette;
#ifdef VERTEX_PALETTE_OFFSET
    varying float vVertexPaletteOffset;
#endif
uniform vec2 paletteOffsetCount;
uniform vec3 extraLight;
#ifdef PALETTE_COLOR_ADD
  uniform vec3 colorAddBits;
#endif

#ifdef INSTANCE_TRANSFORM
varying float vInstancePaletteOffset;
varying vec3 vInstanceExtraLight;
#endif
`,
  paletteColorFrag: `
  float paletteColorIndex;

  #ifdef USE_MAP
  paletteColorIndex = texelColor.a;
  #endif

  #ifdef USE_COLOR
  paletteColorIndex = vColor.r;
  #endif

  float paletteSampleX = (paletteColorIndex * 255.0 + 0.5) / 256.0;

  #ifdef INSTANCE_TRANSFORM
  diffuseColor = texture2D(palette, vec2(paletteSampleX, (vInstancePaletteOffset + 0.5) / paletteOffsetCount.y));
  #elif defined(VERTEX_PALETTE_OFFSET)
  diffuseColor = texture2D(palette, vec2(paletteSampleX, (vVertexPaletteOffset + 0.5) / paletteOffsetCount.y));
  #else
  diffuseColor = texture2D(palette, vec2(paletteSampleX, (paletteOffsetCount.x + 0.5) / paletteOffsetCount.y));
  #endif

  #ifdef INSTANCE_OPACITY
  diffuseColor.a *= vInstanceOpacity * opacity;
  #else
  diffuseColor.a *= opacity;
  #endif
  diffuseColor = clamp(diffuseColor, 0.0, 1.0);
`,
  // Native body blitters OR this mask into the lit RGB565 pixel. Keep
  // the operation in each small channel so it also works with WebGL 1.
  colorAddFragment: `
  #ifdef PALETTE_COLOR_ADD
    vec3 rgb8 = floor(clamp(gl_FragColor.rgb, 0.0, 1.0) * 255.0 + 0.5);
    vec3 rgb565 = floor(rgb8 / vec3(8.0, 4.0, 8.0));
    vec3 colorAddResult = vec3(0.0);
    float bitPlace = 1.0;
    for (int bit = 0; bit < 6; bit++) {
      vec3 colorBit = mod(floor(rgb565 / bitPlace), 2.0);
      vec3 addBit = mod(floor(colorAddBits / bitPlace), 2.0);
      colorAddResult += max(colorBit, addBit) * bitPlace;
      bitPlace *= 2.0;
    }
    gl_FragColor.rgb = colorAddResult / vec3(31.0, 63.0, 31.0);
  #endif
`,
  paletteBasicLightFragment: `
  #ifdef INSTANCE_TRANSFORM
  diffuseColor.rgb += vInstanceExtraLight.rgb * diffuseColor.rgb;
  #else
  diffuseColor.rgb += extraLight.rgb * diffuseColor.rgb;
  #endif

  diffuseColor = clamp(diffuseColor, 0.0, 1.0);
`,
  paletteFullLightFragment: `
  #ifdef INSTANCE_TRANSFORM
  vec3 extraIrradiance = vInstanceExtraLight.rgb;
  #else
  vec3 extraIrradiance = extraLight.rgb;
  #endif

  #if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
    #pragma unroll_loop
    for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
      directionalLight = directionalLights[ i ];
      getDirectionalDirectLightIrradiance( directionalLight, geometry, directLight );

      directLight.color = extraIrradiance;
      RE_Direct( directLight, geometry, material, reflectedLight );
    }
  #endif

  #if defined( RE_IndirectDiffuse )
  RE_IndirectDiffuse( extraIrradiance, geometry, material, reflectedLight );
  #endif
`,
  vertexColorMultParsVertex: `
#ifdef USE_VERTEX_COLOR_MULT
attribute vec4 vertexColorMult;
varying vec4 vVertexColorMult;
#endif
`,
  vertexColorMultVertex: `
  #ifdef USE_VERTEX_COLOR_MULT
  vVertexColorMult = vertexColorMult;
  #endif
`,
  vertexColorMultParsFrag: `
#ifdef USE_VERTEX_COLOR_MULT
varying vec4 vVertexColorMult;
#endif
`,
  vertexColorMultFrag: `
  #ifdef USE_VERTEX_COLOR_MULT
  diffuseColor.rgba *= vVertexColorMult.rgba;
  #endif
`,
};

export { paletteShaderLib };
