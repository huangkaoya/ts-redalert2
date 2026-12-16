// An optional visual for mods with DISK units. The simulation still handles damage.
import * as THREE from 'three';
import { Coords } from '../../game/Coords';
import type { Renderable, RenderableContainer } from '../gfx/RenderableContainer';
import type { BattleFlash, Explored } from './BattleFx';
import { FxBatch, Mask } from './FxBatch';
import { plyEnabled } from './config';

type Anchor = {
  name: string;
  isDestroyed: boolean;
  cloakableTrait?: { isCloaked(): boolean };
  warpedOutTrait?: { isActive(): boolean };
  submergibleTrait?: { isSubmerged(): boolean };
};

export function isPlyDiskLaser(emitter: { name: string } | undefined, weapon: { isLaser: boolean; name: string }): boolean {
  return plyEnabled && emitter?.name === 'DISK' && (weapon.isLaser || /^DiskLaserE?$/i.test(weapon.name));
}

const px = Coords.ISO_WORLD_SCALE * Coords.COS_ISO_CAMERA_BETA;
// The disk's centerline intersects the underside just
// below its pivot. Only the depth buffer determines where a ray emerges.
const defaultBase = -.3 * px;
const apertureOffset = .3 * px;
const tau = Math.PI * 2;
const maxShots = 32;
const strokesPerShot = 4 + 5 * 7; // impact star and five electrical filaments
const saturate = (v: number) => Math.min(1, Math.max(0, v));
type Point = { x: number; y: number; z: number };

const shots = new WeakMap<object, PlyDiskLaser>();
const anchors = new WeakMap<object, Anchor>();
export function registerDiskAnchor(node: THREE.Object3D, unit: Anchor): void {
  anchors.set(node, unit);
  if (unit.name === 'DISK') node.userData.plyDisk = true;
}

export class PlyDiskLaser implements Renderable {
  private root?: THREE.Object3D;
  private container?: RenderableContainer;
  private start?: number;
  private aligned = false;
  age = 0;
  readonly duration: number;
  readonly tail: number;
  readonly color: number;
  readonly from: Point;
  readonly hit: Point;
  constructor(
    muzzle: Point, impact: Point,
    readonly emitter: object, readonly victim: object | undefined,
    inner: readonly number[], duration: number,
  ) {
    this.from = { x: muzzle.x, y: muzzle.y, z: muzzle.z };
    // A shot may arrive before a streaming client mounts the model. Capture
    // the firing position once. Do not follow a hidden object in later frames.
    const disk = emitter as { name?: string; position?: { worldPosition?: Point } };
    const pivot = disk.name === 'DISK' && disk.position?.worldPosition;
    if (pivot) this.from = { x: pivot.x, y: pivot.y + defaultBase - apertureOffset, z: pivot.z };
    this.hit = { x: impact.x, y: impact.y, z: impact.z };
    this.duration = Number.isFinite(duration) && duration > 0 ? duration : 200;
    this.tail = Math.min(305, this.duration * .96);
    // Lift the stock purple towards luminous fuchsia, respecting mod colours.
    if (inner.length < 3) inner = [255, 0, 204];
    const gain = 255 / Math.max(1, inner[0], inner[1], inner[2]);
    this.color = (Math.round(inner[0]*gain)<<16 | Math.round(inner[1]*gain)<<8 | Math.round(inner[2]*gain)) || 0xff00cc;
  }
  // The initial snapshots come from the game. Follow-up samples come from
  // world matrices and already include the scene's small depth bias.
  align(bias: Point): void {
    if (this.aligned) return;
    this.aligned = true;
    for (const p of [this.from, this.hit]) {
      p.x += bias.x; p.y += bias.y; p.z += bias.z;
    }
  }
  setContainer(container: RenderableContainer): void { this.container = container; }
  get3DObject(): THREE.Object3D | undefined { return this.root; }
  create3DObject(): void {
    if (this.root) return;
    this.root = new THREE.Object3D();
    this.root.name = 'ply_disk_laser';
    shots.set(this.root, this);
  }
  update(time: number): void {
    this.start ??= time;
    this.age = Math.max(0, time - this.start);
    if (this.age >= this.duration + this.tail) {
      this.container?.remove(this);
      this.dispose();
    }
  }
  dispose(): void {
    if (this.root) shots.delete(this.root);
    this.root = undefined;
    this.container = undefined;
  }
}

// Collect endpoints only on the normal visible traversal. A hidden or
// destroyed unit leaves the spark at its last observed position. Never read
// its new location through a gameplay reference after it leaves the scene.
export class DiskEffects {
  private readonly visible = new Map<object, THREE.Object3D>();
  private readonly active: PlyDiskLaser[] = [];
  private strokes?: FxBatch;
  private shafts?: FxBatch;
  private halos?: FxBatch;
  constructor(private readonly scene: THREE.Object3D) {}

  visit(node: THREE.Object3D, time: number): void {
    const unit = anchors.get(node);
    if (unit && !unit.isDestroyed && !unit.cloakableTrait?.isCloaked() && !unit.warpedOutTrait?.isActive()
      && !unit.submergibleTrait?.isSubmerged()) {
      this.visible.set(unit, node);
      if (node.userData.plyDisk) node.userData.plyDiskTime = time;
    }
    const shot = shots.get(node);
    if (shot && this.active.length < maxShots) this.active.push(shot);
  }

  draw(camera: THREE.Camera, light: FxBatch, flashes: BattleFlash[], explored?: Explored): void {
    // Both the core and its halo test against the same
    // VXL depth image. Surface arcs and the hit star stay on the target.
    if (this.active.length && !this.strokes) {
      this.strokes = new FxBatch(this.scene, maxShots * strokesPerShot, false, 'overlay');
      this.shafts = new FxBatch(this.scene, maxShots, false, 'beam');
      this.halos = new FxBatch(this.scene, maxShots, true, 'beam');
    }
    this.strokes?.begin(camera);
    this.shafts?.begin(camera);
    this.halos?.begin(camera);
    for (const shot of this.active) {
      const source = this.visible.get(shot.emitter);
      const target = shot.victim && this.visible.get(shot.victim);
      shot.align(this.scene.position);
      if (explored && (!this.inSight(source, shot.from, explored) || !this.inSight(target, shot.hit, explored))) continue;
      if (source?.userData.plyDisk) {
        const base = Number(source.userData.plyDiskBase ?? defaultBase);
        this.follow(shot.from, source, base - apertureOffset);
      }
      if (target) this.follow(shot.hit, target, 9 * px);
      this.paint(shot, this.strokes!, light, flashes, camera.matrixWorld.elements);
    }
    this.strokes?.end();
    this.shafts?.end();
    this.halos?.end();
    this.visible.clear();
    this.active.length = 0;
  }

  private inSight(node: THREE.Object3D | undefined, last: Point, explored: Explored): boolean {
    const m = node?.matrixWorld.elements;
    const bias = this.scene.position;
    return explored((m?.[12] ?? last.x) - bias.x, (m?.[13] ?? last.y) - bias.y, (m?.[14] ?? last.z) - bias.z);
  }

  private follow(p: Point, root: THREE.Object3D, height: number): void {
    const m = root.matrixWorld.elements;
    const wading = root.userData.plyWade as { sink: number } | undefined;
    p.x = m[12]; p.y = m[13] + height - (wading?.sink ?? 0); p.z = m[14];
  }

  private paint(shot: PlyDiskLaser, ink: FxBatch, light: FxBatch, flashes: BattleFlash[], view: ArrayLike<number>): void {
    const { age, duration, tail, from, hit, color } = shot;
    const beam = saturate((duration - age) / (duration * .29));
    const after = saturate((age - duration) / tail);
    const power = (1 - after * after) * (.92 + .08 * Math.sin(age * .08));
    const charge = 1 - Math.min(1, age / duration);
    const { x, y, z } = hit;
    if (beam > 0) {
      this.shafts!.stroke(Mask.Beam, color, beam, from, hit, (1.94 + .23 * charge) * px);
      this.halos!.stroke(Mask.BeamGlow, color, .34 * beam, from, hit, 7.5 * px);
      flashes.push({ ...from, radius: px*43, violet: true, intensity: .23 * beam });
    }
    flashes.push({ ...hit, radius: px*42, violet: true, intensity: power * .51 });
    const halo = (35 + 8 * after) * px;
    light.billboard(Mask.Glow, beam > .12 ? 0xce00a9 : 0x701aff, .84 * power, x, y, z, halo, halo * .91);
    light.billboard(Mask.Soft, 0xff52ea, power, x, y, z, px * 7, px * 6);
    light.billboard(Mask.Soft, 0xffedff, power, x, y, z, px * 3.7, px * 3.7);
    const star = power * (.36 + .64 * beam);
    for (let k = 0; k < 4; k++) {
      const r = (k === 0 ? 20 : k === 1 ? 12 : 7) * px * (1 + .22 * charge);
      const a = k * Math.PI / 2 + (k >= 2 ? Math.PI / 4 : 0);
      light.billboard(Mask.Soft, 0xffc4ff, star, x, y, z, r * 1.2, px * 1.3, a);
      ink.billboard(Mask.Chip, 0xffe5fa, star, x, y, z, r * .81, px * .49, a);
    }

    // Short, forked surface arcs take over as the beam collapses. A stepped
    // phase keeps the branches still between flashes and never consumes RNG.
    const volts = saturate((age/duration - .66) * 3.8) * (1 - after * after);
    if (volts <= 0) return;
    const phase = Math.floor(age / 42) + x * .03 + z * .02;
    const prev = { ...hit }, next = { ...hit };
    // Three spokes bridge the turret to the hull. Two disjoint arcs crawl
    // around the tracks and continue to glow for the last fraction of a shot.
    for (let k = 0; k < 5; k++) {
      const rim = k >= 3;
      const start = phase * 1.77 + k * tau / (rim ? 2 : 3);
      for (let j = 0; j <= 7; j++) {
        const t = j / 7;
        const a = start + t * (rim ? 2.18 : .57) + .15 * Math.sin(phase * 2 + 14 * k + 10 * j);
        const wobble = 2.3 * Math.sin(phase * 7 + j * 3 + k);
        const d = px * (rim ? 19 + wobble : t * (18 + wobble));
        const dx = d * Math.cos(a), dy = d * .54 * Math.sin(a) - (rim ? 3 : t * 3) * px;
        next.x = x + view[0] * dx + view[4] * dy;
        next.y = y + view[1] * dx + view[5] * dy;
        next.z = z + view[2] * dx + view[6] * dy;
        if (j) ink.stroke(Mask.Chip, j % 2 ? 0xffceff : 0xb995ff, volts, prev, next, px * .45);
        if (j === 7) light.billboard(Mask.Glow, 0xa541ff, volts * .77,
          next.x, next.y, next.z, px * 6, px * 5);
        Object.assign(prev, next);
      }
    }
  }

  dispose(): void {
    this.strokes?.dispose();
    this.shafts?.dispose();
    this.halos?.dispose();
    this.visible.clear();
    this.active.length = 0;
  }
}
