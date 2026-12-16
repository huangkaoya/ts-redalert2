import {
  applyOutlines, createStage, decodeStripVolume, drawVolumeInverse, makeLight, packRgba,
  type Mat3, type ShadeVoxelFn, type Volume,
} from 'ply2d';
import type { Section } from '../../data/vxl/Section';
import { splitLasherRoller } from './LasherRoller';
import { Coords } from '../../game/Coords';

// Two samples per original art pixel. Keep the model and all HVA attachments
// at their exact in-game scale, including at fractional camera zoom.
export const unitsPerSample = Coords.COS_ISO_CAMERA_BETA * Coords.ISO_WORLD_SCALE / 2;
const squash = Math.sin(Coords.ISO_CAMERA_ALPHA);
const lift = Math.cos(Coords.ISO_CAMERA_ALPHA);
const light = makeLight([-199.7, 76.65, 204.338], squash);
const volumes = new WeakMap<Section, Volume>();

/** Preserve indices rather than baking in one owner's remapped palette. */
export function preparePlyVolume(section: Section, filename?: string): Volume | undefined {
  const cached = volumes.get(section);
  if (cached) return cached;
  const { sizeX: w, sizeY: l, sizeZ: h, name } = section;
  if (!w || !l || !h || !section.spans.length || w * l * h > 2_000_000 ||
      ![section.scaleX, section.scaleY, section.scaleZ].every(s => Number.isFinite(s) && s >= 0.3) ||
      Math.hypot(section.spanX, section.spanY, section.spanZ) > 320) return;
  const width = w * h, height = l;
  const pixels = new Uint8Array(width * height * 4);
  const normals = new Uint8Array(pixels.length);
  const directions = section.getNormals();
  for (const span of section.spans) {
    for (const { x, y, z, colorIndex, normalIndex = 0 } of span.voxels) {
      const i = (x + z * w + y * width) * 4;
      pixels[i] = colorIndex;
      // Mark the two lower outer bands with distance along the track. Only
      // tracked hulls enable the moving material, never their turrets.
      if (z < h * 0.32 && (y < l * 0.21 || y >= l * 0.79)) {
        pixels[i + 1] = 128 + Math.floor(128 * ((x * section.scaleX / 4) % 1));
      }
      pixels[i + 3] = 255;
      const n = directions[Math.max(0, Math.min(normalIndex, directions.length - 1))];
      normals[i] = Math.round(127.5 * (1 + n.x));
      normals[i + 1] = Math.round(127.5 * (1 + n.y));
      normals[i + 2] = Math.round(127.5 * (1 + n.z));
      normals[i + 3] = 255;
    }
  }
  splitLasherRoller(section, filename, pixels, normals);
  const volume = decodeStripVolume({ width, height, data: pixels }, { w, l, h, name },
    { normals: { width, height, data: normals } });
  if (!volume.occCount) return;
  volumes.set(section, volume);
  return volume;
}

// RGBA = palette index, stepped diffuse, metal highlight / tread phase, depth.
// The final palette and map lighting are resolved at draw time, so unit colours,
// flashes, cloaking and selection do not multiply the sprite cache.
const shade: ShadeVoxelFn = (index, track, _, nx, ny, nz, _material, _emissive, sun) => {
  const inv = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
  const diffuse = (nx * sun.lx + ny * sun.ly + nz * sun.lz) * inv;
  const half = (nx * sun.hx + ny * sun.hy + nz * sun.hz) * inv;
  const up = nz * inv;
  // Separate sunlit top plates from the hull in shade.
  // Keep the same key direction as the Three shadow pass. Reserve the
  // brightest palette values for the small specular facets and barrel rims.
  const band = diffuse > 0.78 ? 1.34 : diffuse > 0.54 ? 1.19 :
    diffuse > 0.29 ? 1.01 : diffuse > 0.04 ? 0.84 : diffuse > -0.30 ? 0.65 : 0.48;
  const shine = half > 0.96 ? 74 : half > 0.90 ? 40 : half > 0.80 ? 15 : 0;
  return packRgba(index, Math.round(128 * (band + 0.135 * up)), track || shine);
};

export interface PackedSprite {
  width: number;
  height: number;
  // Camera-relative offsets in samples, including the HVA section pivot.
  x: number;
  y: number;
  z: number;
  depthScale: number;
  pixels: Uint8Array;
}

export function projectionMatrix(e: ArrayLike<number>, section: Section): Mat3 {
  // Three.js Y-up world -> ply2d horizontal, toward camera, up. Ignore translation
  // here: it remains on the scene node so panning never re-rasterizes a sprite.
  const m: Mat3 = [0,0,0,0,0,0,0,0,0];
  for (let j = 0; j < 3; j++) {
    const s = [section.scaleX, section.scaleY, section.scaleZ][j] / unitsPerSample;
    const x = e[4*j] * s, y = e[4*j+1] * s, z = e[4*j+2] * s;
    m[j] = (x - z) * Math.SQRT1_2;
    m[j+3] = (x + z) * Math.SQRT1_2;
    m[j+6] = y;
  }
  return m;
}

export function rasterizeSection(volume: Volume, section: Section, M: Mat3): PackedSprite {
  const { w, l, h } = volume;
  const extent = (x: number, y: number, z: number) =>
    Math.abs(x) * w + Math.abs(y) * l + Math.abs(z) * h;
  const width = 6 + Math.ceil(extent(M[0], M[1], M[2]));
  const height = 6 + Math.ceil(extent(
    squash*M[3] - lift*M[6], squash*M[4] - lift*M[7], squash*M[5] - lift*M[8]));
  const range = 2 + 0.5 * extent(
    lift*M[3] + squash*M[6], lift*M[4] + squash*M[7], lift*M[5] + squash*M[8]);
  const stage = createStage(width, height);
  stage.clear(0);
  const offset = (row: number, x: number, y: number, z: number) =>
    M[row]*x + M[row+1]*y + M[row+2]*z;
  const start = (row: number) => offset(row, (1-w)/2, (1-l)/2, (1-h)/2);
  drawVolumeInverse(stage, volume, { M, bx: start(0), by: start(3), bz: start(6) }, {
    originX: (width-1)/2, originY: (height-1)/2, squash, lift, light, shadeFn: shade,
  });
  applyOutlines(stage, { outlineCol: packRgba(0, 0, 127) });

  const { buf32, zBuf, idBuf } = stage;
  const pixels = new Uint8Array(buf32.buffer);
  for (let i = 0; i < buf32.length; i++) {
    if (!buf32[i]) continue;
    // A one-sample glint on light-facing edges and dark contact at
    // depth discontinuities make thin barrels and overlapping armour legible.
    if (idBuf[i]) {
      const d = zBuf[i];
      const left = d - zBuf[i-1], top = d - zBuf[i-width];
      const rim = top > 2.0 || (left > 2.0 && top > -0.3);
      const cavity = top < -2.5 || left < -2.5 || d - zBuf[i+1] < -3.0;
      if (cavity) pixels[4*i+1] *= 0.71;
      if (rim && !cavity && pixels[4*i+2] < 127) {
        pixels[4*i+2] = Math.min(120, pixels[4*i+2] + (top > 2 ? 40 : 26));
      }
    }
    // ply2d writes colour only for outline pixels. Borrow the nearest visible
    // neighbour's depth and bias slightly behind it at overlapping joints.
    const depth = idBuf[i] ? zBuf[i] :
      Math.max(zBuf[i-1], zBuf[i+1], zBuf[i-width], zBuf[i+width]) - 1;
    pixels[4*i+3] = Math.max(1, Math.min(255, Math.round(128 + 127 * depth / range)));
  }
  const center = (row: number) => offset(row,
    section.minBounds.x / section.scaleX + w/2, section.minBounds.y / section.scaleY + l/2,
    section.minBounds.z / section.scaleZ + h/2);
  return { width, height, pixels, depthScale: range / 127,
    x: center(0), y: center(6)*lift - center(3)*squash, z: center(3)*lift + center(6)*squash };
}
