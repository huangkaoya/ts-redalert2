import { CanvasSpriteBuilder } from '../../engine/renderable/builder/CanvasSpriteBuilder';
import type { CanvasSpriteCamera } from '../../engine/renderable/CanvasSpriteTypes';
import type { Palette } from '../../data/Palette';
import type { ShpFileLike } from '../../engine/gfx/ImageUtils';
import type { EventListener } from '../../util/event';
import { HtmlContainer } from '../HtmlContainer';
import { ShpSpriteBatch } from '../ShpSpriteBatch';
import type { ShpSpriteBatchProps } from '../ShpSpriteBatch';
import { UiObject } from '../UiObject';
import type { UiObjectEventHandler, UiObjectEventName, UiObjectPointerEvents } from '../UiObject';
import { UiObjectSprite } from '../UiObjectSprite';
import { renderJsx } from './jsx';
import type { JsxElement, JsxIntrinsicRenderResult, JsxIntrinsicRenderers, JsxProps, JsxRenderable, JsxUiObject } from './JsxTypes';

interface JsxRendererImageCollection {
  get(name: string): ShpFileLike | undefined;
}

interface JsxRendererPaletteCollection {
  get(name: string): Palette | undefined;
}

type JsxRendererCamera = ThreeOrthographicCameraLike & CanvasSpriteCamera;

interface JsxRendererEventProps extends JsxProps {
  onClick?: UiObjectEventHandler;
  onDoubleClick?: UiObjectEventHandler;
  onMouseDown?: UiObjectEventHandler;
  onMouseEnter?: UiObjectEventHandler;
  onMouseLeave?: UiObjectEventHandler;
  onMouseOut?: UiObjectEventHandler;
  onMouseOver?: UiObjectEventHandler;
  onMouseUp?: UiObjectEventHandler;
  onMouseMove?: UiObjectEventHandler;
  onWheel?: UiObjectEventHandler;
}

interface JsxRendererBaseProps extends JsxRendererEventProps {
  x?: number;
  y?: number;
  zIndex?: number;
  hidden?: boolean;
  onFrame?: EventListener<number>;
}

interface JsxRendererSpriteProps extends JsxRendererBaseProps {
  image?: string | ShpFileLike;
  palette?: string | Palette;
  images?: HTMLCanvasElement[];
  alignX?: number;
  alignY?: number;
  frame?: number;
  animationRunner?: Parameters<UiObjectSprite['setAnimationRunner']>[0];
  opacity?: number;
  transparent?: boolean;
  tooltip?: string | undefined;
  static?: boolean;
}

interface JsxRendererSpriteBatchProps extends JsxProps {
  children?: JsxElement | JsxElement[] | JsxElement[][];
}

interface JsxRendererContainerProps extends JsxRendererBaseProps {
  width?: number;
  height?: number;
}

type JsxRendererMeshEventProps = Pick<
  JsxRendererEventProps,
  | 'onClick'
  | 'onDoubleClick'
  | 'onMouseDown'
  | 'onMouseEnter'
  | 'onMouseLeave'
  | 'onMouseOut'
  | 'onMouseOver'
  | 'onMouseUp'
  | 'onMouseMove'
  | 'onWheel'
>;

interface JsxRendererMeshProps extends JsxRendererMeshEventProps {
  x?: number;
  y?: number;
  zIndex?: number;
  hidden?: boolean;
  children?: ThreeObject3DLike;
  [key: string]: unknown;
}

const listenerProps: Record<UiObjectEventName, keyof JsxRendererEventProps> = {
  click: 'onClick',
  dblclick: 'onDoubleClick',
  mousedown: 'onMouseDown',
  mouseenter: 'onMouseEnter',
  mouseleave: 'onMouseLeave',
  mouseout: 'onMouseOut',
  mouseover: 'onMouseOver',
  mouseup: 'onMouseUp',
  mousemove: 'onMouseMove',
  wheel: 'onWheel',
};

function hasCanvasImages(props: JsxRendererSpriteProps): props is JsxRendererSpriteProps & { images: HTMLCanvasElement[] } {
  return !!props.images;
}

export class JsxRenderer {
  readonly jsxIntrinsicRenderers: JsxIntrinsicRenderers;

  constructor(
    private readonly images: JsxRendererImageCollection,
    private readonly palettes: JsxRendererPaletteCollection,
    private camera: JsxRendererCamera,
    private readonly pointerEvents: UiObjectPointerEvents | undefined,
  ) {
    this.jsxIntrinsicRenderers = {
      sprite: (props) => this.renderSprite(props),
      'sprite-batch': (props) => this.renderSpriteBatch(props),
      container: (props) => this.renderContainer(props),
      mesh: (props) => this.renderMesh(props),
    };
  }

  private asJsxUiObject(object: UiObject): JsxUiObject {
    return object;
  }

  private renderSprite(props: JsxProps): JsxIntrinsicRenderResult {
    const spriteProps = props as JsxRendererSpriteProps;
    let sprite: UiObjectSprite;
    if (hasCanvasImages(spriteProps)) {
      const builder = new CanvasSpriteBuilder(spriteProps.images, this.camera);
      builder.setAlign(spriteProps.alignX ?? 0, spriteProps.alignY ?? 0);
      sprite = new UiObjectSprite(builder);
    } else {
      const image = typeof spriteProps.image === 'string' ? this.getImage(spriteProps.image) : spriteProps.image;
      const palette = typeof spriteProps.palette === 'string' ? this.getPalette(spriteProps.palette) : spriteProps.palette;
      sprite = UiObjectSprite.fromShpFile(image as ShpFileLike, palette as Palette, this.camera);
    }
    if (this.pointerEvents) sprite.setPointerEvents(this.pointerEvents);
    this.setupListeners(sprite, spriteProps);
    if (spriteProps.onFrame) sprite.onFrame.subscribe(spriteProps.onFrame);
    sprite.setPosition(spriteProps.x || 0, spriteProps.y || 0);
    if (spriteProps.frame !== undefined) sprite.setFrame(spriteProps.frame);
    if (spriteProps.animationRunner) sprite.setAnimationRunner(spriteProps.animationRunner);
    if (spriteProps.hidden) sprite.setVisible(false);
    if (spriteProps.zIndex) sprite.setZIndex(spriteProps.zIndex);
    if (spriteProps.opacity !== undefined) sprite.setOpacity(spriteProps.opacity);
    if (spriteProps.transparent !== undefined) sprite.setTransparent(spriteProps.transparent);
    if (spriteProps.tooltip !== undefined) sprite.setTooltip(spriteProps.tooltip);
    return { obj: this.asJsxUiObject(sprite) };
  }

  private renderSpriteBatch(props: JsxProps): JsxIntrinsicRenderResult {
    const batchProps = props as JsxRendererSpriteBatchProps;
    const children = (batchProps.children
      ? (Array.isArray(batchProps.children) ? batchProps.children.flat() : [batchProps.children])
      : []) as JsxElement[];
    const staticSprites: ShpSpriteBatchProps[] = [];
    const otherChildren: JsxElement[] = [];
    for (const child of children) {
      const childProps = child.props as JsxRendererSpriteProps;
      if (child.type === 'sprite' && childProps.static && !hasCanvasImages(childProps)) staticSprites.push(childProps as ShpSpriteBatchProps);
      else otherChildren.push(child);
    }
    return {
      obj: this.asJsxUiObject(new ShpSpriteBatch(staticSprites, (name) => this.getImage(name), (name) => this.getPalette(name), this.camera)),
      children: [...otherChildren],
    };
  }

  private renderContainer(props: JsxProps): JsxIntrinsicRenderResult {
    const containerProps = props as JsxRendererContainerProps;
    const container = new UiObject(new THREE.Object3D(), new HtmlContainer());
    if (this.pointerEvents) container.setPointerEvents(this.pointerEvents);
    this.setupListeners(container, containerProps);
    if (containerProps.onFrame) container.onFrame.subscribe(containerProps.onFrame);
    if (containerProps.hidden) container.setVisible(false);
    if (containerProps.zIndex) container.setZIndex(containerProps.zIndex);
    container.setPosition(containerProps.x || 0, containerProps.y || 0);
    container.getHtmlContainer()?.setSize(containerProps.width || 0, containerProps.height || 0);
    return { obj: this.asJsxUiObject(container) };
  }

  private renderMesh(props: JsxProps): JsxIntrinsicRenderResult {
    const meshProps = props as JsxRendererMeshProps;
    const mesh = new UiObject(meshProps.children);
    if (this.pointerEvents) mesh.setPointerEvents(this.pointerEvents);
    this.setupListeners(mesh, meshProps);
    mesh.setPosition(meshProps.x || 0, meshProps.y || 0);
    if (meshProps.zIndex) mesh.setZIndex(meshProps.zIndex);
    if (meshProps.hidden) mesh.setVisible(false);
    return { obj: this.asJsxUiObject(mesh) };
  }

  private setupListeners(object: UiObject, props: JsxRendererEventProps): void {
    Object.keys(listenerProps).forEach((eventName) => {
      const handler = props[listenerProps[eventName]] as UiObjectEventHandler | undefined;
      if (handler) object.addEventListener(eventName, handler);
    });
  }

  setCamera(camera: JsxRendererCamera): void {
    this.camera = camera;
  }

  getCamera(): JsxRendererCamera {
    return this.camera;
  }

  getImage(name: string): ShpFileLike {
    const image = this.images.get(name);
    if (!image) throw new Error(`Missing image "${name}"`);
    return image;
  }

  getPalette(name: string): Palette {
    const palette = this.palettes.get(name);
    if (!palette) throw new Error(`Missing palette "${name}"`);
    return palette;
  }

  render(element: JsxRenderable): JsxUiObject[] {
    return renderJsx(element, this.jsxIntrinsicRenderers);
  }
}
