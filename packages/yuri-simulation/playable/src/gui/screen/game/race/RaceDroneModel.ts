import { VxlFile } from "../../../../data/VxlFile";
import { HvaFile } from "../../../../data/HvaFile";
import { VirtualFile } from "../../../../data/vfs/VirtualFile";

/** Dedicated race VXL, reconstructed from the native SHP-only Terror Drone. */
export class RaceDroneModel {
  constructor(readonly voxel: VxlFile, readonly animation: HvaFile) {
    if (!voxel.voxelCount || !voxel.sections.length)
      throw new Error("Race Terror Drone VXL is empty");
    for (const section of voxel.sections)
      if (!animation.sections.find(part => part.name === section.name)?.matrices.length)
        throw new Error(`Race Terror Drone HVA section is missing: ${section.name}`);
  }
  static async load(): Promise<RaceDroneModel> {
    const files = await Promise.all([
      [new URL("../../../../../resources/race/actors/race-dron.vxl", import.meta.url).href, "race-dron.vxl"],
      [new URL("../../../../../resources/race/actors/race-dron.hva", import.meta.url).href, "race-dron.hva"],
    ].map(async ([url, name]) => {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`Race model load failed: ${name} (${response.status})`);
      return VirtualFile.fromBytes(new Uint8Array(await response.arrayBuffer()), name);
    }));
    return new RaceDroneModel(new VxlFile(files[0]), new HvaFile(files[1]));
  }
}
