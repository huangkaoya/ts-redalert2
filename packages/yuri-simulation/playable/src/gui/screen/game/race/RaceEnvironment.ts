import {
  raceCore,
  type RaceTrackCell,
  type RaceTrackDefinition,
} from "../../../../game/race/RaceCore";
const { cellHeight, heightAtTrack } = raceCore;
import {
  RaceThree as T,
  type RaceObject,
  type RaceMaterial,
  type RaceGeometry,
} from "./RaceGraphics";
import { RaceGeometryBatch as Batch } from "./RaceGeometryBatch";
import { RaceEnvironmentMaterials } from "./RaceEnvironmentMaterials";
import type { RaceTextures } from "./RaceTextures";

/** Visual detail never changes the source map, collision, navigation or random state. */
export class RaceEnvironment {
  readonly object = new T.Object3D();
  readonly materials: RaceEnvironmentMaterials;
  private readonly geometries: RaceGeometry[] = [];
  private readonly details: Array<{
    mesh: RaceObject;
    x: number;
    z: number;
    range: number;
  }> = [];
  private readonly shore = new Map<string, number>();
  private readonly sky: RaceObject;
  constructor(
    private readonly track: RaceTrackDefinition,
    textures: RaceTextures,
    private readonly high: boolean,
  ) {
    this.materials = new RaceEnvironmentMaterials(
      textures,
      high,
      track.theater === "SNOW",
    );
    this.sky = this.mesh(
      new T.SphereBufferGeometry(280, 24, 12),
      this.materials.sky,
      false,
    );
    this.buildShoreDistance();
    this.buildTerrain();
    this.buildScenery();
  }
  update(time: number, x: number, z: number): void {
    this.materials.time.value = time / 1000;
    this.sky.position.set(x, 0, z);
    for (const detail of this.details)
      detail.mesh.visible =
        (detail.x - x) ** 2 + (detail.z - z) ** 2 < detail.range ** 2;
  }
  dispose(): void {
    this.materials.dispose();
    for (const geometry of this.geometries) geometry.dispose();
  }
  private mesh(
    geometry: RaceGeometry,
    material: RaceMaterial,
    shadow = true,
  ): RaceObject {
    const mesh = new T.Mesh(geometry, material);
    this.geometries.push(geometry);
    mesh.castShadow = shadow;
    mesh.receiveShadow = shadow;
    this.object.add(mesh);
    return mesh;
  }
  private batch(batches: Map<string, Batch>, x: number, z: number): Batch {
    const key = `${Math.floor(x / 24)},${Math.floor(z / 24)}`;
    let batch = batches.get(key);
    if (!batch) {
      batch = new Batch();
      batches.set(key, batch);
    }
    return batch;
  }
  private finish(
    batches: Map<string, Batch>,
    material: RaceMaterial,
    range = 0,
    shadow = true,
  ): void {
    for (const [key, batch] of batches) {
      const mesh = this.mesh(batch.build(), material, shadow);
      if (material === this.materials.water || material === this.materials.grass)
        mesh.receiveShadow = true;
      if (range) {
        const [x, z] = key.split(",").map(Number);
        this.details.push({ mesh, x: x * 24 + 12, z: z * 24 + 12, range });
      }
    }
  }
  private buildShoreDistance(): void {
    const queue: RaceTrackCell[] = [];
    for (const cell of this.track.cells.values()) {
      if (cell.terrain !== 9) {
        this.shore.set(`${cell.rx},${cell.ry}`, 0);
        continue;
      }
      if (
        [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ].some(([dx, dz]) => {
          const neighbour = this.track.cells.get(
            `${cell.rx + dx},${cell.ry + dz}`,
          );
          return neighbour && neighbour.terrain !== 9;
        })
      ) {
        this.shore.set(`${cell.rx},${cell.ry}`, 1);
        queue.push(cell);
      }
    }
    for (let i = 0; i < queue.length; i++) {
      const cell = queue[i],
        distance = this.shore.get(`${cell.rx},${cell.ry}`)!;
      if (distance >= 5) continue;
      for (const [dx, dz] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const key = `${cell.rx + dx},${cell.ry + dz}`,
          next = this.track.cells.get(key);
        if (next?.terrain === 9 && !this.shore.has(key)) {
          this.shore.set(key, distance + 1);
          queue.push(next);
        }
      }
    }
  }
  private shoreAt(x: number, z: number): number {
    const ix = Math.floor(x - 0.5),
      iz = Math.floor(z - 0.5),
      u = x - 0.5 - ix,
      v = z - 0.5 - iz;
    return (
      (this.shore.get(`${ix},${iz}`) ?? 5) * (1 - u) * (1 - v) +
      (this.shore.get(`${ix + 1},${iz}`) ?? 5) * u * (1 - v) +
      (this.shore.get(`${ix},${iz + 1}`) ?? 5) * (1 - u) * v +
      (this.shore.get(`${ix + 1},${iz + 1}`) ?? 5) * u * v
    );
  }
  private roadAt(x: number, z: number): number {
    let count = 0;
    for (const dx of [-1, 0])
      for (const dz of [-1, 0])
        if (this.track.cells.get(`${x + dx},${z + dz}`)?.kind === "track")
          count++;
    return count / 4;
  }
  private buildTerrain(): void {
    const chunks = new Map<string, Batch>(),
      waters = new Map<string, Batch>(),
      bridge = new Batch();
    for (const cell of this.track.cells.values()) {
      const x = cell.rx,
        z = cell.ry,
        batch = this.batch(chunks, x, z);
      const heights = [
        [0, 0],
        [1, 0],
        [0, 1],
        [1, 1],
      ].map(([u, v]) => cellHeight(cell, u, v, true));
      const p = [
        [x, heights[0], z],
        [x + 1, heights[1], z],
        [x, heights[2], z + 1],
        [x + 1, heights[3], z + 1],
      ];
      batch.quad(
        p,
        cell.color,
        undefined,
        p.map((v) => [
          this.roadAt(v[0], v[2]),
          cell.terrain === 15 || cell.terrain === 9 ? 1 : 0,
        ]),
      );
      for (const [dx, dz, edge] of [
        [1, 0, [1, 3]],
        [0, 1, [2, 3]],
      ] as const) {
        const next = this.track.cells.get(`${x + dx},${z + dz}`);
        if (!next) continue;
        const a = heights[edge[0]],
          b = heights[edge[1]],
          na = cellHeight(next, 0, 0, true),
          nb = cellHeight(next, dx ? 0 : 1, dx ? 1 : 0, true);
        if (Math.max(Math.abs(a - na), Math.abs(b - nb)) < 0.02) continue;
        const ax = x + dx,
          az = z + dz,
          bx = dx ? ax : x + 1,
          bz = dx ? z + 1 : az;
        batch.quad(
          [
            [ax, a, az],
            [bx, b, bz],
            [ax, na, az],
            [bx, nb, bz],
          ],
          0xb2aaa0,
          undefined,
          [
            [0, 1],
            [0, 1],
            [0, 1],
            [0, 1],
          ],
        );
      }
      if (cell.terrain === 9) {
        const water = this.batch(waters, x, z),
          steps = this.high ? 2 : 1,
          y = cell.groundHeight + 0.045;
        for (let u = 0; u < steps; u++)
          for (let v = 0; v < steps; v++) {
            const points = [
              [x + u / steps, y, z + v / steps],
              [x + (u + 1) / steps, y, z + v / steps],
              [x + u / steps, y, z + (v + 1) / steps],
              [x + (u + 1) / steps, y, z + (v + 1) / steps],
            ];
            water.quad(
              points,
              0xffffff,
              undefined,
              undefined,
              points.map((p) => this.shoreAt(p[0], p[2])),
            );
          }
      }
      if (cell.bridge) {
        bridge.shape(
          new T.BoxBufferGeometry(1, 0.16, 1),
          x + 0.5,
          cell.height - 0.08,
          z + 0.5,
          (x + z) % 3 === 0 ? 0x9faaa9 : 0x7d898c,
        );
        const side = cell.bridgeAxis === 0 ? [0, 1] : [1, 0];
        for (const sign of [-1, 1]) {
          const neighbour = this.track.cells.get(
            `${x + side[0] * sign},${z + side[1] * sign}`,
          );
          if (neighbour?.bridge) continue;
          bridge.shape(
            new T.BoxBufferGeometry(
              side[0] ? 0.08 : 1,
              0.14,
              side[1] ? 0.08 : 1,
            ),
            x + 0.5 + side[0] * sign * 0.47,
            cell.height + 0.32,
            z + 0.5 + side[1] * sign * 0.47,
            0xadb9bb,
          );
          bridge.shape(
            new T.BoxBufferGeometry(0.07, 0.45, 0.07),
            x + 0.5 + side[0] * sign * 0.47,
            cell.height + 0.2,
            z + 0.5 + side[1] * sign * 0.47,
            0x526369,
          );
        }
        if ((x + z) % 5 === 0 && cell.height - cell.groundHeight > 0.6)
          bridge.shape(
            new T.BoxBufferGeometry(
              0.32,
              cell.height - cell.groundHeight,
              0.32,
            ),
            x + 0.5,
            (cell.height + cell.groundHeight) / 2,
            z + 0.5,
            0x6a7980,
          );
      }
    }
    this.finish(chunks, this.materials.terrain);
    this.finish(waters, this.materials.water, 0, false);
    this.mesh(bridge.build(), this.materials.structure);
  }
  private buildScenery(): void {
    const structures = new Map<string, Batch>(),
      rocks = new Map<string, Batch>(),
      trees = new Map<string, Batch>(),
      grass = new Map<string, Batch>();
    const snow = this.track.theater === "SNOW";
    for (const object of this.track.objects) {
      const x = object.rx + object.width / 2,
        z = object.ry + object.depth / 2,
        y = heightAtTrack(this.track, x, z, 1),
        seed = hash(x, z);
      const batch = this.batch(structures, x, z);
      if (object.kind === "tree") {
        const height = 1.8 + seed * 1.1;
        batch.shape(
          new T.CylinderBufferGeometry(
            0.035,
            0.12,
            height * 0.9,
            this.high ? 8 : 5,
          ),
          x,
          y + height * 0.45,
          z,
          0x6c5a46,
        );
        const foliage = this.batch(trees, x, z),
          layers = this.high ? 6 : 3,
          branches = this.high ? 6 : 4;
        for (let layer = 0; layer < layers; layer++) {
          const fraction = layer / layers,
            cy = y + height * (0.17 + fraction * 0.65),
            length = (0.76 - fraction * 0.55) * (0.85 + seed * 0.3);
          for (let side = 0; side < branches; side++) {
            const angle =
                (side * Math.PI * 2) / branches + layer * 1.8 + seed * 6,
              c = Math.cos(angle),
              s = Math.sin(angle),
              width = length * 0.8;
            const tipX = x + c * length,
              tipZ = z + s * length,
              tipY = cy + height * 0.3;
            foliage.quad(
              [
                [x - s * width * 0.16, cy, z + c * width * 0.16],
                [x + s * width * 0.16, cy, z - c * width * 0.16],
                [tipX - s * width, tipY, tipZ + c * width],
                [tipX + s * width, tipY, tipZ - c * width],
              ],
              tint(0xe5f1d8, 0.86 + hash(side + seed, layer) * 0.2),
              [
                [0, 0],
                [1, 0],
                [0, 1],
                [1, 1],
              ],
            );
          }
        }
        for (let side = 0; side < 2; side++) {
          const angle = (side * Math.PI) / 2,
            c = Math.cos(angle) * 0.23,
            s = Math.sin(angle) * 0.23;
          foliage.quad(
            [
              [x - c, y + height * 0.65, z - s],
              [x + c, y + height * 0.65, z + s],
              [x - c, y + height * 1.12, z - s],
              [x + c, y + height * 1.12, z + s],
            ],
            0xd6e6d1,
            [
              [0, 0],
              [1, 0],
              [0, 1],
              [1, 1],
            ],
          );
        }
      } else if (object.kind === "rock") {
        const geometry = new T.SphereBufferGeometry(
            1,
            this.high ? 13 : 7,
            this.high ? 9 : 5,
          ),
          vertices = geometry.attributes.position.array as Float32Array;
        for (let i = 0; i < vertices.length; i += 3) {
          const px = vertices[i],
            py = vertices[i + 1],
            pz = vertices[i + 2];
          const variation =
            1 +
            0.13 * Math.sin(px * 7 + seed * 10) * Math.cos(pz * 6 + py * 5) +
            0.07 * Math.sin(py * 11 + px * 3);
          vertices[i] = px * object.width * 0.47 * variation;
          vertices[i + 1] = py * (0.34 + seed * 0.26) * variation;
          vertices[i + 2] = pz * object.depth * 0.44 * variation;
        }
        this.batch(rocks, x, z).shape(
          geometry,
          x,
          y + 0.21,
          z,
          tint(0xcec9ba, 0.9 + seed * 0.16),
          seed * 6,
        );
      } else {
        const h = /OIL/i.test(object.name)
          ? 1.8
          : /BHUT/i.test(object.name)
            ? 0.7
            : 1.25;
        batch.shape(
          new T.BoxBufferGeometry(object.width * 0.92, h, object.depth * 0.92),
          x,
          y + h / 2,
          z,
          0x9e9a88,
        );
        batch.shape(
          new T.BoxBufferGeometry(object.width, 0.13, object.depth),
          x,
          y + h + 0.06,
          z,
          snow ? 0xbccfce : 0x535c59,
        );
        if (/OIL/i.test(object.name)) {
          batch.shape(
            new T.CylinderBufferGeometry(0.06, 0.4, 2.8, 4),
            x,
            y + 2,
            z,
            0x514c42,
          );
          batch.shape(
            new T.BoxBufferGeometry(0.9, 0.14, 0.18),
            x + 0.3,
            y + 2.7,
            z,
            0xbca463,
          );
        } else
          batch.shape(
            new T.BoxBufferGeometry(object.width * 0.5, 0.24, 0.025),
            x,
            y + h * 0.7,
            z + object.depth * 0.465,
            0x304652,
          );
      }
    }
    if (this.high && !snow) {
      for (const cell of this.track.cells.values()) {
        if (
          cell.terrain === 9 ||
          cell.terrain === 15 ||
          cell.kind !== "off" ||
          hash(cell.rx, cell.ry) > 0.32
        )
          continue;
        const batch = this.batch(grass, cell.rx, cell.ry);
        for (let tuft = 0; tuft < 3; tuft++) {
          const x = cell.rx + 0.15 + hash(cell.rx + tuft * 17, cell.ry) * 0.7,
            z = cell.ry + 0.15 + hash(cell.ry + tuft * 13, cell.rx) * 0.7,
            y = cellHeight(cell, x - cell.rx, z - cell.ry, true) + 0.006;
          const h = 0.06 + hash(x, z) * 0.07;
          for (let blade = 0; blade < 2; blade++) {
            const angle = hash(x + blade, z) * Math.PI * 2,
              c = Math.cos(angle) * 0.014,
              s = Math.sin(angle) * 0.014;
            batch.quad(
              [
                [x - c, y, z - s],
                [x + c, y, z + s],
                [x - c * 0.1 + 0.025, y + h, z - s * 0.1],
                [x + c * 0.1 + 0.025, y + h, z + s * 0.1],
              ],
              tint(0x738343, 0.75 + hash(x, z + blade) * 0.4),
              [
                [0, 0],
                [1, 0],
                [0, 1],
                [1, 1],
              ],
            );
          }
        }
      }
    }
    this.finish(structures, this.materials.structure);
    this.finish(rocks, this.materials.rock);
    this.finish(trees, this.materials.foliage, this.high ? 130 : 90);
    this.finish(grass, this.materials.grass, 32, false);
  }
}
function hash(x: number, z: number): number {
  const n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return n - Math.floor(n);
}
function tint(hex: number, factor: number): number {
  return [16, 8, 0].reduce(
    (value, shift) =>
      value |
      (Math.min(255, Math.round(((hex >> shift) & 255) * factor)) << shift),
    0,
  );
}
