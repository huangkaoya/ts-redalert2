import type { Section } from "../../../../data/vxl/Section";
import type { Palette } from "../../../../data/Palette";
import { RaceThree as T, type RaceGeometry, type RaceObject } from "./RaceGraphics";

/** Each fragment contains the actual source voxels and palette, including new cut faces. */
export function raceVoxelFragments(section: Section, palette: Palette, detailed: boolean): Array<{ geometry: RaceGeometry; center: number[] }> {
  const voxels = section.getAllVoxels().voxels;
  const size = Math.max(2, Math.ceil(Math.max(section.sizeX, section.sizeY, section.sizeZ) / (detailed ? 5 : 3)));
  const chunks = new Map<string, typeof voxels>();
  for (const v of voxels) {
    const key = [v.x, v.y, v.z].map(n => Math.floor(n / size)).join(",");
    const chunk = chunks.get(key);
    if (chunk) chunk.push(v); else chunks.set(key, [v]);
  }
  const faces = [
    { d: [1,0,0], p: [[1,0,0],[1,1,0],[1,1,1],[1,0,1]] },
    { d: [-1,0,0], p: [[0,1,0],[0,0,0],[0,0,1],[0,1,1]] },
    { d: [0,1,0], p: [[1,1,0],[0,1,0],[0,1,1],[1,1,1]] },
    { d: [0,-1,0], p: [[0,0,0],[1,0,0],[1,0,1],[0,0,1]] },
    { d: [0,0,1], p: [[0,0,1],[1,0,1],[1,1,1],[0,1,1]] },
    { d: [0,0,-1], p: [[0,1,0],[1,1,0],[1,0,0],[0,0,0]] },
  ];
  const scale = [section.scaleX, section.scaleY, section.scaleZ], origin = [section.minBounds.x, section.minBounds.y, section.minBounds.z];
  return [...chunks.values()].map(chunk => {
    const occupied = new Set(chunk.map(v => `${v.x},${v.y},${v.z}`));
    const center = [0,1,2].map(axis => origin[axis] + chunk.reduce((sum, v) => sum + [v.x,v.y,v.z][axis] + .5, 0) / chunk.length * scale[axis]);
    const positions: number[] = [], colors: number[] = [], normals: number[] = [];
    for (const v of chunk) for (const face of faces) {
      if (occupied.has(`${v.x+face.d[0]},${v.y+face.d[1]},${v.z+face.d[2]}`)) continue;
      const color = palette.getColor(v.colorIndex), voxel = [v.x,v.y,v.z];
      for (const corner of [0,1,2,0,2,3]) {
        positions.push(...face.p[corner].map((n, axis) => origin[axis] + (voxel[axis]+n) * scale[axis] - center[axis]));
        colors.push(color.r/255, color.g/255, color.b/255); normals.push(...face.d);
      }
    }
    const geometry = new T.BufferGeometry();
    geometry.addAttribute("position", new T.BufferAttribute(new Float32Array(positions), 3));
    geometry.addAttribute("color", new T.BufferAttribute(new Float32Array(colors), 3));
    geometry.addAttribute("normal", new T.BufferAttribute(new Float32Array(normals), 3));
    geometry.computeBoundingBox();
    return { geometry, center };
  });
}

export class RaceVxlDebris {
  readonly object = new T.Object3D();
  private readonly material = new T.MeshStandardMaterial({ vertexColors: T.VertexColors, roughness: .8, metalness: .25, transparent: true });
  private readonly pieces: Array<{ mesh: RaceObject; vx: number; vy: number; vz: number; spin: number }> = [];
  private age = 0;
  constructor(parts: Array<{ mesh: RaceObject; section: Section }>, palette: Palette, detailed: boolean, seed: number) {
    let index = 0;
    for (const part of parts) for (const chunk of raceVoxelFragments(part.section, palette, detailed)) {
      const mesh = new T.Mesh(chunk.geometry, this.material);
      mesh.applyMatrix(part.mesh.matrixWorld);
      const center = new T.Vector3(...chunk.center as [number,number,number]).applyMatrix4(part.mesh.matrixWorld);
      mesh.position.set(center.x, center.y, center.z);
      mesh.castShadow = detailed;
      const angle = index * 2.399963 + seed * .73, power = 2.2 + (index % 7) * .36;
      this.pieces.push({ mesh, vx: Math.cos(angle)*power, vz: Math.sin(angle)*power, vy: 2.5+(index%5)*.6, spin: (index%2 ? -1 : 1)*(2+index%4) });
      this.object.add(mesh); index++;
    }
  }
  update(dt: number, floor: (x: number, z: number) => number): boolean {
    this.age += dt;
    for (const p of this.pieces) {
      p.vy -= 7.5 * dt;
      p.mesh.position.x += p.vx*dt; p.mesh.position.y += p.vy*dt; p.mesh.position.z += p.vz*dt;
      const ground = floor(p.mesh.position.x, p.mesh.position.z) + .04;
      if (p.mesh.position.y < ground) {
        p.mesh.position.y = ground; p.vy = Math.abs(p.vy) > .5 ? -p.vy*.25 : 0; p.vx *= .65; p.vz *= .65; p.spin *= .7;
      }
      p.mesh.rotation.x += p.spin*dt; p.mesh.rotation.z += p.spin*.7*dt;
    }
    this.material.opacity = Math.min(1, Math.max(0, 3 - this.age));
    return this.age < 3;
  }
  dispose(): void {
    for (const p of this.pieces) p.mesh.geometry!.dispose();
    this.pieces.length = 0; this.material.dispose();
  }
}
