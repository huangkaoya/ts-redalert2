import { SpriteUtils } from '../../gfx/SpriteUtils';
import { Coords } from '../../../game/Coords';
import { clamp } from '../../../util/math';
import type { CanvasSpriteCamera, CanvasSpriteGeometry, CanvasSpriteMaterial, CanvasSpriteMesh, CanvasSpriteTexture } from '../CanvasSpriteTypes';

interface CastProgressTrait {
  isCasting(): boolean;
  getProgress(): number;
}

interface UnitCastBarThreeRuntime {
  Texture: new (image: HTMLCanvasElement) => CanvasSpriteTexture;
  MeshBasicMaterial: new (parameters: { map: CanvasSpriteTexture; side: unknown; transparent: boolean; depthTest: boolean; flatShading: boolean }) => CanvasSpriteMaterial;
  Mesh: new (geometry: CanvasSpriteGeometry, material: CanvasSpriteMaterial) => CanvasSpriteMesh;
  NearestFilter: unknown;
  DoubleSide: unknown;
}

const ThreeRuntime = THREE as never as UnitCastBarThreeRuntime;

export class UnitCastBarSprite {
  private castProgressTrait: CastProgressTrait;
  private camera: CanvasSpriteCamera;
  private barWidth: number;
  private screenOffsetX: number;
  private screenOffsetY: number;
  private worldOffsetY: number;
  private ctx: CanvasRenderingContext2D | undefined;
  private texture: CanvasSpriteTexture | undefined;
  private mesh: CanvasSpriteMesh | undefined;
  private lastBarWidth: number | undefined;

  constructor(castProgressTrait: CastProgressTrait, camera: CanvasSpriteCamera, barWidth: number, screenOffsetX: number, screenOffsetY: number, worldOffsetY: number) {
    this.castProgressTrait = castProgressTrait;
    this.camera = camera;
    this.barWidth = barWidth;
    this.screenOffsetX = screenOffsetX;
    this.screenOffsetY = screenOffsetY;
    this.worldOffsetY = worldOffsetY;
  }

  get3DObject(): CanvasSpriteMesh | undefined { return this.mesh; }

  create3DObject(): void {
    if (this.mesh) return;
    const canvas = document.createElement('canvas');
    canvas.width = this.barWidth + 2;
    canvas.height = 4;
    this.ctx = canvas.getContext('2d', { alpha: true }) as CanvasRenderingContext2D;
    const texture = (this.texture = new ThreeRuntime.Texture(canvas));
    texture.minFilter = ThreeRuntime.NearestFilter;
    texture.magFilter = ThreeRuntime.NearestFilter;
    texture.flipY = true;
    const geometry = SpriteUtils.createSpriteGeometry({ texture, camera: this.camera, align: { x: 0, y: -1 }, scale: Coords.ISO_WORLD_SCALE }) as CanvasSpriteGeometry;
    const material = new ThreeRuntime.MeshBasicMaterial({ map: texture, side: ThreeRuntime.DoubleSide, transparent: true, depthTest: false, flatShading: true });
    const mesh = (this.mesh = new ThreeRuntime.Mesh(geometry, material));
    mesh.matrixAutoUpdate = false;
    mesh.renderOrder = 999998;
    const offset = Coords.screenDistanceToWorld(this.screenOffsetX, this.screenOffsetY);
    mesh.position.x = offset.x;
    mesh.position.y = this.worldOffsetY;
    mesh.position.z = offset.y;
    mesh.updateMatrix();
    mesh.visible = false;
  }

  update(_time: number, _delta?: number): void {
    if (!this.mesh || !this.ctx || !this.texture) return;
    const barWidth = this.castProgressTrait.isCasting() ? this.getFillWidth(this.castProgressTrait.getProgress()) : undefined;
    if (this.lastBarWidth !== barWidth) {
      this.lastBarWidth = barWidth;
      if (barWidth !== undefined) { this.redraw(barWidth); this.texture.needsUpdate = true; }
      this.mesh.visible = barWidth !== undefined;
    }
  }

  redraw(width: number): void {
    if (!this.ctx) return;
    this.ctx.clearRect(0, 0, this.barWidth + 2, 4);
    this.ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    this.ctx.fillRect(0, 0, this.barWidth + 2, 4);
    if (0 < width) { this.ctx.fillStyle = 'cyan'; this.ctx.fillRect(1, 1, width, 2); }
  }

  getFillWidth(progress: number): number { return clamp(Math.ceil(this.barWidth * progress), 1, this.barWidth); }
  dispose(): void { this.texture?.dispose(); this.mesh?.material.dispose(); this.mesh?.geometry.dispose(); }
}
