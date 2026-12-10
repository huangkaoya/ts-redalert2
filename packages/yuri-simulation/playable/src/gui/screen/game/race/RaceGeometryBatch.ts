import { RaceThree as T, type RaceGeometry } from "./RaceGraphics";

export class RaceGeometryBatch {
  positions: number[] = [];
  colors: number[] = [];
  indices: number[] = [];
  uvs: number[] = [];
  surfaces: number[] = [];
  shores: number[] = [];
  quad(
    p: number[][],
    hex: number,
    uv?: number[][],
    surface: number[][] = [
      [0, 0],
      [0, 0],
      [0, 0],
      [0, 0],
    ],
    shore = [4, 4, 4, 4],
  ): void {
    const start = this.positions.length / 3;
    for (const [i, v] of p.entries()) {
      this.uvs.push(...(uv?.[i] ?? [v[0] * 0.45, v[2] * 0.45]));
      this.surfaces.push(...surface[i]);
      this.shores.push(shore[i]);
      this.positions.push(...v);
      this.colors.push(
        ((hex >> 16) & 255) / 255,
        ((hex >> 8) & 255) / 255,
        (hex & 255) / 255,
      );
    }
    this.indices.push(
      start,
      start + 2,
      start + 1,
      start + 1,
      start + 2,
      start + 3,
    );
  }
  shape(
    geometry: RaceGeometry,
    x: number,
    y: number,
    z: number,
    color: number,
    angle = 0,
  ): void {
    const vertices = geometry.attributes.position.array,
      start = this.positions.length / 3;
    const c = Math.cos(angle),
      s = Math.sin(angle);
    for (let i = 0; i < vertices.length; i += 3) {
      this.positions.push(
        x + vertices[i] * c + vertices[i + 2] * s,
        y + vertices[i + 1],
        z - vertices[i] * s + vertices[i + 2] * c,
      );
      this.uvs.push(vertices[i] * 0.7, vertices[i + 1] * 0.7);
      this.surfaces.push(0, 0);
      this.shores.push(4);
      this.colors.push(
        ((color >> 16) & 255) / 255,
        ((color >> 8) & 255) / 255,
        (color & 255) / 255,
      );
    }
    const index = geometry.index?.array;
    for (let i = 0; i < (index?.length ?? vertices.length / 3); i++)
      this.indices.push(start + (index ? index[i] : i));
    geometry.dispose();
  }
  build(): RaceGeometry {
    const geometry = new T.BufferGeometry();
    geometry.addAttribute(
      "position",
      new T.BufferAttribute(new Float32Array(this.positions), 3),
    );
    geometry.addAttribute(
      "color",
      new T.BufferAttribute(new Float32Array(this.colors), 3),
    );
    geometry.addAttribute(
      "uv",
      new T.BufferAttribute(new Float32Array(this.uvs), 2),
    );
    geometry.addAttribute(
      "surface",
      new T.BufferAttribute(new Float32Array(this.surfaces), 2),
    );
    geometry.addAttribute(
      "shore",
      new T.BufferAttribute(new Float32Array(this.shores), 1),
    );
    geometry.setIndex(new T.BufferAttribute(new Uint32Array(this.indices), 1));
    geometry.computeVertexNormals();
    geometry.computeBoundingBox();
    return geometry;
  }
}
