import {
  RaceThree as T,
  type RaceObject,
  type RaceGeometry,
  type RaceMaterial,
} from "./RaceGraphics";
import type {
  RaceCarState,
  RaceItemPickup,
  RaceRepairDepot,
} from "../../../../game/race/RaceTypes";
import type { RaceItemId } from "../../../../game/race/RaceCatalog";
import {
  raceCore,
  type RaceTrackDefinition,
} from "../../../../game/race/RaceCore";
const { heightAtTrack } = raceCore;

/** Reconstructed from ggdeptbb / ggdept_a,b,c and crate.tem, using their real silhouettes. */
export class RaceProps {
  readonly object = new T.Object3D();
  private readonly geometries: RaceGeometry[] = [];
  private readonly materials: RaceMaterial[] = [];
  private readonly depots: Array<{
    source: RaceRepairDepot;
    platform: RaceObject;
    shoulder: RaceObject;
    elbow: RaceObject;
    tool: RaceObject;
    sparks: RaceObject[];
  }> = [];
  private readonly crates = new Map<
    number,
    {
      root: RaceObject;
      pieces: Array<{
        mesh: RaceObject;
        x: number;
        y: number;
        z: number;
        turn: number;
      }>;
      icon: RaceObject;
      iconKind: RaceItemId;
      icons: Map<RaceItemId, RaceObject>;
    }
  >();
  private readonly steel = this.material(0x78848a, 0.48, 0.7);
  private readonly dark = this.material(0x242a2a, 0.6, 0.65);
  private readonly orange = this.material(0xe89621, 0.46, 0.45);
  private readonly warning = this.material(0xeac753, 0.6, 0.2);
  private readonly wood = [0x876039, 0xa1814d, 0x6e5031, 0xb3935e].map(
    (color) => this.material(color, 0.92, 0),
  );
  private readonly glow = this.material(0xc4e9f7, 0.3, 0.2, 0x559de8);
  constructor(private readonly track: RaceTrackDefinition) {
    for (const source of track.repairDepots) this.buildDepot(source);
  }
  private material(
    color: number,
    roughness: number,
    metalness: number,
    emissive = 0,
  ): RaceMaterial {
    const value = new T.MeshStandardMaterial({
      color,
      roughness,
      metalness,
      emissive,
    });
    this.materials.push(value);
    return value;
  }
  private part(
    parent: RaceObject,
    geometry: RaceGeometry,
    material: RaceMaterial,
    x: number,
    y: number,
    z: number,
  ): RaceObject {
    this.geometries.push(geometry);
    const mesh = new T.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  private box(
    parent: RaceObject,
    width: number,
    height: number,
    depth: number,
    material: RaceMaterial,
    x: number,
    y: number,
    z: number,
  ): RaceObject {
    return this.part(
      parent,
      new T.BoxBufferGeometry(width, height, depth),
      material,
      x,
      y,
      z,
    );
  }
  private joint(
    parent: RaceObject,
    x: number,
    y: number,
    z: number,
  ): RaceObject {
    const joint = new T.Object3D();
    joint.position.set(x, y, z);
    parent.add(joint);
    const axle = this.part(
      joint,
      new T.CylinderBufferGeometry(0.17, 0.17, 0.34, 16),
      this.steel,
      0,
      0,
      0,
    );
    axle.rotation.x = Math.PI / 2;
    return joint;
  }
  private buildDepot(source: RaceRepairDepot): void {
    const root = new T.Object3D();
    root.position.set(
      source.x / 256,
      heightAtTrack(this.track, source.x, source.y),
      source.y / 256,
    );
    root.rotation.y = (-source.facing * Math.PI) / 180;
    this.object.add(root);
    this.part(
      root,
      new T.CylinderBufferGeometry(1.5, 1.56, 0.12, 48),
      this.steel,
      0,
      0.04,
      0,
    );
    const platform = new T.Object3D();
    root.add(platform);
    this.part(
      platform,
      new T.CylinderBufferGeometry(1.35, 1.35, 0.07, 48),
      this.dark,
      0,
      0.1,
      0,
    );
    // Open metal grating and alternating edge plates, as in the SHP bib.
    for (let i = -6; i <= 6; i++) {
      const offset = i * 0.18,
        length = 2 * Math.sqrt(1.3 ** 2 - offset ** 2);
      this.box(platform, length, 0.025, 0.025, this.steel, 0, 0.15, offset);
      this.box(platform, 0.025, 0.025, length, this.steel, offset, 0.15, 0);
    }
    for (let i = 0; i < 36; i++) {
      const a = (i * Math.PI) / 18;
      this.box(
        root,
        0.2,
        0.02,
        0.14,
        i % 2 ? this.dark : this.warning,
        Math.cos(a) * 1.44,
        0.115,
        Math.sin(a) * 1.44,
      ).rotation.y = -a;
    }
    // Two drive-through ramps leave the centre and both approaches open.
    for (const x of [-1.62, 1.62]) {
      this.box(root, 0.48, 0.06, 1.18, this.steel, x, 0.025, 0).rotation.z =
        x < 0 ? 0.13 : -0.13;
    }
    this.box(root, 0.55, 0.65, 0.46, this.steel, 0.9, 0.33, 1.28);
    this.box(root, 0.37, 0.2, 0.025, this.dark, 0.9, 0.51, 1.04);
    this.box(root, 0.19, 0.09, 0.03, this.glow, 0.9, 0.53, 1.02);
    this.box(root, 0.62, 0.17, 0.56, this.orange, 0.9, 0.71, 1.28);
    this.part(
      root,
      new T.CylinderBufferGeometry(0.34, 0.43, 0.3, 20),
      this.steel,
      -0.62,
      0.23,
      1.26,
    );
    const boomBase = new T.Object3D();
    boomBase.position.set(-0.62, 0.4, 1.26);
    boomBase.rotation.y = Math.PI / 2;
    root.add(boomBase);
    const shoulder = this.joint(boomBase, 0, 0, 0);
    this.box(shoulder, 1.12, 0.23, 0.3, this.orange, 0.56, 0, 0);
    this.box(shoulder, 0.8, 0.055, 0.055, this.steel, 0.52, -0.17, 0.2);
    const elbow = this.joint(shoulder, 1.12, 0, 0);
    this.box(elbow, 0.94, 0.2, 0.26, this.orange, 0.47, 0, 0);
    this.box(elbow, 0.7, 0.045, 0.045, this.steel, 0.42, 0.15, -0.18);
    const tool = this.joint(elbow, 0.94, 0, 0);
    this.box(tool, 0.15, 0.38, 0.18, this.dark, 0, -0.2, 0);
    for (const z of [-0.2, 0.2])
      this.box(tool, 0.12, 0.22, 0.07, this.steel, 0, -0.43, z);
    const sparks: RaceObject[] = [];
    for (let i = 0; i < 10; i++)
      sparks.push(
        this.part(
          tool,
          new T.SphereBufferGeometry(0.018, 4, 3),
          this.glow,
          0,
          -0.45,
          0,
        ),
      );
    this.depots.push({ source, platform, shoulder, elbow, tool, sparks });
  }
  private icon(parent: RaceObject, kind: RaceItemId): RaceObject {
    const root = new T.Object3D();
    parent.add(root);
    if (kind === "deathDrone") {
      this.part(root, new T.SphereBufferGeometry(.14, 8, 6), this.steel, 0, 0, 0);
      this.box(root, .1, .07, .08, this.orange, 0, .12, 0);
      for (let i = 0; i < 4; i++) {
        const angle = Math.PI / 4 + i * Math.PI / 2;
        const leg = this.box(root, .38, .04, .04, this.steel, Math.cos(angle)*.17, -.04, Math.sin(angle)*.17);
        leg.rotation.y = -angle;
        this.box(root, .035, .2, .035, this.steel, Math.cos(angle)*.34, -.12, Math.sin(angle)*.34);
      }
    } else if (kind === "repair") {
      const red = this.material(0xda3028, 0.45, 0.15, 0x401008);
      this.box(root, 0.5, 0.16, 0.16, red, 0, 0, 0);
      this.box(root, 0.16, 0.5, 0.16, red, 0, 0, 0);
    } else if (kind === "ironCurtain") {
      const plate = this.part(
        root,
        new T.SphereBufferGeometry(0.3, 12, 8),
        this.steel,
        0,
        0,
        0,
      );
      plate.scale.z = 0.3;
      this.box(root, 0.06, 0.44, 0.04, this.glow, 0, 0, 0.11);
    } else if (kind === "empNeedle") {
      for (let i = 0; i < 3; i++)
        this.box(
          root,
          0.11,
          0.28,
          0.1,
          this.glow,
          i % 2 ? -0.08 : 0.04,
          (i - 1) * 0.18,
          0,
        ).rotation.z = -0.5;
    } else {
      const color =
        kind === "nitro"
          ? this.glow
          : kind === "oilSlick"
            ? this.dark
            : this.orange;
      this.part(
        root,
        new T.CylinderBufferGeometry(0.14, 0.14, 0.52, 12),
        color,
        0,
        0,
        0,
      );
      if (kind === "homingRocket" || kind === "guidedRocket") {
        this.part(
          root,
          new T.CylinderBufferGeometry(0, 0.14, 0.24, 12),
          this.steel,
          0,
          0.37,
          0,
        );
        for (let i = 0; i < 4; i++)
          this.box(
            root,
            0.36,
            0.18,
            0.025,
            this.steel,
            0,
            -0.19,
            0,
          ).rotation.y = (i * Math.PI) / 2;
      } else {
        for (const y of [-0.18, 0.18])
          this.part(
            root,
            new T.CylinderBufferGeometry(0.155, 0.155, 0.045, 12),
            this.steel,
            0,
            y,
            0,
          );
        this.box(root, 0.12, 0.06, 0.08, this.warning, 0, 0.3, 0);
      }
    }
    return root;
  }
  private buildCrate(item: RaceItemPickup): void {
    const root = new T.Object3D();
    root.position.set(
      item.x / 256,
      heightAtTrack(this.track, item.x, item.y),
      item.y / 256,
    );
    this.object.add(root);
    const pieces: Array<{
      mesh: RaceObject;
      x: number;
      y: number;
      z: number;
      turn: number;
    }> = [];
    const add = (
      w: number,
      h: number,
      d: number,
      x: number,
      y: number,
      z: number,
      n: number,
    ) => {
      const mesh = this.box(root, w, h, d, this.wood[n % 4], x, y, z);
      pieces.push({ mesh, x, y, z, turn: n * 1.73 });
    };
    for (let side = 0; side < 4; side++)
      for (let plank = 0; plank < 4; plank++) {
        const p = plank * 0.155 - 0.2325,
          sign = side % 2 ? 1 : -1;
        add(
          side < 2 ? 0.15 : 0.035,
          0.62,
          side < 2 ? 0.035 : 0.15,
          side < 2 ? p : sign * 0.31,
          0.33,
          side < 2 ? sign * 0.31 : p,
          side * 4 + plank,
        );
      }
    for (let plank = 0; plank < 4; plank++)
      add(0.15, 0.035, 0.62, plank * 0.155 - 0.2325, 0.65, 0, plank);
    for (const y of [0.11, 0.54])
      for (let side = 0; side < 4; side++) {
        const sign = side % 2 ? 1 : -1;
        add(
          side < 2 ? 0.69 : 0.055,
          0.075,
          side < 2 ? 0.055 : 0.69,
          side < 2 ? 0 : sign * 0.34,
          y,
          side < 2 ? sign * 0.34 : 0,
          side + 1,
        );
      }
    const icon = this.icon(root, item.kind);
    icon.visible = false;
    this.crates.set(item.id, { root, pieces, icon, iconKind: item.kind, icons: new Map([[item.kind, icon]]) });
  }
  update(
    cars: RaceCarState[],
    items: RaceItemPickup[],
    tick: number,
    time: number,
  ): void {
    for (const depot of this.depots) {
      const car = cars.find((car) => car.repairDepotId === depot.source.id);
      const lift = car ? repairLift(car) : 0;
      depot.platform.position.y = lift * 0.35;
      const working = car?.repairPhase === "repairing";
      const cycle = working ? Math.sin((tick + (time % 67) / 67) * 0.35) : 0;
      depot.shoulder.rotation.z = 0.2 + lift * 1.0 + cycle * 0.08;
      depot.elbow.rotation.z = -2.65 + lift * 1.3 - cycle * 0.18;
      depot.tool.rotation.z =
        -depot.shoulder.rotation.z - depot.elbow.rotation.z - 0.1;
      depot.sparks.forEach((spark, i) => {
        spark.visible = working;
        const f = (tick * 0.19 + i * 0.13) % 1;
        spark.position.set(
          Math.sin(i * 2.4) * f * 0.4,
          -0.45 - f * 0.55,
          Math.cos(i * 2.4) * f * 0.4,
        );
        spark.scale.set(1 - f, 1 - f, 1 - f);
      });
    }
    for (const item of items) {
      if (!this.crates.has(item.id)) this.buildCrate(item);
      const crate = this.crates.get(item.id)!;
      crate.root.position.set(item.x / 256, heightAtTrack(this.track, item.x, item.y), item.y / 256);
      if (crate.iconKind !== item.kind) {
        crate.icon.visible = false;
        let icon = crate.icons.get(item.kind);
        if (!icon) { icon = this.icon(crate.root, item.kind); crate.icons.set(item.kind, icon); }
        crate.icon = icon;
        crate.iconKind = item.kind;
      }
      const age =
        item.collectedTick < 0 ? 99 : (tick - item.collectedTick) / 15;
      const bursting = item.cooldown > 0 && age < 1.5;
      crate.root.visible = item.cooldown <= 0 || bursting;
      crate.icon.visible = bursting;
      crate.icon.position.y = 0.7 + Math.min(age, 1.2) * 0.8;
      crate.icon.rotation.y = time * 0.002;
      const iconScale = Math.min(1, age * 5) * Math.min(1, (1.5 - age) * 4);
      crate.icon.scale.set(iconScale, iconScale, iconScale);
      crate.pieces.forEach((piece) => {
        const flight = bursting ? age : 0;
        piece.mesh.position.set(
          piece.x + Math.sin(piece.turn) * flight,
          Math.max(0.025, piece.y + 1.6 * flight - 2.5 * flight ** 2),
          piece.z + Math.cos(piece.turn) * flight,
        );
        piece.mesh.rotation.set(
          flight * Math.sin(piece.turn) * 4,
          flight,
          flight * Math.cos(piece.turn) * 4,
        );
        const scale = bursting ? Math.min(1, (1.5 - age) * 3) : 1;
        piece.mesh.scale.set(scale, scale, scale);
      });
    }
  }
  dispose(): void {
    for (const geometry of this.geometries) geometry.dispose();
    for (const material of this.materials) material.dispose();
  }
}

export function repairLift(car: RaceCarState): number {
  return car.repairPhase === "repairing"
    ? 1
    : car.repairPhase === "lifting"
      ? Math.min(1, car.repairTicks / 15)
      : car.repairPhase === "lowering"
        ? Math.max(0, 1 - car.repairTicks / 15)
        : 0;
}
