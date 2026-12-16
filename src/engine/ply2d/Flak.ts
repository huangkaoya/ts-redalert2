// Anti-air flak. Inviso shells detonate in their launch tick.
// Snapshot the actual muzzle and the scattered detonation separately. Neither
// endpoint follows the victim and neither changes damage, targeting or timing.
import { Coords } from '../../game/Coords';
import * as THREE from 'three';
import type { Renderable, RenderableContainer } from '../gfx/RenderableContainer';
import type { BattleFlash } from './BattleFx';
import { Mask, type FxBatch } from './FxBatch';
import { plyEnabled } from './config';

type Point = { x: number; y: number; z: number };
type Manager = { addEffect(effect: FlakShot): void };
type Shell = {
  rules: { name: string };
  fromObject: { name: string };
  fromWeapon: { rules: { name: string }; warhead: object };
  position: { worldPosition: Point };
};
type Detonation = { target: object; position: Point; explodeAnim?: string };
const px = Coords.ISO_WORLD_SCALE * Coords.COS_ISO_CAMERA_BETA;
const burstLife = 790;
const maxShots = 32;
const tau = Math.PI * 2;
const clamp = (value: number) => Math.max(0, Math.min(value, 1));
const snapshot = (p: Point) => ({ x: p.x, y: p.y, z: p.z });
const finite = (p?: Point): p is Point => !!p && Number.isFinite(p.x + p.y + p.z);
const active = new WeakMap<object, FlakShot>();

// FlakProj is also fired by infantry and naval craft. HTK's ground gun uses
// an entirely different projectile and must keep its normal animation.
export function isPlyFlak(object: unknown): object is Shell {
  if (!plyEnabled) return false;
  const shell = object as Partial<Shell> | undefined;
  if (shell?.rules?.name !== 'FlakProj' || !shell.fromWeapon?.warhead) return false;
  const unit = shell.fromObject?.name;
  const gun = shell.fromWeapon?.rules?.name ?? '';
  return (unit === 'NAFLAK' && /^FlakWeaponE?$/.test(gun)) ||
    (unit === 'HTK' && /^FlakTrackAAGunE?$/.test(gun));
}

export class FlakEvents {
  private readonly pending = new WeakMap<object, FlakShot>();
  private serial = 0;

  constructor(private manager: Manager, private visible: (p: Point) => boolean, private explored: (p: Point) => boolean) {}

  spawn(object: unknown): void {
    if (!isPlyFlak(object)) return;
    const p = object.position.worldPosition;
    const muzzle = finite(p) && this.visible(p) && this.explored(p) ? snapshot(p) : undefined;
    const shot = new FlakShot(muzzle, object.fromObject.name === 'NAFLAK' ? 1 : .84, ++this.serial);
    this.pending.set(object.fromWeapon.warhead, shot);
    if (muzzle) this.manager.addEffect(shot);
  }

  detonate(event: Detonation): boolean {
    const shot = this.pending.get(event.target);
    if (!shot) return false;
    this.pending.delete(event.target);
    // Leave shields, nullification and other custom warhead sprites intact.
    const p = event.position;
    if (event.explodeAnim !== 'SMKPUFF' || !finite(p) || !this.visible(p) || !this.explored(p)) return false;
    shot.hit = snapshot(p);
    if (!shot.muzzle) this.manager.addEffect(shot);
    return true;
  }
}

class FlakShot implements Renderable {
  private root?: THREE.Object3D;
  private scene?: RenderableContainer;
  private start?: number;
  private impact?: number;
  hit?: Point;
  age = 0;
  hitAge = 0;

  constructor(readonly muzzle: Point | undefined, readonly size: number, readonly seed: number) {}
  setContainer(scene: RenderableContainer): void { this.scene = scene; }
  get3DObject(): THREE.Object3D | undefined { return this.root; }
  create3DObject(): void {
    if (this.root) return;
    this.root = new THREE.Object3D();
    this.root.name = 'ply_flak';
    active.set(this.root, this);
  }
  update(time: number): void {
    this.start ??= time;
    this.age = Math.max(0, time - this.start);
    if (this.hit) {
      this.impact ??= time;
      this.hitAge = Math.max(0, time - this.impact);
    }
    if (this.hit ? this.hitAge >= burstLife : this.age >= 340) {
      this.scene?.remove(this);
      this.dispose();
    }
  }
  dispose(): void {
    if (this.root) active.delete(this.root);
    this.root = undefined;
    this.scene = undefined;
  }
}

// Billowing smoke and solid fragments share one normal-blended
// pass. The common light pass adds bloom, without washing out the black cores.
const vertexShader = `
  attribute vec4 shape;
  attribute vec4 paint;
  varying vec3 local;
  varying vec4 tint;
  void main() {
    vec4 p = modelViewMatrix * vec4(position, 1.0);
    float c = cos(shape.z), s = sin(shape.z);
    p.xy += mat2(c,s,-s,c) * (uv * shape.xy);
    local = vec3(uv, shape.w);
    tint = paint;
    gl_Position = projectionMatrix * p;
  }
`;

const fragmentShader = `
  uniform sampler2D billows;
  varying vec3 local;
  varying vec4 tint;
  void main() {
    vec2 p = local.xy;
    if (local.z < 0.0) {
      // A clipped corner and a hot leading facet on each tumbling fragment.
      if (abs(p.y) + .42 * abs(p.x) > 1.21) discard;
      gl_FragColor = vec4(tint.rgb * (1.0 - .37 * step(.25, -p.y)), tint.a);
      return;
    }
    float age = tint.g;
    vec2 q = vec2(local.z, local.z * .61) + p * .048 - vec2(.02,.038) * age;
    float low = texture2D(billows, q).r;
    float mid = texture2D(billows, q * 2.31 + age * .018).r;
    float grit = texture2D(billows, q * 5.5 - age * .037).r;
    float density = .55 * low + .29 * mid + .16 * grit;
    float edge = length(p) + .52 * (.5 - density);
    float a = (1.0 - smoothstep(.55 - .16*age, .82 + .1*age, edge)) * tint.a;
    float sun = clamp(.38 + dot(p, vec2(-.28, .36)) + .64*(density - .5), 0.0, 1.0);
    vec3 smoke = mix(vec3(.090,.081,.101), vec3(.34,.31,.30), sun * tint.b);
    float hot = tint.r * smoothstep(.26,.67,density) * (1.0 - smoothstep(.05,.74,edge));
    gl_FragColor = vec4(smoke + hot * vec3(.93,.36,.055), a);
  }
`;

class FlakBatch {
  private readonly capacity = 56 * maxShots;
  private readonly geometry = new THREE.BufferGeometry();
  private readonly mesh: THREE.Mesh;
  private readonly material: THREE.ShaderMaterial;
  private readonly texture: THREE.DataTexture;
  private readonly pos = new Float32Array(this.capacity * 12);
  private readonly shape = new Float32Array(this.capacity * 16);
  private readonly paint = new Float32Array(this.capacity * 16);
  private used = 0;

  constructor(private scene: THREE.Object3D) {
    const noise = new Uint8Array(64 * 64);
    let seed = 41683;
    for (let i = 0; i < noise.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      noise[i] = seed >>> 24;
    }
    const texture = this.texture = new THREE.DataTexture(noise, 64, 64, THREE.RedFormat);
    texture.magFilter = texture.minFilter = THREE.LinearFilter;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.needsUpdate = true;
    const uv = new Int8Array(8 * this.capacity);
    const indices = new Uint16Array(6 * this.capacity);
    for (let i = 0; i < this.capacity; i++) {
      const v = 4 * i;
      uv.set([-1, -1, 1, -1, -1, 1, 1, 1], i * 8);
      indices.set([v, v+1, v+2, v+2, v+1, v+3], i * 6);
    }
    this.geometry.setIndex(new THREE.BufferAttribute(indices, 1));
    this.geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geometry.setAttribute('shape', new THREE.BufferAttribute(this.shape, 4).setUsage(THREE.DynamicDrawUsage));
    this.geometry.setAttribute('paint', new THREE.BufferAttribute(this.paint, 4).setUsage(THREE.DynamicDrawUsage));
    this.material = new THREE.ShaderMaterial({
      vertexShader, fragmentShader, uniforms: { billows: { value: texture } },
      transparent: true, depthWrite: false, depthTest: false,
    });
    const mesh = this.mesh = new THREE.Mesh(this.geometry, this.material);
    mesh.name = 'ply_flak_clouds';
    mesh.visible = mesh.frustumCulled = mesh.matrixAutoUpdate = false;
    mesh.renderOrder = 53; // In front of the airborne hull but below lasers and fog.
    scene.add(mesh);
  }

  emit(p: Point, w: number, h: number, angle: number, seed: number, r: number, g: number, b: number, alpha: number): void {
    if (this.used >= this.capacity || alpha < .005) return;
    const start = this.used++ * 4;
    for (let k = start; k < start + 4; k++) {
      this.pos[k*3] = p.x; this.pos[k*3+1] = p.y; this.pos[k*3+2] = p.z;
      this.shape[k*4] = w; this.shape[k*4+1] = h; this.shape[k*4+2] = angle; this.shape[k*4+3] = seed;
      this.paint[k*4] = r; this.paint[k*4+1] = g; this.paint[k*4+2] = b; this.paint[k*4+3] = alpha;
    }
  }
  chip(p: Point, length: number, width: number, angle: number, color: number, alpha: number): void {
    this.emit(p, length, width, angle, -1, (color >> 16) / 255, ((color >> 8) & 255) / 255, (color & 255) / 255, alpha);
  }
  end(): void {
    this.mesh.visible = this.used > 0;
    this.geometry.setDrawRange(0, this.used * 6);
    if (!this.used) return;
    for (const name of ['position', 'shape', 'paint']) {
      const attr = this.geometry.attributes[name] as THREE.BufferAttribute;
      attr.clearUpdateRanges();
      attr.addUpdateRange(0, this.used * 4 * attr.itemSize);
      attr.needsUpdate = true;
    }
    this.used = 0;
  }
  dispose(): void {
    this.scene.remove(this.mesh);
    this.geometry.dispose();
    this.material.dispose();
    this.texture.dispose();
  }
}

export class FlakEffects {
  private readonly shots: FlakShot[] = [];
  private batch?: FlakBatch;
  constructor(private scene: THREE.Object3D) {}

  visit(node: THREE.Object3D): void {
    const shot = active.get(node);
    if (shot && this.shots.length < maxShots) this.shots.push(shot);
  }

  draw(camera: THREE.Camera, light: FxBatch, flashes: BattleFlash[]): void {
    if (this.shots.length) this.batch ??= new FlakBatch(this.scene);
    for (const shot of this.shots) {
      const view = camera.matrixWorld.elements;
      if (shot.muzzle && shot.age < 340) this.fire(shot, shot.muzzle, view, light, flashes);
      if (shot.hit) this.burst(shot, shot.hit, view, light, flashes);
    }
    this.batch?.end();
    this.shots.length = 0;
  }

  private fire(shot: FlakShot, p: Point, view: ArrayLike<number>, light: FxBatch, flashes: BattleFlash[]): void {
    const ink = this.batch!;
    const age = shot.age;
    const s = shot.size * px;
    const flash = clamp(1 - age / 144);
    const to = shot.hit;
    let angle = Math.PI * .5;
    if (to) {
      const dx = to.x-p.x, dy = to.y-p.y, dz = to.z-p.z;
      const right = dx*view[0] + dy*view[1] + dz*view[2];
      const up = dx*view[4] + dy*view[5] + dz*view[6];
      angle = Math.atan2(up, right);
      const distance = Math.hypot(right, up);
      // Brief afterimage of an instantaneous shell, never a homing beam.
      if (age < 96 && distance > 8*s) {
        const progress = .42 + .51 * age / 96;
        const mid = { x: p.x+dx*progress, y: p.y+dy*progress, z: p.z+dz*progress };
        const length = Math.min(19*s, .16*distance) * (1 - .65*age/96);
        const a = 1 - age / 96;
        ink.chip(mid, length, 1.15*s, angle, 0xad4315, .82*a);
        ink.chip(mid, length*.94, .63*s, angle, 0xffef98, a);
        light.billboard(Mask.Soft, 0xffac31, a, mid.x, mid.y, mid.z, length*1.2, s*4.5, angle);
      }
    }
    if (flash > 0) {
      light.billboard(Mask.Glow, 0xffb232, flash, p.x,p.y,p.z, 37*s,32*s);
      light.billboard(Mask.Soft, 0xffed96, flash, p.x,p.y,p.z, 13*s,11*s);
      ink.chip(p, 7*s*flash, 1.6*s, angle, 0xffffc1, flash);
      ink.chip(p, 4.5*s*flash, .74*s, angle + Math.PI*.5, 0xffffe2, flash);
      flashes.push({ ...p, intensity: flash*.62, radius: s*42 });
    }
    const u = age / 340;
    ink.emit({ x:p.x, y:p.y+u*9*s, z:p.z }, (4+8*u)*s, (3+7*u)*s, angle, .66, flash, u, 1.65, .49*(1-u));
  }

  private burst(shot: FlakShot, hit: Point, view: ArrayLike<number>, light: FxBatch, flashes: BattleFlash[]): void {
    const ink = this.batch!;
    const t = shot.hitAge / 1000;
    const u = shot.hitAge / burstLife;
    const s = px * shot.size;
    // A following shot can arrive before the old plume has cleared. Separate
    // the lobes early and let their opacity drop ahead of the next volley.
    const spread = 1 - Math.exp(-12.5*t);
    const fade = clamp((1-u) * 1.24);
    const fire = clamp(1 - t / .32);
    const offset = { x:0, y:0, z:0 };
    const at = (x: number, y: number): Point => {
      offset.x = hit.x + s*(x*view[0] + y*view[4]);
      offset.y = hit.y + s*(x*view[1] + y*view[5]);
      offset.z = hit.z + s*(x*view[2] + y*view[6]);
      return offset;
    };
    // Restart a private visual sequence each draw. Speeds and angles stay
    // stable as the frame rate changes, without advancing simulation RNG.
    let seed = Math.imul(shot.seed, 1640531527);
    const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < 8; i++) {
      const angle = tau * (i + random()*.72) / 7;
      const distance = i === 7 ? 0 : (6.6 + 5.2*random()) * spread;
      const radius = (3.2 + spread*(5.7 + 4.1*random()) + 4*t) * s;
      const p = at(9*t + distance*Math.cos(angle), (12 + 7*random())*t + distance*Math.sin(angle));
      ink.emit(p, radius, radius*.93, angle*.17 + t*.38, random()*5,
        fire*(i === 7 ? .28 : .92), u, .78 + .44*random(), .81*fade*fade);
    }
    if (fire > 0) {
      light.billboard(Mask.Glow, 0xff8a14, fire*.73, hit.x,hit.y,hit.z, 31*s,27*s);
      light.billboard(Mask.Soft, 0xffdf54, fire*fire, hit.x,hit.y,hit.z, 12*s,10*s);
      flashes.push({ ...hit, radius: s*48, intensity: .74*fire });
    }
    if (t > .67) return;
    // Ejected fragments decelerate laterally, cool and fall away under gravity.
    for (let i = 0; i < 17; i++) {
      const a = random()*tau;
      const life = .23 + random()*.44;
      const distance = (12 + 32*random()) * (1 - Math.exp(-3.85*t));
      const x = Math.cos(a)*distance, y = Math.sin(a)*distance + t*(31 - 92*t);
      const p = at(x, y);
      const alpha = clamp(1 - t/life);
      const hot = clamp(1.65 - t*2.4/life);
      const spin = a + t*(8+random()*12);
      const r = s * (i < 4 ? 1.35 + random()*.67 : .47 + random()*.62);
      if (!alpha) continue;
      ink.chip(p, r * 1.14, r*.84, spin, 0x211922, Math.min(1, 2.2*alpha));
      if (hot) {
        const tip = at(x+.48*r/s, y+.39*r/s);
        ink.chip(tip, r*.85, r*.6, spin, i < 4 ? 0xff8718 : 0xffdf70, hot);
        light.billboard(Mask.Glow, 0xff8417, hot*.89, tip.x,tip.y,tip.z, r*6,r*5);
      }
    }
  }

  dispose(): void {
    this.batch?.dispose();
    this.batch = undefined;
    this.shots.length = 0;
  }
}
