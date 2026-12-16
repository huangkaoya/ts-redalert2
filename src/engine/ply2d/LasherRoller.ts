// The Yuri Lasher has one VXL hull with a toothed drum
// modelled into the nose. Keep the yoke on the chassis and rotate the
// drum about its two hubs in local VXL space (+X forward, +Z up).
import { decodeStripVolume, type Volume } from 'ply2d';
import { Section } from '../../data/vxl/Section';

export interface LasherRoller {
  section: Section;
  volume: Volume;
  axle: [number, number, number];
  radius: number;
}

const rollers = new WeakMap<Section, LasherRoller>();

export function getLasherRoller(section: Section): LasherRoller | undefined {
  return rollers.get(section);
}

function onDrum(x: number, y: number, z: number): boolean {
  if (x >= 48) return true;
  if (x === 45) return y === 2 || y === 23; // rear tips of the two outer sprockets
  // In the gap behind the teeth the two fixed arms reach into the hub.
  return x >= 46 && !((y === 6 || y === 18 || y === 19) && z >= 3 && z <= 5);
}

// Split the temporary RGBA strips before the source spans are released.
// The original Section, geometry pool, HVA and palette are never modified.
export function splitLasherRoller(
  source: Section, filename: string | undefined, pixels: Uint8Array, normals: Uint8Array,
): void {
  // The base game's ltnk.vxl and replacement art can share this filename.
  if (source.sizeX !== 57 || source.sizeY !== 26 || source.sizeZ !== 15 ||
      source.name !== 'DUMMY01' || source.normalsMode !== 4 ||
      (filename && filename.toLowerCase() !== 'ltnk.vxl')) return;
  const sx = source.scaleX, sy = source.scaleY, sz = source.scaleZ;
  const w = 12, l = 22, h = 11;
  const width = w * h;
  const bodyWidth = source.sizeX * source.sizeZ;
  const rgb = new Uint8Array(width * l * 4), norm = new Uint8Array(rgb.length);
  let fixed = 0, moving = 0;
  for (let y = 0; y < source.sizeY; ++y) {
    for (let z = 0; z < source.sizeZ; ++z) {
      for (let x = 0; x < source.sizeX; ++x) {
        const i = (x + z * source.sizeX + y * bodyWidth) * 4;
        if (!pixels[i+3]) continue;
        if (!onDrum(x, y, z)) { fixed++; continue; }
        if (y < 2 || y > 23 || z >= h) return;
        const j = (x - 45 + z * w + (y - 2) * width) * 4;
        rgb[j] = pixels[i]; // The lower teeth do not carry the track phase.
        rgb[j+3] = 255;
        norm.set(normals.subarray(i, i+4), j);
        moving++;
      }
    }
  }
  if (fixed !== 5898 || moving !== 778) return;
  const section = new Section();
  section.name = 'LTNK_ROLLER';
  section.sizeX = w; section.sizeY = l; section.sizeZ = h;
  section.minBounds.fromArray([-w*sx/2, -l*sy/2, -h*sz/2]);
  section.maxBounds.fromArray([w*sx/2, l*sy/2, h*sz/2]);
  const volume = decodeStripVolume({ width, height: l, data: rgb }, { w, l, h, name: section.name },
    { normals: { width, height: l, data: norm } });
  // Commit the cut only after validating the entire profile.
  for (let y = 2; y <= 23; ++y) for (let z = 0; z < h; ++z) for (let x = 45; x <= 56; ++x) {
    if (onDrum(x, y, z)) pixels[(x + z * source.sizeX + y * bodyWidth) * 4 + 3] = 0;
  }
  const min = source.minBounds;
  rollers.set(source, {
    section, volume, radius: h * sz / 2,
    axle: [min.x + 51 * sx, min.y + 13 * sy, min.z + 5.5 * sz],
  });
}
