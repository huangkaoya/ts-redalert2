// Per-camera ground interactions. Input positions, half sizes
// and the horizontal heading use the same world axes as the tile geometry.
import * as THREE from 'three';
import { Coords } from '../../game/Coords';

export type TerrainContact = {
  id: number;
  kind: 'vehicle' | 'rotor';
  x: number;
  y: number;
  z: number;
  forwardX: number;
  forwardZ: number;
  halfWidth: number;
  halfLength: number;
  strength: number;
  moving: boolean;
  water: boolean;
};

const fields = new WeakMap<object, TerrainInteractions>();

export function updateTerrainInteractions(camera: object, timeMs: number, contacts: readonly TerrainContact[]): void {
  fields.get(camera)?.update(timeMs, contacts);
}

const W = 320, H = 192;
const MAX_MARKS = 1024;
const SCALE = Coords.ISO_WORLD_SCALE;
const PX = SCALE * Math.SQRT1_2;
type View = Pick<THREE.Camera, "matrixWorld" | "projectionMatrix">;
type Mark = {
  x: number; y: number; dx: number; dy: number; width: number; length: number;
  time: number; strength: number; water: boolean;
};

function projectY(x: number, y: number, z: number): number {
  return (0.5 * (x + z) - Math.sqrt(1.5) * y) / SCALE;
}

// Reproject a short history of pressure marks, rather than a
// screen-space copy. A mark stays on its original tile across camera changes.
// RG are signed wind/flow, B is lasting grass pressure and A is water agitation.
export class TerrainInteractions {
  readonly texture: THREE.DataTexture;
  readonly view = new Float32Array([0, 0, 1, 1]);
  readonly seconds = { value: 0 };
  private readonly pixels = new Uint8Array(W * H * 4);
  private readonly marks: Mark[] = [];
  private readonly anchors = new Map<number, Mark>();
  private step = 1;
  private lastPaint = -Infinity;
  private active = false;

  constructor(private camera?: View) {
    const texture = this.texture = new THREE.DataTexture(this.pixels, W, H, THREE.RGBAFormat);
    texture.magFilter = texture.minFilter = THREE.LinearFilter;
    this.clear();
    texture.needsUpdate = true;
    if (camera) fields.set(camera, this);
  }

  private clear(): void {
    this.pixels.fill(0);
    for (let i = 0; i < this.pixels.length; i += 4) this.pixels[i] = this.pixels[i + 1] = 128;
  }

  private focus(): boolean {
    const m = this.camera?.matrixWorld?.elements;
    const p = this.camera?.projectionMatrix?.elements;
    const cx = m ? (m[12] - m[14]) / SCALE : 0;
    const cy = m ? projectY(m[12], m[13], m[14]) : 0;
    // Whole-art-pixel steps keep the texture stable while scrolling.
    this.step = p?.[0] && p[5]
      ? Math.max(1, Math.ceil(2 / PX * Math.max(1 / (p[0] * (W - 8)), 1 / (p[5] * (H - 8)))))
      : 2;
    const left = (Math.round(cx / this.step) - W / 2) * this.step;
    const top = (Math.round(cy / this.step) - H / 2) * this.step;
    const changed = this.view[0] !== left || this.view[1] !== top || this.view[2] !== W * this.step;
    this.view[0] = left;
    this.view[1] = top;
    this.view[2] = W * this.step;
    this.view[3] = H * this.step;
    return changed;
  }

  update(time: number, contacts: readonly TerrainContact[]): void {
    if (!Number.isFinite(time)) return;
    this.seconds.value = time / 1000;
    if (!contacts.length && !this.active) return;
    // The shader itself animates at display rate. Limit uploads of the
    // much coarser interaction field, except when the camera has moved.
    if (!this.focus() && time >= this.lastPaint && time - this.lastPaint < 1000 / 40) return;
    this.lastPaint = time;
    this.clear();

    for (const c of contacts) {
      if (c.kind === 'rotor' || c.strength <= 0 || (c.water && !c.moving)) continue;
      const x = (c.x - c.z) / SCALE;
      const y = projectY(c.x, c.y, c.z);
      const width = Math.max(3, Math.min(55, c.halfWidth / PX));
      const length = Math.max(4, Math.min(80, c.halfLength / PX));
      const previous = this.anchors.get(c.id);
      // Standing units keep pressure without inserting additional marks.
      if (previous && previous.water === c.water && time - previous.time < 300 &&
          (x - previous.x) ** 2 + 4 * (y - previous.y) ** 2 < (0.46 * width) ** 2) {
        previous.time = time;
        previous.strength = c.strength;
        continue;
      }
      const norm = Math.SQRT1_2 / (Math.hypot(c.forwardX, c.forwardZ) || 1);
      const next = {
        x, y, width, length, time, water: c.water, strength: c.strength,
        dx: (c.forwardX - c.forwardZ) * norm, dy: (c.forwardX + c.forwardZ) * norm,
      };
      this.anchors.set(c.id, next);
      this.marks.push(next);
    }

    let count = 0;
    const evict = this.marks.length - MAX_MARKS;
    for (let i = 0; i < this.marks.length; i++) {
      const mark = this.marks[i];
      const age = (time - mark.time) / (mark.water ? 1550 : 6400);
      if (i < evict || age >= 1 || age < 0) continue;
      this.marks[count++] = mark;
      this.paintMark(mark, age);
    }
    this.marks.length = count;
    for (const [id, mark] of this.anchors) if (time - mark.time >= 300 || time < mark.time) this.anchors.delete(id);

    this.active = count > 0;
    for (const c of contacts) {
      if (c.kind !== 'rotor' || c.strength <= 0) continue;
      this.rotor(c);
      this.active = true;
    }
    this.texture.needsUpdate = true;
  }

  private paintMark(m: Mark, age: number): void {
    const step = this.step;
    const radius = Math.max(m.width, m.length) * (m.water ? 1.05 + age * 0.62 : 1.04);
    const cx = (m.x - this.view[0]) / step - 0.5;
    const cy = (m.y - this.view[1]) / step - 0.5;
    const sx = Math.max(0, Math.ceil(cx - radius / step)), ex = Math.min(W - 1, Math.floor(cx + radius / step));
    const sy = Math.max(0, Math.ceil(cy - radius / (2 * step))), ey = Math.min(H - 1, Math.floor(cy + radius / (2 * step)));
    if (sx > ex || sy > ey) return;
    const power = Math.min(1, m.strength) * (1 - age * age * (3 - 2 * age));
    const data = this.pixels;
    for (let y = sy; y <= ey; y++) {
      const dy = (y - cy) * step * 2;
      for (let x = sx; x <= ex; x++) {
        const dx = (x - cx) * step;
        const along = (dx * m.dx + dy * m.dy) / m.length;
        const across = (dx * m.dy - dy * m.dx) / m.width;
        const side = Math.abs(across);
        const offset = 4 * (y * W + x);
        if (m.water) {
          const d = Math.sqrt(along * along + across * across);
          const edge = 1 + age * 0.62;
          if (d >= edge) continue;
          const amount = power * Math.min(1, (edge - d) * 4) * (0.44 + 0.56 * d / edge);
          if (amount * 255 <= data[offset + 3]) continue;
          data[offset + 3] = amount * 255;
          data[offset] = 128 + 127 * amount * (across * m.dy / edge - m.dx * 0.35);
          data[offset + 1] = 128 - 127 * amount * (across * m.dx / edge + m.dy * 0.35);
        } else {
          if (side > 1 || Math.abs(along) > 1) continue;
          // Two firmly compressed tread lanes with a softer bed between.
          const tread = Math.max(0, 1 - 4 * Math.abs(side - 0.72));
          const edge = Math.min(1, (1 - side) * 5, (1 - Math.abs(along)) * 4);
          const pressure = power * edge * (0.66 + 0.34 * tread);
          if (pressure * 255 <= data[offset + 2]) continue;
          data[offset + 2] = pressure * 255;
          data[offset] = 128 + 127 * m.dx * pressure;
          data[offset + 1] = 128 + 127 * m.dy * pressure;
        }
      }
    }
  }

  // A rotating three-lobed wake, with a travelling compression
  // ring and a weaker tangential swirl. Stretch Y back out before the radial
  // calculation so a circle on the ground projects to an isometric ellipse.
  private rotor(c: TerrainContact): void {
    const r = Math.max(6, Math.min(c.halfWidth / PX, 180)) / this.step;
    const cx = ((c.x - c.z) / SCALE - this.view[0]) / this.step - 0.5;
    const cy = (projectY(c.x, c.y, c.z) - this.view[1]) / this.step - 0.5;
    const x0 = Math.max(0, Math.ceil(cx - r)), x1 = Math.min(W - 1, Math.floor(cx + r));
    const y0 = Math.max(0, Math.ceil(cy - r * .5)), y1 = Math.min(H - 1, Math.floor(cy + r * .5));
    const t = this.seconds.value;
    const data = this.pixels;
    for (let y = y0; y <= y1; y++) {
      const dy = 2 * (y - cy) / r;
      for (let x = x0; x <= x1; x++) {
        const dx = (x - cx) / r, d = Math.sqrt(dx * dx + dy * dy);
        if (d >= 1 || d < 0.001) continue;
        const spin = 3 * Math.atan2(dy, dx) + d * 6 - 11 * t + c.id;
        const peak = 0.71 + 0.19 * Math.sin(spin) + 0.1 * Math.sin(d * 27 - t * 14);
        const amount = Math.min(1, d * 5, (1 - d) * 2.6) * peak * Math.min(1, c.strength);
        const i = (y * W + x) * 4;
        data[i] = 128 + 118 * (dx - dy * 0.34) / d * amount;
        data[i + 1] = 128 + 118 * (dy + dx * 0.34) / d * amount;
        // Expanding ring crests are sampled only by the
        // water shader. Unlike a decal they stop at the irregular shoreline.
        const wave = Math.max(0, Math.cos(d * 14.0 - t * 7.8 + Math.sin(spin) * 0.19));
        const crest = wave ** 6 * Math.min(1, d * 4, (1 - d) * 5) * c.strength;
        data[i + 3] = Math.max(data[i + 3], amount * 87 + crest * 146);
      }
    }
  }

  dispose(): void {
    if (this.camera && fields.get(this.camera) === this) fields.delete(this.camera);
    this.marks.length = 0;
    this.anchors.clear();
    this.texture.dispose();
  }
}
