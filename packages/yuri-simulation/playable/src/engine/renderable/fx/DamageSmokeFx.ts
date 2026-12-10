import { AnimProps } from '../../AnimProps';
import { ImageUtils } from '../../gfx/ImageUtils';
import type { Palette } from '../../../data/Palette';
import type { ShpFile } from '../../../data/ShpFile';
import type { ValueRef } from '../../../util/ValueRef';
import type { RenderableChild } from '../../gfx/RenderableContainer';
import type { FxContainer } from './FxTypes';
import type { CachedParticleTexture, ParticleMesh, ParticleSmokeThreeRuntime, ParticleGroup, PositionedParticleEmitter } from './ParticleFxTypes';
import type { DamageSmokeGameObject, SmokeAnimation } from './SmokeFxTypes';
import { PositionedParticleVendor } from './FxVendorRuntimes';

const maxParticleCount = 1000;
const particleCount = 1000;

const ThreeRuntime = THREE as never as ParticleSmokeThreeRuntime;
const Particle = PositionedParticleVendor;

let __export_DamageSmokeFx: typeof DamageSmokeFx;
class DamageSmokeFx implements RenderableChild {
  static textureCache = new Map<ShpFile, CachedParticleTexture>();
  private static readonly textureUsers = new Map<ShpFile, number>();
  private hasTextureLease = false;
  private disposed = false;

  gameObject: DamageSmokeGameObject;
  smokeArt: SmokeAnimation;
  shpFile: ShpFile;
  palette: Palette;
  gameSpeed: ValueRef<number>;
  lifetimeSeconds: number;
  finishRequested: boolean;
  container: FxContainer | undefined;
  particleGroup: ParticleGroup | undefined;
  particleEmitter: PositionedParticleEmitter | undefined;
  particleMaxAge: number | undefined;
  lastUpdateMillis: number | undefined;
  firstUpdateMillis: number | undefined;
  timeLeft: number | undefined;

  static clearTextureCache(): void {
    (this.textureCache.forEach((texture) => texture.dispose()), this.textureCache.clear());
  }

  constructor(gameObject: DamageSmokeGameObject, smokeArt: SmokeAnimation, shpFile: ShpFile, palette: Palette, gameSpeed: ValueRef<number>, private readonly evictTextureWhenUnused = false) {
    ((this.gameObject = gameObject),
      (this.smokeArt = smokeArt),
      (this.shpFile = shpFile),
      (this.palette = palette),
      (this.gameSpeed = gameSpeed),
      (this.lifetimeSeconds = Number.POSITIVE_INFINITY),
      (this.finishRequested = false));
  }

  setContainer(container: FxContainer): void {
    this.container = container;
  }

  create3DObject(): void {
    if (this.disposed) throw new Error('Cannot recreate a disposed smoke effect');
    if (!this.particleGroup) {
      let texture = DamageSmokeFx.textureCache.get(this.shpFile);
      if (!texture) {
        const canvas = ImageUtils.convertShpToCanvas(this.shpFile, this.palette, true);
        texture = new ThreeRuntime.Texture(canvas);
        ((texture.minFilter = ThreeRuntime.NearestFilter),
          (texture.magFilter = ThreeRuntime.NearestFilter),
          (texture.needsUpdate = true),
          (texture.flipY = false),
          DamageSmokeFx.textureCache.set(this.shpFile, texture));
      }
      DamageSmokeFx.textureUsers.set(this.shpFile, (DamageSmokeFx.textureUsers.get(this.shpFile) ?? 0) + 1);
      this.hasTextureLease = true;
      this.particleGroup = new Particle.Group({
        texture: {
          value: texture,
          frames: new ThreeRuntime.Vector2(this.shpFile.numImages, 1),
          frameCount: this.shpFile.numImages,
          loop: 1,
        },
        maxParticleCount,
        hasPerspective: false,
        transparent: true,
        alphaTest: 0,
        blending: ThreeRuntime.NormalBlending,
      });
      this.particleGroup.mesh.name = 'fx_damage_smoke';
      this.particleGroup.mesh.frustumCulled = false;
      const animationProps = new AnimProps(this.smokeArt.art, this.shpFile);
      const rate = (this.smokeArt.art.getBool('Normalized') ? 2 : 1) * animationProps.rate;
      const activeMultiplier = rate / 10;
      const particleMaxAge = (this.particleMaxAge = (2 * this.shpFile.numImages) / animationProps.rate);
      const verticalVelocity = 9 * rate;
      const verticalAcceleration = 0.05 * rate;
      const emitter = (this.particleEmitter = new Particle.Emitter({
        particleCount,
        maxAge: {
          value: particleMaxAge,
        },
        activeMultiplier: activeMultiplier / (particleCount / particleMaxAge),
        position: {
          value: this.computeEmitterPosition(),
        },
        acceleration: {
          value: new ThreeRuntime.Vector3(0, -verticalAcceleration, 0),
          spread: new ThreeRuntime.Vector3(2, 0, 2),
        },
        velocity: {
          value: new ThreeRuntime.Vector3(0, verticalVelocity, 0),
          spread: new ThreeRuntime.Vector3(0.1 * verticalVelocity, 0, 0.1 * verticalVelocity),
        },
        opacity: {
          value: 0.5,
        },
        size: {
          value: Math.max(this.shpFile.height, this.shpFile.width),
        },
      }));
      this.particleGroup.addEmitter(emitter);
    }
  }

  computeEmitterPosition(): ThreeVector3Like {
    return this.gameObject.position.worldPosition.clone().add(this.gameObject.rules.damageSmokeOffset);
  }

  get3DObject(): ParticleMesh | undefined {
    return this.particleGroup?.mesh;
  }

  update(time: number): void {
    let delta: number;
    ((this.particleEmitter!.position.value = this.computeEmitterPosition()),
      this.lastUpdateMillis
        ? ((delta = time - this.lastUpdateMillis), this.particleGroup!.tick((delta / 1e3) * this.gameSpeed.value))
        : ((this.firstUpdateMillis = time), this.particleGroup!.tick(0)),
      (this.lastUpdateMillis = time),
      this.finishRequested &&
        ((this.finishRequested = false),
        this.particleEmitter!.alive &&
          ((delta = ((time - this.firstUpdateMillis!) / 1e3) * this.gameSpeed.value),
          (this.lifetimeSeconds = delta + this.particleMaxAge!),
          this.particleEmitter!.disable())),
      (this.timeLeft = Math.max(
        0,
        1 - (time - this.firstUpdateMillis!) / ((1e3 * this.lifetimeSeconds) / this.gameSpeed.value),
      )),
      this.timeLeft || (this.container!.remove(this), this.dispose()));
  }

  finishAndRemove(): void {
    this.finishRequested = true;
  }

  removeAndDispose(): void {
    this.container?.remove(this);
    this.dispose();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    (this.particleGroup?.mesh.geometry.dispose(), this.particleGroup?.mesh.material.dispose());
    if (this.evictTextureWhenUnused) this.particleGroup = undefined;
    if (this.hasTextureLease) {
      this.hasTextureLease = false;
      const users = DamageSmokeFx.textureUsers.get(this.shpFile);
      if (!users) throw new Error('Damage-smoke texture reference count is missing');
      if (users > 1) DamageSmokeFx.textureUsers.set(this.shpFile, users - 1);
      else {
        DamageSmokeFx.textureUsers.delete(this.shpFile);
        if (this.evictTextureWhenUnused) {
          DamageSmokeFx.textureCache.get(this.shpFile)?.dispose();
          DamageSmokeFx.textureCache.delete(this.shpFile);
        }
      }
    }
  }
}
__export_DamageSmokeFx = DamageSmokeFx;
export { __export_DamageSmokeFx as DamageSmokeFx };
