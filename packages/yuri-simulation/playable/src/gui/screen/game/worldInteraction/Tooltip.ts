import { UiObject } from '../../../UiObject';
import { SpriteUtils } from '../../../../engine/gfx/SpriteUtils';
import { CanvasUtils } from '../../../../engine/gfx/CanvasUtils';

interface TooltipPointer {
  getPosition(): Point2;
}

interface TooltipTexture extends ThreeTextureLike {
  image: { width: number; height: number };
  dispose(): void;
}

interface TooltipMaterial {
  dispose(): void;
}

interface TooltipMesh extends ThreeObject3DLike {
  frustumCulled: boolean;
  geometry: ThreeBufferGeometryLike;
  material: TooltipMaterial;
}

interface TooltipThreeRuntime {
  Texture: new (image: HTMLCanvasElement) => TooltipTexture;
  MeshBasicMaterial: new (parameters: { map: TooltipTexture; side: unknown }) => TooltipMaterial;
  Mesh: new (geometry: ThreeBufferGeometryLike, material: TooltipMaterial) => TooltipMesh;
  NearestFilter: unknown;
  DoubleSide: unknown;
}

const ThreeRuntime = THREE as never as TooltipThreeRuntime;

export class Tooltip extends UiObject {
  private texture: TooltipTexture | undefined;
  private mesh: TooltipMesh | undefined;

  constructor(
    private text: string,
    private color: string,
    private pointer: TooltipPointer,
    private viewport: ScreenRect,
  ) {
    super(new THREE.Object3D());
  }

  create3DObject(): void {
    if (!this.mesh) {
      const object = this.get3DObject()!;
      const texture = (this.texture = this.createTexture(this.text, this.color));
      const size = { width: texture.image.width, height: texture.image.height };
      const mesh = (this.mesh = this.createMesh(texture, size.width, size.height));
      const position = this.computePosition(this.pointer, this.viewport, size);
      mesh.position.x = position.x;
      mesh.position.y = position.y;
      object.add(mesh);
      mesh.updateMatrix();
    }
    super.create3DObject();
  }

  private createMesh(texture: TooltipTexture, width: number, height: number): TooltipMesh {
    const geometry = SpriteUtils.createRectGeometry(width, height);
    SpriteUtils.addRectUvs(
      geometry,
      { x: 0, y: 0, width, height },
      { width, height },
    );
    geometry.translate(width / 2, height / 2, 0);
    const material = new ThreeRuntime.MeshBasicMaterial({ map: texture, side: ThreeRuntime.DoubleSide });
    const mesh = new ThreeRuntime.Mesh(geometry, material);
    mesh.matrixAutoUpdate = false;
    mesh.frustumCulled = false;
    return mesh;
  }

  private createTexture(text: string, color: string): TooltipTexture {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 0;
    const context = canvas.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
    let textHeight = 0;
    for (const line of text.split('\n')) {
      const bounds = CanvasUtils.drawText(context, line, 0, textHeight, {
        color,
        fontFamily: "'Fira Sans Condensed', Arial, sans-serif",
        fontSize: 12,
        fontWeight: '500',
        paddingTop: 5,
        paddingBottom: 5,
        paddingLeft: 2,
        paddingRight: 4,
        autoEnlargeCanvas: true,
      });
      textHeight += bounds.height;
    }
    const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
    canvas.width += 1;
    canvas.height += 1;
    context.putImageData(imageData, 1, 1);
    context.globalCompositeOperation = 'destination-over';
    context.fillStyle = 'black';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.globalCompositeOperation = 'source-over';
    context.strokeStyle = color;
    context.strokeRect(0.5, 0.5, canvas.width - 1, canvas.height - 1);
    const texture = new ThreeRuntime.Texture(canvas);
    texture.minFilter = ThreeRuntime.NearestFilter;
    texture.magFilter = ThreeRuntime.NearestFilter;
    texture.needsUpdate = true;
    texture.flipY = false;
    return texture;
  }

  private computePosition(pointer: TooltipPointer, viewport: ScreenRect, size: { width: number; height: number }): Point2 {
    const position = { ...pointer.getPosition() };
    if (position.x + 20 + size.width > viewport.x + viewport.width) position.x -= 20 + size.width;
    else position.x += 20;
    if (position.y + 20 + size.height > viewport.x + viewport.height) position.y -= 20 + size.height;
    else position.y += 20;
    return position;
  }

  destroy(): void {
    super.destroy();
    this.texture?.dispose();
    if (this.mesh) {
      this.mesh.material.dispose();
      this.mesh.geometry.dispose();
    }
  }
}
