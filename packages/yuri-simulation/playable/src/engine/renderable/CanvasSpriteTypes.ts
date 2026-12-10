import type { RenderableChildObject } from '../gfx/RenderableContainer';

export interface CanvasSpriteTexture extends ThreeTextureLike {
  dispose(): void;
}

export interface CanvasSpriteGeometry {
  translate(x: number, y: number, z: number): void;
  dispose(): void;
}

export interface CanvasSpriteMaterial {
  dispose(): void;
}

export interface CanvasSpriteMesh extends ThreeObject3DLike {
  parent?: ThreeObject3DLike & { remove(object: RenderableChildObject): void };
  geometry: CanvasSpriteGeometry;
  material: CanvasSpriteMaterial;
  renderOrder: number;
  frustumCulled: boolean;
}

export interface CanvasSpriteCamera {
  rotation: ThreeEulerLike;
}
