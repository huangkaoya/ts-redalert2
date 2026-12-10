import type { Voxel } from './Voxel';

export class VoxelField {
  private readonly arr: Array<Voxel | undefined>;

  constructor(
    private readonly sizeX: number,
    private readonly sizeY: number,
    private readonly sizeZ: number,
  ) {
    this.arr = new Array(sizeX * sizeY * sizeZ);
  }

  add(voxel: Voxel): void {
    this.arr[voxel.x + voxel.y * this.sizeX + voxel.z * this.sizeX * this.sizeY] = voxel;
  }

  get(x: number, y: number, z: number): Voxel | undefined {
    if (!(x >= this.sizeX || y >= this.sizeY || z >= this.sizeZ)) {
      return this.arr[x + y * this.sizeX + z * this.sizeX * this.sizeY];
    }
  }
}
