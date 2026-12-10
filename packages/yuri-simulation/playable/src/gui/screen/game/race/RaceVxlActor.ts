import { ObjectType } from "../../../../engine/type/ObjectType";
import type { HvaFile } from "../../../../data/HvaFile";
import type { Palette } from "../../../../data/Palette";
import type { VxlFile } from "../../../../data/VxlFile";
import {
  RaceThree as T,
  type RaceObject,
  type RaceMaterial,
} from "./RaceGraphics";
import { RaceVxlGeometryCache } from "./RaceVxlGeometry";
import { RaceVxlDebris } from "./RaceVxlDebris";
import type { Section } from "../../../../data/vxl/Section";

export const RACE_VXL_SCALE = Math.SQRT1_2 / 30;

/** Same 25–50% brightness pulse as the battle InvulnerableAnimRunner. */
export function raceIronCurtainTint(time: number): number {
  const value = Math.round(255 * (0.375 + Math.sin(time * Math.PI * 2 / 1000) * 0.125));
  return (value << 16) | (value << 8) | value;
}

export interface RaceVxlResources {
  voxels: { get(fileName: string): VxlFile | undefined };
  voxelAnims: { get(fileName: string): HvaFile | undefined };
  art: {
    getObject(
      name: string,
      type: ObjectType,
    ): { imageName: string; turretOffset?: number };
  };
  palette: Palette;
  smoothGeometry: RaceVxlGeometryCache;
}
export class RaceVxlActor {
  readonly object = new T.Object3D();
  readonly turret = new T.Object3D();
  readonly barrel = new T.Object3D();
  private readonly attitude = new T.Object3D();
  private readonly material: RaceMaterial;
  private groundLift = 0;
  private readonly parts: Array<{ mesh: RaceObject; section: Section }> = [];
  constructor(vehicleName: string, private readonly resources: RaceVxlResources) {
    const art = resources.art.getObject(vehicleName, ObjectType.Vehicle);
    const imageName = art.imageName.toLowerCase();
    const voxel = resources.voxels.get(`${imageName}.vxl`);
    if (!voxel || !voxel.voxelCount)
      throw new Error(`Race VXL missing or empty: ${imageName}.vxl`);
    this.material = new T.MeshStandardMaterial({
      vertexColors: T.VertexColors,
      roughness: 0.43,
      metalness: 0.36,
    });
    const model = new T.Object3D();
    model.rotation.x = -Math.PI / 2;
    model.rotation.z = Math.PI / 2;
    this.object.add(this.attitude);
    this.attitude.add(model);
    this.attachVxl(
      model,
      voxel,
      resources.voxelAnims.get(`${imageName}.hva`),
      resources,
    );
    model.add(this.turret);
    this.turret.add(this.barrel);
    // TurretOffset is in leptons outside VXL scaling in the battle renderer.
    // Here the pivot lives in voxel space; local +X is the hull's forward axis.
    this.turret.position.x = (art.turretOffset ?? 0) / (256 * RACE_VXL_SCALE);
    for (const suffix of ["tur", "barl"]) {
      const part = resources.voxels.get(`${imageName}${suffix}.vxl`);
      if (suffix === "tur" && (!part || !part.voxelCount))
        throw new Error(`Race rotating turret is missing: ${imageName}tur.vxl`);
      if (part)
        this.attachVxl(
          suffix === "barl" ? this.barrel : this.turret,
          part,
          resources.voxelAnims.get(`${imageName}${suffix}.hva`),
          resources,
        );
    }
    const scale = RACE_VXL_SCALE;
    this.object.scale.set(scale, scale, scale);
    this.object.updateMatrixWorld(true);
    this.groundLift = -new T.Box3().setFromObject(this.object).min.y;
    this.object.userData.vehicleName = vehicleName;
  }
  setPose(
    x: number,
    y: number,
    z: number,
    facing: number,
    cloak: boolean,
    pitch = 0,
    roll = 0,
    drifting = false,
    turretFacing = facing,
    recoil = 0,
    invulnerable = false,
    time = 0,
  ): void {
    this.object.position.set(x, y + this.groundLift, z);
    this.object.rotation.y = (-facing * Math.PI) / 180 - Math.PI / 2;
    // Terrain tilt is applied in vehicle space, underneath its map heading.
    this.attitude.rotation.x = pitch;
    this.attitude.rotation.z = roll;
    this.turret.rotation.z = -(((turretFacing - facing + 540) % 360) - 180) * Math.PI / 180;
    this.barrel.position.x = -recoil * 3;
    this.material.transparent = cloak;
    this.material.opacity = cloak ? 0.4 : 1;
    this.material.color.setHex(invulnerable ? raceIronCurtainTint(time) : 0xffffff);
    this.material.emissive.setHex(drifting ? 0x07141a : 0);
  }
  dispose(): void {
    this.material.dispose();
  }
  shatter(detailed: boolean, seed: number): RaceVxlDebris {
    this.object.updateMatrixWorld(true);
    return new RaceVxlDebris(this.parts, this.resources.palette, detailed, seed);
  }
  private attachVxl(
    parent: RaceObject,
    voxel: VxlFile,
    hva: HvaFile | undefined,
    resources: RaceVxlResources,
  ): void {
    for (const section of voxel.sections) {
      const mesh = new T.Mesh(
        resources.smoothGeometry.get(section, resources.palette),
        this.material,
      );
      const animation = hva?.sections.find((s) => s.name === section.name);
      mesh.applyMatrix(
        animation
          ? section.scaleHvaMatrix(animation.getMatrix(0))
          : section.transfMatrix,
      );
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
      this.parts.push({ mesh, section });
    }
  }
}
