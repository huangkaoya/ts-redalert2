import { HtmlContainer } from '../HtmlContainer';
import { UiObject } from '../UiObject';
import { UiComponent } from '../jsx/UiComponent';
import { jsx } from '../jsx/jsx';
import type { JsxElement } from '../jsx/JsxTypes';
import { CanvasUtils } from '../../engine/gfx/CanvasUtils';
import type { DrawTextOptions } from '../../engine/gfx/CanvasUtils';
import { SpriteUtils } from '../../engine/gfx/SpriteUtils';

type UiTextColor = DrawTextOptions['color'];
type UiTextClickHandler = (...args: unknown[]) => unknown;

export interface UiTextProps {
  value: string;
  width: number;
  height: number;
  x?: number;
  y?: number;
  zIndex?: number;
  textAlign?: CanvasTextAlign;
  textColor?: UiTextColor;
  onClick?: UiTextClickHandler;
}

interface UiTextTexture extends ThreeTextureLike {
  dispose(): void;
}

interface UiTextGeometry {
  translate(x: number, y: number, z: number): UiTextGeometry;
  dispose(): void;
}

interface UiTextMaterial {
  dispose(): void;
}

interface UiTextMesh {
  geometry: UiTextGeometry;
  material: UiTextMaterial;
  frustumCulled: boolean;
}

interface UiTextThreeRuntime {
  Object3D: new () => ThreeObject3DLike;
  Texture: new (image: HTMLCanvasElement) => UiTextTexture;
  MeshBasicMaterial: new (parameters: { map: UiTextTexture; side: unknown; transparent: boolean }) => UiTextMaterial;
  Mesh: new (geometry: UiTextGeometry, material: UiTextMaterial) => UiTextMesh;
  NearestFilter: unknown;
  DoubleSide: unknown;
}

interface UiTextSpriteUtils {
  createRectGeometry(width: number, height: number): UiTextGeometry;
  addRectUvs(
    geometry: UiTextGeometry,
    textureArea: { x: number; y: number; width: number; height: number },
    textureSize: { width: number; height: number },
  ): void;
}

type UiTextMeshJsxFactory = (
  type: 'mesh',
  props: { zIndex: number | undefined; onClick: UiTextClickHandler | undefined },
  child: UiTextMesh,
) => JsxElement;

const ThreeRuntime = THREE as UiTextThreeRuntime;
const TextSpriteUtils = SpriteUtils as UiTextSpriteUtils;
const uiTextJsx = jsx as UiTextMeshJsxFactory;

export class UiText extends UiComponent<UiTextProps, UiObject> {
  declare private value: string;
  declare private textAlign: CanvasTextAlign | undefined;
  declare private ctx: CanvasRenderingContext2D;
  declare private texture: UiTextTexture;
  declare private mesh: UiTextMesh;

  constructor(props: UiTextProps) {
    super(props);
    // UiComponent creates the UI object in super(), so keep these assignments after it.
    this.value = this.props.value;
    this.textAlign = this.props.textAlign;
  }

  createUiObject(): UiObject {
    const uiObject = new UiObject(new ThreeRuntime.Object3D(), new HtmlContainer());
    uiObject.setPosition(this.props.x || 0, this.props.y || 0);
    const { width, height } = this.props;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    this.ctx = canvas.getContext('2d', {
      alpha: true,
    }) as CanvasRenderingContext2D;
    this.texture = this.createTexture(canvas);
    this.updateTexture(this.value, this.textAlign, this.props.textColor);
    this.mesh = this.createMesh(width, height);
    return uiObject;
  }

  createTexture(canvas: HTMLCanvasElement): UiTextTexture {
    const texture = new ThreeRuntime.Texture(canvas);
    texture.needsUpdate = true;
    texture.flipY = false;
    texture.minFilter = ThreeRuntime.NearestFilter;
    texture.magFilter = ThreeRuntime.NearestFilter;
    return texture;
  }

  createMesh(width: number, height: number): UiTextMesh {
    const geometry = TextSpriteUtils.createRectGeometry(width, height);
    TextSpriteUtils.addRectUvs(
      geometry,
      {
        x: 0,
        y: 0,
        width,
        height,
      },
      {
        width,
        height,
      },
    );
    geometry.translate(width / 2, height / 2, 0);
    const material = new ThreeRuntime.MeshBasicMaterial({
      map: this.texture,
      side: ThreeRuntime.DoubleSide,
      transparent: true,
    });
    const mesh = new ThreeRuntime.Mesh(geometry, material);
    mesh.frustumCulled = false;
    return mesh;
  }

  defineChildren(): JsxElement {
    return uiTextJsx(
      'mesh',
      {
        zIndex: this.props.zIndex,
        onClick: this.props.onClick,
      },
      this.mesh,
    );
  }

  updateTexture(value: string, textAlign: CanvasTextAlign | undefined, textColor: UiTextColor): void {
    this.ctx.clearRect(0, 0, this.props.width, this.props.height);
    CanvasUtils.drawText(this.ctx, value, 0, 0, {
      color: textColor,
      fontFamily: "'Fira Sans Condensed', Arial, sans-serif",
      fontSize: 12,
      fontWeight: '500',
      paddingTop: 6,
      textAlign: textAlign ?? 'center',
      width: this.props.width,
      height: this.props.height,
    });
    this.texture.needsUpdate = true;
  }

  setValue(value: string): void {
    if (this.value !== value) {
      this.value = value;
      this.updateTexture(value, this.textAlign, this.props.textColor);
    }
  }

  setTextAlign(textAlign: CanvasTextAlign): void {
    if (textAlign !== this.textAlign) {
      this.textAlign = textAlign;
      this.updateTexture(this.value, textAlign, this.props.textColor);
    }
  }

  onDispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.texture.dispose();
  }
}
