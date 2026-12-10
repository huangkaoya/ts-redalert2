import type { WeaponFirePosition } from '../../../game/event/WeaponFireEvent';
import type { RenderableChild } from '../../gfx/RenderableContainer';
import type { FxContainer } from './FxTypes';

const WIDTH = 50;
const ENDPOINT_RAISE = 50;
const VERTEX_SHADER = `
  uniform vec3 from;
  uniform vec3 to;
  varying vec2 waveUv;
  void main() {
    waveUv = uv;
    vec4 a = viewMatrix * vec4(from, 1.0);
    vec4 b = viewMatrix * vec4(to, 1.0);
    vec2 direction = b.xy - a.xy;
    vec2 across = vec2(-direction.y, direction.x) / max(length(direction), 0.0001);
    vec4 point = mix(a, b, uv.x);
    point.xy += across * (uv.y * 2.0 - 1.0) * ${WIDTH.toFixed(1)};
    gl_Position = projectionMatrix * point;
  }
`;

const FRAGMENT_SHADER = `
  uniform vec3 tint;
  uniform float front;
  uniform float back;
  uniform float phase;
  uniform float reverse;
  varying vec2 waveUv;
  void main() {
    float along = mix(waveUv.x, 1.0 - waveUv.x, reverse);
    float crest = along * 36.0 - phase;
    float crossWave = waveUv.y * 2.0 - 1.0 - 0.22 * sin(crest);
    float edge = 1.0 - smoothstep(0.14, 0.77, abs(crossWave));
    float ripple = 0.30 + 0.70 * pow(0.5 + 0.5 * cos(crest), 3.0);
    float packet = smoothstep(back - 0.08, back, along) *
      (1.0 - smoothstep(front - 0.08, front + 0.03, along));
    gl_FragColor = vec4(tint, 0.64 * edge * ripple * packet);
  }
`;

type Uniform<T> = { value: T };
type WaveUniforms = {
  from: Uniform<ThreeVector3Like>;
  to: Uniform<ThreeVector3Like>;
  tint: Uniform<ThreeColorLike>;
  front: Uniform<number>;
  back: Uniform<number>;
  phase: Uniform<number>;
  reverse: Uniform<number>;
};
type WaveThreeRuntime = typeof THREE & {
  ShaderMaterial: new (parameters: {
    uniforms: WaveUniforms;
    vertexShader: string;
    fragmentShader: string;
    transparent: boolean;
    depthWrite: boolean;
  }) => ThreeMaterialLike;
};

/** The travelling type-three wave stays on a vehicle while the simulation holds it. */
export class MagneticWaveFx implements RenderableChild {
  private readonly uniforms: WaveUniforms;
  private mesh: ThreeMeshLike | undefined;
  private container: FxContainer | undefined;
  private startTime: number | undefined;
  private releaseTime: number | undefined;
  private tracked = false;

  constructor(
    source: WeaponFirePosition,
    target: WeaponFirePosition,
    rgb: readonly number[],
    private readonly travelMs: number,
    private readonly followLift?: () => WeaponFirePosition | undefined,
  ) {
    this.uniforms = {
      from: { value: new THREE.Vector3(source.x, source.y + (followLift ? ENDPOINT_RAISE : 0), source.z) },
      to: { value: new THREE.Vector3(target.x, target.y + (followLift ? 0 : ENDPOINT_RAISE), target.z) },
      tint: { value: new THREE.Color(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255) },
      front: { value: 0.15 },
      back: { value: 0 },
      phase: { value: 0 },
      reverse: { value: followLift ? 1 : 0 },
    };
  }

  setContainer(container: FxContainer): void { this.container = container; }
  get3DObject(): ThreeMeshLike | undefined { return this.mesh; }

  create3DObject(): void {
    if (this.mesh) return;
    const runtime = THREE as WaveThreeRuntime;
    const material = new runtime.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneBufferGeometry(1, 1, 1, 1), material);
    this.mesh.name = 'fx_magnetic_wave';
    // The shader positions both endpoints in camera space.
    this.mesh.frustumCulled = false;
  }

  update(time: number): void {
    this.startTime ??= time;
    const age = (time - this.startTime) / this.travelMs;
    const lifted = this.followLift?.();
    if (lifted) {
      this.tracked = true;
      this.uniforms.to.value.set(lifted.x, lifted.y, lifted.z);
    } else if (this.tracked || age >= 1) {
      this.releaseTime ??= time;
    }
    const back = this.releaseTime === undefined ? 0 : (time - this.releaseTime) / this.travelMs;
    if (back >= 1) {
      this.container?.remove(this);
      this.dispose();
      return;
    }
    this.uniforms.front.value = Math.min(1, 0.15 + age);
    this.uniforms.back.value = back;
    this.uniforms.phase.value = age * 24;
  }

  dispose(): void {
    if (!this.mesh) return;
    this.mesh.geometry.dispose();
    (this.mesh.material as ThreeMaterialLike).dispose();
    this.mesh = undefined;
  }
}
