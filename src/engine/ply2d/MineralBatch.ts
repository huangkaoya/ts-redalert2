// Gold and gems share the map overlay lifecycle and one draw.
// Only harvest/growth changes the active triangles. No mineral polling.
import { Coords } from '../../game/Coords';
import { OreOverlayTypes } from '../../game/map/OreOverlayTypes';
import { TiberiumTrait } from '../../game/gameobject/trait/TiberiumTrait';
import { rampHeights } from '../../game/theater/rampHeights';
import { TiberiumType } from '../type/TiberiumType';
import { plyEnabled } from './config';
import * as THREE from 'three';
import { createAtlas, hasAtlas } from './atlases';
import type { MapDetail, DetailObject, DetailLighting } from './MapDetail';

type Overlay = DetailObject & { overlayId: number; value: number };
const ORE_COLUMNS = 8, ORE_ROWS = 4;
type Entry = { object: Overlay; slot: number; order: number[]; frame: number };
const COUNT = TiberiumTrait.maxBails + 1; // 0 is one remaining bail, -1 is empty.
const VERTICES = 4 * COUNT;
const INDICES = 6 * COUNT;

const vertexShader = `
  attribute vec4 lit;
  varying vec2 coord;
  varying vec4 illumination;
  uniform float seconds;
  void main() {
    coord = uv;
    // A travelling reflection only catches a few sun-facing facets at once.
    float phase = lit.w * 6.28318;
    float wave = sin(seconds * 2.3 + phase) + .37 * sin(seconds * 3.9 - phase * 3.0);
    illumination = vec4(lit.xyz * 2.0, smoothstep(1.14, 1.36, wave));
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = `
  varying vec2 coord;
  varying vec4 illumination;
  uniform sampler2D deposits;
  void main() {
    vec4 ore = texture2D(deposits, coord);
    float sparkle = smoothstep(.61, .93, ore.g) * illumination.w;
    ore.rgb += sparkle * vec3(.12, .18, .32);
    gl_FragColor = vec4(min(ore.rgb * illumination.rgb, vec3(ore.a)), ore.a);
  }
`;

// Match MapSurface's diagonal and corner order on sloped deposits.
function elevation(tile: Overlay['tile'], x: number, z: number): number {
  const [a, b, c, d] = rampHeights[tile.rampType] ?? rampHeights[0]!;
  const rise = x >= z ? b + (c - b) * x + (d - c) * z : b + (a - b) * z + (d - a) * x;
  return Coords.tileHeightToWorld(tile.z + rise);
}

class MineralGeometry {
  readonly geometry = new THREE.BufferGeometry<{ position: THREE.BufferAttribute; uv: THREE.BufferAttribute; lit: THREE.BufferAttribute }>();
  readonly positions: Float32Array;
  readonly uv: Float32Array;
  readonly lit: Uint8Array;
  readonly indices: THREE.BufferAttribute;

  constructor(readonly capacity: number, previous?: MineralGeometry) {
    const vertices = capacity * VERTICES;
    this.positions = new Float32Array(vertices * 3);
    this.uv = new Float32Array(vertices * 2);
    this.lit = new Uint8Array(vertices * 4);
    const indices = vertices < 65536 ? new Uint16Array(capacity * INDICES) : new Uint32Array(capacity * INDICES);
    if (previous) {
      this.positions.set(previous.positions);
      this.uv.set(previous.uv);
      this.lit.set(previous.lit);
      indices.set(previous.indices.array);
      previous.geometry.dispose();
    }
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geometry.setAttribute('uv', new THREE.BufferAttribute(this.uv, 2));
    this.geometry.setAttribute('lit', new THREE.BufferAttribute(this.lit, 4, true));
    this.indices = new THREE.BufferAttribute(indices, 1);
    this.geometry.setIndex(this.indices);
    for (const attr of [...Object.values(this.geometry.attributes), this.indices]) {
      attr.setUsage(THREE.DynamicDrawUsage);
    }
  }

  // Coalesce edits when multiple harvesters or resident tiles change in one frame.
  private dirty(attribute: THREE.BufferAttribute, slot: number): void {
    const count = (attribute === this.indices ? INDICES : VERTICES) * attribute.itemSize;
    attribute.addUpdateRange(slot * count, count);
    attribute.needsUpdate = true;
  }

  layout(entry: Entry): void {
    const { object, slot, order } = entry;
    const { tile, overlayId } = object;
    let seed = Math.imul(tile.rx, 374761393) ^ Math.imul(tile.ry, 668265263) ^ Math.imul(overlayId, 60493);
    const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    const precious = OreOverlayTypes.getOverlayTibType(overlayId) === TiberiumType.Gems;
    const flip = random() < .5;
    // Shuffle harvest order once, then sort back-to-front for overlapping chips.
    // Removing one bail leaves every other stone in exactly the same location.
    const depth: number[] = [];
    for (let i = 0; i < COUNT; i++) {
      const j = Math.floor(random() * (i + 1));
      if (j !== i) order[i] = order[j]!;
      order[j] = i;
    }
    for (let i = 0; i < COUNT; i++) {
      const rank = order[i]!;
      const u = (i % 4 + .12 + .76 * random()) / 4;
      const v = (Math.floor(i / 4) + .12 + .76 * random()) / 3;
      const x = flip ? v : u, z = flip ? u : v;
      const y = elevation(tile, x, z);
      const gem = rank === 0 ? precious : (precious ? random() < .92 : random() < .05);
      const variants = ORE_COLUMNS * ORE_ROWS / 2;
      const cell = (gem ? variants : 0) + Math.floor(random() * variants);
      const size = (15.2 + random() * 7.8) * Coords.ISO_WORLD_SCALE;
      const phase = Math.floor(random() * 256);
      const base = (slot * COUNT + rank) * 4;
      depth[rank] = (x + z) * Coords.LEPTONS_PER_TILE - y * Math.sqrt(6);
      for (let j = 0; j < 4; j++) {
        const k = base + j;
        const left = j & 1, down = j >> 1;
        const dx = (left - .5) * size * .5, dz = (down - .59) * size;
        this.positions[3 * k] = (tile.rx + x) * Coords.LEPTONS_PER_TILE + dx + dz;
        this.positions[3 * k + 1] = y + .5;
        this.positions[3 * k + 2] = (tile.ry + z) * Coords.LEPTONS_PER_TILE - dx + dz;
        this.uv[2 * k] = (cell % ORE_COLUMNS + left) / ORE_COLUMNS;
        this.uv[2 * k + 1] = (Math.floor(cell / ORE_COLUMNS) + down) / ORE_ROWS;
        this.lit[4 * k + 3] = phase;
      }
    }
    order.sort((a, b) => depth[a] - depth[b]);
    this.dirty(this.geometry.attributes.position, slot);
    this.dirty(this.geometry.attributes.uv, slot);
  }

  illuminate(entry: Entry, lighting: DetailLighting): void {
    const { object, slot } = entry;
    const light = lighting.compute(object.art.lightingType, object.tile);
    const gain = 127.5 / (1 + .81 * Math.max(0, light.x * .25 + light.y * .60 + light.z * .15 - 1));
    const channel = (x: number) => Math.round(Math.max(0, Math.min(255, gain * x)));
    const r = channel(light.x), g = channel(light.y), b = channel(light.z);
    for (let k = slot * VERTICES; k < (slot + 1) * VERTICES; k++) {
      this.lit[4 * k] = r;
      this.lit[4 * k + 1] = g;
      this.lit[4 * k + 2] = b;
    }
    this.dirty(this.geometry.attributes.lit, slot);
  }

  select(entry: Entry): void {
    const { slot, order, frame } = entry;
    const start = slot * INDICES;
    let offset = start;
    for (const rank of order) {
      if (rank > frame) continue;
      const v = (slot * COUNT + rank) * 4;
      this.indices.array.set([v, v + 2, v + 1, v + 2, v + 3, v + 1], offset);
      offset += 6;
    }
    // Degenerate triangles occupy the unused end of each slot.
    this.indices.array.fill(0, offset, start + INDICES);
    this.dirty(this.indices, slot);
  }
}

export class MineralBatch implements MapDetail {
  private readonly entries = new Map<DetailObject, Entry>();
  private readonly slots: Entry[] = [];
  private readonly seconds = { value: 0 };
  private buffer?: MineralGeometry;
  private mesh?: THREE.Mesh;
  private atlas?: THREE.Texture;
  private material?: THREE.ShaderMaterial;

  static create(label: string, lighting: DetailLighting): MineralBatch | undefined {
    if (plyEnabled && label === 'map_overlay_layer' && hasAtlas('minerals')) return new MineralBatch(lighting);
  }

  private constructor(private lighting: DetailLighting) {}

  matches(object: DetailObject): object is Overlay {
    return OreOverlayTypes.getOverlayTibType((object as Overlay).overlayId) !== undefined;
  }

  private mount(target: THREE.Object3D): void {
    const buffer = this.buffer = new MineralGeometry(64);
    this.atlas = createAtlas('minerals');
    this.material = new THREE.ShaderMaterial({
      vertexShader, fragmentShader, transparent: true, premultipliedAlpha: true,
      uniforms: { deposits: { value: this.atlas }, seconds: this.seconds },
      depthTest: true, depthWrite: false,
    });
    const mesh = this.mesh = new THREE.Mesh(buffer.geometry, this.material);
    mesh.name = 'ply_minerals';
    mesh.matrixAutoUpdate = mesh.frustumCulled = false;
    // The transparent pass follows opaque units, before ground shadows and fog.
    mesh.renderOrder = -1;
    mesh.raycast = () => {};
    target.add(mesh);
  }

  addObject(object: DetailObject, target: THREE.Object3D): void {
    if (!this.matches(object) || this.entries.has(object)) return;
    if (!this.buffer) this.mount(target);
    const slot = this.slots.length;
    if (this.buffer!.capacity === slot) {
      this.buffer = new MineralGeometry(slot * 2, this.buffer);
      this.mesh!.geometry = this.buffer.geometry;
    }
    const entry = { object, slot, order: [], frame: object.value };
    this.entries.set(object, entry);
    this.slots.push(entry);
    const buffer = this.buffer!;
    buffer.layout(entry);
    buffer.illuminate(entry, this.lighting);
    buffer.select(entry);
    buffer.geometry.setDrawRange(0, this.slots.length * INDICES);
  }

  removeObject(object: DetailObject): void {
    const entry = this.entries.get(object);
    if (!entry) return;
    this.entries.delete(object);
    const last = this.slots.pop()!;
    const buffer = this.buffer!;
    if (entry !== last) {
      last.slot = entry.slot;
      buffer.layout(last);
      buffer.illuminate(last, this.lighting);
      buffer.select(last);
    }
    buffer.geometry.setDrawRange(0, this.slots.length * INDICES);
  }

  hasObject(object: DetailObject): boolean { return this.entries.has(object); }
  getObjectFrameCount(): number { return COUNT; }
  setObjectFrame(object: DetailObject, frame: number): void {
    const entry = this.entries.get(object);
    if (!entry || frame === entry.frame) return;
    entry.frame = frame;
    this.buffer!.select(entry);
  }

  update(time: number): void { this.seconds.value = time * .001; }
  updateLighting(): void {
    for (const entry of this.slots) this.buffer!.illuminate(entry, this.lighting);
  }

  dispose(): void {
    if (this.mesh) this.mesh.parent?.remove(this.mesh);
    this.atlas?.dispose();
    this.material?.dispose();
    this.buffer?.geometry.dispose();
    this.slots.length = 0;
    this.entries.clear();
    this.mesh = this.buffer = this.material = this.atlas = undefined;
  }
}
