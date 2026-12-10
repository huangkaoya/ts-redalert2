import type { Section } from '../../../../data/vxl/Section';
import { visitVxlSurface } from './VxlGeometryMonotoneBuilder';
import type { VxlGeometry } from './VxlGeometryTypes';

interface CompactBufferAttribute extends ThreeBufferAttributeLike {
  array: Float32Array | Uint32Array;
}
export interface CompactVxlGeometry extends VxlGeometry, ThreeBufferGeometryLike {
  attributes: Record<string, CompactBufferAttribute>;
  index: CompactBufferAttribute | null;
  getAttribute(name: string): CompactBufferAttribute;
}

export interface CompactVxlGeometryPlan {
  readonly inputFingerprint: string;
  readonly lowQuality: boolean;
  readonly dimensions: readonly [number, number, number];
  readonly rawVertexCount: number;
  readonly vertexCount: number;
  readonly indexCount: number;
  readonly hashCapacity: number;
  readonly typedScratchBytes: number;
  /** Bounded per-plane SweepRun objects; a logical allowance, not an OS heap measurement. */
  readonly planeAllowanceBytes: number;
  readonly scratchBytes: number;
  readonly cpuBytes: number;
  readonly serializedBytes: number;
}

interface ScratchLayout {
  dimensions: [number, number, number];
  cells: number;
  runVertices: number;
  sweepBytes: number;
  planeAllowanceBytes: number;
}

function integer(value: number, label: string): number {
  if (!Number.isSafeInteger(value) || value < 0) throw new RangeError(`Invalid compact VXL ${label}: ${value}`);
  return value;
}

function layout(section: Section): ScratchLayout {
  const dimensions: [number, number, number] = [section.sizeX, section.sizeY, section.sizeZ];
  dimensions.forEach(value => integer(value, 'dimension'));
  const cells = integer(dimensions[0] * dimensions[1] * dimensions[2], 'volume');
  const runVertices = integer(4 * (Math.max(...dimensions) + 1) + 8, 'run capacity');
  let sweepBytes = 0;
  let plane = 0;
  for (let axis = 0; axis < 3; axis++) {
    const width = dimensions[(axis + 1) % 3], height = dimensions[(axis + 2) % 3];
    // All three axis allocations, and both count sweeps, remain covered even
    // when a worker has not collected unreachable typed scratch yet.
    sweepBytes += (6 + 2 * (width + 1) + 2 * width + 4 * height + 24 * height) * 4;
    plane = Math.max(plane, width * height);
  }
  return { dimensions, cells, runVertices, sweepBytes: sweepBytes * 2,
    planeAllowanceBytes: integer(plane * 128 + 1024, 'plane allowance') };
}

function capacityFor(vertices: number): number {
  integer(vertices, 'raw vertex count');
  const required = integer(Math.ceil(vertices * 8 / 7) + 1, 'hash capacity');
  let capacity = 16;
  while (capacity < required) capacity *= 2;
  return integer(capacity, 'hash capacity');
}

function scratch(section: Section, lowQuality: boolean, capacity: number) {
  const spec = layout(section);
  const keySize = lowQuality ? 4 : 7;
  // Dense values, fingerprint concatenation and SubtleCrypto's input copy.
  const typedScratchBytes = integer(spec.cells * 6 + 2048 + spec.runVertices * 9 * 4 + spec.sweepBytes +
    capacity * (keySize + 1) * 4 + keySize * 4, 'typed scratch');
  return { ...spec, typedScratchBytes, scratchBytes: typedScratchBytes + spec.planeAllowanceBytes };
}

/** An upper bound from exposed unit faces, computed before any worker allocation. */
export function getCompactVxlGeometryLimits(section: Section, lowQuality: boolean, exposedFaces: number) {
  const rawVertexBound = integer(integer(exposedFaces, 'exposed face count') * 4, 'raw vertex bound');
  return scratch(section, lowQuality, capacityFor(rawVertexBound));
}

function denseValues(section: Section, lowQuality: boolean, cells: number): Uint16Array {
  const values = new Uint16Array(cells);
  const width = section.sizeX, height = section.sizeY;
  for (const span of section.spans) for (const voxel of span.voxels) {
    const { x, y, z, colorIndex, normalIndex } = voxel;
    if (![x, y, z, colorIndex, normalIndex].every(Number.isInteger) || x < 0 || y < 0 || z < 0 ||
      x >= width || y >= height || z >= section.sizeZ || colorIndex < 0 || colorIndex > 255 || normalIndex < 0 || normalIndex > 255)
      throw new RangeError('Invalid compact VXL voxel');
    values[x + y * width + z * width * height] = normalIndex + 256 * colorIndex;
  }
  return values;
}

async function fingerprint(section: Section, lowQuality: boolean, values: Uint16Array): Promise<string> {
  if (section.name.length > 256 || section.transfMatrix.elements.length !== 16)
    throw new RangeError('Compact VXL metadata exceeds its bound');
  const name = new TextEncoder().encode(section.name);
  if (name.byteLength > 256) throw new RangeError('Compact VXL section name exceeds its bound');
  const metadata = [Number(lowQuality), section.sizeX, section.sizeY, section.sizeZ, section.normalsMode,
    section.minBounds.x, section.minBounds.y, section.minBounds.z, section.maxBounds.x, section.maxBounds.y,
    section.maxBounds.z, section.hvaMultiplier, ...section.transfMatrix.elements];
  const bytes = new Uint8Array(8 * metadata.length + 4 + name.byteLength + values.byteLength);
  const view = new DataView(bytes.buffer);
  metadata.forEach((value, index) => view.setFloat64(index * 8, value, true));
  view.setUint32(metadata.length * 8, name.byteLength, true);
  bytes.set(name, metadata.length * 8 + 4);
  bytes.set(new Uint8Array(values.buffer), metadata.length * 8 + 4 + name.byteLength);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), value => value.toString(16).padStart(2, '0')).join('');
}

function runMerge(section: Section, lowQuality: boolean, values: Uint16Array, rawVertexCount: number,
  output?: { positions: Float32Array; normals: Float32Array | undefined; colors: Float32Array; indices: Uint32Array }) {
  const spec = layout(section), capacity = capacityFor(rawVertexCount), keySize = lowQuality ? 4 : 7;
  const keys = new Int32Array(capacity * keySize), ids = new Uint32Array(capacity);
  const key = new Int32Array(keySize), run = new Float32Array(spec.runVertices * 9);
  const normals = section.getNormals(), scale = section.scale, bounds = section.minBounds;
  const width = section.sizeX, plane = width * section.sizeY;
  let firstVertex = 0, runCount = 0, emittedVertices = 0, vertexCount = 0, indexCount = 0;
  const merge = (raw: number): void => {
    const local = raw - firstVertex;
    if (!Number.isInteger(local) || local < 0 || local >= runCount) throw new RangeError('Compact VXL triangle outside its run');
    const offset = local * 9;
    // Match mergeVertices: values have already been rounded to Float32, then
    // all components are quantized with ~~(value * 10000). Color G/B are zero.
    key[0] = ~~(run[offset] * 10000); key[1] = ~~(run[offset + 1] * 10000); key[2] = ~~(run[offset + 2] * 10000);
    if (lowQuality) key[3] = ~~(run[offset + 6] * 10000);
    else {
      key[3] = ~~(run[offset + 3] * 10000); key[4] = ~~(run[offset + 4] * 10000);
      key[5] = ~~(run[offset + 5] * 10000); key[6] = ~~(run[offset + 6] * 10000);
    }
    let hash = 2166136261;
    for (let component = 0; component < keySize; component++) hash = Math.imul(hash ^ key[component], 16777619);
    let slot = (hash >>> 0) % capacity;
    for (let probes = 0; ; probes++) {
      if (probes >= capacity) throw new Error('Compact VXL hash capacity exhausted');
      let matches = true;
      if (ids[slot]) for (let component = 0; component < keySize; component++) {
        if (keys[slot * keySize + component] !== key[component]) { matches = false; break; }
      }
      if (!ids[slot]) {
        if (vertexCount >= rawVertexCount || (output && vertexCount * 3 >= output.positions.length))
          throw new RangeError('Compact VXL vertex plan exceeded');
        ids[slot] = ++vertexCount;
        for (let component = 0; component < keySize; component++) keys[slot * keySize + component] = key[component];
        if (output) for (let component = 0; component < 3; component++) {
          const destination = (vertexCount - 1) * 3 + component;
          output.positions[destination] = run[offset + component];
          if (output.normals) output.normals[destination] = run[offset + component + 3];
          output.colors[destination] = run[offset + component + 6];
        }
        break;
      }
      if (matches) break;
      slot = (slot + 1) % capacity;
    }
    if (output) {
      if (indexCount >= output.indices.length) throw new RangeError('Compact VXL index plan exceeded');
      output.indices[indexCount] = ids[slot] - 1;
    }
    indexCount++;
  };
  visitVxlSurface((x, y, z) => lowQuality ? values[x + y * width + z * plane] >>> 8 : values[x + y * width + z * plane], spec.dimensions, {
    beginRun(first, count) {
      if (count > spec.runVertices) throw new RangeError('Compact VXL run capacity exceeded');
      firstVertex = first; runCount = count;
    },
    vertex(index, position, value) {
      if (index !== emittedVertices++ || index - firstVertex >= runCount) throw new Error('Compact VXL vertex emission changed');
      const offset = (index - firstVertex) * 9;
      for (let component = 0; component < 3; component++) run[offset + component] =
        [bounds.x, bounds.y, bounds.z][component] + position[component] * [scale.x, scale.y, scale.z][component];
      const normal = normals[Math.min(value % 256, normals.length - 1)];
      run[offset + 3] = lowQuality ? 0 : normal.x; run[offset + 4] = lowQuality ? 0 : normal.y; run[offset + 5] = lowQuality ? 0 : normal.z;
      run[offset + 6] = (lowQuality ? value : (value / 256) | 0) / 255;
      run[offset + 7] = 0; run[offset + 8] = 0;
    },
    triangle(first, second, third) { merge(first); merge(second); merge(third); },
  });
  if (emittedVertices !== rawVertexCount) throw new Error('Compact VXL raw vertex count changed');
  return { vertexCount, indexCount, hashCapacity: capacity };
}

export async function planCompactVxlGeometry(section: Section, lowQuality: boolean): Promise<CompactVxlGeometryPlan> {
  const spec = layout(section), values = denseValues(section, lowQuality, spec.cells);
  const inputFingerprint = await fingerprint(section, lowQuality, values);
  let rawVertexCount = 0;
  const width = section.sizeX, plane = width * section.sizeY;
  visitVxlSurface((x, y, z) => lowQuality ? values[x + y * width + z * plane] >>> 8 : values[x + y * width + z * plane], spec.dimensions, {
    beginRun() {}, vertex() { rawVertexCount++; }, triangle() {},
  });
  const counts = runMerge(section, lowQuality, values, rawVertexCount);
  const allocation = scratch(section, lowQuality, counts.hashCapacity);
  const cpuBytes = integer(counts.vertexCount * 9 * 4 + counts.indexCount * 4, 'output bytes');
  return { inputFingerprint, lowQuality, dimensions: spec.dimensions, rawVertexCount, ...counts,
    typedScratchBytes: allocation.typedScratchBytes, planeAllowanceBytes: allocation.planeAllowanceBytes,
    scratchBytes: allocation.scratchBytes, cpuBytes, serializedBytes: cpuBytes + 88 };
}

export function validateCompactVxlGeometryPlan(section: Section, lowQuality: boolean, plan: CompactVxlGeometryPlan): void {
  const spec = layout(section);
  if (plan.lowQuality !== lowQuality || plan.dimensions.length !== 3 ||
    plan.dimensions.some((value, index) => value !== spec.dimensions[index])) throw new Error('Compact VXL plan input changed');
  for (const field of ['rawVertexCount', 'vertexCount', 'indexCount', 'hashCapacity', 'typedScratchBytes', 'planeAllowanceBytes', 'scratchBytes', 'cpuBytes', 'serializedBytes'] as const)
    integer(plan[field], `plan ${field}`);
  const expected = scratch(section, lowQuality, capacityFor(plan.rawVertexCount));
  if (plan.vertexCount > plan.rawVertexCount || plan.indexCount % 3 || plan.hashCapacity !== capacityFor(plan.rawVertexCount) ||
    plan.typedScratchBytes !== expected.typedScratchBytes || plan.planeAllowanceBytes !== expected.planeAllowanceBytes ||
    plan.scratchBytes !== expected.scratchBytes || plan.cpuBytes !== plan.vertexCount * 36 + plan.indexCount * 4 || plan.serializedBytes !== plan.cpuBytes + 88)
    throw new Error('Invalid compact VXL allocation plan');
  if (!/^[a-f0-9]{64}$/.test(plan.inputFingerprint)) throw new Error('Invalid compact VXL input fingerprint');
}

export async function buildCompactVxlGeometry(section: Section, lowQuality: boolean, plan: CompactVxlGeometryPlan): Promise<CompactVxlGeometry> {
  validateCompactVxlGeometryPlan(section, lowQuality, plan);
  const spec = layout(section);
  const values = denseValues(section, lowQuality, spec.cells);
  if (!/^[a-f0-9]{64}$/.test(plan.inputFingerprint) || await fingerprint(section, lowQuality, values) !== plan.inputFingerprint)
    throw new Error('Compact VXL plan fingerprint changed');
  const positions = new Float32Array(plan.vertexCount * 3), colors = new Float32Array(plan.vertexCount * 3);
  const normals = lowQuality ? undefined : new Float32Array(plan.vertexCount * 3), indices = new Uint32Array(plan.indexCount);
  const counts = runMerge(section, lowQuality, values, plan.rawVertexCount, { positions, normals, colors, indices });
  if (counts.vertexCount !== plan.vertexCount || counts.indexCount !== plan.indexCount) throw new Error('Compact VXL filled counts differ from plan');
  const geometry = new THREE.BufferGeometry() as CompactVxlGeometry;
  geometry.addAttribute('position', new THREE.BufferAttribute(positions, 3));
  if (normals) geometry.addAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geometry.addAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  geometry.computeBoundingBox();
  // Legacy low quality adds normals only after merging, in this attribute order.
  if (lowQuality) geometry.computeVertexNormals();
  return geometry;
}
