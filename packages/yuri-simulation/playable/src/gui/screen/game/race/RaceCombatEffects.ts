import type { RaceCombat } from "../../../../game/race/RaceCombat";
import type { RaceEffectEvent } from "../../../../game/race/RaceTypes";
import { RaceThree as T, type RaceObject, type RaceGeometry, type RaceMaterial } from "./RaceGraphics";

/** Visual interpolation consumes simulation events; it never applies damage. */
export class RaceCombatEffects {
  readonly object = new T.Object3D();
  private readonly bolts = new Map<number, RaceObject>();
  private readonly flashes = new Map<number, { root: RaceObject; event: RaceEffectEvent }>();
  private readonly geometries: RaceGeometry[] = [];
  private readonly materials: RaceMaterial[] = [];
  private readonly sphere = this.geometry(new T.SphereBufferGeometry(1, 8, 6));
  private readonly rod = this.geometry(new T.CylinderBufferGeometry(0.025, 0.025, 1, 6));
  private readonly missileBody = this.geometry(new T.CylinderBufferGeometry(0.065, 0.065, 0.34, 8));
  private readonly missileNose = this.geometry(new T.CylinderBufferGeometry(0, 0.065, 0.16, 8));
  private readonly fin = this.geometry(new T.BoxBufferGeometry(0.025, 0.23, 0.14));
  private readonly ring = this.geometry(new T.TorusBufferGeometry(1, 0.055, 6, 48));
  private readonly metal = this.solid(0xb8c7cf);
  private readonly smoke = this.material(0x777d82);
  private readonly wreckSmoke = (() => {
    const m = new T.MeshBasicMaterial({ color: 0x303236, transparent: true, opacity: .65, depthWrite: false });
    this.materials.push(m); return m;
  })();
  private readonly fireball = (() => {
    const m = new T.MeshBasicMaterial({ color: 0xf06a16, transparent: true, opacity: .6, depthWrite: false });
    this.materials.push(m); return m;
  })();
  private readonly colors = {
    shell: this.material(0xffb84f), missile: this.material(0xff7a2f),
    tesla: this.material(0x69caff), prism: this.material(0xff768a),
    blast: this.material(0xff8539), toxin: this.material(0x70e648), chaos: this.material(0xc27bff),
  };
  private geometry(g: RaceGeometry): RaceGeometry { this.geometries.push(g); return g; }
  private material(color: number): RaceMaterial {
    const m = new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false });
    this.materials.push(m); return m;
  }
  private solid(color: number): RaceMaterial {
    const m = new T.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.55 });
    this.materials.push(m); return m;
  }
  private segment(parent: RaceObject, a: number[], b: number[], material: RaceMaterial): void {
    const root = new T.Object3D(), beam = new T.Mesh(this.rod, material);
    root.position.set(...a as [number, number, number]);
    root.lookAt(...b as [number, number, number]);
    const length = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    beam.scale.set(1, length, 1); beam.rotation.x = Math.PI / 2; beam.position.z = length / 2;
    root.add(beam); parent.add(root);
  }
  private burst(event: RaceEffectEvent): RaceObject {
    const root = new T.Object3D(), material = this.colors[event.kind];
    if (event.type === "wreck" || event.detail === "leaderStrike" && event.type === "impact") {
      root.userData.explosion = true;
      root.position.set((event.type === "impact" ? event.tx : event.x) / 256, (event.type === "impact" ? event.tz : event.z) / 256, (event.type === "impact" ? event.ty : event.y) / 256);
      for (let i = 0; i < 18; i++) {
        const cloud = new T.Mesh(this.sphere, i === 0 ? this.colors.blast : i < 6 ? this.fireball : this.wreckSmoke);
        const angle = i * 2.4;
        cloud.position.set(Math.cos(angle)*.25, (i%3)*.13, Math.sin(angle)*.25);
        root.add(cloud);
      }
    } else if (event.type === "skill") {
      root.position.set(event.x / 256, event.z / 256 - 0.3, event.y / 256);
      const ring = new T.Mesh(this.ring, material); ring.rotation.x = Math.PI / 2;
      root.add(ring);
      for (let i = 0; i < 12; i++) {
        const cloud = new T.Mesh(this.sphere, material);
        cloud.position.set(Math.cos(i * 2.4), 0.1 + Math.sin(i * 3.7) * 0.08, Math.sin(i * 2.4));
        cloud.scale.set(0.16, 0.12, 0.16); root.add(cloud);
      }
    } else if (event.type === "shot" && (event.kind === "tesla" || event.kind === "prism")) {
      const a = [event.x / 256, event.z / 256, event.y / 256], b = [event.tx / 256, event.tz / 256, event.ty / 256];
      if (event.kind === "prism") {
        this.segment(root, a, b, material);
        this.segment(root, [a[0], a[1] + 0.035, a[2]], [b[0], b[1] + 0.035, b[2]], this.colors.tesla);
      } else for (let branch = 0; branch < 3; branch++) {
        let previous = a;
        for (let part = 1; part <= 10; part++) {
          const t = part / 10, jitter = Math.sin(Math.PI * t) * 0.24;
          const point = a.map((v, axis) => v + (b[axis] - v) * t + Math.sin(event.id * 2.1 + part * 7.3 + axis * 4 + branch * 2) * jitter);
          this.segment(root, previous, point, material); previous = point;
        }
      }
    } else {
      root.position.set((event.type === "impact" ? event.tx : event.x) / 256, (event.type === "impact" ? event.tz : event.z) / 256, (event.type === "impact" ? event.ty : event.y) / 256);
      for (let i = 0; i < 9; i++) {
        const spark = new T.Mesh(this.sphere, material);
        spark.position.set(Math.cos(i * 2.4) * 0.18, Math.sin(i * 1.3) * 0.15, Math.sin(i * 2.4) * 0.18);
        spark.scale.set(i ? 0.06 : 0.18, i ? 0.06 : 0.18, i ? 0.06 : 0.18); root.add(spark);
      }
    }
    this.object.add(root); return root;
  }
  update(combat: RaceCombat, tick: number, time: number): void {
    const active = new Set<number>();
    for (const shot of combat.projectiles) {
      active.add(shot.id);
      let root = this.bolts.get(shot.id);
      if (!root) {
        root = new T.Object3D();
        if (shot.leaderStrike) root.scale.set(2.5, 2.5, 2.5);
        else if (shot.guidedStrike?.item) root.scale.set(1.8, 1.8, 1.8);
        if (shot.kind === "missile") {
          const body = new T.Mesh(this.missileBody, this.metal), nose = new T.Mesh(this.missileNose, this.metal);
          body.rotation.x = nose.rotation.x = Math.PI / 2; nose.position.z = 0.25;
          root.add(body, nose);
          for (let i = 0; i < 2; i++) {
            const fin = new T.Mesh(this.fin, this.metal); fin.rotation.z = i * Math.PI / 2;
            fin.position.z = -0.1; root.add(fin);
          }
        } else {
          const head = new T.Mesh(this.sphere, this.colors.shell);
          head.scale.set(0.07, 0.07, 0.15); root.add(head);
        }
        for (let i = 1; i <= 5; i++) {
          const trail = new T.Mesh(this.sphere, shot.kind === "missile" && i > 2 ? this.smoke : this.colors[shot.kind]);
          const radius = shot.kind === "missile" ? 0.05 + i * 0.025 : 0.07 / i;
          trail.scale.set(radius, radius, 0.15); trail.position.z = -i * 0.2; root.add(trail);
        }
        root.position.set(shot.x / 256, shot.z / 256, shot.y / 256);
        this.bolts.set(shot.id, root); this.object.add(root);
      }
      root.position.x += (shot.x / 256 - root.position.x) * 0.6;
      root.position.y += (shot.z / 256 - root.position.y) * 0.6;
      root.position.z += (shot.y / 256 - root.position.z) * 0.6;
      root.lookAt(root.position.x + shot.vx, root.position.y + shot.vz, root.position.z + shot.vy);
    }
    for (const [id, root] of this.bolts) if (!active.has(id)) { this.object.remove(root); this.bolts.delete(id); }
    for (const event of combat.events) if ((event.type === "shot" || event.type === "impact" || event.type === "wreck" && event.detail === "destroyed" || event.type === "skill" && ["blast", "toxin", "chaos"].includes(event.kind)) && tick - event.tick < 8 && !this.flashes.has(event.id))
      this.flashes.set(event.id, { root: this.burst(event), event });
    for (const [id, { root, event }] of this.flashes) {
      const age = tick - event.tick;
      if (root.userData.explosion) {
        if (age >= 40) { this.object.remove(root); this.flashes.delete(id); continue; }
        root.children.forEach((cloud, i) => {
          cloud.visible = i >= 6 || age < 9;
          const size = i < 6 ? (i === 0 ? .2 + age*.04 : .25 + age*.075) : (.15 + Math.min(age, 25)*.025)*Math.min(1, (40-age)/10);
          cloud.scale.set(size, size, size);
          cloud.position.y = (i%3)*.13 + age*(i < 6 ? .012 : .04);
          cloud.position.x = Math.cos(i*2.4)*(.25+age*.018);
          cloud.position.z = Math.sin(i*2.4)*(.25+age*.018);
        });
        continue;
      }
      if (age >= (event.type === "skill" ? 18 : 8)) { this.object.remove(root); this.flashes.delete(id); continue; }
      const ray = event.type === "shot" && (event.kind === "tesla" || event.kind === "prism");
      root.visible = !ray || event.kind === "prism" || Math.sin(time * 0.08 + id) > -0.65;
      if (!ray) {
        const size = event.type === "skill" ? 1 + age * 0.3 : (event.type === "impact" ? 1.4 : 0.7) * (1 + age * 0.25);
        root.scale.set(size, event.type === "skill" ? Math.sqrt(size) : size, size);
      }
    }
  }
  dispose(): void { for (const g of this.geometries) g.dispose(); for (const m of this.materials) m.dispose(); this.bolts.clear(); this.flashes.clear(); }
}
