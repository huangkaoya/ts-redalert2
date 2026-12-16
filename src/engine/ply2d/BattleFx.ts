import { Coords } from '../../game/Coords';
import { ZoneType } from '../../game/gameobject/unit/ZoneType';
import { SpeedType } from '../../game/type/SpeedType';
import type * as THREE from 'three';
import type { Tile } from '../../game/map/Tile';
import { plyEnabled } from './config';
import { ApocMissiles } from './ApocMissile';
import { DiskEffects, registerDiskAnchor } from './DiskLaser';
import { FlakEffects } from './Flak';
import { FxBatch, Mask } from './FxBatch';
import { getPlyWaterDepth } from './WaterDepth';
import { LandType } from '../../game/type/LandType';
import { updateTerrainInteractions, type TerrainContact } from './TerrainInteractions';

const px = Coords.ISO_WORLD_SCALE * Coords.COS_ISO_CAMERA_BETA;
const TAU = Math.PI * 2;
type Point = { x: number; y: number; z: number };
export type Explored = (x: number, y: number, z: number) => boolean;
export type BattleFlash = Point & { radius: number; intensity: number; violet?: boolean };
type Hull = {
  getLocalBoundingBox(): THREE.Box3 | undefined;
  advanceRoller?: (distance: number) => void;
};
type RotorUnit = {
  id: string | number;
  name: string;
  rules: { missileSpawn?: boolean; organic?: boolean; speedType?: SpeedType; consideredAircraft?: boolean };
  art: { rotors?: readonly unknown[] };
  tile: Pick<Tile, 'z' | 'landType' | 'onBridgeLandType'>;
  zone: ZoneType;
  yaw?: number;
  direction?: number;
  isMoving: boolean;
  isDestroyed: boolean;
  cloakableTrait?: { isCloaked(): boolean };
  warpedOutTrait?: { isActive(): boolean };
};
type Vehicle = RotorUnit & {
  direction: number;
  onBridge: boolean;
  submergibleTrait?: { isSubmerged(): boolean };
  disguiseTrait?: { isDisguised(): boolean };
};
// A single offset lowers every articulated part by the same amount.
export type WadingPose = { sink: number; waterY: number; wet: number };
type Rotor = { unit: RotorUnit; nextPulse: number; nextParticle: number };
type Ripple = Point & { age: number; life: number; radius: number; strength: number };
type Motion = {
  advanceRoller?: Hull['advanceRoller'];
  wade: WadingPose;
  draft: number;
  unit: Vehicle;
  width: number;
  length: number;
  frame: number;
  last: Point;
  anchor: Point;
  phase: number;
  water: boolean;
};
type Trail = Point & { age: number; vx: number; vy: number; vz: number; width: number; water: boolean; seed: number };
type Burst = BattleFlash & { age: number; life: number; water: boolean; shot: boolean };
type Particle = Point & {
  age: number; life: number; color: number; size: number; kind: 'spark' | 'ember' | 'spray' | 'dust' | 'smoke' | 'leaf';
  vx: number; vy: number; vz: number;
};

const effects = new WeakMap<object, BattleFx>();
const vehicles = new WeakMap<object, Motion>();

// SHAD and SCHP are jumpjet vehicles. Aircraft mods can also
// provide a rotor definition. Avoid applying downwash to jets and missiles.
const rotors = new WeakMap<object, Rotor>();
export function registerRotorFx(root: THREE.Object3D, unit: RotorUnit): boolean {
  if (!plyEnabled || !root?.userData || !unit?.rules || unit.rules.missileSpawn) return false;
  if (!unit.art?.rotors?.length && !/^(SHAD|SCHP|SIEGE|HIND|HVHELO)$/i.test(unit.name)) return false;
  root.userData.plyRotor = unit.name;
  rotors.set(root, { unit, nextPulse: 0, nextParticle: 0 });
  return true;
}

export function registerVehicleFx(root: THREE.Object3D, unit: Vehicle, hull?: Hull): void {
  if (!plyEnabled || !root?.userData || !unit?.rules) return;
  registerDiskAnchor(root, unit);
  if (!hull || unit.rules.organic) return;
  if (root.userData.plyDisk) {
    // VXL local Z is the actual vertical axis, including a displaced pivot.
    const base = hull.getLocalBoundingBox()?.min.z;
    if (Number.isFinite(base)) root.userData.plyDiskBase = base;
    return;
  }
  if (registerRotorFx(root, unit) || unit.rules.consideredAircraft) return;
  // Missing or empty VXL sections can leave a renderable without local bounds.
  const box = hull.getLocalBoundingBox?.();
  if (!box?.min || !box.max || !Number.isFinite(box.max.x - box.min.x + box.max.y - box.min.y)) return;
  const tracked = unit.rules.speedType === SpeedType.Track;
  if (tracked) {
    root.userData.plyTracked = true;
    root.userData.plyTreadPhase = 0;
  }
  // Hull bounds are returned in world units. The VXL
  // builder swaps X and Y for the footprint and keeps Z as the vertical axis.
  const height = box.max.z - box.min.z;
  const draft = Math.max(3 * px, Math.min(7 * px, height * .46));
  const wade = { sink: 0, waterY: 0, wet: 0 };
  root.userData.plyWade = wade;
  const point = { x: 0, y: 0, z: 0 };
  vehicles.set(root, {
    wade, draft, advanceRoller: hull.advanceRoller,
    unit, frame: -1, last: { ...point }, anchor: { ...point }, phase: 0, water: false,
    width: Math.max(6 * px, Math.min(25 * px, (box.max.x - box.min.x) * .5)),
    length: Math.max(8 * px, Math.min(44 * px, (box.max.y - box.min.y) * .5)),
  });
}

export function updateBattleFx(scene: THREE.Scene, camera: THREE.Camera, time: number, explored?: Explored): void {
  if (!plyEnabled) return;
  let fx = effects.get(scene);
  if (!fx) {
    fx = new BattleFx(scene);
    effects.set(scene, fx);
  }
  fx.update(camera, time, explored);
}

export function disposeBattleFx(scene: object): void {
  effects.get(scene)?.dispose();
  effects.delete(scene);
}

// Match the live animation names, including the eight directional machine-gun flashes.
const firing = /^(?:[A-Z]*MUZZLE|GUNFIRE|MGUN(?:-[NSEW]+)?|UCFLASH)$/i;
const explosion = /^(?:S_(?:BANG|BRNL|CLSN|TUMU)|TWLT|EXPLO|XGRY|APOCEXP|CRIVEXP|DEMTEXP|MININUKE|NUKEANIM|BRRLEXP|VTEXPLOD|GTPOWEXP|PIFF)/i;
const splash = /^(?:H2O_EXP|SPLASH)/i;

class BattleFx {
  private readonly paint: FxBatch;
  private readonly light: FxBatch;
  private readonly disks: DiskEffects;
  private readonly flak: FlakEffects;
  private readonly missiles = new ApocMissiles();
  private readonly seen = new WeakSet<object>();
  private readonly trails: Trail[] = [];
  private readonly particles: Particle[] = [];
  private readonly bursts: Burst[] = [];
  private readonly flashes: BattleFlash[] = [];
  private readonly contacts: TerrainContact[] = [];
  private readonly ripples: Ripple[] = [];
  private dt = 0;
  private frame = 0;
  private time?: number;
  private seed = 1234567;
  private explored?: Explored;

  constructor(private scene: THREE.Scene) {
    this.paint = new FxBatch(scene, 1800, false);
    this.light = new FxBatch(scene, 640, true);
    this.disks = new DiskEffects(scene);
    this.flak = new FlakEffects(scene);
    scene.userData.plyFlashes = this.flashes;
    scene.userData.plyContacts = this.contacts;
  }

  // Private visual RNG. Never advance the simulation's random stream.
  private random(): number {
    this.seed = (Math.imul(1664525, this.seed) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }

  update(camera: THREE.Camera, time: number, explored?: Explored): void {
    this.explored = explored;
    const delta = Math.max(0, time - (this.time ?? time));
    this.time = time;
    this.frame++;
    this.flashes.length = 0;
    this.paint.begin(camera);
    this.light.begin(camera);
    for (const t of this.trails) t.age += delta;
    for (const p of this.particles) p.age += delta;
    for (const b of this.bursts) b.age += delta;
    // Submit even an empty frame to retire stale bends.
    this.dt = delta;
    this.contacts.length = 0;
    for (const r of this.ripples) r.age += delta;
    this.scene.traverseVisible(this.visit);
    this.disks.draw(camera, this.light, this.flashes, this.explored);
    this.flak.draw(camera, this.light, this.flashes);
    this.missiles.draw(camera, time, this.paint, this.light, this.flashes, explored);
    updateTerrainInteractions(camera, time, this.contacts);
    this.drawRipples();
    this.drawTracks();
    this.drawFlashes();
    this.drawParticles();
    this.paint.end();
    this.light.end();
  }

  private readonly visit = (node: THREE.Object3D): void => {
    if (node.name === 'ply_disk_laser' || node.userData.plyDisk || node.userData.id != null)
      this.disks.visit(node, this.time!);
    if (node.name === 'ply_flak') this.flak.visit(node);
    if (node.userData?.plyApocMissile && this.inSight(node)) this.missiles.visit(node);
    const rotor = rotors.get(node);
    if (rotor && node.matrixWorld?.elements) this.rotor(node, rotor);
    const motion = vehicles.get(node);
    if (motion && node.matrixWorld?.elements) this.vehicle(node, motion);
    // Emit once, after the delayed SHP sprite actually becomes visible.
    if (typeof node.name !== 'string' || !node.name.startsWith('anim_') || this.seen.has(node) ||
      !node.children?.some(wrapper => wrapper.visible && wrapper.children?.some(sprite => sprite.visible))) return;
    this.seen.add(node);
    const name = node.name.slice(5);
    const water = splash.test(name);
    const shot = firing.test(name);
    if (!water && !shot && !explosion.test(name)) return;
    const m = node.matrixWorld?.elements;
    if (!m || !this.inSight(node)) return;
    const size = Number(name.match(/\d+$/)?.[0]);
    const radius = shot ? (/MGUN|UCFLASH/i.test(name) ? 21 : 40) :
      water ? 35 : /PIFF|SML/i.test(name) ? 24 : /NUKE|DEMT/i.test(name) ? 120 :
        Math.max(27, Math.min(95, size * 1.12 || 59));
    this.burst(m[12], m[13], m[14], radius * px, water, shot);
  };

  // A fog overlay hides the unit itself, but a new trail, light or wake could
  // extend beyond it. Test ground interactions at the ground beneath the unit.
  private inSight(root: THREE.Object3D, ground?: number): boolean {
    if (!this.explored) return true;
    const m = root.matrixWorld.elements;
    const origin = this.scene.position;
    return this.explored(m[12] - origin.x, ground ?? (m[13] - origin.y), m[14] - origin.z);
  }

  private vehicle(root: THREE.Object3D, motion: Motion): void {
    const { unit, last, anchor, width, length } = motion;
    // A ford is only a shallow, non-bridge tile occupied by
    // tracked armor. Native ships retain the naval clipping path.
    if (unit.isDestroyed || unit.zone === ZoneType.Air || unit.cloakableTrait?.isCloaked() ||
      unit.warpedOutTrait?.isActive() || unit.submergibleTrait?.isSubmerged() || unit.disguiseTrait?.isDisguised() ||
      !unit.tile || !this.inSight(root, Coords.tileHeightToWorld(unit.tile.z))) {
      motion.wade.sink = motion.wade.wet = 0;
      return;
    }
    const m = root.matrixWorld.elements;
    const x = m[12], y = m[13] + 2, z = m[14];
    const tracked = unit.rules.speedType === SpeedType.Track;
    const depth = unit.onBridge ? 0 : getPlyWaterDepth(unit.tile);
    const ford = tracked && depth === 1;
    // A scripted unit on deep water must not stamp dry tracks.
    const water = ford || depth === 2 || (!unit.onBridge && unit.zone === ZoneType.Water);
    const yaw = unit.direction * Math.PI / 180;
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    const dx = x - last.x, dz = z - last.z;
    const continuous = motion.frame === this.frame - 1 && this.dt < 400 &&
      dx * dx + dz * dz < Coords.LEPTONS_PER_TILE ** 2 && Math.abs(y - last.y) < 96;
    const crossing = continuous && !unit.onBridge && depth !== 2 && tracked && water !== motion.water;
    const { wade } = motion;
    if (!continuous || unit.onBridge || depth === 2) wade.wet = ford ? 1 : 0;
    else wade.wet = Math.min(1, Math.max(0, wade.wet + (ford ? 1 : -1) * this.dt / 185));
    wade.waterY = m[13];
    wade.sink = motion.draft * wade.wet * wade.wet * (3 - 2 * wade.wet);
    if (crossing) this.crossing(x, y, z, width, length, fx, fz, water);
    if (!unit.onBridge) this.contact(Number(unit.id), 'vehicle', x, m[13], z, fx, fz, width, length, 1, unit.isMoving, water);
    const w = width * 1.55, l = length * 1.46;
    this.paint.quad(Mask.Soft, 0x090c1e, water ? .36 : .69, x, y, z,
      -fz * w, 0, fx * w, fx * l, 0, fz * l);
    if (water && unit.isMoving) {
      // Raise the bow crest beyond the hull silhouette.
      const front = length * 1.08;
      const span = width * 1.38;
      const depth = Math.max(5 * px, width * .65);
      this.paint.quad(Mask.Bow, 0xe2ffff, .98, x + fx * front, y + 7, z + fz * front,
        -fz * span, 0, fx * span, fx * depth, 0, fz * depth);
    }
    const changedSurface = water !== motion.water;
    motion.frame = this.frame;
    motion.water = water;
    last.x = x; last.y = y; last.z = z;
    // The drum rolls across bridge decks and fords too.
    // A turn in place, a paused frame or a camera jump contributes no travel.
    if (continuous && unit.isMoving && motion.advanceRoller) {
      motion.advanceRoller((dx * fx + dz * fz) / px);
    }
    // Separate wake and tread segments at both banks.
    if (!continuous || !unit.isMoving || changedSurface || unit.onBridge) {
      anchor.x = x; anchor.y = y; anchor.z = z;
      return;
    }
    if (root.userData.plyTracked && !water) {
      motion.phase += (dx * fx + dz * fz) / px;
      root.userData.plyTreadPhase = motion.phase;
    }
    const vx = x - anchor.x, vy = y - anchor.y, vz = z - anchor.z;
    if (vx * vx + vz * vz < (4 * px) ** 2) return;
    if (water || root.userData.plyTracked) {
      if (this.trails.length >= 640) this.trails.shift();
      this.trails.push({
        x: anchor.x + vx * .5, y: anchor.y + vy * .5, z: anchor.z + vz * .5,
        age: 0, vx: vx * .51, vy: vy * .51, vz: vz * .51, width, water, seed: this.random(),
      });
    }
    anchor.x = x; anchor.y = y; anchor.z = z;
    if (!water && unit.rules.speedType !== SpeedType.Track && unit.rules.speedType !== SpeedType.Wheel) return;
    // Spray peels off both bow shoulders.
    if (water) {
      this.spray(x, y, z, fx, fz, width, length * (.95 + .21 * this.random()), false);
      return;
    }
    const side = this.random() > .5 ? 1 : -1;
    const back = .86 * length;
    const offset = side * width * .72;
    this.particle({
      kind: 'dust', x: x - fx * back - fz * offset, y, z: z - fz * back + fx * offset,
      vx: -fz * offset * 1.4, vy: 12 * px, vz: fx * offset * 1.4,
      color: 0xe5cb83, size: 5.6 * px,
      age: 0, life: 490,
    });
  }

  // The terrain shader uses scene-local positions, while the
  // particle batches and the VXL depth test use translated world positions.
  private contact(id: number, kind: TerrainContact['kind'], x: number, y: number, z: number,
    forwardX: number, forwardZ: number, halfWidth: number, halfLength: number,
    strength: number, moving: boolean, water: boolean): void {
    const origin = this.scene.position;
    this.contacts.push({ id, kind, x: x - origin.x, y: y - origin.y, z: z - origin.z,
      forwardX, forwardZ, halfWidth, halfLength, strength, moving, water });
  }

  private spray(x: number, y: number, z: number, fx: number, fz: number, width: number,
    forward: number, high: boolean): void {
    for (const sign of [-1, 1]) {
      const side = sign * width * (.78 + this.random() * .32);
      const out = sign * px * (12 + this.random() * 14);
      const speed = (high ? 68 : 42) * px;
      this.particle({
        kind: 'spray', x: x + fx * forward - fz * side, y, z: z + fz * forward + fx * side,
        vx: -fz * out - fx * 9 * px, vy: speed * (.8 + .5 * this.random()), vz: fx * out - fz * 9 * px,
        color: this.random() > .5 ? 0xd8ffff : 0x82deef, size: (.47 + this.random() * .53) * px,
        age: 0, life: high ? 298 : 180,
      });
    }
  }

  private crossing(x: number, y: number, z: number, width: number, length: number,
    fx: number, fz: number, entering: boolean): void {
    // At banks, the terrain clips the expanding water
    // disturbance to the shore. Only airborne spray may cross onto land.
    const edge = length * (entering ? .95 : -.95);
    for (let i = 0; i < 6; i++)
      this.spray(x, y, z, fx, fz, width, edge + length * (this.random() - .5), true);
  }

  private ripple(x: number, y: number, z: number, radius: number, strength: number): void {
    if (this.ripples.length >= 64) this.ripples.shift();
    this.ripples.push({ x, y, z, age: 0, life: 900, radius, strength });
  }

  private drawRipples(): void {
    let n = 0;
    for (const wave of this.ripples) {
      const u = wave.age / wave.life;
      if (u >= 1) continue;
      this.ripples[n++] = wave;
      const radius = wave.radius * (.24 + .83 * Math.sqrt(u));
      this.paint.quad(Mask.Ring, 0xb6f8ff, wave.strength * (1 - u), wave.x, wave.y + 3, wave.z,
        radius, 0, 0, 0, 0, radius);
    }
    this.ripples.length = n;
  }

  private rotor(root: THREE.Object3D, state: Rotor): void {
    const { unit } = state;
    if (unit.zone !== ZoneType.Air || unit.isDestroyed || unit.cloakableTrait?.isCloaked() ||
      unit.warpedOutTrait?.isActive()) return;
    const tile = unit.tile;
    if (tile?.z === undefined || !this.inSight(root, Coords.tileHeightToWorld(tile.z))) return;
    const m = root.matrixWorld.elements;
    const x = m[12], z = m[14], y = Coords.tileHeightToWorld(tile.z) + this.scene.position.y;
    const height = m[13] - y;
    // Normal Jumpjet cruise height is 500 world units. Fade smoothly above it.
    const strength = Math.max(0, 1 - (Math.max(height, 0) / 970) ** 2);
    if (strength < .04 || tile.onBridgeLandType != null) return;
    const depth = getPlyWaterDepth(tile);
    const water = depth > 0 || tile.landType === LandType.Water;
    const radius = px * (39 + Math.max(height, 0) / 26);
    const angle = (unit.yaw ?? unit.direction ?? 0) * Math.PI / 180;
    this.contact(Number(unit.id), 'rotor', x, y, z, -Math.sin(angle), -Math.cos(angle), radius, radius, strength, unit.isMoving, water);
    const time = this.time!;
    // Shallow ripples are clipped by the terrain material.
    // Only add complete rings far from shore.
    if (depth === 2 && time >= state.nextPulse) {
      this.ripple(x, y, z, radius, strength * .87);
      state.nextPulse = time + 274;
    }
    if (time < state.nextParticle) return;
    // Stagger each short burst around the rotor disk.
    state.nextParticle = time + 50 / strength;
    for (let i = 0; i < 4; i++) {
      const theta = time * .009 + TAU * (i + this.random()) / 4;
      const dx = Math.cos(theta), dz = Math.sin(theta);
      const offset = radius * (.23 + this.random() * .19);
      const speed = radius * strength * (1.13 + this.random() * .59);
      const leaf = !water && i % 2 !== 0;
      this.particle({
        x: x + dx * offset, y: y + 5, z: z + dz * offset, age: 0,
        kind: water ? 'spray' : leaf ? 'leaf' : 'dust',
        color: water ? 0xb6f8ff : leaf ? (i === 1 ? 0x536326 : 0xe4c35b) : 0xe8cb82,
        vx: speed * (dx - dz * .36), vz: speed * (dz + dx * .36), vy: (water ? 30 : leaf ? 53 : 19) * px,
        life: water ? 230 : leaf ? 590 : 445, size: px * (water ? .61 : leaf ? 1.18 : 6.5) * strength,
      });
    }
  }

  private drawTracks(): void {
    let n = 0;
    for (const t of this.trails) {
      const u = t.age / (t.water ? 1100 : 6500);
      if (u >= 1) continue;
      this.trails[n++] = t;
      const inv = 1 / Math.hypot(t.vx, t.vz);
      const sx = -t.vz * inv, sz = t.vx * inv;
      if (t.water) {
        // Short, offset foam patches fan out independently.
        // Cap their length so a turn never draws a long straight connector.
        for (let sign = -1; sign <= 1; sign += 2) {
          const seed = sign < 0 ? t.seed : (t.seed * 13.7) % 1;
          const spread = t.width * (1 + .72 * u + (seed - .5) * .27);
          const size = px * (1.24 + seed + .6 * u);
          const reach = Math.min(1.2, 3.7 * px * inv);
          const foam = (.31 + .34 * seed) * (1 - u) ** 1.35;
          this.paint.quad(Mask.Foam, 0xc3ffff, foam, t.x + sx * spread * sign, t.y, t.z + sz * spread * sign,
            size * sx, 0, size * sz, t.vx * reach, 0, t.vz * reach);
        }
      } else {
        // Only a faint broken impression remains on dry soil.
        this.paint.quad(Mask.Tread, 0x594332, .36 * (1 - u), t.x, t.y, t.z,
          t.width * sx, 0, t.width * sz, t.vx, t.vy, t.vz);
      }
    }
    this.trails.length = n;
  }

  private particle(p: Particle): void {
    if (this.particles.length >= 640) this.particles.shift();
    this.particles.push(p);
  }

  private burst(x: number, y: number, z: number, radius: number, water: boolean, shot: boolean): void {
    if (this.bursts.length >= 32) this.bursts.shift();
    this.bursts.push({ x, y, z, radius, water, shot, age: 0, life: water ? 840 : shot ? 190 : 510, intensity: 1 });
    const count = water ? 29 : shot ? 5 : Math.round(radius / (1.45 * px));
    for (let i = 0; i < count; i++) {
      const angle = TAU * this.random();
      const smoke = !water && !shot && i % 10 === 0;
      const dark = !shot && !water && i % 3 === 0;
      const speed = radius * (smoke ? .45 : water ? .35 + this.random() * 1.14 : 1.1 + this.random() * 1.45);
      this.particle({
        x, y, z, age: 0, vx: speed * Math.cos(angle), vz: speed * Math.sin(angle),
        vy: px * (smoke ? 25 : shot ? 22 : (water ? 66 : 42) + 62 * this.random()),
        life: smoke ? 1060 : shot ? 215 : 360 + 260 * this.random(),
        kind: smoke ? 'smoke' : water ? 'spray' : dark ? 'ember' : 'spark',
        color: smoke ? 0x39343a : water ? (i % 3 ? 0xdafbff : 0x7bd3eb) :
          dark ? 0x2b2020 : i % 3 ? 0xffc446 : 0xff6725,
        size: px * (smoke ? 7 : (water ? .75 : .42) + this.random() * .84),
      });
    }
  }

  private drawFlashes(): void {
    let n = 0;
    for (const b of this.bursts) {
      const u = b.age / b.life;
      if (u >= 1) continue;
      this.bursts[n++] = b;
      const r = b.radius * (.45 + .75 * Math.sqrt(u));
      if (b.water) {
        this.paint.quad(Mask.Ring, 0x9cefff, .73 * (1 - u), b.x, b.y + 4, b.z, r, 0, 0, 0, 0, r);
        continue;
      }
      b.intensity = (1 - u) ** 2 * (b.shot ? .76 : 1);
      this.flashes.push(b);
      this.light.billboard(Mask.Glow, 0xff9136, b.intensity * .88, b.x, b.y, b.z, r * 2, r * 1.55);
      this.light.billboard(Mask.Soft, 0xffdb75, .8 * b.intensity, b.x, b.y + r * .07, b.z, r * .66, r * .51);
      if (!b.shot) this.light.quad(Mask.Ring, 0xffcb66, .51 * b.intensity, b.x, b.y + 2, b.z, r, 0, 0, 0, 0, r);
    }
    this.bursts.length = n;
  }

  private drawParticles(): void {
    let n = 0;
    for (const p of this.particles) {
      const u = p.age / p.life;
      if (u >= 1) continue;
      const t = p.age / 1000;
      const x = p.x + t * p.vx, z = p.z + t * p.vz;
      const drifting = p.kind === 'dust' || p.kind === 'smoke';
      const gravity = drifting ? 0 : (p.kind === 'leaf' ? 73 : 157) * px;
      const y = p.y + t * (p.vy - gravity * t);
      if (y < p.y) continue;
      this.particles[n++] = p;
      // A tumbling leaf alternates its broad face and edge.
      if (p.kind === 'leaf') {
        const w = p.size * (.23 + .64 * Math.abs(Math.sin(t * 25)));
        // Rotor swirl turns leaves as they blow outward.
        const sweep = t * t * .65;
        this.paint.billboard(Mask.Chip, p.color, 1 - u * u, x - p.vz * sweep, y, z + p.vx * sweep,
          w, p.size * 1.55, t * 11 + p.vx);
      } else if (drifting) {
        const s = p.size * (.65 + 1.15 * u);
        this.paint.billboard(Mask.Haze, p.color, (p.kind === 'smoke' ? .54 : .34) * (1 - u), x, y, z, s, s * .84);
      } else {
        const tilt = Math.atan2((p.vz - p.vx) * Math.SQRT1_2, Math.abs(p.vy - 2 * gravity * t) + 10 * px);
        const h = p.kind === 'spray' ? p.size * (3 - u) : p.size;
        // Anim sprites are anchored one tile toward the camera. Keep splash
        // streaks visible in front of the opaque SHP plume, but leave the
        // small bow spray depth-tested against its vessel.
        const bias = p.kind === 'spray' && p.life > 300 ? Coords.LEPTONS_PER_TILE * Math.SQRT2 : 0;
        this.paint.billboard(Mask.Chip, p.color, 1 - u ** 3, x, y, z, p.size * (1 - .45 * u), h, tilt, bias);
      }
    }
    this.particles.length = n;
  }

  dispose(): void {
    this.paint.dispose();
    this.light.dispose();
    this.disks.dispose();
    this.flak.dispose();
    this.missiles.dispose();
    delete this.scene.userData.plyFlashes;
    delete this.scene.userData.plyContacts;
  }
}
