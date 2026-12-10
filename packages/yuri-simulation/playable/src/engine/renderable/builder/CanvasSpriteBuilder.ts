import { SpriteUtils } from '../../gfx/SpriteUtils';
import { CanvasTextureAtlas } from './CanvasTextureAtlas';
import type { CanvasSpriteCamera, CanvasSpriteGeometry, CanvasSpriteTexture } from '../CanvasSpriteTypes';

interface CanvasSpritePoint { x: number; y: number; }

interface CanvasSpriteBuilderMaterial {
  dispose(): void;
  opacity: number;
  transparent: boolean;
}

interface CanvasSpriteBuilderMesh extends ThreeObject3DLike {
  frustumCulled: boolean;
  geometry: CanvasSpriteGeometry;
  material: CanvasSpriteBuilderMaterial;
}

interface CanvasSpriteThreeRuntime {
  Mesh: new (geometry: CanvasSpriteGeometry, material: CanvasSpriteBuilderMaterial) => CanvasSpriteBuilderMesh;
  MeshBasicMaterial: new (parameters: { map: CanvasSpriteTexture; flatShading: boolean; opacity: number; transparent: boolean }) => CanvasSpriteBuilderMaterial;
}

const ThreeRuntime = THREE as never as CanvasSpriteThreeRuntime;
export class CanvasSpriteBuilder {
  static readonly textureCache = new Map<HTMLCanvasElement[], InstanceType<typeof CanvasTextureAtlas>>();

  private offset: CanvasSpritePoint = { x: 0, y: 0 };
  private align: CanvasSpritePoint = { x: 0, y: 0 };
  private opacity = 1;
  private forceTransparent = false;
  private frustumCulled = false;
  private readonly frameGeometries = new Map<number, CanvasSpriteGeometry>();
  private frameNo!: number;
  private atlas: InstanceType<typeof CanvasTextureAtlas> | undefined;
  private mesh: CanvasSpriteBuilderMesh | undefined;

  static clearCaches(): void { CanvasSpriteBuilder.textureCache.clear(); }

  constructor(private images: HTMLCanvasElement[], private camera: CanvasSpriteCamera) {
    this.setFrame(0);
  }

  setOffset(offset: CanvasSpritePoint): void { this.offset = offset; }

  setAlign(x: number, y: number): void {
    this.align = { x, y };
    if (this.mesh) {
      this.frameGeometries.get(this.frameNo)?.dispose();
      const geometry = SpriteUtils.createSpriteGeometry(this.getSpriteGeometryOptions());
      this.frameGeometries.set(this.frameNo, geometry);
      this.mesh.geometry = geometry;
    }
  }

  private initTexture(): void {
    const cached = CanvasSpriteBuilder.textureCache.get(this.images);
    if (cached) {
      this.atlas = cached;
      return;
    }
    const atlas = new CanvasTextureAtlas();
    atlas.pack(this.images);
    CanvasSpriteBuilder.textureCache.set(this.images, atlas);
    this.atlas = atlas;
  }

  private getSpriteGeometryOptions(): {
    texture: CanvasSpriteTexture;
    textureArea: ScreenRect;
    align: CanvasSpritePoint;
    offset: CanvasSpritePoint;
    camera: CanvasSpriteCamera;
  } {
    const image = this.images[this.frameNo]!;
    const offset = {
      x: -image.width / 2 - this.align.x * (image.width / 2) + this.offset.x,
      y: -image.height / 2 - this.align.y * (image.height / 2) + this.offset.y,
    };
    const atlas = this.atlas!;
    return {
      texture: atlas.getTexture() as CanvasSpriteTexture,
      textureArea: atlas.getImageRect(image),
      align: { x: 1, y: -1 },
      offset,
      camera: this.camera,
    };
  }

  setFrame(frameNo: number): void {
    if (this.frameNo !== frameNo) {
      this.frameNo = frameNo;
      if (this.mesh) {
        let geometry = this.frameGeometries.get(frameNo);
        if (!geometry) {
          geometry = SpriteUtils.createSpriteGeometry(this.getSpriteGeometryOptions());
          this.frameGeometries.set(frameNo, geometry);
        }
        this.mesh.geometry = geometry;
      }
    }
  }

  getFrame(): number { return this.frameNo; }

  getSize(): { width: number; height: number } {
    const image = this.images[this.frameNo]!;
    return { width: image.width, height: image.height };
  }

  get frameCount(): number { return this.images.length; }

  setOpacity(opacity: number): void {
    const previousOpacity = this.opacity;
    if (previousOpacity !== opacity) {
      this.opacity = opacity;
      if (this.mesh) this.mesh.material.opacity = opacity;
      if (Math.floor(previousOpacity) !== Math.floor(opacity) || this.forceTransparent) this.updateTransparency();
    }
  }

  setForceTransparent(forceTransparent: boolean): void {
    if (this.forceTransparent !== forceTransparent) {
      this.forceTransparent = forceTransparent;
      this.updateTransparency();
    }
  }

  private updateTransparency(): void {
    if (this.mesh) this.mesh.material.transparent = this.forceTransparent || this.opacity < 1;
  }

  setExtraLight(_extraLight: ThreeVector3Like): void { throw new Error('Not implemented'); }

  setFrustumCulled(frustumCulled: boolean): void {
    this.frustumCulled = frustumCulled;
    if (this.mesh) this.mesh.frustumCulled = frustumCulled;
  }

  build(): CanvasSpriteBuilderMesh {
    if (this.mesh) return this.mesh;
    this.initTexture();
    const geometry = SpriteUtils.createSpriteGeometry(this.getSpriteGeometryOptions());
    this.frameGeometries.set(this.frameNo, geometry);
    const material = new ThreeRuntime.MeshBasicMaterial({
      map: this.atlas!.getTexture() as CanvasSpriteTexture,
      flatShading: true,
      opacity: this.opacity,
      transparent: this.opacity < 1 || this.forceTransparent,
    });
    const mesh = this.mesh = new ThreeRuntime.Mesh(geometry, material);
    mesh.matrixAutoUpdate = false;
    mesh.frustumCulled = this.frustumCulled;
    return mesh;
  }

  dispose(): void {
    this.frameGeometries.forEach((geometry) => geometry.dispose());
    this.mesh?.material?.dispose();
  }
}
