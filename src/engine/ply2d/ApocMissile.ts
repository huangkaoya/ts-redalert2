// Apocalypse AA rockets follow the real MammothTusk projectile.
// Keep homing, burst delay, impact position and warhead logic in the simulation.
import { Coords } from '../../game/Coords';
import type { ProjectileState } from '../../game/gameobject/Projectile';
import type * as THREE from 'three';
import type { BattleFlash, Explored } from './BattleFx';
import { FxBatch, Mask } from './FxBatch';
import { plyEnabled } from './config';

const pixel = Coords.ISO_WORLD_SCALE * Coords.COS_ISO_CAMERA_BETA;
// Compile-time check against the simulation enum without pulling the entire
// simulation into standalone renderers and sprite tests.
const detonated: ProjectileState.Detonation = 2;
type Point = { x: number; y: number; z: number };
// Only read projectile state. Flight paths and hit tests belong to the simulation.
type Rocket = {
  rules: { name: string; inviso?: boolean };
  fromObject?: { name: string; art?: { secondaryFireFlh?: { lateral?: number; forward?: number; vertical?: number } } };
  fromWeapon: { rules: { name: string }; lateralMuzzleMult?: number };
  position: { worldPosition: Point };
  isDestroyed: boolean;
  state: ProjectileState;
  direction: number;
  velocity: Point;
  initialSelfPosition?: Point;
  lastTargetLockPosition?: Point;
  homingTravelTicks?: number;
};
type Launcher = { socket: Point; sideX: number; sideZ: number; spread?: Point };
type Flight = {
  rocket: Rocket; offset: Point; previous: Point; remaining: number; time: number;
};
type Puff = Point & { birth: number; size: number; phase: number };
type Burst = Point & { birth: number; phase: number; hit: boolean };

const rockets = new WeakMap<object, { rocket: Rocket; launcher?: Launcher }>();
export function isApocMissile(projectile: Rocket): boolean {
  return plyEnabled && projectile?.fromObject?.name === 'APOC' &&
    projectile.fromWeapon?.rules?.name?.toLowerCase() === 'mammothtusk' &&
    projectile.rules?.name?.toLowerCase() === 'aaheatseeker' && !projectile.rules.inviso;
}

export function registerApocMissile(node: THREE.Object3D, projectile: Rocket): boolean {
  if (!node?.userData || !isApocMissile(projectile)) return false;
  // Stock MTNK has no SecondaryFireFLH. Freeze the
  // launcher at birth, before Weapon.fire flips the shared weapon's side
  // and the turret turns. Preserve explicit offsets from custom art.
  const flh = projectile.fromObject?.art?.secondaryFireFlh;
  let launcher: Launcher | undefined;
  if (!flh?.lateral && !flh?.forward && !flh?.vertical) {
    const yaw = (projectile.direction || 0) * Math.PI / 180;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const side = projectile.fromWeapon.lateralMuzzleMult === -1 ? -1 : 1;
    const sideX = side * c, sideZ = -side * s;
    launcher = { sideX, sideZ, socket: {
      x: 72 * s + 24 * sideX, y: 146, z: 72 * c + 24 * sideZ,
    } };
  }
  rockets.set(node, { rocket: projectile, launcher });
  node.userData.plyApocMissile = true;
  return true;
}

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const translated = (a: Point, b: Point): Point => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });

// Keep the twin exhausts distinguishable even when the
// launchers project onto one line. The separation peaks halfway through
// the actual homing path and vanishes at the simulation's lock point.
function launchOffset(launcher: Launcher, rocket: Rocket, position: Point, view: ArrayLike<number>): Point {
  const origin = rocket.initialSelfPosition, lock = rocket.lastTargetLockPosition;
  if (!origin) return position;
  const { socket, sideX, sideZ } = launcher;
  if (!lock) return translated(position, socket);
  if (!launcher.spread) {
    const x = lock.x - origin.x, y = lock.y - origin.y, z = lock.z - origin.z;
    const u = x * view[0] + y * view[1] + z * view[2];
    const v = x * view[4] + y * view[5] + z * view[6];
    const length = Math.max(1, Math.hypot(u, v));
    const nx = (v * view[0] - u * view[4]) / length;
    const ny = (v * view[1] - u * view[5]) / length;
    const nz = (v * view[2] - u * view[6]) / length;
    const sign = Math.sign(sideX * nx + sideZ * nz) || Math.sign(sideX || sideZ);
    launcher.spread = { x: nx * sign, y: ny * sign, z: nz * sign };
  }
  const left = distance(position, lock);
  const weight = left / Math.max(1, left + distance(position, origin));
  const arc = 4 * weight * (1 - weight) * 34;
  return {
    x: position.x + socket.x * weight + launcher.spread.x * arc,
    y: position.y + socket.y * weight + launcher.spread.y * arc,
    z: position.z + socket.z * weight + launcher.spread.z * arc,
  };
}

export class ApocMissiles {
  private readonly visible = new Set<THREE.Object3D>();
  private readonly flights = new Map<THREE.Object3D, Flight>();
  private readonly fired = new WeakSet<object>();
  private readonly puffs: Puff[] = [];
  private readonly bursts: Burst[] = [];
  private seed = 6827;

  private random(): number {
    this.seed = (Math.imul(1664525, this.seed) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }

  visit(node: THREE.Object3D): void {
    if (rockets.has(node)) this.visible.add(node);
  }

  draw(camera: THREE.Camera, time: number, ink: FxBatch, light: FxBatch, flashes: BattleFlash[], explored?: Explored): void {
    if (!this.visible.size && !this.flights.size && !this.puffs.length && !this.bursts.length) return;
    // The sim destroys the projectile before marking it as detonated. Only
    // the very next render frame may consume that final, nearby position.
    for (const [node, f] of this.flights) {
      if (this.visible.has(node) && !f.rocket.isDestroyed && f.rocket.state !== detonated) continue;
      this.flights.delete(node);
      const delta = time - f.time;
      if (f.rocket.state !== detonated || delta < 0 || delta > 160 || !node.visible) continue;
      const point = f.rocket.position.worldPosition;
      if (explored && !explored(point.x, point.y, point.z)) continue;
      const hit = translated(point, f.offset);
      if (distance(f.previous, hit) <= Coords.LEPTONS_PER_TILE) this.burst(hit, time, true);
    }

    const view = camera.matrixWorld.elements;
    this.smoke(time, ink);
    for (const node of this.visible) {
      const { rocket, launcher } = rockets.get(node)!;
      if (rocket.isDestroyed || rocket.state === detonated) continue;
      const m = node.matrixWorld.elements;
      const offset = { x: m[12] - node.position.x, y: m[13] - node.position.y, z: m[14] - node.position.z };
      const p = translated(launcher ? launchOffset(launcher, rocket, node.position, view) : node.position, offset);
      const f = this.flights.get(node);
      if (!f) {
        this.flights.set(node, { rocket, offset, previous: p, remaining: 7 * pixel, time });
        if (!this.fired.has(rocket) && (rocket.homingTravelTicks ?? 0) < 6) {
          let muzzle = rocket.initialSelfPosition && translated(rocket.initialSelfPosition, offset);
          if (muzzle && launcher) muzzle = translated(muzzle, launcher.socket);
          const start = rocket.initialSelfPosition;
          if ((!start || !explored || explored(start.x, start.y, start.z)) &&
              (!muzzle || distance(muzzle, p) < 150)) this.burst(muzzle ?? p, time, false);
        }
        this.fired.add(rocket);
      } else {
        const span = distance(f.previous, p);
        const dt = time - f.time;
        if (dt > 0 && dt < 200 && span < Coords.LEPTONS_PER_TILE * 2) {
          // Emit by distance, interpolating only between visible rendered
          // positions. This also preserves the turn when the target moves.
          while (f.remaining < span) {
            const t = f.remaining / span;
            if (this.puffs.length >= 180) this.puffs.shift();
            this.puffs.push({
              x: f.previous.x + (p.x - f.previous.x) * t,
              y: f.previous.y + (p.y - f.previous.y) * t,
              z: f.previous.z + (p.z - f.previous.z) * t,
              birth: time - (1 - t) * dt,
              size: (1.8 + this.random() * 1.35) * pixel, phase: this.random() * 6.28,
            });
            f.remaining += (5.8 + this.random() * 5.7) * pixel;
          }
          f.remaining -= span;
        } else if (dt !== 0) f.remaining = 7 * pixel;
        f.previous = p;
        f.time = time;
      }
      // Project the true 3D velocity into the same two axes as billboards.
      const { x, y, z } = rocket.velocity;
      const right = x * view[0] + y * view[1] + z * view[2];
      const up = x * view[4] + y * view[5] + z * view[6];
      if (Math.hypot(right, up) < .01) {
        light.billboard(Mask.Glow, 0xffb431, .75, p.x, p.y, p.z, pixel * 9, pixel * 9);
        continue;
      }
      const angle = Math.atan2(up, right);
      const ax = Math.cos(angle) * pixel, ay = Math.sin(angle) * pixel;
      const dx = view[0] * ax + view[4] * ay;
      const dy = view[1] * ax + view[5] * ay;
      const dz = view[2] * ax + view[6] * ay;
      const flicker = Math.sin(time * .063 + p.x * .02);
      const flame = 7.5 + flicker * 1.3;
      const tail = -3.4 - flame * .5;
      const piece = (color: number, center: number, w: number, h: number) =>
        ink.billboard(Mask.Chip, color, 1, p.x + center * dx, p.y + center * dy,
          p.z + center * dz, w * pixel, h * pixel, angle, pixel);
      // Hot core, orange sheath, dark nozzle, stepped ivory nose.
      piece(0xff741a, tail, flame * .5, 1.25);
      piece(0xffdb63, tail + .14, flame * .5 - .18, .93);
      piece(0xfffbd4, tail + .5, flame * .5 - .6, .65);
      piece(0x0e1021, -.37, 3.23, 1.7);
      piece(0x16162a, 2.85, .93, 1.22);
      piece(0xd0b771, .13, 2.59, 1.05);
      piece(0xfffbdc, .35, 2.85, .75);
      piece(0x766053, -2.64, .32, .98);
      const tx = p.x + tail * dx, ty = p.y + tail * dy, tz = p.z + tail * dz;
      light.billboard(Mask.Glow, 0xff9c18, .74 + .11 * flicker, tx, ty, tz, pixel * 12, pixel * 12, angle);
      light.billboard(Mask.Soft, 0xffc741, .54, tx, ty, tz, pixel * 6.4, pixel * 1.9, angle);
      if (flashes.length < 32) flashes.push({ x: tx, y: ty, z: tz, radius: 27 * pixel, intensity: .39 });
    }
    this.visible.clear();
    this.sparks(time, ink, light, flashes);
  }

  private smoke(time: number, ink: FxBatch): void {
    let n = 0;
    for (const p of this.puffs) {
      const u = (time - p.birth) / 465;
      if (u >= 1 || u < 0) continue;
      this.puffs[n++] = p;
      // Let the nozzle clear before showing a puff. The detached cloud
      // drifts upwards and thins out, independent of camera zoom and panning.
      const alpha = Math.min(1, 13 * u) * (1 - u) ** 1.42;
      const w = p.size * (1 + .94 * u);
      const x = p.x + pixel * (3 * u + Math.sin(p.phase) * 1.1);
      const y = p.y + pixel * (7 * u + Math.cos(p.phase) * .88);
      ink.billboard(Mask.Haze, 0x626975, alpha * .68, x, y, p.z, w, w * .92, p.phase);
      ink.billboard(Mask.Haze, 0xd0d5d5, alpha * .78, x - w * .18, y + w * .28, p.z,
        w * .85, w * .84, p.phase + u);
    }
    this.puffs.length = n;
  }

  private burst(p: Point, time: number, hit: boolean): void {
    if (this.bursts.length >= 16) this.bursts.shift();
    this.bursts.push({ ...p, birth: time, phase: this.random() * 6.28, hit });
  }

  private sparks(time: number, ink: FxBatch, light: FxBatch, flashes: BattleFlash[]): void {
    let n = 0;
    for (const b of this.bursts) {
      const age = time - b.birth;
      const u = age / (b.hit ? 480 : 155);
      if (u < 0 || u >= 1) continue;
      this.bursts[n++] = b;
      const power = Math.max(0, 1 - age / (b.hit ? 210 : 155)) ** 2;
      const size = (b.hit ? 29 : 25) * pixel;
      if (power > .01) {
        light.billboard(Mask.Glow, 0xff8826, power, b.x, b.y, b.z, size, size);
        light.billboard(Mask.Soft, 0xffdf90, power, b.x, b.y, b.z, size * .51, size * .42);
        if (flashes.length < 32) flashes.push({ x: b.x, y: b.y, z: b.z, radius: size * 1.65, intensity: power });
      }
      if (!b.hit) continue;
      const t = age / 1000;
      for (let k = 0; k < 14; k++) {
        const a = b.phase + k * 2.4;
        const r = pixel * (1 + t * (17 + (k * 31) % 48));
        const x = b.x + r * Math.cos(a), z = b.z + r * Math.sin(a);
        const y = b.y + pixel * t * (18 + (k * 13) % 49 - 141 * t);
        const dark = k % 3 === 0;
        const w = pixel * (dark ? .94 : .54);
        ink.billboard(Mask.Chip, dark ? 0x342b31 : 0xffb231, 1 - u * u, x, y, z,
          w, w * 1.64, a + t * 11, 5 * pixel);
        if (!dark) light.billboard(Mask.Glow, 0xff9125, .9 * (1 - u), x, y, z, w * 5, w * 5);
      }
    }
    this.bursts.length = n;
  }

  dispose(): void {
    this.flights.clear();
    this.visible.clear();
    this.puffs.length = this.bursts.length = 0;
  }
}
