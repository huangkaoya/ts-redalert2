import type { RaceCombat } from "../../../../game/race/RaceCombat";
import type { Palette } from "../../../../data/Palette";
import type { Section } from "../../../../data/vxl/Section";
import type { Matrix4 } from "three";
import type { RaceDroneModel } from "./RaceDroneModel";
import { RaceThree as T, type RaceObject, type RaceMaterial } from "./RaceGraphics";
import { RaceVxlGeometryCache } from "./RaceVxlGeometry";
import { RaceVxlDebris } from "./RaceVxlDebris";
import { RACE_VXL_SCALE } from "./RaceVxlActor";

type DronePart = { mesh: RaceObject; section: Section; frames: Matrix4[] };
type DroneActor = { root: RaceObject; parts: DronePart[]; frame: number; x: number; y: number; walkUntil: number };

/** Actual VXL volumes with HVA leg joints, shared smooth normals and PBR lighting. */
export class RaceDroneActors {
  readonly object = new T.Object3D();
  private readonly actors = new Map<number, DroneActor>();
  private readonly cache = new RaceVxlGeometryCache();
  private readonly materials = new Map<string, RaceMaterial>();
  private readonly debris: RaceVxlDebris[] = [];
  private readonly animations = new Map<Section, Matrix4[]>();
  constructor(private readonly model: RaceDroneModel, private readonly palettes: ReadonlyMap<string, Palette>,
    private readonly ground: (x: number, z: number) => number) {
    for (const section of model.voxel.sections) {
      const animation = model.animation.sections.find(part => part.name === section.name)!;
      this.animations.set(section, animation.matrices.map(matrix => section.scaleHvaMatrix(matrix)));
    }
  }
  update(combat: Pick<RaceCombat, "drones" | "events">, tick: number, dt: number, detailed: boolean): void {
    for (let i = this.debris.length - 1; i >= 0; i--) if (!this.debris[i].update(dt, this.ground)) {
      this.object.remove(this.debris[i].object); this.debris[i].dispose(); this.debris.splice(i, 1);
    }
    const visible = new Set<number>();
    for (const drone of combat.drones) {
      if (drone.health <= 0 || drone.phase !== "hunting") continue;
      visible.add(drone.id);
      let actor = this.actors.get(drone.id);
      if (!actor) {
        const palette = this.palettes.get(drone.owner);
        if (!palette) throw new Error(`Race drone owner palette is missing: ${drone.owner}`);
        let material = this.materials.get(drone.owner);
        if (!material) {
          material = new T.MeshStandardMaterial({ vertexColors: T.VertexColors, roughness: .43, metalness: .36 });
          this.materials.set(drone.owner, material);
        }
        const root = new T.Object3D(), model = new T.Object3D();
        model.rotation.x = -Math.PI / 2; model.rotation.z = Math.PI / 2; root.add(model);
        root.scale.set(RACE_VXL_SCALE, RACE_VXL_SCALE, RACE_VXL_SCALE);
        const parts = this.model.voxel.sections.map(section => {
          const mesh = new T.Mesh(this.cache.get(section, palette), material!);
          mesh.castShadow = mesh.receiveShadow = true; model.add(mesh);
          return { mesh, section, frames: this.animations.get(section)! };
        });
        actor = { root, parts, frame: -1, x: drone.x, y: drone.y, walkUntil: tick + 1 };
        root.userData.owner = drone.owner; root.userData.voxelCount = this.model.voxel.voxelCount;
        root.position.set(drone.x / 256, drone.z / 256 + .01, drone.y / 256);
        this.actors.set(drone.id, actor); this.object.add(root);
      }
      if (actor.x !== drone.x || actor.y !== drone.y) actor.walkUntil = tick + 1;
      actor.x = drone.x; actor.y = drone.y;
      const blend = 1 - Math.exp(-dt * 25);
      actor.root.position.x += (drone.x / 256 - actor.root.position.x) * blend;
      actor.root.position.y += (drone.z / 256 + .01 - actor.root.position.y) * blend;
      actor.root.position.z += (drone.y / 256 - actor.root.position.z) * blend;
      actor.root.rotation.y = -drone.facing * Math.PI / 180 - Math.PI / 2;
      const frame = tick <= actor.walkUntil ? tick + drone.id * 3 : 0;
      if (actor.frame !== frame) {
        for (const part of actor.parts) {
          part.mesh.position.set(0, 0, 0); part.mesh.rotation.set(0, 0, 0); part.mesh.scale.set(1, 1, 1);
          part.mesh.applyMatrix(part.frames[frame % part.frames.length]);
        }
        actor.frame = frame;
      }
    }
    for (const [id, actor] of this.actors) if (!visible.has(id)) {
      const destroyed = combat.events.find(event => event.droneId === id && event.detail === "droneDestroyed");
      if (destroyed) {
        actor.root.position.set(destroyed.tx / 256, destroyed.tz / 256 - 40 / 256, destroyed.ty / 256);
        actor.root.updateMatrixWorld(true);
        const debris = new RaceVxlDebris(actor.parts, this.palettes.get(String(actor.root.userData.owner))!, detailed, id);
        this.debris.push(debris); this.object.add(debris.object);
      }
      this.object.remove(actor.root); this.actors.delete(id);
    }
  }
  dispose(): void {
    for (const actor of this.actors.values()) this.object.remove(actor.root);
    for (const debris of this.debris) { this.object.remove(debris.object); debris.dispose(); }
    this.actors.clear(); this.debris.length = 0;
    for (const material of this.materials.values()) material.dispose();
    this.materials.clear(); this.cache.dispose();
  }
}
