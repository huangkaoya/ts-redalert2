import * as THREE from 'three';
import { unitsPerSample } from './VoxelSprite';

// The CPU stage is already projected. Only the HVA pivot gets transformed
// again. The plane follows the orthographic camera, including pinch zoom.
export const vertexShader = `
  uniform vec2 extent;
  uniform vec3 wading;
  uniform vec3 offset;
  varying vec2 texel;
  varying float planeY;
  varying vec2 planeXY;
  void main() {
    texel = vec2(uv.x, 1.0 - uv.y);
    vec2 screen = (uv - 0.5) * extent + offset.xy;
    planeXY = screen / ${2 * unitsPerSample};
    vec4 pivot = modelViewMatrix[3];
    pivot.xyz += vec3(screen, offset.z);
    // Translate along world Y in the 30° isometric view.
    pivot.yz -= wading.x * vec2(0.8660254, 0.5);
    planeY = modelMatrix[3].y + screen.y * 0.8660254 + offset.z * 0.5 - wading.x;
    gl_Position = projectionMatrix * pivot;
  }
`;

export const fragmentShader = `
  uniform sampler2D sprite;
  uniform sampler2D palette;
  uniform vec3 sun;
  uniform vec3 flash;
  uniform float opacity;
  uniform float depthScale;
  uniform float inverseRange;
  uniform float waterLine;
  uniform vec3 wading;
  uniform float phase;
  uniform float discPhase;
  varying vec2 texel;
  varying float planeY;
  varying vec2 planeXY;

  void main() {
    vec4 code = floor(texture2D(sprite, texel) * 255.0 + 0.5);
    if (code.a < 0.5 || opacity <= 0.0) discard;
    float depth = (code.a - 128.0) * depthScale;
    if (planeY + depth * 0.5 < waterLine) discard;
    // Keep a one-pixel strip of the hull visible through the water.
    float level = planeY + depth * 0.5 - wading.y;
    if (wading.z > 0.0 && level < mix(-24.0, -6.0, wading.z)) discard;
    gl_FragDepth = gl_FragCoord.z - depth * inverseRange;

    // Three decodes the sRGB palette on sampling. The stepped highlights
    // and team remap are designed in display space, as is the output.
    vec3 base = sRGBTransferOETF(texture2D(palette, vec2((code.r + 0.5) / 256.0, 0.5))).rgb;
    // Soft ivory sun on bare steel, cool sky in the shadows.
    // Saturated team colour and painted details retain their palette.
    float chroma = max(base.r, max(base.g, base.b)) - min(base.r, min(base.g, base.b));
    float metal = 1.0 - smoothstep(0.08, 0.32, chroma);
    float luminance = dot(base, vec3(0.30, 0.55, 0.15));
    float diffuse = code.g / 128.0;
    float daylight = smoothstep(0.70, 1.28, diffuse);
    vec3 steel = mix(vec3(.92, .98, 1.11), vec3(1.045, 1.01, .945), daylight);
    base = mix(base, vec3(luminance) * steel, metal * 0.64);
    float spec = code.b < 126.5 ? code.b / 255.0 : 0.0;
    // Dark blue steel in shade, warm bevels facing the key light.
    vec3 tint = mix(vec3(0.63, 0.76, 1.18), vec3(1.06, 1.035, 0.96), daylight);
    vec3 rgb = base * diffuse * tint + vec3(spec, spec, spec * 0.94);
    rgb += vec3(0.035, 0.05, 0.092) * metal * (1.0 - smoothstep(0.25, 0.82, luminance));
    if (code.b > 127.5 && phase >= 0.0) {
      float tooth = fract((code.b - 128.0) / 128.0 + phase);
      rgb *= mix(0.54, 1.08, step(0.30, tooth));
      rgb += vec3(0.10, 0.12, 0.15) * step(0.81, tooth);
    }
    if (code.b == 127.0) rgb = vec3(0.062, 0.078, 0.114);
    // Cool reflected light follows the true surface, not a
    // horizontal cut across the projected sprite. Keep dim maps dark.
    if (wading.z > 0.0) {
      float wet = 1.0 - smoothstep(-4.0, 10.0, level);
      float rim = 1.0 - smoothstep(.5, 3.4, abs(level));
      rgb = mix(rgb, vec3(.10, .40, .52), wet * wading.z * .72);
      rgb += vec3(.14, .28, .31) * rim * wading.z;
    }
    // Light travels around the spinning disk. Keep the
    // actual VXL silhouette, turret, damage colour and depth unchanged.
    if (discPhase >= 0.0) {
      vec2 face = planeXY * vec2(1.,2.);
      float r = length(face);
      float angle = atan(face.y, face.x + .0001);
      float glint = pow(.5 + .5*cos(3.0*angle - discPhase*2.2), 5.);
      float brushed = .5 + .5*cos(r*2.18 + .7*sin(angle*4.0 - discPhase));
      float rim = smoothstep(19.,32.,r);
      vec3 reflection = mix(vec3(1.0,.73,.38),vec3(.98,.37,.96),
          smoothstep(-.7,.45,-sin(angle + .7)));
      rgb += reflection * (.045 + .164 * rim + .108 * brushed + .16 * glint) * (.26+.74*metal);
      rgb += vec3(.39,.26,.63) * rim * glint * (.38+.62*brushed);
    }
    vec3 light = min(sun, vec3(1.0)) + min(vec3(.10), max(sun - 1.0, vec3(0.0)) * .20);
    gl_FragColor = vec4(rgb * light + flash * (rgb + 0.16), opacity);
  }
`;

export function spriteUniforms() {
  return {
    sprite: { value: null as THREE.Texture | null },
    palette: { value: null as THREE.Texture | null },
    sun: { value: new THREE.Vector3(1, 1, 1) },
    flash: { value: new THREE.Vector3() },
    extent: { value: new THREE.Vector2() },
    offset: { value: new THREE.Vector3() },
    depthScale: { value: unitsPerSample },
    inverseRange: { value: 0 },
    waterLine: { value: -1e6 },
    wading: { value: new THREE.Vector3() },
    opacity: { value: 1 },
    phase: { value: -1 },
    discPhase: { value: -1 },
  };
}
