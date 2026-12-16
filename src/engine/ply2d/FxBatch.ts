/** Bounded, reusable geometry for one blend mode. Coordinates are in world units. */
import * as THREE from 'three';
type Point3 = { x: number; y: number; z: number };

export enum Mask {
  Chip, Soft, Ring, Tread, Glow, Haze, Bow, Foam, Beam, BeamGlow,
}

const vertexShader = `
  attribute vec4 ink;
  attribute float shape;
  varying vec4 vInk;
  varying vec3 vMask;
  varying vec2 vGround;
  void main() {
    vInk = ink;
    vMask = vec3(uv, shape);
    vGround = position.xz / 6.034; // World-anchored grain in art pixels.
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = `
  varying vec4 vInk;
  varying vec3 vMask;
  // Stable breakup at turns and across short trail segments.
  varying vec2 vGround;
  float grain(vec2 cell) {
    vec3 a = fract(vec3(cell.xyx) * vec3(.1031, .11369, .13787));
    a += dot(a, a.yzx + 19.19);
    return fract((a.x + a.y) * a.z);
  }
  void main() {
    vec2 p = vMask.xy;
    float d2 = dot(p, p);
    float a = 1.0;
    vec3 inkColor = vInk.rgb;
    if (vMask.z > 8.5) {
      // Constant along the ray, soft across its width.
      a = pow(1.0 - min(1.0, abs(p.y)), 2.0);
    } else if (vMask.z > 7.5) {
      // A single camera-facing strip carries all three
      // colours. The violet keyline stays dark against sunlit grass.
      float d = abs(p.y);
      inkColor = mix(inkColor * vec3(.34, .22, .42), inkColor, 1.0 - smoothstep(.42, .78, d));
      inkColor = mix(inkColor, vec3(1.,.93,1.), 1.0 - smoothstep(.12,.31,d));
      a = 1.0 - smoothstep(.82,1.0,d);
    } else if (vMask.z > 6.5) {
      // A broken wake and a curved crest with a foamy fringe.
      float fleck = grain(floor(vGround * .85));
      a = (1.0 - smoothstep(.02, 1.0, d2)) * (.06 + .94 * smoothstep(.37, .68, fleck));
    } else if (vMask.z > 5.5) {
      float noise = grain(floor(vGround));
      float d = p.y + p.x * p.x * .95 - .35 + (noise - .5) * .33;
      float crest = 1.0 - smoothstep(.10, .34, abs(d));
      float foam = 1.0 - smoothstep(.13, .51, abs(d + .17));
      a = max(crest, foam * noise) * (1.0 - smoothstep(.65, 1.0, abs(p.x)));
      inkColor = mix(vec3(.34, .77, .86), inkColor, crest);
    } else if (vMask.z > 4.5) {
      // Stepped edges on drifting particles read as pixels when zoomed.
      vec2 cell = floor(p * 5.0 + .5) * .2;
      a = max(0.0, 1.0 - dot(cell, cell));
    } else if (vMask.z > 3.5) {
      a = max(0.0, 1.0 - sqrt(d2));
      a *= a;
    } else if (vMask.z > 2.5) {
      // Keep the gap between treads transparent.
      float grit = grain(floor(vGround * .75));
      float side = abs(p.x) + (grit - .5) * .13;
      float bars = step(.56, fract(1.75 * p.y + .16 * side));
      float track = smoothstep(.43, .68, side) * (1.0 - smoothstep(.77, 1.0, side));
      a = track * (.52 + .36 * bars) * (.53 + .47 * grit);
    } else if (vMask.z > 1.5) {
      float ring = abs(d2 - .82);
      a = (1.0 - smoothstep(.002, .036, ring)) * (.72 + .28 * sin(p.y * 34.0 + p.x * 21.0));
    } else if (vMask.z > .5) {
      a = 1.0 - smoothstep(.02, 1.0, d2);
      a *= a;
    }
    gl_FragColor = vec4(inkColor, vInk.a * a);
  }
`;

export class FxBatch {
  private readonly geometry = new THREE.BufferGeometry();
  private readonly mesh: THREE.Mesh;
  private readonly material: THREE.ShaderMaterial;
  private readonly position: Float32Array;
  private readonly ink: Uint8Array;
  private readonly shape: Uint8Array;
  private readonly dynamic: THREE.BufferAttribute[] = [];
  private used = 0;
  private view!: ArrayLike<number>;

  constructor(private scene: THREE.Object3D, private max: number, light: boolean, layer: 'world' | 'overlay' | 'beam' = 'world') {
    this.position = new Float32Array(max * 12);
    this.ink = new Uint8Array(max * 16);
    this.shape = new Uint8Array(max * 4);
    const uv = new Float32Array(max * 8);
    const index = new Uint16Array(max * 6);
    for (let i = 0; i < max; i++) {
      const v = i * 4;
      index.set([v, v + 1, v + 2, v + 2, v + 1, v + 3], i * 6);
      uv.set([-1, -1, 1, -1, -1, 1, 1, 1], i * 8);
    }
    this.geometry.setIndex(new THREE.BufferAttribute(index, 1));
    this.geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    this.attribute('position', this.position, 3);
    this.attribute('ink', this.ink, 4, true);
    this.attribute('shape', this.shape, 1);
    this.material = new THREE.ShaderMaterial({
      vertexShader, fragmentShader, side: THREE.DoubleSide,
      blending: light ? THREE.AdditiveBlending : THREE.NormalBlending,
      transparent: true, depthTest: layer === 'beam' || (layer === 'world' && !light), forceSinglePass: true, depthWrite: false,
    });
    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.name = layer === 'beam' ? (light ? 'ply_beam_glow' : 'ply_beam')
      : light ? 'ply_bloom' : layer === 'overlay' ? 'ply_discharge' : 'ply_trails';
    this.mesh.visible = this.mesh.frustumCulled = false;
    // Points already include the world transform, including the scene depth bias.
    this.mesh.matrixAutoUpdate = this.mesh.matrixWorldAutoUpdate = false;
    this.mesh.renderOrder = layer === 'beam' ? (light ? 53 : 52) : light ? 55 : layer === 'overlay' ? 54 : 6; // Below the shroud and overlays.
    this.scene.add(this.mesh);
  }

  private attribute(name: string, buffer: Float32Array | Uint8Array, size: number, normalized = false): void {
    const attribute = new THREE.BufferAttribute(buffer, size, normalized).setUsage(THREE.DynamicDrawUsage);
    this.dynamic.push(attribute);
    this.geometry.setAttribute(name, attribute);
  }

  begin(camera: THREE.Camera): void {
    this.used = 0;
    this.view = camera.matrixWorld.elements;
  }

  quad(mask: Mask, color: number, opacity: number, x: number, y: number, z: number,
    ux: number, uy: number, uz: number, vx: number, vy: number, vz: number): void {
    if (this.used >= this.max || opacity < .004) return;
    const start = this.used++ * 4;
    for (let i = 0; i < 4; i++) {
      const u = i & 1 ? 1 : -1;
      const v = i & 2 ? 1 : -1;
      const k = start + i;
      this.position[k * 3] = x + ux * u + vx * v;
      this.position[k * 3 + 1] = y + uy * u + vy * v;
      this.position[k * 3 + 2] = z + uz * u + vz * v;
      this.ink[k * 4] = color >> 16;
      this.ink[k * 4 + 1] = (color >> 8) & 255;
      this.ink[k * 4 + 2] = color & 255;
      this.ink[k * 4 + 3] = Math.min(255, Math.round(opacity * 255));
      this.shape[k] = mask;
    }
  }

  billboard(mask: Mask, color: number, opacity: number, x: number, y: number, z: number,
    w: number, h: number, angle = 0, depthBias = 0): void {
    const m = this.view;
    const c = Math.cos(angle), s = Math.sin(angle);
    this.quad(mask, color, opacity, x + m[8] * depthBias, y + m[9] * depthBias, z + m[10] * depthBias,
      (m[0] * c + m[4] * s) * w, (m[1] * c + m[5] * s) * w, (m[2] * c + m[6] * s) * w,
      (m[4] * c - m[0] * s) * h, (m[5] * c - m[1] * s) * h, (m[6] * c - m[2] * s) * h);
  }

  // An orthographic stroke with a constant projected width,
  // including near-vertical shots. FxBatch.billboard uses these same axes.
  stroke(mask: Mask, color: number, opacity: number,
    a: Point3, b: Point3, halfWidth: number): void {
    const m = this.view;
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
    const right = dx * m[0] + dy * m[1] + dz * m[2];
    const up = dx * m[4] + dy * m[5] + dz * m[6];
    const span = Math.hypot(right, up);
    if (span < .01) return;
    // Keep the endpoints' actual depths. Flattening the
    // strip onto a billboard at its midpoint breaks occlusion at the hull.
    const w = halfWidth / span;
    const length = mask === Mask.Chip ? .5 + .18 * w : .5;
    this.quad(mask, color, opacity, (a.x+b.x)/2, (a.y+b.y)/2, (a.z+b.z)/2,
      dx * length, dy * length, dz * length,
      (right*m[4] - up*m[0]) * w, (right*m[5] - up*m[1]) * w, (right*m[6] - up*m[2]) * w);
  }

  end(): void {
    this.mesh.visible = this.used > 0;
    this.geometry.setDrawRange(0, this.used * 6);
    if (!this.used) return;
    for (const attribute of this.dynamic) {
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, this.used * 4 * attribute.itemSize);
      attribute.needsUpdate = true;
    }
  }

  dispose(): void {
    this.scene.remove(this.mesh);
    this.material.dispose();
    this.geometry.dispose();
  }
}
