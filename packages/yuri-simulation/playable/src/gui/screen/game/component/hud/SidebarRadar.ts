import { jsx } from '../../../../jsx/jsx';
import { UiObject } from '../../../../UiObject';
import { UiObjectSprite } from '../../../../UiObjectSprite';
import { UiComponent } from '../../../../jsx/UiComponent';
import { HtmlContainer } from '../../../../HtmlContainer';
import { SidebarRadarAnimationRunner } from './SidebarRadarAnimRunner';
import { ShpBuilder } from '../../../../../engine/renderable/builder/ShpBuilder';
import { PORTRAIT_RADAR_CONTROLS_SIZE, PORTRAIT_RADAR_CONTROLS_GAP, PORTRAIT_RADAR_FRAME_SLICE } from './PortraitRadarLayout';
import type { ShpFile } from '../../../../../data/ShpFile';
import type { Palette } from '../../../../../data/Palette';
import type { Minimap } from '../Minimap';
import type { SidebarModel } from './viewmodel/SidebarModel';
import type { JsxRenderable } from '../../../../jsx/JsxTypes';

interface RadarSize {
  width: number;
  height: number;
}

interface PortraitRadarProps {
  camera: ThreeOrthographicCameraLike;
  frameUrl: string;
  frameSize: RadarSize;
  frameBorderWidth: number;
  minimapSize: RadarSize;
  minimapOffset: Point2;
  collapsedPosition: Point2;
  stateKey: SidebarModel;
  onRepairClick(): void;
  onSellClick(): void;
  onCollapsedChange(collapsed: boolean): void;
}

interface SidebarRadarProps {
  x?: number;
  y?: number;
  image: ShpFile;
  palette: Palette;
  zIndex: number;
  sidebarModel?: { readonly radarEnabled: boolean };
  portrait?: PortraitRadarProps;
}

interface RadarCoverLayout extends Point2, RadarSize {
  scale: number;
}

const collapsedByModel = new WeakMap<SidebarModel, boolean>();
const TOGGLE_SIZE = PORTRAIT_RADAR_CONTROLS_SIZE.height;
const TOGGLE_GAP = PORTRAIT_RADAR_CONTROLS_GAP;
const CONTROLS_WIDTH = PORTRAIT_RADAR_CONTROLS_SIZE.width;
export { PORTRAIT_RADAR_CONTROLS_SIZE } from './PortraitRadarLayout';

export function getPortraitRadarCoverLayout(image: RadarSize, portrait: PortraitRadarProps): RadarCoverLayout {
  if (image.width <= 0 || image.height <= 0 || portrait.minimapSize.width <= 0 || portrait.minimapSize.height <= 0) {
    throw new RangeError('Portrait radar requires positive SHP and interior dimensions');
  }
  const scale = Math.min(portrait.minimapSize.width / image.width, portrait.minimapSize.height / image.height);
  const width = image.width * scale;
  const height = image.height * scale;
  return {
    x: portrait.minimapOffset.x + (portrait.minimapSize.width - width) / 2,
    y: portrait.minimapOffset.y + (portrait.minimapSize.height - height) / 2,
    width,
    height,
    scale,
  };
}

interface RadarCoverProps extends RadarCoverLayout {
  image: ShpFile;
  palette: Palette;
  camera: ThreeOrthographicCameraLike;
  zIndex: number;
  animationRunner: SidebarRadarAnimationRunner;
}

class RadarCoverContainer extends UiComponent<RadarCoverProps, UiObject> {
  createUiObject(props: RadarCoverProps): UiObject {
    const scene = new THREE.Object3D();
    scene.name = 'portrait-radar-cover';
    scene.scale.set(props.scale, props.scale, 1);
    scene.updateMatrix();
    const object = new UiObject(scene);
    object.setPosition(props.x, props.y);
    // MergedSpriteMesh only applies translation. A dedicated SHP mesh retains
    // this portrait-only scale while sharing the original frames and palette.
    const builder = new ShpBuilder(props.image, props.palette, props.camera);
    builder.setBatched(false);
    builder.setOffset({ x: Math.floor(props.image.width / 2), y: Math.floor(props.image.height / 2) });
    const sprite = new UiObjectSprite(builder);
    sprite.setAnimationRunner(props.animationRunner);
    sprite.setZIndex(props.zIndex);
    object.add(sprite);
    return object;
  }
}

export class SidebarRadar extends UiComponent<SidebarRadarProps, UiObject> {
  private visible = true;
  private readonly coverAnimationRunner = new SidebarRadarAnimationRunner(this.props.image);
  private minimapContainer!: UiObject;
  private minimap: InstanceType<typeof Minimap> | undefined;
  private campaignMovie?: HTMLElement;
  private coverOpen: boolean | undefined;
  private coverTransitioning = false;
  private declare collapsed: boolean;
  private declare radarBody: UiObject;
  private declare rootElement: HTMLDivElement;
  private declare frameElement: HTMLDivElement;
  private declare controlsElement: HTMLDivElement;
  private declare repairButton: HTMLButtonElement;
  private declare sellButton: HTMLButtonElement;
  private declare toggleButton: HTMLButtonElement;

  createUiObject(): UiObject {
    const html = new HtmlContainer();
    const object = new UiObject(new THREE.Object3D(), html);
    const portrait = this.props.portrait;
    this.collapsed = portrait ? collapsedByModel.get(portrait.stateKey) ?? false : false;
    const position = this.getRadarPosition();
    object.setPosition(position.x, position.y);
    if (portrait) {
      const root = document.createElement('div');
      root.className = 'ra2web-portrait-radar';
      root.dataset.radarEnabled = String(this.props.sidebarModel?.radarEnabled ?? true);
      root.dataset.radarCollapsed = String(this.collapsed);
      root.dataset.radarInteriorX = String(portrait.minimapOffset.x);
      root.dataset.radarInteriorY = String(portrait.minimapOffset.y);
      root.dataset.radarInteriorWidth = String(portrait.minimapSize.width);
      root.dataset.radarInteriorHeight = String(portrait.minimapSize.height);
      root.style.pointerEvents = 'none';
      root.style.zIndex = String(this.props.zIndex);
      const frame = document.createElement('div');
      frame.className = 'ra2web-portrait-radar-frame';
      frame.style.width = `${portrait.frameSize.width}px`;
      frame.style.height = `${portrait.frameSize.height}px`;
      frame.style.display = this.collapsed ? 'none' : 'block';
      frame.style.boxSizing = 'border-box';
      frame.style.border = `${portrait.frameBorderWidth}px solid transparent`;
      frame.style.borderImageSource = `url("${portrait.frameUrl}")`;
      frame.style.borderImageSlice = String(PORTRAIT_RADAR_FRAME_SLICE);
      frame.style.borderImageWidth = `${portrait.frameBorderWidth}px`;
      frame.style.borderImageRepeat = 'stretch';
      frame.style.pointerEvents = 'none';
      const controls = document.createElement('div');
      controls.className = 'ra2web-portrait-radar-controls';
      controls.setAttribute('aria-label', '雷达与建筑操作');
      Object.assign(controls.style, {
        position: 'absolute',
        right: '0',
        top: `${this.collapsed ? 0 : portrait.frameSize.height + TOGGLE_GAP}px`,
        width: `${CONTROLS_WIDTH}px`,
        height: `${TOGGLE_SIZE}px`,
        display: 'flex',
        gap: `${TOGGLE_GAP}px`,
        pointerEvents: 'auto',
      });
      for (const eventName of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'mousedown', 'mouseup', 'touchstart', 'touchmove', 'touchend', 'touchcancel', 'click']) {
        controls.addEventListener(eventName, (event) => event.stopPropagation());
      }
      const repair = this.createControlButton('维修', portrait.onRepairClick);
      repair.dataset.portraitAction = 'repair';
      repair.setAttribute('aria-label', '维修建筑');
      this.updateActionState(repair, portrait.stateKey.repairMode);
      const sell = this.createControlButton('售卖', portrait.onSellClick);
      sell.dataset.portraitAction = 'sell';
      sell.setAttribute('aria-label', '售卖建筑');
      this.updateActionState(sell, portrait.stateKey.sellMode);
      const button = this.createControlButton(this.collapsed ? '地图' : '收起', () => this.setCollapsed(!this.collapsed));
      button.dataset.portraitRadarToggle = '';
      button.setAttribute('aria-expanded', String(!this.collapsed));
      button.setAttribute('aria-label', this.collapsed ? '展开小地图' : '收起小地图');
      controls.appendChild(repair);
      controls.appendChild(sell);
      controls.appendChild(button);
      root.appendChild(frame);
      root.appendChild(controls);
      html.setElement(root);
      html.setSize(this.collapsed ? CONTROLS_WIDTH : portrait.frameSize.width, this.collapsed ? TOGGLE_SIZE : portrait.frameSize.height + TOGGLE_GAP + TOGGLE_SIZE);
      this.rootElement = root;
      this.frameElement = frame;
      this.controlsElement = controls;
      this.repairButton = repair;
      this.sellButton = sell;
      this.toggleButton = button;
      portrait.onCollapsedChange(this.collapsed);
    }
    return object;
  }

  private getRadarPosition(): Point2 {
    return this.props.portrait && this.collapsed
      ? this.props.portrait.collapsedPosition
      : { x: this.props.x ?? 0, y: this.props.y ?? 0 };
  }

  private createControlButton(label: string, onClick: () => void): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    Object.assign(button.style, {
      boxSizing: 'border-box',
      flex: `0 0 ${TOGGLE_SIZE}px`,
      width: `${TOGGLE_SIZE}px`,
      height: `${TOGGLE_SIZE}px`,
      padding: '0',
      border: '1px solid #8d8d80',
      borderRadius: '3px',
      background: 'linear-gradient(#3a4142, #171c1d)',
      boxShadow: 'inset 0 0 0 1px #101414, 0 2px 4px #0008',
      color: '#eee3b8',
      font: '600 13px Arial, "Microsoft YaHei", sans-serif',
      cursor: 'pointer',
      touchAction: 'manipulation',
      pointerEvents: 'auto',
      userSelect: 'none',
    });
    button.addEventListener('click', (event) => {
      event.stopPropagation();
      onClick();
    });
    return button;
  }

  private updateActionState(button: HTMLButtonElement, active: boolean): void {
    button.setAttribute('aria-pressed', String(active));
    button.style.borderColor = active ? '#eee3b8' : '#8d8d80';
    button.style.background = active ? 'linear-gradient(#64654b, #353c2b)' : 'linear-gradient(#3a4142, #171c1d)';
  }

  defineChildren(): JsxRenderable {
    const portrait = this.props.portrait;
    const cover = jsx('sprite', {
      image: this.props.image,
      palette: this.props.palette,
      zIndex: this.props.zIndex,
      animationRunner: this.coverAnimationRunner,
    });
    const minimap = jsx('container', {
      ref: (container: UiObject) => { this.minimapContainer = container; },
      hidden: true,
      x: portrait ? portrait.minimapOffset.x : 13,
      y: portrait ? portrait.minimapOffset.y : 0,
    });
    if (!portrait) return jsx('fragment', null, cover, minimap);
    const coverLayout = getPortraitRadarCoverLayout(this.props.image, portrait);
    this.rootElement.dataset.radarCoverWidth = String(coverLayout.width);
    this.rootElement.dataset.radarCoverHeight = String(coverLayout.height);
    this.rootElement.dataset.radarCoverScale = String(coverLayout.scale);
    if (this.props.image.filename !== undefined) this.rootElement.dataset.radarCoverSource = this.props.image.filename;
    return jsx('container', {
      hidden: this.collapsed,
      ref: (container: UiObject) => { this.radarBody = container; },
    },
      jsx('sprite', {
        images: [this.createFrameHitImage(portrait.frameSize)],
        x: portrait.frameSize.width / 2,
        y: portrait.frameSize.height / 2,
        zIndex: this.props.zIndex,
        opacity: 0,
        transparent: true,
        onMouseDown: (event: { stopPropagation(): void }) => event.stopPropagation(),
        onMouseUp: (event: { stopPropagation(): void }) => event.stopPropagation(),
        onClick: (event: { stopPropagation(): void }) => event.stopPropagation(),
      }),
      jsx(RadarCoverContainer, {
        ...coverLayout,
        image: this.props.image,
        palette: this.props.palette,
        camera: portrait.camera,
        zIndex: this.props.zIndex,
        animationRunner: this.coverAnimationRunner,
      }),
      minimap,
    );
  }

  private createFrameHitImage(size: RadarSize): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    canvas.width = size.width;
    canvas.height = size.height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Cannot create portrait radar hit surface');
    context.fillRect(0, 0, size.width, size.height);
    return canvas;
  }

  onFrame(): void {
    this.getUiObject().setVisible(this.visible);
    const radarEnabled = this.props.sidebarModel?.radarEnabled ?? true;
    if (radarEnabled !== this.coverOpen) {
      this.toggleCover(radarEnabled, this.coverOpen === undefined);
      this.coverOpen = radarEnabled;
    }
    if (this.coverAnimationRunner.isStopped()) {
      this.coverTransitioning = false;
      this.minimapContainer.setVisible(this.coverOpen! && !this.collapsed && !this.campaignMovie);
    }
    if (this.props.portrait) {
      this.updateActionState(this.repairButton, this.props.portrait.stateKey.repairMode);
      this.updateActionState(this.sellButton, this.props.portrait.stateKey.sellMode);
      this.rootElement.dataset.radarEnabled = String(radarEnabled);
      this.rootElement.dataset.radarCoverState = this.coverTransitioning ? (radarEnabled ? 'opening' : 'closing') : (radarEnabled ? 'open' : 'closed');
      this.rootElement.dataset.radarCoverFrame = String(this.coverAnimationRunner.getCurrentFrame());
    }
  }

  private toggleCover(open: boolean, skipAnimation = false): void {
    if (open) this.coverAnimationRunner.radarOn(skipAnimation);
    else this.coverAnimationRunner.radarOff(skipAnimation);
    this.coverTransitioning = !skipAnimation;
    this.minimapContainer.setVisible(!!skipAnimation && open && !this.collapsed && !this.campaignMovie);
  }

  setCollapsed(collapsed: boolean): void {
    const portrait = this.props.portrait;
    if (!portrait) throw new Error('Only portrait radar can be collapsed');
    if (this.collapsed === collapsed) return;
    this.collapsed = collapsed;
    collapsedByModel.set(portrait.stateKey, collapsed);
    this.radarBody.setVisible(!collapsed);
    this.minimapContainer.setVisible(!collapsed && this.coverOpen === true && !this.coverTransitioning && !this.campaignMovie);
    if (this.campaignMovie) this.campaignMovie.style.visibility = collapsed ? 'hidden' : 'visible';
    this.minimap?.setBlocksWorldInput(!collapsed);
    this.rootElement.dataset.radarCollapsed = String(collapsed);
    this.frameElement.style.display = collapsed ? 'none' : 'block';
    this.toggleButton.textContent = collapsed ? '地图' : '收起';
    this.toggleButton.setAttribute('aria-expanded', String(!collapsed));
    this.toggleButton.setAttribute('aria-label', collapsed ? '展开小地图' : '收起小地图');
    this.controlsElement.style.top = `${collapsed ? 0 : portrait.frameSize.height + TOGGLE_GAP}px`;
    this.getUiObject().getHtmlContainer()!.setSize(collapsed ? CONTROLS_WIDTH : portrait.frameSize.width, collapsed ? TOGGLE_SIZE : portrait.frameSize.height + TOGGLE_GAP + TOGGLE_SIZE);
    const position = this.getRadarPosition();
    this.getUiObject().setPosition(position.x, position.y);
    portrait.onCollapsedChange(collapsed);
  }

  setMinimap(minimap: InstanceType<typeof Minimap> | undefined): void {
    if (this.minimap) this.minimapContainer.remove(this.minimap);
    this.minimap = minimap;
    if (minimap) {
      minimap.setBlocksWorldInput(!!this.props.portrait && !this.collapsed);
      minimap.setFitSize(this.getMinimapAvailSpace());
      this.minimapContainer.add(minimap);
      minimap.setZIndex(this.props.zIndex + 1);
    }
  }

  mountCampaignMovie(overlay: HTMLElement): (() => void) | undefined {
    const host = this.getUiObject().getHtmlContainer()?.getElement();
    if (!host) return undefined;
    const portrait = this.props.portrait;
    const initiallyCollapsed = Boolean(portrait && this.collapsed);
    if (initiallyCollapsed) this.setCollapsed(false);
    const { width, height } = this.getMinimapAvailSpace();
    const offset = portrait?.minimapOffset ?? { x: 13, y: 0 };
    Object.assign(overlay.style, { left: `${offset.x}px`, top: `${offset.y}px`, width: `${width}px`, height: `${height}px`,
      zIndex: String(this.props.zIndex + 2), visibility: 'visible' });
    this.campaignMovie = overlay;
    this.minimapContainer.setVisible(false);
    host.append(overlay);
    return () => {
      overlay.remove();
      if (this.campaignMovie !== overlay) return;
      this.campaignMovie = undefined;
      if (initiallyCollapsed) this.setCollapsed(true);
      else this.minimapContainer.setVisible(Boolean(this.coverOpen && !this.collapsed && !this.coverTransitioning));
    };
  }

  private getMinimapAvailSpace(): RadarSize {
    if (this.props.portrait) return { ...this.props.portrait.minimapSize };
    return { width: this.props.image.width - 13 - 15, height: this.props.image.height };
  }

  hide(): void { this.visible = false; }
  show(): void { this.visible = true; }
}
