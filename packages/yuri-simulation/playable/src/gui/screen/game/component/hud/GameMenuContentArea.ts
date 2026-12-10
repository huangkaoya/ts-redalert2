import type { ShpFile } from '../../../../../data/ShpFile';
import * as EngineModule from '../../../../../engine/Engine';
import { EngineType } from '../../../../../engine/EngineType';
import { SpriteUtils } from '../../../../../engine/gfx/SpriteUtils';
import { SideType } from '../../../../../game/SideType';
import { HtmlContainer } from '../../../../HtmlContainer';
import type { LazyHtmlElement } from '../../../../LazyHtmlElement';
import { UiObject } from '../../../../UiObject';
import { jsx } from '../../../../jsx/jsx';
import { UiComponent } from '../../../../jsx/UiComponent';
import type { JsxRenderable } from '../../../../jsx/JsxTypes';
import './PortraitGameMenu.css';

type GameMenuContentAreaUiObject = UiObject;

interface GameMenuContentAreaProps {
  viewport: ScreenRect;
  screenSize: ScreenRect;
  hidden?: boolean;
  portrait?: boolean;
  sideType: SideType;
  images: { get(name: string): ShpFile | undefined };
  innerRef?: (element: GameMenuContentAreaUiObject) => void;
}

type JsxFactory = (type: string, props: Record<string, unknown> | null, ...children: unknown[]) => JsxRenderable;

interface GameMenuMask {
  frustumCulled: boolean;
}

interface ThreeGameMenuRuntime {
  readonly DoubleSide: number;
  MeshBasicMaterial: new (parameters: {
    color: number;
    opacity: number;
    transparent: boolean;
    side: number;
  }) => unknown;
  Mesh: new (geometry: ThreeBufferGeometryLike, material: unknown) => GameMenuMask;
}

const Engine: { getActiveEngine(): EngineType } = EngineModule.Engine;
const gameMenuJsx = jsx as JsxFactory;
const ThreeRuntime = THREE as never as ThreeGameMenuRuntime;

export function getPortraitMenuContentLayout(viewport: ScreenRect): ScreenRect {
  const availableWidth = viewport.width - 24;
  const availableHeight = viewport.height - 24;
  if (availableWidth <= 0 || availableHeight <= 0) {
    throw new RangeError('Portrait menu needs a viewport larger than its insets');
  }
  return {
    x: 12,
    y: 12,
    width: availableWidth,
    height: availableHeight,
  };
}

class PortraitMenuHtmlContainer extends HtmlContainer {
  constructor() {
    super();
    const element = document.createElement('div');
    element.className = 'ra2web-portrait-menu-content';
    element.dataset.menuScale = '1';
    element.dataset.menuLayout = 'responsive';
    this.setElement(element);
  }

  updateMode(): void {
    super.updateMode();
    const element = this.getElement();
    if (element) {
      element.style.overflowX = 'hidden';
      element.style.overflowY = 'auto';
    }
  }

  renderChild(child: LazyHtmlElement): void {
    super.renderChild(child);
    const element = this.getElement();
    if (element) element.scrollTop = 0;
  }
}

class PortraitMenuContent extends UiComponent<ScreenRect, UiObject> {
  createUiObject(layout: ScreenRect): UiObject {
    const html = new PortraitMenuHtmlContainer();
    html.setSize(layout.width, layout.height);
    const object = new UiObject(new THREE.Object3D(), html);
    object.setPosition(layout.x, layout.y);
    object.setZIndex(1);
    return object;
  }
}

export class GameMenuContentArea extends UiComponent<GameMenuContentAreaProps, GameMenuContentAreaUiObject> {
  createUiObject({ viewport, hidden }: GameMenuContentAreaProps): GameMenuContentAreaUiObject {
    const uiObject = new UiObject(new THREE.Object3D(), new HtmlContainer());
    uiObject.setPosition(viewport.x, viewport.y);
    uiObject.getHtmlContainer()!.setSize(viewport.width, viewport.height);
    uiObject.setVisible(!hidden);
    return uiObject;
  }

  defineChildren(): JsxRenderable {
    const { viewport, screenSize, sideType, images, innerRef } = this.props;
    if (this.props.portrait) {
      return gameMenuJsx(
        'fragment',
        null,
        gameMenuJsx('mesh', null, this.createMask(viewport)),
        jsx(PortraitMenuContent, {
          ...getPortraitMenuContentLayout(viewport),
          ref: (content: PortraitMenuContent) => innerRef?.(content.getUiObject()),
        }),
      );
    }
    let size = 'lg';
    if (screenSize.width < 1024 || screenSize.height < 768) size = 'md';
    if (screenSize.width < 800 || screenSize.height < 600) size = 'sm';
    const isYuriThirdSide = Engine.getActiveEngine() === EngineType.YurisRevenge && sideType === SideType.ThirdSide;
    const imageName = isYuriThirdSide ? `bkgd${size}y.shp` : `bkgd${size}.shp`;
    const palette = isYuriThirdSide ? 'uibkgdy.pal' : 'uibkgd.pal';
    const image = images.get(imageName);
    const x = image ? (viewport.width - image.width) / 2 : 0;
    const y = image ? (viewport.height - image.height) / 2 : 0;
    const width = (image ?? viewport).width;
    const height = (image ?? viewport).height;
    return gameMenuJsx(
      'fragment',
      null,
      gameMenuJsx('mesh', null, this.createMask(viewport)),
      gameMenuJsx(
        'container',
        { zIndex: 1, x, y, width, height, ref: innerRef },
        image && gameMenuJsx('sprite', { image, palette }),
      ),
    );
  }

  private createMask(viewport: ScreenRect): GameMenuMask {
    const geometry = SpriteUtils.createRectGeometry(viewport.width, viewport.height);
    geometry.translate(viewport.width / 2, viewport.height / 2, 0);
    const material = new ThreeRuntime.MeshBasicMaterial({
      color: 0,
      opacity: 0.75,
      transparent: true,
      side: ThreeRuntime.DoubleSide,
    });
    const mesh = new ThreeRuntime.Mesh(geometry, material);
    mesh.frustumCulled = false;
    return mesh;
  }
}
