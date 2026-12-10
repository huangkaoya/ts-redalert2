export interface TransientAnimProps {
  loopCount: number;
  loopStart: number;
  loopEnd: number;
  start: number;
  end: number;
  rate: number;
}

export interface AnimRenderable<Object3d> {
  whenReady(configure: () => void): void;
  update(time: number): void;
  setRenderOrder(order: number): void;
  create3DObject(): void;
  getAnimProps(): TransientAnimProps;
  get3DObject(): Object3d | undefined;
  dispose(): void;
}

export interface TransientAnim extends AnimRenderable<unknown> {
  extraOffset?: { x: number; y: number };
  zAdjust?: number;
  setPosition(position: unknown): void;
  getShpFile(): { numImages: number };
  endAnimationLoop(): void;
  remove(): void;
  isAnimFinished(): boolean;
  /** Present on Anim-backed transients (beacon remapping, etc.). */
  remapColor?(color: unknown): void;
}

/**
 * Shared FX / WorldView facade — matches RenderableManager.createTransientAnim.
 * Prefer this over per-handler duck copies.
 */
export interface TransientAnimRenderableManager {
  createTransientAnim(name: unknown, configure?: (anim: TransientAnim) => void, useNative?: boolean): TransientAnim;
}
