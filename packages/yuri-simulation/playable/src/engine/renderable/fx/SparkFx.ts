import type { RenderableChild } from '../../gfx/RenderableContainer';
import { Coords } from '../../../game/Coords';
import { GameSpeed } from '../../../game/GameSpeed';
import type { SparkLight } from '../../../game/particle/sparkSystem';
import { createLightSprite, createLightTexture, flashScale, lightStageScale, showLight, type LightSprite } from './CombatImpactLights';
import type { FxContainer } from './FxTypes';
import type { ParticleEmitter, ParticleGroup, ParticleMesh, ParticleTexture } from './ParticleFxTypes';
import { ParticleVendor } from './FxVendorRuntimes';

const particleLifetimeSeconds = 1;
const maxParticleCount = 100;
const particleCount = 100;
// A OneFrameLight drifts three stages at a time around stage 29, between 17 and 41 (gamemd 0x62EC7A).
const flickerStart = 29;
const flickerStep = 3;
const flickerMin = 17;
const flickerMax = 41;

interface SparkThreeRuntime {
  DataTexture: new (data: Uint8Array, width: number, height: number, format: unknown) => ParticleTexture;
  Vector3: new (x: number, y: number, z: number) => ThreeVector3Like;
  RGBAFormat: unknown;
}

const ThreeRuntime = THREE as never as SparkThreeRuntime;
const SparkParticle = ParticleVendor;

let __export_SparkFx: typeof SparkFx;
class SparkFx implements RenderableChild {
  static sparkTex: ParticleTexture | undefined;
  static lightTex: ThreeDataTextureLike | undefined;
  pos: ThreeVector3Like;
  color: ThreeColorLike;
  spawnDurationSeconds: number;
  gameSpeed: { value: number };
  totalDurationSeconds: number;
  container: FxContainer | undefined;
  particleGroup: ParticleGroup | undefined;
  particleEmitter: ParticleEmitter | undefined;
  lastUpdateMillis: number | undefined;
  firstUpdateMillis: number | undefined;
  timeLeft: number | undefined;
  private lightSprite: LightSprite | undefined;
  private flicker = flickerStart;
  private flickerTicks = 0;

  constructor(
    pos: ThreeVector3Like,
    color: ThreeColorLike,
    spawnDurationSeconds: number,
    gameSpeed: { value: number },
    private readonly count?: number,
    private readonly light?: SparkLight,
  ) {
    ((this.pos = pos),
      (this.color = color),
      (this.spawnDurationSeconds = spawnDurationSeconds),
      (this.gameSpeed = gameSpeed),
      (this.totalDurationSeconds = spawnDurationSeconds + particleLifetimeSeconds));
  }

  setContainer(container: FxContainer): void {
    this.container = container;
  }

  create3DObject(): void {
    let emitter: ParticleEmitter;
    const created = !this.particleGroup;
    this.particleGroup ||
      (SparkFx.sparkTex ||
        ((SparkFx.sparkTex = new ThreeRuntime.DataTexture(new Uint8Array(4).fill(255), 1, 1, ThreeRuntime.RGBAFormat)),
        (SparkFx.sparkTex.needsUpdate = true)),
      (this.particleGroup = new SparkParticle.Group({
        texture: {
          value: SparkFx.sparkTex,
        },
        maxParticleCount: this.count ?? maxParticleCount,
      })),
      (this.particleGroup.mesh.name = 'fx_spark'),
      (this.particleGroup.mesh.frustumCulled = false),
      (emitter = this.particleEmitter = new SparkParticle.Emitter({
        maxAge: {
          value: particleLifetimeSeconds,
        },
        position: {
          value: this.pos,
          spread: new ThreeRuntime.Vector3(10, 0, 10).multiplyScalar(Coords.ISO_WORLD_SCALE),
        },
        acceleration: {
          value: new ThreeRuntime.Vector3(0, -50, 0).multiplyScalar(Coords.ISO_WORLD_SCALE),
          spread: new ThreeRuntime.Vector3(0, 0, 0),
        },
        velocity: {
          value: new ThreeRuntime.Vector3(0, 30, 0).multiplyScalar(Coords.ISO_WORLD_SCALE),
          spread: new ThreeRuntime.Vector3(40, 5, 40).multiplyScalar(Coords.ISO_WORLD_SCALE),
        },
        color: {
          value: [this.color],
        },
        opacity: {
          value: [1, 0.5],
        },
        size: {
          value: 1,
        },
        ...(this.count !== undefined ? { duration: this.spawnDurationSeconds } : {}),
        particleCount: this.count ?? particleCount,
      })),
      this.particleGroup.addEmitter(emitter));
    const light = this.light;
    if (created && light && (light.oneFrame === true || Math.random() <= light.chance)) {
      this.lightSprite = createLightSprite((SparkFx.lightTex ??= createLightTexture()), this.pos);
      this.particleGroup!.mesh.add(this.lightSprite.sprite);
    }
  }

  get3DObject(): ParticleMesh | undefined {
    return this.particleGroup?.mesh;
  }

  update(time: number): void {
    let delta: number;
    (this.lastUpdateMillis
      ? ((delta = time - this.lastUpdateMillis), this.particleGroup!.tick((delta / 1e3) * this.gameSpeed.value))
      : ((this.firstUpdateMillis = time), this.particleGroup!.tick(0)),
      (this.lastUpdateMillis = time),
      this.updateLight(Math.floor(((time - this.firstUpdateMillis!) / 1e3) * this.gameSpeed.value * GameSpeed.BASE_TICKS_PER_SECOND)),
      this.particleEmitter!.alive &&
        time - this.firstUpdateMillis! >= (1e3 * this.spawnDurationSeconds) / this.gameSpeed.value &&
        this.particleEmitter!.disable(),
      (this.timeLeft = Math.max(
        0,
        1 - (time - this.firstUpdateMillis!) / ((1e3 * this.totalDurationSeconds) / this.gameSpeed.value),
      )),
      this.timeLeft || (this.container!.remove(this), this.dispose()));
  }

  /** The system's light, `ticks` simulation ticks after its first frame. */
  private updateLight(ticks: number): void {
    const light = this.light;
    const sprite = this.lightSprite;
    if (!light || !sprite) return;
    if (light.oneFrame === false) {
      const scale = flashScale(ticks);
      if (scale === undefined) {
        this.particleGroup!.mesh.remove(sprite.sprite);
        sprite.material.dispose();
        this.lightSprite = undefined;
      } else showLight(sprite, light.size, scale);
      return;
    }
    // The drift runs once a tick for as long as the system is still spawning.
    const spawnTicks = Math.round(this.spawnDurationSeconds * GameSpeed.BASE_TICKS_PER_SECOND);
    for (; this.flickerTicks < Math.min(ticks + 1, spawnTicks); this.flickerTicks++) {
      const roll = Math.random();
      if (roll < 0.3) this.flicker = Math.max(flickerMin, this.flicker - flickerStep);
      else if (roll < 0.6) this.flicker = Math.min(flickerMax, this.flicker + flickerStep);
    }
    const live = this.particleEmitter!.activeParticleCount;
    if (live <= 0) {
      sprite.sprite.visible = false;
      return;
    }
    const share = Math.min(1, Math.max(0.4, live / (this.count ?? particleCount)));
    showLight(sprite, Math.trunc(share * light.size), lightStageScale(this.flicker));
  }

  dispose(): void {
    (this.particleGroup?.mesh.geometry.dispose(), this.particleGroup?.mesh.material.dispose());
    this.lightSprite?.material.dispose();
  }
}
__export_SparkFx = SparkFx;
export { __export_SparkFx as SparkFx };
