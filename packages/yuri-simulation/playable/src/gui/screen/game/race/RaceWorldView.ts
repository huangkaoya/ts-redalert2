import { RaceCombatEffects } from "./RaceCombatEffects";
import { RaceDroneActors } from "./RaceDroneActors";
import { EventDispatcher, type EventLike } from "../../../../util/event";
import {
  raceCore,
  type RaceTrackDefinition,
} from "../../../../game/race/RaceCore";
const { heightAtTrack } = raceCore;
import type { RaceCarState } from "../../../../game/race/RaceTypes";
import type { VxlGeometryPool } from "../../../../engine/renderable/builder/VxlBuilderTypes";
import type { Palette } from "../../../../data/Palette";
import type { RendererViewport } from "../../../../engine/gfx/RendererTypes";
import { RaceVxlActor, type RaceVxlResources } from "./RaceVxlActor";
import { RaceVxlGeometryCache } from "./RaceVxlGeometry";
import type { RaceVxlDebris } from "./RaceVxlDebris";
import {
  RaceThree as T,
  type RaceObject,
  type RaceGeometry,
  type RaceMaterial,
  type RaceMaterialParameters,
  type RaceCamera,
  type RaceScene,
} from "./RaceGraphics";

import { RaceEnvironment } from "./RaceEnvironment";
import { RaceCameraCollision } from "./RaceCameraCollision";
import { RaceProps, repairLift } from "./RaceProps";
import type { RaceTextures } from "./RaceTextures";
import type { GraphicsOptions } from "../../options/GraphicsOptions";
import { raceModelDetail, raceShadowSize } from "./RaceQuality";
import type { RaceResourceScope } from "./RaceResourceScope";

type RaceWorldGame = InstanceType<typeof import("../../../../game/Game").Game>;
export interface RaceWorldTheater {
  isoPalette: Palette;
  unitPalette: Palette;
}
export interface RaceWorldViewOptions {
  viewport: RendererViewport;
  game: RaceWorldGame;
  theater: RaceWorldTheater;
  voxels: RaceVxlResources["voxels"];
  voxelAnims: RaceVxlResources["voxelAnims"];
  geometryPool: VxlGeometryPool;
  localPlayerName: string;
  textures: RaceTextures;
  graphics: Pick<InstanceType<typeof GraphicsOptions>, "models" | "shadows">;
}
export function requireRaceTheaterPalettes(theater: object): RaceWorldTheater {
  const palettes = theater as Partial<RaceWorldTheater>;
  if (!palettes.isoPalette || !palettes.unitPalette)
    throw new Error("Race theater is missing iso/unit palettes");
  return { isoPalette: palettes.isoPalette, unitPalette: palettes.unitPalette };
}

export class RaceWorldView {
  viewport: RendererViewport;
  scene: ThreeObject3DLike;
  camera: RaceCamera;
  private readonly raceScene: RaceScene;
  private readonly track: RaceTrackDefinition;
  private readonly cameraCollision: RaceCameraCollision;
  private readonly cache = new RaceVxlGeometryCache();
  private resourceScope?: RaceResourceScope;
  private disposed = false;
  private readonly actors = new Map<string, RaceVxlActor>();
  private readonly destroyedCars = new Set<string>();
  private readonly debris: RaceVxlDebris[] = [];
  private readonly poses = new Map<
    string,
    { x: number; y: number; z: number; facing: number; turretFacing: number; respawnSerial: number }
  >();
  private readonly statusMeshes = new Map<string, RaceObject>();
  private readonly hazardMeshes: RaceObject[] = [];
  private readonly gates: RaceObject[] = [];
  private readonly gateMaterials: RaceMaterial[] = [];
  private environment?: RaceEnvironment;
  private props?: RaceProps;
  private combatEffects?: RaceCombatEffects;
  private droneActors?: RaceDroneActors;
  private readonly skidMeshes: RaceObject[] = [];
  private skidCursor = 0;
  private readonly disposables: Array<() => void> = [];
  private readonly _onFrame = new EventDispatcher<number, RaceWorldView>();
  private initialized = false;
  private lastTime: number | undefined;
  private lastSkidTick = -1;
  private viewWindow = "";
  private followTarget = { x: 0, y: 0, z: 0, facing: 0 };
  private sun!: InstanceType<typeof T.DirectionalLight>;
  get onFrame(): EventLike<number, RaceWorldView> {
    return this._onFrame.asEvent();
  }
  constructor(private readonly options: RaceWorldViewOptions) {
    this.viewport = { ...options.viewport };
    this.raceScene = new T.Scene();
    this.scene = this.raceScene as unknown as ThreeObject3DLike;
    this.camera = new T.PerspectiveCamera(
      64,
      Math.max(1, this.viewport.width) / Math.max(1, this.viewport.height),
      0.08,
      320,
    );
    const track = options.game.raceTrait?.track;
    if (!track)
      throw new Error(`Race track missing: ${options.game.gameOpts.mapName}`);
    this.track = track;
    this.cameraCollision = new RaceCameraCollision(track);
  }
  /** Called only after the caller has successfully installed the UI/scene owner. */
  adoptResourceScope(scope: RaceResourceScope): void {
    if (this.disposed || this.resourceScope) throw new Error('Race resource scope already disposed or owned');
    this.resourceScope = scope;
  }
  create3DObject(): void {
    if (this.disposed) throw new Error('Race scene was disposed');
    if (this.initialized) return;
    this.initialized = true;
    const snow = this.track.theater === "SNOW",
      sky = 0xadccd6;
    this.raceScene.autoUpdate = true;
    this.raceScene.background = new T.Color(sky);
    this.raceScene.fog = new T.Fog(sky, 75, 240);
    this.raceScene.add(
      new T.HemisphereLight(0xd9f1ff, snow ? 0x6f8397 : 0x5b563d, 0.665),
    );
    this.raceScene.add(new T.AmbientLight(0xd5dbea, 0.14));
    this.sun = new T.DirectionalLight(0xffeed4, 0.805);
    this.sun.castShadow =
      raceShadowSize(this.options.graphics.shadows.value) > 0;
    Object.assign(this.sun.shadow.camera, {
      left: -24,
      right: 24,
      top: 24,
      bottom: -24,
      near: 1,
      far: 100,
    });
    this.updateShadows();
    this.options.graphics.models.onChange.subscribe(this.rebuildEnvironment);
    this.options.graphics.shadows.onChange.subscribe(this.updateShadows);
    this.disposables.push(
      () =>
        this.options.graphics.models.onChange.unsubscribe(
          this.rebuildEnvironment,
        ),
      () =>
        this.options.graphics.shadows.onChange.unsubscribe(this.updateShadows),
    );
    this.raceScene.add(this.sun, this.sun.target);
    this.rebuildEnvironment();
    this.buildCheckpoints();
    this.combatEffects = new RaceCombatEffects();
    this.raceScene.add(this.combatEffects.object);
    this.droneActors = new RaceDroneActors(this.options.textures.drone,
      new Map(this.options.game.playerList.getCombatants().map(player =>
        [player.name, this.options.theater.unitPalette.clone().remap(player.color)])),
      (x, z) => heightAtTrack(this.track, x, z, 1));
    this.raceScene.add(this.droneActors.object);
    this.props = new RaceProps(this.track);
    this.raceScene.add(this.props.object);
    const start = this.track.starts[0],
      height = heightAtTrack(this.track, start.rx + 0.5, start.ry + 0.5, 1);
    this.followTarget = {
      x: start.rx + 0.5,
      y: height,
      z: start.ry + 0.5,
      facing: start.facing,
    };
    const angle = (start.facing * Math.PI) / 180;
    this.camera.position.set(
      start.rx - Math.cos(angle) * 6.2,
      height + 3,
      start.ry - Math.sin(angle) * 6.2,
    );
    this.buildSkids();
  }
  updateViewport(viewport: RendererViewport): void {
    this.viewport = { ...viewport };
    this.viewWindow = "";
    this.camera.aspect =
      Math.max(1, viewport.width) / Math.max(1, viewport.height);
    this.camera.updateProjectionMatrix();
  }
  setVisibleViewport(width: number, height: number, left: number, top: number): void {
    // Render the visible window of the legacy minimum-size canvas. This also
    // handles a canvas clipped only at its bottom, not just symmetric cropping.
    const key = [width, height, left, top, this.viewport.width, this.viewport.height].join(":");
    if (key === this.viewWindow) return;
    this.viewWindow = key;
    this.camera.setViewOffset(Math.max(1, width), Math.max(1, height), -left, -top, this.viewport.width, this.viewport.height);
  }
  /** Project even beyond the render far plane, so navigation never disappears. */
  projectMarker(x: number, y: number, z: number): { x: number; y: number; behind: boolean } {
    this.camera.updateMatrixWorld?.(true);
    const e = this.camera.matrixWorld.elements;
    const behind = (x - this.camera.position.x) * -e[8] + (y - this.camera.position.y) * -e[9] + (z - this.camera.position.z) * -e[10] <= 0;
    const p = new T.Vector3(x, y, z).project(this.camera);
    return { x: p.x, y: p.y, behind };
  }
  update(time: number): void {
    if (this.disposed) return;
    const dt =
      this.lastTime === undefined
        ? 1 / 60
        : Math.min(0.05, Math.max(0.001, (time - this.lastTime) / 1000));
    this.lastTime = time;
    const session = this.options.game.raceTrait?.session;
    if (session) {
      this.syncCars(session.cars, dt);
      for (let i = this.debris.length - 1; i >= 0; i--) if (!this.debris[i].update(dt, (x, z) => heightAtTrack(this.track, x, z, 1))) {
        this.raceScene.remove(this.debris[i].object); this.debris[i].dispose(); this.debris.splice(i, 1);
      }
      this.combatEffects?.update(session.combat, session.tick, time);
      this.droneActors?.update(session.combat, session.tick, dt, raceModelDetail(this.options.graphics.models.value));
      this.props?.update(session.cars, session.items, session.tick, time);
      this.syncHazards(session.hazards);
      const local =
        session.cars.find(
          (c) => c.playerName === this.options.localPlayerName,
        ) ?? session.cars[0];
      if (local) {
        const p = this.poses.get(local.playerName)!;
        this.followTarget = {
          x: p.x / 256,
          y:
            Math.max(p.z / 256, heightAtTrack(this.track, p.x, p.y) - 0.1) +
            repairLift(local) * 0.35,
          z: p.y / 256,
          facing: p.facing,
        };
        this.gateMaterials.forEach((material, i) => {
          const color =
            i < local.nextCheckpoint
              ? 0x4a807e
              : i === local.nextCheckpoint
                ? 0x70f4ff
                : 0xf2b957;
          material.color.setHex(color);
          material.emissive.setHex(
            i === local.nextCheckpoint ? 0x247e92 : 0x182023,
          );
        });
        if (session.tick !== this.lastSkidTick) {
          this.lastSkidTick = session.tick;
          for (const car of session.cars)
            if (car.drifting && !car.airborne && !car.respawnTicks)
              this.addSkid(car);
        }
      }
    }
    this.environment?.update(time, this.followTarget.x, this.followTarget.z);
    this.updateCamera(dt);
    this._onFrame.dispatch(this, time);
  }
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    const failures: unknown[] = [];
    const clean = (release: () => void): void => { try { release(); } catch (error) { failures.push(error); } };
    if (this.droneActors) {
      const drones = this.droneActors; this.droneActors = undefined;
      clean(() => { this.raceScene.remove(drones.object); drones.dispose(); });
    }
    for (const debris of this.debris) clean(() => { this.raceScene.remove(debris.object); debris.dispose(); });
    this.debris.length = 0; this.destroyedCars.clear();
    if (this.combatEffects) {
      const effects = this.combatEffects; this.combatEffects = undefined;
      clean(() => { this.raceScene.remove(effects.object); effects.dispose(); });
    }
    if (this.props) {
      const props = this.props; this.props = undefined;
      clean(() => { this.raceScene.remove(props.object); props.dispose(); });
    }
    if (this.environment) {
      const environment = this.environment; this.environment = undefined;
      clean(() => { this.raceScene.remove(environment.object); environment.dispose(); });
    }
    clean(() => this.sun?.shadow.map?.dispose());
    for (const actor of this.actors.values()) clean(() => actor.dispose());
    this.actors.clear();
    clean(() => this.cache.dispose());
    for (const dispose of this.disposables) clean(dispose);
    this.disposables.length = 0; this.statusMeshes.clear(); this.poses.clear();
    // Raw/decoded spans outlive actors, their geometry, and every fragment.
    const scope = this.resourceScope; this.resourceScope = undefined;
    clean(() => scope?.dispose());
    if (failures.length) throw new AggregateError(failures, 'Race scene cleanup failed');
  }
  private material(
    params: RaceMaterialParameters,
    basic = false,
  ): RaceMaterial {
    const material = basic
      ? new T.MeshBasicMaterial(params)
      : new T.MeshStandardMaterial(params);
    this.disposables.push(() => material.dispose());
    return material;
  }
  private mesh(geometry: RaceGeometry, material: RaceMaterial): RaceObject {
    const mesh = new T.Mesh(geometry, material);
    this.disposables.push(() => geometry.dispose());
    return mesh;
  }
  private updateCamera(dt: number): void {
    const t = this.followTarget,
      a = (t.facing * Math.PI) / 180;
    const k = 1 - Math.exp(-5 * dt),
      distance = 6.8;
    this.camera.position.x +=
      (t.x - Math.cos(a) * distance - this.camera.position.x) * k;
    this.camera.position.z +=
      (t.z - Math.sin(a) * distance - this.camera.position.z) * k;
    const ground = heightAtTrack(
      this.track,
      this.camera.position.x,
      this.camera.position.z,
      1,
    );
    const y = Math.max(t.y + 2.8, ground + 1.3);
    this.camera.position.y +=
      (y - this.camera.position.y) * Math.min(1, k * 1.6);
    const clear = this.cameraCollision.constrain(
      { x: t.x, y: t.y + 0.75, z: t.z },
      this.camera.position,
    );
    this.camera.position.set(clear.x, clear.y, clear.z);
    this.camera.lookAt(
      t.x + Math.cos(a) * 4.8,
      t.y + 0.55,
      t.z + Math.sin(a) * 4.8,
    );
    this.sun.position.set(t.x - 24, t.y + 38, t.z + 18);
    this.sun.target.position.set(t.x, t.y, t.z);
  }
  private syncCars(cars: RaceCarState[], dt: number): void {
    for (const car of cars) {
      let actor = this.actors.get(car.playerName);
      if (!actor) {
        const player = this.options.game.playerList
          .getCombatants()
          .find((p) => p.name === car.playerName);
        const palette = this.options.theater.unitPalette.clone();
        if (player) palette.remap(player.color);
        actor = new RaceVxlActor(car.vehicleName, {
          voxels: this.options.voxels,
          voxelAnims: this.options.voxelAnims,
          art: this.options.game.art,
          palette,
          smoothGeometry: this.cache,
        });
        this.actors.set(car.playerName, actor);
        this.raceScene.add(actor.object);
        const status = this.mesh(
          new T.TorusBufferGeometry(0.65, 0.045, 6, 24),
          this.material({
            color: 0x75cfff,
            emissive: 0x2369b0,
            transparent: true,
            opacity: 0.65,
          }),
        );
        status.rotation.x = Math.PI / 2;
        this.raceScene.add(status);
        this.statusMeshes.set(car.playerName, status);
      }
      let pose = this.poses.get(car.playerName);
      if (!pose || pose.respawnSerial !== car.respawnSerial) {
        pose = {
          x: car.x,
          y: car.y,
          z: car.z,
          facing: car.facing,
          turretFacing: car.turretFacing,
          respawnSerial: car.respawnSerial,
        };
        this.poses.set(car.playerName, pose);
      }
      const k = 1 - Math.exp(-22 * dt);
      pose.x += (car.x - pose.x) * k;
      pose.y += (car.y - pose.y) * k;
      pose.z += (car.z - pose.z) * k;
      pose.facing += (((car.facing - pose.facing + 540) % 360) - 180) * k;
      pose.turretFacing += (((car.turretFacing - pose.turretFacing + 540) % 360) - 180) * k;
      const a = (pose.facing * Math.PI) / 180,
        c = Math.cos(a) * 0.32,
        s = Math.sin(a) * 0.32,
        x = pose.x / 256,
        z = pose.y / 256;
      const h = pose.z / 256 + repairLift(car) * 0.35;
      const pitch = Math.atan2(
        heightAtTrack(this.track, x + c, z + s, 1) -
          heightAtTrack(this.track, x - c, z - s, 1),
        0.64,
      );
      const roll = Math.atan2(
        heightAtTrack(this.track, x - s, z + c, 1) -
          heightAtTrack(this.track, x + s, z - c, 1),
        0.64,
      );
      actor.setPose(
        x,
        h,
        z,
        pose.facing,
        car.cloakTicks > 0,
        car.airborne ? car.pitch : Math.max(-0.55, Math.min(0.55, pitch)) + car.pitch + Math.sin((pose.x + pose.y) / 48) * Math.min(.045, Math.hypot(car.velX, car.velY) / 4000),
        car.airborne || car.respawnTicks
          ? car.roll
          : Math.max(-0.45, Math.min(0.45, roll)) + car.roll,
        car.drifting,
        pose.turretFacing,
        Math.max(0, 1 - (car.weapon.cooldown - car.fireCooldown) / 3),
        car.shieldTicks > 0,
        this.lastTime ?? 0,
      );
      const destroyed = car.wreckReason === "destroyed";
      if (destroyed && !this.destroyedCars.has(car.playerName)) {
        const debris = actor.shatter(raceModelDetail(this.options.graphics.models.value), car.respawnSerial + cars.indexOf(car));
        this.raceScene.add(debris.object); this.debris.push(debris); this.destroyedCars.add(car.playerName);
      }
      if (!destroyed) this.destroyedCars.delete(car.playerName);
      actor.object.visible = !destroyed && !car.retiredReason;
      const status = this.statusMeshes.get(car.playerName)!;
      const splashing = car.wreckReason === "water";
      status.position.set(
        x,
        splashing ? heightAtTrack(this.track, x, z, 1) + 0.09 : h + 0.12,
        z,
      );
      const radius = splashing
        ? 1 +
          Math.min(
            1.5,
            Math.abs(car.z / 256 - heightAtTrack(this.track, x, z, 1)),
          ) *
            2
        : 1;
      status.scale.set(radius, radius, 1);
      status.visible = !destroyed && !car.retiredReason && (
        splashing ||
        car.shieldTicks > 0 ||
        car.nitroTicks > 0 ||
        car.stunTicks > 0);
      status.material!.color.setHex(
        splashing
          ? 0xe3f3f4
          : car.stunTicks > 0
            ? 0xff5544
            : car.shieldTicks > 0
              ? 0x75cfff
              : 0xffb543,
      );
    }
  }
  private syncHazards(hazards: Array<{ x: number; y: number }>): void {
    for (let i = 0; i < hazards.length; i++) {
      if (!this.hazardMeshes[i]) {
        const mesh = this.mesh(
          new T.CylinderBufferGeometry(2, 2, 0.018, 24),
          this.material({
            color: 0x171421,
            roughness: 0.12,
            metalness: 0.6,
            transparent: true,
            opacity: 0.85,
          }),
        );
        this.hazardMeshes.push(mesh);
        this.raceScene.add(mesh);
      }
      const h = hazards[i],
        mesh = this.hazardMeshes[i];
      mesh.visible = true;
      mesh.position.set(
        h.x / 256,
        heightAtTrack(this.track, h.x, h.y) + 0.025,
        h.y / 256,
      );
    }
    for (let i = hazards.length; i < this.hazardMeshes.length; i++)
      this.hazardMeshes[i].visible = false;
  }
  private readonly rebuildEnvironment = (): void => {
    if (this.environment) {
      this.raceScene.remove(this.environment.object);
      this.environment.dispose();
    }
    this.environment = new RaceEnvironment(
      this.track,
      this.options.textures,
      raceModelDetail(this.options.graphics.models.value),
    );
    this.raceScene.add(this.environment.object);
  };
  private readonly updateShadows = (): void => {
    const size = raceShadowSize(this.options.graphics.shadows.value);
    this.sun.castShadow = size > 0;
    this.sun.shadow.map?.dispose();
    this.sun.shadow.map = null;
    this.sun.shadow.mapSize.width = this.sun.shadow.mapSize.height =
      size || 512;
    // Coarse shadow texels cover more sloping ground and need a larger depth bias.
    this.sun.shadow.bias =
      size >= 2048 ? -0.0007 : size >= 1024 ? -0.0014 : -0.0028;
  };
  private buildCheckpoints(): void {
    for (let index = 0; index < this.track.checkpoints.length; index++) {
      const p = this.track.checkpoints[index],
        route = this.track.routes[index],
        before = route[Math.max(0, route.length - 5)];
      const angle = Math.atan2(p.ry - before.ry, p.rx - before.rx);
      const group = new T.Object3D(),
        material = this.material({
          color: 0xf2b957,
          emissive: 0x283e42,
          metalness: 0.3,
          roughness: 0.3,
        });
      group.position.set(
        p.rx + 0.5,
        heightAtTrack(this.track, p.rx + 0.5, p.ry + 0.5, 1),
        p.ry + 0.5,
      );
      group.rotation.y = -angle;
      const arch = this.mesh(
        new T.TorusBufferGeometry(2.5, 0.065, 6, 48),
        material,
      );
      arch.rotation.y = Math.PI / 2;
      arch.position.y = 1.1;
      group.add(arch);
      for (const side of [-1, 1]) {
        const post = this.mesh(
          new T.BoxBufferGeometry(0.16, 2.8, 0.16),
          material,
        );
        post.position.set(0, 1.4, side * 2.4);
        group.add(post);
      }
      const banner = this.mesh(
        new T.BoxBufferGeometry(0.14, 0.26, 4.8),
        material,
      );
      banner.position.y = 2.85;
      group.add(banner);
      // Seven-segment numerals stay crisp without depending on fonts, sprites, or remote assets.
      const digits = [
        [1, 1, 1, 1, 1, 1, 0],
        [0, 1, 1, 0, 0, 0, 0],
        [1, 1, 0, 1, 1, 0, 1],
        [1, 1, 1, 1, 0, 0, 1],
        [0, 1, 1, 0, 0, 1, 1],
        [1, 0, 1, 1, 0, 1, 1],
        [1, 0, 1, 1, 1, 1, 1],
        [1, 1, 1, 0, 0, 0, 0],
        [1, 1, 1, 1, 1, 1, 1],
      ];
      const segments = [
        [0, 0.5, 1],
        [0.25, 0.25, 0],
        [0.25, -0.25, 0],
        [0, -0.5, 1],
        [-0.25, -0.25, 0],
        [-0.25, 0.25, 0],
        [0, 0, 1],
      ];
      segments.forEach(([z, y, horizontal], n) => {
        if (!digits[index + 1][n]) return;
        const bar = this.mesh(
          new T.BoxBufferGeometry(
            0.055,
            horizontal ? 0.065 : 0.4,
            horizontal ? 0.42 : 0.065,
          ),
          material,
        );
        bar.position.set(0, 3.55 + y, z);
        group.add(bar);
      });
      this.gates.push(group);
      this.gateMaterials.push(material);
      this.raceScene.add(group);
    }
  }
  private buildSkids(): void {
    const material = this.material(
      { color: 0x172127, transparent: true, opacity: 0.48, depthWrite: false },
      true,
    );
    const geometry = new T.BoxBufferGeometry(0.36, 0.012, 0.095);
    this.disposables.push(() => geometry.dispose());
    for (let i = 0; i < 128; i++) {
      const mesh = new T.Mesh(geometry, material);
      mesh.visible = false;
      this.skidMeshes.push(mesh);
      this.raceScene.add(mesh);
    }
  }
  private addSkid(car: RaceCarState): void {
    const a = (car.facing * Math.PI) / 180;
    for (const side of [-1, 1]) {
      const mesh = this.skidMeshes[this.skidCursor++ % this.skidMeshes.length];
      const x = car.x / 256 - Math.sin(a) * side * 0.23,
        z = car.y / 256 + Math.cos(a) * side * 0.23;
      mesh.position.set(x, heightAtTrack(this.track, x, z, 1) + 0.02, z);
      mesh.rotation.y = -Math.atan2(car.velY, car.velX);
      mesh.visible = true;
    }
  }
}
