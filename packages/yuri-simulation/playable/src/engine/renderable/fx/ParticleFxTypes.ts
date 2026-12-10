import type { RenderableChildObject } from '../../gfx/RenderableContainer';

/** Shared SPE particle runtime contracts used by transient render effects. */
export interface ParticleTexture {
  needsUpdate: boolean;
}

export interface CachedParticleTexture extends ParticleTexture {
  minFilter: unknown;
  magFilter: unknown;
  flipY: boolean;
  dispose(): void;
}

export interface ParticleMesh extends RenderableChildObject {
  name: string;
  add(child: ThreeObject3DLike): void;
  remove(child: ThreeObject3DLike): void;
  frustumCulled: boolean;
  geometry: { dispose(): void };
  material: { dispose(): void };
}

export interface ParticleEmitter {
  alive: boolean;
  /** Particles currently in flight. */
  activeParticleCount: number;
  disable(): void;
  enable(): void;
}

export interface PositionedParticleEmitter extends ParticleEmitter {
  position: { value: ThreeVector3Like };
}

export interface ParticleGroup {
  mesh: ParticleMesh;
  addEmitter(emitter: ParticleEmitter): void;
  tick(deltaSeconds: number): void;
}

export interface ParticleGroupParameters {
  texture: {
    value: ParticleTexture;
    frames?: ThreeVector2Like;
    frameCount?: number;
    loop?: number;
  };
  maxParticleCount: number;
  hasPerspective?: boolean;
  transparent?: boolean;
  alphaTest?: number;
  blending?: unknown;
}

export interface ParticleEmitterParameters {
  particleCount?: number;
  duration?: number;
  maxAge: { value: number };
  activeMultiplier?: number;
  position: { value: ThreeVector3Like; spread?: ThreeVector3Like };
  acceleration: { value: ThreeVector3Like; spread?: ThreeVector3Like };
  velocity: { value: ThreeVector3Like; spread?: ThreeVector3Like };
  color?: { value: ThreeColorLike[] };
  opacity: { value: number | number[] };
  size: { value: number };
}

export interface ParticleRuntime<TEmitter extends ParticleEmitter = ParticleEmitter> {
  Group: new (parameters: ParticleGroupParameters) => ParticleGroup;
  Emitter: new (parameters: ParticleEmitterParameters) => TEmitter;
}

export interface ParticleSmokeThreeRuntime {
  Texture: new (image: CanvasImageSource) => CachedParticleTexture;
  Vector2: new (x: number, y: number) => ThreeVector2Like;
  Vector3: new (x?: number, y?: number, z?: number) => ThreeVector3Like;
  NearestFilter: unknown;
  NormalBlending: unknown;
}
