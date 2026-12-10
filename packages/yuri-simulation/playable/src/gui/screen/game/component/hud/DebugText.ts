import { jsx } from '../../../../jsx/jsx';
import { UiObject } from '../../../../UiObject';
import { UiComponent } from '../../../../jsx/UiComponent';
import { HtmlContainer } from '../../../../HtmlContainer';
import { SpriteUtils } from '../../../../../engine/gfx/SpriteUtils';
import { CanvasUtils } from '../../../../../engine/gfx/CanvasUtils';
import type { CanvasSpriteMaterial, CanvasSpriteMesh, CanvasSpriteTexture } from '../../../../../engine/renderable/CanvasSpriteTypes';

interface DebugTextColor {
  r: number;
  g: number;
  b: number;
  getHexString(): string;
}

interface DebugTextProps {
  x?: number;
  y?: number;
  width: number;
  height: number;
  zIndex?: number;
  text: { value: string };
  visible: { value: boolean };
  color: DebugTextColor;
}

interface DebugTextThreeRuntime {
  Texture: new (canvas: HTMLCanvasElement) => CanvasSpriteTexture;
  MeshBasicMaterial: new (parameters: { map: CanvasSpriteTexture; side: unknown; transparent: boolean }) => CanvasSpriteMaterial;
  Mesh: new (geometry: ThreeBufferGeometryLike, material: CanvasSpriteMaterial) => CanvasSpriteMesh;
  NearestFilter: unknown;
  DoubleSide: unknown;
}

const ThreeRuntime = THREE as never as DebugTextThreeRuntime;

export class DebugText extends UiComponent<DebugTextProps, UiObject> {
  private ctx!: CanvasRenderingContext2D;
  private texture!: CanvasSpriteTexture;
  private mesh!: CanvasSpriteMesh;
  private lastUpdate: number | undefined;
  private lastText: string | undefined;

  createUiObject(): UiObject {
    const object = new UiObject(new THREE.Object3D(), new HtmlContainer());
    object.setPosition(this.props.x || 0, this.props.y || 0);
    const canvas = document.createElement('canvas');
    canvas.width = this.props.width;
    canvas.height = this.props.height;
    this.ctx = canvas.getContext('2d', { alpha: true }) as CanvasRenderingContext2D;
    this.texture = this.createTexture(canvas);
    this.mesh = this.createMesh(this.props.width, this.props.height);
    return object;
  }

  private createTexture(canvas: HTMLCanvasElement): CanvasSpriteTexture {
    const texture = new ThreeRuntime.Texture(canvas);
    texture.needsUpdate = true;
    texture.flipY = false;
    texture.minFilter = ThreeRuntime.NearestFilter;
    texture.magFilter = ThreeRuntime.NearestFilter;
    return texture;
  }

  private createMesh(width: number, height: number): CanvasSpriteMesh {
    const spriteGeometry = SpriteUtils.createRectGeometry(width, height);
    SpriteUtils.addRectUvs(spriteGeometry, { x: 0, y: 0, width, height }, { width, height });
    spriteGeometry.translate(width / 2, height / 2, 0);
    const material = new ThreeRuntime.MeshBasicMaterial({ map: this.texture, side: ThreeRuntime.DoubleSide, transparent: true });
    const mesh = new ThreeRuntime.Mesh(spriteGeometry, material);
    mesh.frustumCulled = false;
    return mesh;
  }

  defineChildren() {
    return jsx('mesh', { zIndex: this.props.zIndex }, this.mesh);
  }

  onFrame(time: number): void {
    if (!this.lastUpdate || time - this.lastUpdate >= 1000 / 30) {
      this.lastUpdate = time;
      const text = this.props.text.value;
      const object = this.getUiObject();
      if (this.props.visible.value !== object.isVisible()) object.setVisible(this.props.visible.value);
      if (this.lastText !== text) {
        this.lastText = text;
        this.drawLines(text.split(/\r?\n/g));
      }
    }
  }

  private drawLines(lines: string[]): void {
    this.ctx.clearRect(0, 0, this.props.width, this.props.height);
    const charactersPerLine = Math.max(1, Math.floor((110 * this.props.width) / 600));
    let offset = 0;
    for (const line of lines) {
      for (const wrappedLine of this.wrapText(line, charactersPerLine)) offset += this.drawLine(wrappedLine, this.props.color, offset);
    }
    this.texture.needsUpdate = true;
  }

  private drawLine(text: string, color: DebugTextColor, offset: number): number {
    const textColor = 0.5 < 0.299 * color.r + 0.587 * color.g + 0.114 * color.b ? 'black' : 'white';
    return CanvasUtils.drawText(this.ctx, text, 0, offset, {
      color: '#' + color.getHexString(),
      outlineColor: textColor,
      outlineWidth: 2,
      fontFamily: "'Fira Sans Condensed', Arial, sans-serif",
      fontSize: 12,
      fontWeight: '400',
      paddingTop: 6,
      height: 20,
      paddingLeft: 4,
      paddingRight: 4,
    }).height;
  }

  private wrapText(text: string, maxLength: number): string[] {
    const wrapped: string[] = [];
    while (text.length > maxLength) {
      let breakAt = text.slice(0, maxLength).search(/\s[^\s]*$/);
      if (breakAt === -1 || breakAt === 0) breakAt = Math.min(text.length, Math.max(1, maxLength));
      wrapped.push(text.substr(0, breakAt));
      text = text.slice(breakAt);
    }
    if (text.length) wrapped.push(text);
    return wrapped;
  }

  onDispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.texture.dispose();
  }
}
