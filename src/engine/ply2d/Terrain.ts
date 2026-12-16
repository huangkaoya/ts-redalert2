// World-space vegetation, shallow water and local ground effects.
import * as THREE from 'three';
import { getPlyWaterDepth, prepareWaterDepth } from './WaterDepth';
import type { PlyWater } from '../../game/map/PlyWater';
import { TerrainInteractions } from './TerrainInteractions';
import { paletteShaderLib } from '../gfx/material/paletteShaderLib';
import { Coords } from '../../game/Coords';
import { TheaterType } from '../TheaterType';
import { TerrainType } from '../type/TerrainType';
import type { PaletteBasicMaterial } from '../gfx/material/PaletteBasicMaterial';
import type { Tile } from '../../game/map/Tile';
import type { TmpImage } from '../../data/TmpImage';
import { plyEnabled } from './config';

const SIZE = 512;
type TileImages = ReadonlyMap<Pick<Tile, 'rx' | 'ry' | 'z' | 'tileNum' | 'landType'>, Pick<TmpImage, 'terrainType'>>;
type TileTheater = {
  type: TheaterType;
  tileSets: { getTile(tileNum: number): { owner?: { fileName: string } } | undefined };
};

// Each 16-pixel row contains upright tufts. Two interleaved
// layers have their own roots, so the shader bends tips while roots stay put.
// Blue holds the short undergrowth and flowers. Alpha is tileable value noise.
function createFieldTexture(): THREE.DataTexture {
  let seed = 13971;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const pixels = new Uint8Array(SIZE * SIZE * 4);
  const offset = (x: number, y: number) => 4 * (((y & (SIZE - 1)) * SIZE) + (x & (SIZE - 1)));
  for (let i = 0; i < pixels.length; i += 4) {
    pixels[i + 2] = 25 + random() * 71;
    pixels[i + 3] = random() * 256;
  }
  for (let channel = 0; channel < 2; channel++) {
    for (let y = 15; y < SIZE; y += 16) {
      for (let i = 0; i < SIZE * 0.92; i++) {
        const x = Math.floor(random() * SIZE);
        const root = y - Math.floor(random() * 4);
        const height = 5 + Math.floor(8 * random());
        const tilt = random() * 0.35 - 0.03;
        const light = 44 + random() * 126;
        for (let j = 0; j < height; j++) {
          const a = j / height;
          const dx = Math.round(j * tilt);
          const color = light * (0.34 + 0.79 * a) + (j + 1 === height ? 21 : 0);
          pixels[offset(x + dx, root - j) + channel] = color;
          if (a < 0.6) pixels[offset(x + dx + 1, root - j) + channel] = color * 0.71;
        }
      }
    }
  }
  seed = 7229;
  // A few loose groups of daisies, poppies and violet flowers. These palette
  // entries are above the range of the grass, so no extra sampler is needed.
  const petal = (x: number, y: number, color: number) => {
    const i = offset(x, y);
    pixels[i + 2] = color;
  };
  for (let i = 0; i < 107; i++) {
    const cx = random() * SIZE, cy = random() * SIZE;
    const color = [232, 240, 248, 255][Math.floor(random() * 4)];
    const count = 3 + random() * 13;
    for (let j = 0; j < count; j++) {
      const x = Math.round(cx + (random() - random()) * 29);
      const y = Math.round(cy + (random() - random()) * 16);
      petal(x, y, color);
      if (random() < 0.52) {
        // Small irregular heads and seeds, broken up by the long grass.
        const reach = random() < .5 ? 1 : -1;
        petal(x + reach, y, color);
        petal(x, y - 1, color);
        if (random() < .47) petal(x - reach, y - 1, color);
        if (random() < .58) petal(x + reach, y + 1, 240);
      }
    }
  }

  // Spare codes in the meadow's blue channel hold slate
  // pebbles, contact shade and low leaves. Unlike terrain objects these
  // ground details never affect selection, pathfinding or map persistence.
  seed = 17825;
  for (let group = 0; group < 32; group++) {
    const shrub = group < 10;
    const cx = Math.floor(random() * SIZE), cy = Math.floor(random() * SIZE);
    const n = shrub ? 6 : 1 + Math.floor(random() * 3);
    const width = shrub ? 5 + random() * 3 : 3 + random() * 6;
    for (let i = 0; i < n; i++) {
      const x = cx + (i ? Math.round((random() - .5) * width * 3) : 0);
      const y = cy + Math.round(i * width / n);
      const w = Math.ceil(width * (i ? .35 + random() * .58 : 1));
      const h = Math.ceil(w * (.48 + random() * .28));
      for (let v = -h; v <= h; v++) {
        for (let u = -w; u <= w; u++) {
          const dx = u / w, dy = v / h;
          const r2 = dx * dx + dy * dy;
          if (r2 > .92 + random() * .19) continue;
          const shadow = offset(x + u + 2, y + v + 2) + 2;
          if (pixels[shadow] < 104) pixels[shadow] = 105;
          const face = .40 - dx*.28 - dy*.48 + (random()-.5) * (shrub ? .91 : .24);
          const level = Math.max(0, Math.min(1, face));
          if (shrub && random() < .15) continue;
          petal(x + u, y + v, shrub ? 162 + Math.round(55 * level) : 116 + Math.round(36 * level));
        }
      }
    }
  }
  const texture = new THREE.DataTexture(pixels, SIZE, SIZE, THREE.RGBAFormat);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

// A small influence grid on projected TMP corners keeps the
// meadow continuous across adjacent shore/sand transitions. Sand far from
// shallow water, desert, paved roads and cliff faces keep their original art.
function bankCoverage(
  images: TileImages,
  theater: TileTheater,
  positions: ArrayLike<number>,
  verticesPerTile: number,
): Uint8Array {
  const result = new Uint8Array(images.size * verticesPerTile);
  if (theater.type !== TheaterType.Temperate) return result;
  const density = new Map<number, number>();
  for (const [tile] of images) {
    if (getPlyWaterDepth(tile) !== 1) continue;
    const cx = tile.rx - tile.ry, cy = tile.rx + tile.ry + 1 - tile.z;
    for (let dy = -8; dy <= 8; dy++) {
      for (let dx = -8; dx <= 8; dx++) {
        const amount = Math.min(255, Math.round((72 - dx * dx - dy * dy) * 5.3));
        if (amount <= 0) continue;
        const key = (cy + dy) * 65536 + cx + dx;
        if (amount > (density.get(key) ?? 0)) density.set(key, amount);
      }
    }
  }
  if (!density.size) return result;
  let index = 0;
  for (const [tile, image] of images) {
    if (image.terrainType === TerrainType.Shore || (image.terrainType === TerrainType.Rough &&
        /^(shore|green|glat|sandy|dlat)/i.test(theater.tileSets.getTile(tile.tileNum)?.owner?.fileName ?? ''))) {
      for (let i = index; i < index + verticesPerTile; i++) {
        const x = positions[3 * i], y = positions[3 * i + 1], z = positions[3 * i + 2];
        const a = Math.round((x - z) / Coords.LEPTONS_PER_TILE);
        const b = Math.round((x + z - Math.sqrt(6) * y) / Coords.LEPTONS_PER_TILE);
        result[i] = density.get(b * 65536 + a) ?? 0;
      }
    }
    index += verticesPerTile;
  }
  return result;
}

// TMP billboards overlap at the diamond seams. Sample a
// single bilinear depth field at projected coordinates so every fragment
// on a shared edge sees the same depth, even at non-integer zoom.
function createWaterField(images: TileImages) {
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  const fords: Array<{x: number; y: number; rim: boolean}> = [];
  for (const [tile, image] of images) {
    if (getPlyWaterDepth(tile) !== 1) continue;
    const x = tile.rx - tile.ry, y = tile.rx + tile.ry + 1 - tile.z;
    if (!Number.isFinite(x + y)) continue;
    fords.push({x, y, rim: image.terrainType === TerrainType.Shore});
    left = Math.min(left, x - 4);
    top = Math.min(top, y - 4);
    right = Math.max(right, x + 4);
    bottom = Math.max(bottom, y + 4);
  }
  if (!fords.length) left = top = right = bottom = 0;
  const width = right - left + 1, height = bottom - top + 1;
  const depths = new Uint8Array(width * height);
  for (const ford of fords) {
    for (let y = -3; y <= 3; y++) {
      for (let x = -3; x <= 3; x++) {
        const d2 = x * x + y * y;
        const weight = ford.rim ? 255 * Math.max(0, 1 - d2 / 6) : 139 * Math.max(0, 1 - d2 / 5);
        const i = (ford.y - top + y) * width + ford.x - left + x;
        depths[i] = Math.max(depths[i], weight);
      }
    }
  }
  const texture = new THREE.DataTexture(depths, width, height, THREE.RedFormat);
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return { texture, view: [left - 0.5, top - 0.5, width, height] };
}

// Project the actual billboard vertices (including TMP extra pixels) to the
// common art-pixel grid before the viewport pan/zoom. No screen-space swimming.
const vertex = `
  // Interpolate shore coverage, independently of tile lighting.
  vPlyBank = plyBank;
  vPlyGround = vec3(
    (position.x - position.z) / ${Coords.ISO_WORLD_SCALE},
    (0.5 * (position.x + position.z) - ${Math.sqrt(1.5)} * position.y) / ${Coords.ISO_WORLD_SCALE},
    plySurface
  );
`;

const fragment = `
varying vec3 vPlyGround;
varying float vPlyBank;
uniform sampler2D plyField;
uniform float plySeconds;
uniform float plyGrass;
const float plySize = ${SIZE}.0;

float plyNoise(vec2 p) { return texture2D(plyField, p / plySize).a; }

// Pressure is sampled in art-pixel coordinates, before the
// extra blade detail grid. Leave the neutral wind unmodified off the field.
uniform sampler2D plyInteraction;
uniform vec4 plyInteractionView;
// Screen-continuous, world-anchored river depth.
uniform sampler2D plyDepth;
uniform vec4 plyDepthView;
vec4 plyContact() {
  vec2 uv = (vPlyGround.xy - plyInteractionView.xy) / plyInteractionView.zw;
  vec4 hit = texture2D(plyInteraction, uv);
  hit.xy = (hit.xy * 255.0 - 128.0) / 127.0;
  return hit;
}

// Tilt is quadratic in height; each blade pivots around its
// own tuft row. Compression draws the top of the blade down towards the root.
vec2 plyBent(vec2 p, float height, vec2 push) {
  float tip = height * height;
  vec2 bend = vec2(push.x * tip, push.y * height * (1.0 - height));
  vec2 at = p - bend;
  return (floor(at) + 0.5 + smoothstep(vec2(0.12), vec2(0.88), fract(at))) / plySize;
}

vec3 plyMeadow(vec2 p, vec3 base) {
  vec4 contact = plyContact();
  float flattened = contact.b;
  float downwash = min(1.0, length(contact.xy) * 1.26) * step(0.01, contact.a);
  float t = plySeconds;
  // Two traveling gust fronts break up the shorter waves. Their phase is
  // fixed to the map, independent of frame rate, camera motion and zoom.
  float patchLight = plyNoise(p * vec2(0.013, 0.021));
  float eddy = plyNoise(p * vec2(0.045, 0.054));
  vec2 wind = p * vec2(0.017, 0.033) - t * vec2(0.96, 0.28);
  float gust = 0.72 * plyNoise(wind) + 0.28 * plyNoise(wind * 0.51 + 53.0);
  float crest = sin(t * 3.25 - p.x * 0.058 - p.y * 0.049 + 2.3 * patchLight);
  float flutter = sin(t * 6.31 - p.x * 0.093 + p.y * 0.086 + eddy * 2.5);
  float breeze = 9.6 * (gust - 0.36) + 2.6 * crest + 1.1 * flutter;
  float lay = max(flattened, downwash * 0.94);
  vec2 push = vec2(breeze * (1.0 - lay) + contact.x * mix(12.0, 18.0, downwash),
                   abs(breeze) * 0.58 + contact.y * mix(10.0, 16.0, downwash) + flattened * 8.0);
  vec2 row = p + vec2(0.0, (eddy - 0.5) * 4.7 + (patchLight - 0.5) * 8.0);
  float h0 = 1.0 - fract(row.y / 16.0);
  float h1 = 1.0 - fract((row.y + 8.0) / 16.0);
  float a = texture2D(plyField, plyBent(row, h0, push)).r;
  float b = texture2D(plyField, plyBent(row + vec2(0.0, 8.0), h1, push * 0.84)).g;
  float front = h0 > h1 ? a : b;
  float back = h0 > h1 ? b : a;
  float bed = texture2D(plyField, (p + 0.5) / plySize).b;
  float blade = mix(min(bed, 0.28), back, smoothstep(0.018, 0.12, back));
  blade = mix(blade, front, smoothstep(0.018, 0.12, front));
  float sun = patchLight * 0.48 + gust * 0.52 + crest * 0.042;
  float light = blade + 1.35 * (sun - 0.41) + 0.23 * (base.g - 0.52);
  vec3 grass = mix(vec3(0.056, 0.181, 0.225), vec3(0.39, 0.58, 0.209), smoothstep(-0.12, 0.43, light));
  grass = mix(grass, vec3(0.86, 0.90, 0.39), smoothstep(0.41, 0.97, light));
  grass = mix(grass, vec3(1.06, 1.0, 0.67), smoothstep(0.89, 1.19, light));
  // Scatter is locked to the map. Sun and passing tips
  // break the edges of the stones. Low foliage flattens with the meadow.
  if (bed > .395 && bed < .88) {
    float fleck = bed * 255.0;
    float shade = .72 + .42 * sun;
    if (fleck < 110.) grass *= vec3(.60,.68,.76);
    else if (fleck < 156.) {
      vec3 stone = mix(vec3(.14,.18,.25), vec3(.74,.72,.57), (fleck-116.) / 36.);
      grass = mix(grass, stone * shade, 1. - .76 * smoothstep(.36,.73,front));
    } else {
      float level = (fleck-162.) / 55. + .06 * flutter;
      vec3 leaf = mix(vec3(.033,.135,.16), vec3(.22,.52,.17), smoothstep(.04,.73,level));
      leaf = mix(leaf, vec3(.79,.89,.32), smoothstep(.68,1.01,level));
      grass = mix(grass, leaf * shade, (1. - lay) * (1. - .31 * smoothstep(.38,.62,front)));
    }
  }
  if (bed > 0.88) {
    vec3 flower = bed < 0.925 ? vec3(1.0, 0.96, 0.72)
                : bed < 0.957 ? vec3(1.0, 0.67, 0.17)
                : bed < 0.986 ? vec3(0.89, 0.67, 1.0)
                : vec3(0.98, 0.34, 0.20);
    grass = mix(grass, flower * (0.94 + 0.65 * sun), 1.0 - lay);
  }
  // A broken, compressed mat still catches the wind. Earth
  // shows through in irregular flecks where the treads exert more pressure.
  if (flattened > 0.01) {
    float dirt = plyNoise(p * vec2(0.38, 0.64));
    float worn = flattened * (0.62 + dirt * 0.48 + eddy * 0.24);
    float sunlit = clamp(sun + (dirt - 0.5) * 0.39, 0.0, 1.0);
    vec3 straw = mix(vec3(0.19, 0.28, 0.095), vec3(0.72, 0.73, 0.32), sunlit);
    vec3 soil = mix(vec3(0.24, 0.19, 0.10), vec3(0.56, 0.46, 0.19), dirt);
    straw = mix(straw, soil, smoothstep(0.66, 1.16, worn));
    grass = mix(grass, straw, 0.68 * smoothstep(0.0, 1.05, worn));
  }
  grass *= 1.0 - downwash * 0.42 + contact.y * downwash * 0.62;
  return grass * 1.18;
}

// Dark channels, sunlit gravel and refracted light on fords.
// Vehicle and rotor flow both distort the glint field and break its surface.
vec3 plyWater(vec2 p, vec3 base) {
  vec4 contact = plyContact();
  float t = plySeconds;
  float wake = contact.a;
  vec2 q = vec2(p.x, p.y + p.x * 0.19);
  float ripple = plyNoise(q * vec2(0.24, 0.48) - vec2(t * 2.2, t * 1.4));
  q += contact.xy * (4.0 + 5.0 * ripple) + (ripple - 0.5) * wake * 6.0;
  float swell = plyNoise(q * vec2(0.023, 0.073) + t * vec2(0.32, -0.47));
  float wave = plyNoise(q * vec2(0.096, 0.56) + t * vec2(0.84, 1.18));
  float flow = plyNoise(q * vec2(0.12, 0.21) - t * vec2(0.42, 1.1));
  float depth = 0.46 * swell + 0.27 * flow + 0.24 * wave + base.g * 0.6 - 0.18;
  vec3 water = mix(vec3(0.037, 0.153, 0.291), vec3(0.135, 0.497, 0.598), depth);
  // Lighten the shallows continuously, retaining a darker
  // channel between the banks and a naturally irregular transition.
  vec2 tileCenter = vPlyGround.xy / vec2(30.0, 15.0);
  float ford = texture2D(plyDepth, (tileCenter - plyDepthView.xy) / plyDepthView.zw).r;
  if (ford > 0.0) {
    vec2 refractAt = p + vec2(flow, swell) * 3.4 + contact.xy * 4.0;
    float gravel = plyNoise(refractAt * 0.40) * 0.63 + plyNoise(refractAt * 0.12) * 0.37;
    vec3 bed = mix(vec3(0.044, 0.36, 0.385), vec3(0.57, 0.81, 0.575), gravel * gravel);
    float lace = 1.0 - smoothstep(0.0, 0.076, abs(flow + 0.49 * swell - 0.73));
    float shallow = smoothstep(0.07, 1.0, ford + (gravel - 0.5) * 0.21);
    vec3 litBed = mix(water, bed, 0.68) + vec3(0.05, 0.106, 0.08) * (swell + lace);
    water = mix(water, litBed, shallow);
  }
  // A deeper blue channel and intermittent reflected sky.
  // Avoid a solid, self-luminous cyan strip along the edge of a ford.
  water *= vec3(0.90, 0.86, 0.96);
  water += vec3(0.06, 0.23, 0.174) * smoothstep(0.31, 0.54, base.g) * (0.48 + swell);
  float glint = wave * 0.66 + flow * 0.21 + swell * 0.13;
  water = mix(water, vec3(1.16, 1.16, 0.89), smoothstep(0.70, 0.86, glint));
  float froth = wake * (0.23 + 0.77 * smoothstep(0.35, 0.77, ripple));
  return mix(water, vec3(0.77, 1.04, 1.17), froth);
}

vec3 plyTerrainColor(vec3 base) {
  vec2 p = floor(vPlyGround.xy * 1.25);
  // Only coastal and water tiles allow blue-grey pixels to be recoloured.
  // In particular runway, rail and asphalt pixels must stay dry.
  if (vPlyGround.z > 1.5 && base.b > base.r + 0.022 && base.b > base.g - 0.012)
    return plyWater(p, base);
  // A shallow water tile is surface 4, its shoreline is 5.
  if (vPlyGround.z > 3.5 && vPlyGround.z < 4.5 && base.r < base.b + 0.17)
    return plyWater(p, base);
  if ((vPlyGround.z > 2.5 && vPlyGround.z < 3.5) || vPlyGround.z > 4.5) {
    // Shore TMPs transition through dull green and grey before dry sand.
    float wet = smoothstep(0.0, 0.10, base.g - base.r)
              * smoothstep(-0.095, -0.008, base.b - base.r);
    if (wet > 0.0) {
      vec3 shallows = plyWater(p, base);
      float foam = smoothstep(0.49, 0.64, base.g) * plyNoise(p * 0.1 + vec2(plySeconds * 0.42));
      return mix(base, shallows + vec3(0.64, 0.54, 0.46) * foam, wet);
    }
    if (vPlyBank <= 0.0) return base;
  }

  // Let a narrow strip of wet stones interrupt the grass.
  // The shore palette brightens towards the bank, so use its luminance
  // instead of drawing an artificial contour on tile boundaries.
  if (vPlyBank > 0.0) {
    float grit = plyNoise(p * vec2(0.25, 0.37));
    // Original grass can also occur among the mixed sand/grass TMPs.
    // Keep those darker, greener pixels vegetated, even at full bank cover.
    float green = smoothstep(0.015, 0.088, base.g - base.r);
    float dry = max(green, smoothstep(0.51, 0.75, base.r + (grit - 0.5) * 0.20));
    vec3 pebble = mix(vec3(0.17, 0.24, 0.27), vec3(0.58, 0.61, 0.55), grit * grit);
    vec3 meadow = plyMeadow(p, vec3(0.50, 0.57, 0.22));
    float cover = smoothstep(0.05, 0.93, vPlyBank + 0.22 * (grit - 0.50));
    return mix(base, mix(pebble, meadow, dry), cover);
  }
  if (plyGrass > 0.5) {
    float green = smoothstep(0.063, 0.19, base.g - base.b)
                * smoothstep(-0.112, -0.026, base.g - base.r);
    if (green > 0.0) return mix(base, plyMeadow(p, base), green * 0.95);
  }
  return base;
}
`;

// The layer owns one interaction field for the entire map. A separate
// program key keeps Three from sharing this shader with ordinary sprites.
export class PlyTerrain {
  private readonly field = createFieldTexture();
  private readonly interactions: TerrainInteractions;
  private waterField?: ReturnType<typeof createWaterField>;

  static create(theater: TileTheater, camera: THREE.Camera): PlyTerrain | undefined {
    if (!plyEnabled || !theater.type || theater.type === TheaterType.Lunar) return;
    return new PlyTerrain(theater, camera);
  }

  private constructor(private readonly theater: TileTheater, camera: THREE.Camera) {
    this.interactions = new TerrainInteractions(camera);
  }

  attach(material: PaletteBasicMaterial, geometry: THREE.BufferGeometry, images: TileImages, verticesPerTile: number, water?: PlyWater): void {
    prepareWaterDepth(images.keys(), water);
    this.waterField = createWaterField(images);
    // At fractional zoom, rounding can leave a screen pixel between two TMP
    // billboards. Overlap their edges by 0.024 × 0.012 art pixels per side on
    // a 60 × 30 tile. Keep the centre fixed and leave atlas coordinates alone.
    const positions = geometry.getAttribute('position').array;
    const stride = verticesPerTile * 3;
    for (let i = 0; i < positions.length; i += stride) {
      for (let axis = 0; axis < 3; axis++) {
        let center = 0;
        for (let j = i + axis; j < i + stride; j += 3) center += positions[j];
        center /= verticesPerTile;
        for (let j = i + axis; j < i + stride; j += 3) positions[j] += (positions[j] - center) * 0.0008;
      }
    }
    const surfaces = new Uint8Array(images.size * verticesPerTile);
    let start = 0;
    for (const [tile, image] of images) {
      const type = image.terrainType;
      const shore = type === TerrainType.Shore || (type === TerrainType.Rough &&
        /^shore/i.test(this.theater.tileSets.getTile(tile.tileNum)?.owner?.fileName ?? ''));
      const water = type === TerrainType.Water || type === TerrainType.Cliff;
      // Preserve the dry part of shore art.
      const shallow = getPlyWaterDepth(tile) === 1;
      const surface = shallow ? (shore ? 5 : 4) : shore ? 3 : water ? 2 : 1;
      surfaces.fill(surface, start, start + verticesPerTile);
      start += verticesPerTile;
    }
    geometry.setAttribute('plySurface', new THREE.BufferAttribute(surfaces, 1));
    // One normalized byte per vertex, no extra sampler.
    const bank = bankCoverage(images, this.theater, positions, verticesPerTile);
    geometry.setAttribute('plyBank', new THREE.BufferAttribute(bank, 1, true));
    const uniforms = {
      plyField: { value: this.field },
      plyDepth: { value: this.waterField.texture },
      plyDepthView: { value: this.waterField.view },
      // DataTexture and uniforms are reused across frames.
      plySeconds: this.interactions.seconds,
      plyInteraction: { value: this.interactions.texture },
      plyInteractionView: { value: this.interactions.view },
      plyGrass: { value: Number(this.theater.type !== TheaterType.Snow && this.theater.type !== TheaterType.Desert) },
    };
    // PaletteBasicMaterial merges (and clones) uniforms at compilation.
    // Attach our changing time, view and textures after that merge.
    const compilePalette = material.onBeforeCompile;
    material.customProgramCacheKey = () => 'pixel-terrain';
    material.onBeforeCompile = (shader, renderer) => {
      compilePalette.call(material, shader, renderer);
      Object.assign(shader.uniforms, uniforms);
    };
    material.vertexShader = 'attribute float plyBank;\nvarying float vPlyBank;\nattribute float plySurface;\nvarying vec3 vPlyGround;\n' +
      material.vertexShader.replace('void main() {', 'void main() {\n' + vertex);
    // Palette textures in this client are sRGB. Evaluate the pixel ramps and
    // lighting in the original display space, then return to Three's linear RGB.
    material.fragmentShader = fragment + material.fragmentShader.replace(
      paletteShaderLib.paletteBasicLightFragment,
      paletteShaderLib.paletteBasicLightFragment + '\n  diffuseColor.rgb = plyTerrainColor(sRGBTransferOETF(diffuseColor).rgb);\n',
    ).replace(
      paletteShaderLib.vertexColorMultFrag,
      paletteShaderLib.vertexColorMultFrag + `
        #ifdef USE_VERTEX_COLOR_MULT
        // Keep sunlight detail on high-ambient maps without
        // neutralizing tint or lifting the shadows on dark maps.
        float brightMap = max(0.0, dot(vVertexColorMult.rgb, vec3(0.25, 0.6, 0.15)) - 0.93);
        diffuseColor.rgb /= 1.0 + 0.76 * brightMap;
        vec3 highlight = max(vec3(0.0), diffuseColor.rgb - 0.72);
        diffuseColor.rgb = min(diffuseColor.rgb, vec3(0.72)) + highlight / (1.0 + highlight * 2.82);
        #endif
        diffuseColor = sRGBTransferEOTF(diffuseColor);
      `,
    );
  }

  // Keep standalone maps moving without a battle FX pass.
  update(time: number): void { this.interactions.seconds.value = time / 1000; }
  dispose(): void {
    this.interactions.dispose();
    this.waterField?.texture.dispose();
    this.field.dispose();
  }
}
