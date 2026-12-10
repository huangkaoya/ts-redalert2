import type { Section } from "../../../../data/vxl/Section";
import type { Palette } from "../../../../data/Palette";
import { RaceThree as T, type RaceGeometry } from "./RaceGraphics";

/** Exterior surface extraction + bounded, volume-preserving two-pass relaxation.
 * Shared corner normals remove voxel stair-step lighting; per-face palette samples
 * preserve camouflage, team remap, tracks and barrel detail without a blurry texture.
 */
export function buildRaceVxlGeometry(
  section: Section,
  palette: Palette,
): RaceGeometry {
  const { voxels, voxelField } = section.getAllVoxels();
  const vertices: number[][] = [],
    adjacency: Set<number>[] = [],
    corners = new Map<string, number>();
  const faces: { ids: number[]; color: number }[] = [];
  const directions = [
    {
      d: [1, 0, 0],
      p: [
        [1, 0, 0],
        [1, 1, 0],
        [1, 1, 1],
        [1, 0, 1],
      ],
    },
    {
      d: [-1, 0, 0],
      p: [
        [0, 1, 0],
        [0, 0, 0],
        [0, 0, 1],
        [0, 1, 1],
      ],
    },
    {
      d: [0, 1, 0],
      p: [
        [1, 1, 0],
        [0, 1, 0],
        [0, 1, 1],
        [1, 1, 1],
      ],
    },
    {
      d: [0, -1, 0],
      p: [
        [0, 0, 0],
        [1, 0, 0],
        [1, 0, 1],
        [0, 0, 1],
      ],
    },
    {
      d: [0, 0, 1],
      p: [
        [0, 0, 1],
        [1, 0, 1],
        [1, 1, 1],
        [0, 1, 1],
      ],
    },
    {
      d: [0, 0, -1],
      p: [
        [0, 1, 0],
        [1, 1, 0],
        [1, 0, 0],
        [0, 0, 0],
      ],
    },
  ];
  for (const v of voxels)
    for (const { d, p } of directions) {
      const nx = v.x + d[0],
        ny = v.y + d[1],
        nz = v.z + d[2];
      if (
        nx >= 0 &&
        ny >= 0 &&
        nz >= 0 &&
        nx < section.sizeX &&
        ny < section.sizeY &&
        nz < section.sizeZ &&
        voxelField.get(nx, ny, nz)
      )
        continue;
      const ids = p.map((offset) => {
        const point = [v.x + offset[0], v.y + offset[1], v.z + offset[2]];
        const key = point.join(",");
        let id = corners.get(key);
        if (id === undefined) {
          id = vertices.length;
          corners.set(key, id);
          vertices.push(point);
          adjacency.push(new Set());
        }
        return id;
      });
      for (let n = 0; n < 4; n++) {
        adjacency[ids[n]].add(ids[(n + 1) % 4]);
        adjacency[ids[(n + 1) % 4]].add(ids[n]);
      }
      faces.push({ ids, color: v.colorIndex });
    }
  let relaxed = vertices.map((p) => [...p]);
  for (const weight of [0.38, -0.4, 0.38, -0.4])
    relaxed = relaxed.map((p, i) => {
      const avg = [0, 0, 0];
      for (const n of adjacency[i])
        for (let axis = 0; axis < 3; axis++)
          avg[axis] += relaxed[n][axis] / adjacency[i].size;
      return p.map((v, axis) =>
        Math.max(
          vertices[i][axis] - 0.32,
          Math.min(vertices[i][axis] + 0.32, v + weight * (avg[axis] - v)),
        ),
      );
    });
  const scale = [section.scaleX, section.scaleY, section.scaleZ];
  const origin = [
    section.minBounds.x,
    section.minBounds.y,
    section.minBounds.z,
  ];
  const points = relaxed.map((p) => p.map((v, i) => origin[i] + v * scale[i]));
  const normals = points.map(() => [0, 0, 0]);
  for (const face of faces)
    for (const tri of [
      [0, 1, 2],
      [0, 2, 3],
    ]) {
      const [a, b, c] = tri.map((i) => points[face.ids[i]]);
      const u = b.map((v, i) => v - a[i]),
        v = c.map((n, i) => n - a[i]);
      const n = [
        u[1] * v[2] - u[2] * v[1],
        u[2] * v[0] - u[0] * v[2],
        u[0] * v[1] - u[1] * v[0],
      ];
      for (const i of tri)
        for (let axis = 0; axis < 3; axis++)
          normals[face.ids[i]][axis] += n[axis];
    }
  const positions: number[] = [],
    shading: number[] = [],
    colors: number[] = [];
  for (const face of faces) {
    const color = palette.getColor(face.color);
    for (const i of [0, 1, 2, 0, 2, 3]) {
      const id = face.ids[i],
        n = normals[id],
        length = Math.hypot(...n) || 1;
      positions.push(...points[id]);
      shading.push(...n.map((v) => v / length));
      colors.push(color.r / 255, color.g / 255, color.b / 255);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.addAttribute(
    "position",
    new T.BufferAttribute(new Float32Array(positions), 3),
  );
  geometry.addAttribute(
    "normal",
    new T.BufferAttribute(new Float32Array(shading), 3),
  );
  geometry.addAttribute(
    "color",
    new T.BufferAttribute(new Float32Array(colors), 3),
  );
  geometry.computeBoundingBox();
  return geometry;
}
export class RaceVxlGeometryCache {
  private entries = new Map<Section, Map<number, RaceGeometry>>();
  get(section: Section, palette: Palette): RaceGeometry {
    let palettes = this.entries.get(section);
    if (!palettes) {
      palettes = new Map();
      this.entries.set(section, palettes);
    }
    let geometry = palettes.get(palette.hash);
    if (!geometry) {
      geometry = buildRaceVxlGeometry(section, palette);
      palettes.set(palette.hash, geometry);
    }
    return geometry;
  }
  dispose(): void {
    for (const palettes of this.entries.values())
      for (const geometry of palettes.values()) geometry.dispose();
    this.entries.clear();
  }
}
