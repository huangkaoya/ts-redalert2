import { AnimProps } from '../../AnimProps';
import { ImageUtils } from '../../gfx/ImageUtils';
import type { Palette } from '../../../data/Palette';
import type { ShpFile } from '../../../data/ShpFile';
import type { ValueRef } from '../../../util/ValueRef';
import type { RenderableChild } from '../../gfx/RenderableContainer';
import type { FxContainer } from './FxTypes';
import type { CachedParticleTexture, ParticleMesh, ParticleSmokeThreeRuntime, ParticleGroup, PositionedParticleEmitter } from './ParticleFxTypes';
import type { SmokeAnimation } from './SmokeFxTypes';
import { PositionedParticleVendor } from './FxVendorRuntimes';

const maxParticleCount = 1000;
const particleCount = 1000;

const ThreeRuntime = THREE as never as ParticleSmokeThreeRuntime;
const Particle = PositionedParticleVendor;

let __export_TrailerSmokeFx: typeof TrailerSmokeFx;
class TrailerSmokeFx implements RenderableChild {
  static textureCache = new Map<ShpFile, CachedParticleTexture>();
  private static readonly textureUsers = new Map<ShpFile, number>();
  private hasTextureLease = false;
  private disposed = false;

  pos: ThreeVector3Like;
  spawnDelayFrames: number;
  smokeArt: SmokeAnimation;
  shpFile: ShpFile;
  palette: Palette;
  gameSpeed: ValueRef<number>;
  lifetimeSeconds: number;
  finishRequested: boolean;
  finishProcessed: boolean;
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

  constructor(pos: ThreeVector3Like, spawnDelayFrames: number, smokeArt: SmokeAnimation, shpFile: ShpFile, palette: Palette, gameSpeed: ValueRef<number>, private readonly evictTextureWhenUnused = false) {
    ((this.pos = pos),
      (this.spawnDelayFrames = spawnDelayFrames),
      (this.smokeArt = smokeArt),
      (this.shpFile = shpFile),
      (this.palette = palette),
      (this.gameSpeed = gameSpeed),
      (this.lifetimeSeconds = Number.POSITIVE_INFINITY),
      (this.finishRequested = false),
      (this.finishProcessed = false));
  }

  setContainer(container: FxContainer): void {
    this.container = container;
  }

  create3DObject(): void {
    if (this.disposed) throw new Error('Cannot recreate a disposed smoke effect');
    if (!this.particleGroup) {
      let texture = TrailerSmokeFx.textureCache.get(this.shpFile);
      if (!texture) {
        const canvas = ImageUtils.convertShpToCanvas(this.shpFile, this.palette, true);
        texture = new ThreeRuntime.Texture(canvas);
        ((texture.minFilter = ThreeRuntime.NearestFilter),
          (texture.magFilter = ThreeRuntime.NearestFilter),
          (texture.needsUpdate = true),
          (texture.flipY = true),
          TrailerSmokeFx.textureCache.set(this.shpFile, texture));
      }
      TrailerSmokeFx.textureUsers.set(this.shpFile, (TrailerSmokeFx.textureUsers.get(this.shpFile) ?? 0) + 1);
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
      this.particleGroup.mesh.name = 'fx_trailer_smoke';
      this.particleGroup.mesh.frustumCulled = false;
      const animationProps = new AnimProps(this.smokeArt.art, this.shpFile);
      const activeMultiplier = ((this.smokeArt.art.getBool('Normalized') ? 2 : 1) * animationProps.rate) / this.spawnDelayFrames;
      const particleMaxAge = (this.particleMaxAge = this.shpFile.numImages / animationProps.rate);
      const emitter = (this.particleEmitter = new Particle.Emitter({
        particleCount,
        maxAge: {
          value: particleMaxAge,
        },
        activeMultiplier: activeMultiplier / (particleCount / particleMaxAge),
        position: {
          value: this.pos,
        },
        acceleration: {
          value: new ThreeRuntime.Vector3(),
        },
        velocity: {
          value: new ThreeRuntime.Vector3(),
        },
        opacity: {
          value: this.smokeArt.translucent ? [1, 0] : 1 - this.smokeArt.translucency,
        },
        size: {
          value: Math.max(this.shpFile.height, this.shpFile.width),
        },
      }));
      this.particleGroup.addEmitter(emitter);
    }
  }

  get3DObject(): ParticleMesh | undefined {
    return this.particleGroup?.mesh;
  }

  update(time: number): void {
    let delta: number;
    ((this.particleEmitter!.position.value = this.pos),
      this.lastUpdateMillis
        ? ((delta = time - this.lastUpdateMillis), this.particleGroup!.tick((delta / 1e3) * this.gameSpeed.value))
        : ((this.firstUpdateMillis = time), this.particleGroup!.tick(0)),
      (this.lastUpdateMillis = time),
      this.finishRequested &&
        ((this.finishRequested = false),
        this.finishProcessed ||
          ((this.finishProcessed = true),
          (delta = ((time - this.firstUpdateMillis!) / 1e3) * this.gameSpeed.value),
          (this.lifetimeSeconds = delta + this.particleMaxAge!)),
        this.particleEmitter!.alive && this.particleEmitter!.disable()),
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

  disable(): void {
    this.particleEmitter!.disable();
  }

  enable(): void {
    this.particleEmitter!.enable();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    (this.particleGroup?.mesh.geometry.dispose(), this.particleGroup?.mesh.material.dispose());
    if (this.evictTextureWhenUnused) this.particleGroup = undefined;
    if (this.hasTextureLease) {
      this.hasTextureLease = false;
      const users = TrailerSmokeFx.textureUsers.get(this.shpFile);
      if (!users) throw new Error('Smoke texture reference count is missing');
      if (users > 1) TrailerSmokeFx.textureUsers.set(this.shpFile, users - 1);
      else {
        TrailerSmokeFx.textureUsers.delete(this.shpFile);
        if (this.evictTextureWhenUnused) {
          TrailerSmokeFx.textureCache.get(this.shpFile)?.dispose();
          TrailerSmokeFx.textureCache.delete(this.shpFile);
        }
      }
    }
  }
}
__export_TrailerSmokeFx = TrailerSmokeFx;
export { __export_TrailerSmokeFx as TrailerSmokeFx };
