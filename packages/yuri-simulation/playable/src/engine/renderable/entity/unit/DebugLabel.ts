import { SpriteUtils } from '../../../gfx/SpriteUtils';
import { CanvasUtils } from '../../../gfx/CanvasUtils';
import { Coords } from '../../../../game/Coords';
import type { RenderableChild, RenderableChildObject } from '../../../gfx/RenderableContainer';
import type { CanvasSpriteCamera, CanvasSpriteGeometry, CanvasSpriteMaterial, CanvasSpriteMesh, CanvasSpriteTexture } from '../../CanvasSpriteTypes';

interface DebugLabelColor {
  r: number;
  g: number;
  b: number;
  getHexString(): string;
}

interface DebugLabelThreeRuntime {
  Color: new (color: number) => DebugLabelColor;
  Texture: new (image: HTMLCanvasElement) => CanvasSpriteTexture;
  MeshBasicMaterial: new (parameters: { map: CanvasSpriteTexture; side: unknown; transparent: boolean; depthTest: boolean; flatShading: boolean }) => CanvasSpriteMaterial;
  Mesh: new (geometry: CanvasSpriteGeometry, material: CanvasSpriteMaterial) => CanvasSpriteMesh;
  DoubleSide: unknown;
  NearestFilter: unknown;
}

const ThreeRuntime = THREE as never as DebugLabelThreeRuntime;

let __export_DebugLabel: typeof DebugLabel;
class DebugLabel implements RenderableChild {
  text: string;
  color: number;
  camera: CanvasSpriteCamera;
  texture: CanvasSpriteTexture | undefined;
  mesh: CanvasSpriteMesh | undefined;

  constructor(text: string, color: number, camera: CanvasSpriteCamera) {
    ((this.text = text), (this.color = color), (this.camera = camera));
  }

  get3DObject(): CanvasSpriteMesh | undefined { return this.mesh; }

  create3DObject(): void {
    if (!this.mesh) {
      const color = new ThreeRuntime.Color(this.color);
      const outlineColor = 0.5 < 0.299 * color.r + 0.587 * color.g + 0.114 * color.b ? 'black' : 'white';
      const texture = (this.texture = this.createTexture(this.text, '#' + color.getHexString(), outlineColor));
      this.mesh = this.createMesh(texture);
    }
  }

  createMesh(texture: CanvasSpriteTexture): CanvasSpriteMesh {
    const geometry = SpriteUtils.createSpriteGeometry({
      texture,
      camera: this.camera,
      align: { x: 0, y: -1 },
      offset: { x: 0, y: Coords.ISO_TILE_SIZE / 4 },
      scale: Coords.ISO_WORLD_SCALE,
    }) as CanvasSpriteGeometry;
    const material = new ThreeRuntime.MeshBasicMaterial({
      map: texture,
      side: ThreeRuntime.DoubleSide,
      transparent: true,
      depthTest: false,
      flatShading: true,
    });
    const mesh = new ThreeRuntime.Mesh(geometry, material);
    return ((mesh.matrixAutoUpdate = false), mesh);
  }

  createTexture(text: string, color: string, outlineColor: string): CanvasSpriteTexture {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 0;
    const context = canvas.getContext('2d') as CanvasRenderingContext2D;
    let y = 0;
    for (const line of text.split('\n')) {
      const bounds = CanvasUtils.drawText(context, line, 0, y, {
        color,
        outlineColor,
        outlineWidth: 2,
        fontFamily: "'Fira Sans Condensed', Arial, sans-serif",
        fontSize: 10,
        fontWeight: '400',
        paddingTop: 3,
        paddingBottom: 3,
        paddingLeft: 3,
        paddingRight: 3,
        autoEnlargeCanvas: true,
      });
      y += bounds.height;
    }
    const width = canvas.width;
    const height = canvas.height;
    const imageData = context.getImageData(0, 0, width, height);
    ((canvas.width += 1), (canvas.height += 1), context.putImageData(imageData, 1, 1));
    const texture = new ThreeRuntime.Texture(canvas);
    return ((texture.minFilter = ThreeRuntime.NearestFilter), (texture.magFilter = ThreeRuntime.NearestFilter), (texture.needsUpdate = true), (texture.flipY = true), texture);
  }

  update(_time: number, _delta: number): void {}

  dispose(): void {
    (this.texture?.dispose(), this.mesh?.material.dispose(), this.mesh?.geometry.dispose());
  }
}
__export_DebugLabel = DebugLabel;
export { __export_DebugLabel as DebugLabel };
