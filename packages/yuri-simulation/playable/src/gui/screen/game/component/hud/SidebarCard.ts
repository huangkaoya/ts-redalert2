import type { Palette } from '../../../../../data/Palette';
import type { ShpFileLike } from '../../../../../engine/gfx/ImageUtils';
import { OverlayUtils } from '../../../../../engine/gfx/OverlayUtils';
import type { DrawTextOptions } from '../../../../../engine/gfx/CanvasUtils';
import { resolveSidebarCameo } from './SidebarCameoImage';
import { clamp } from '../../../../../util/math';
import { HtmlContainer } from '../../../../HtmlContainer';
import { UiObject } from '../../../../UiObject';
import { jsx } from '../../../../jsx/jsx';
import { UiComponent } from '../../../../jsx/UiComponent';
import type { JsxRenderable } from '../../../../jsx/JsxTypes';
import { resolveSidebarItemTooltipText, type PurchaseCostResolver } from '../../TooltipTextResolver';
import { CombatantSidebarModel } from './viewmodel/CombatantSidebarModel';
import { SidebarItemTargetType, type SidebarItem, type SidebarModel } from './viewmodel/SidebarModel';
import {
  createSidebarCameoLabelImages, createSidebarCameoQuantityImages, createSidebarCameoTextOptions,
  getSidebarCameoClockFrame, getSidebarCameoLabelFrame, getSidebarCameoQuantityFrame, SIDEBAR_EXIT_BLOCKED_KEY, SIDEBAR_MAX_QUANTITY,
  sidebarLabelImageCache, sidebarQuantityImageCache, SidebarCameoLabel as h,
} from './SidebarCameoAssets';

interface SidebarPointerEvent {
  altKey: boolean;
  button: number;
  ctrlKey: boolean;
  isTouch: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  stopPropagation?(): void;
  touchDuration: number | undefined;
  wheelDeltaY: number;
}

interface SidebarCardThreeRuntime {
  Geometry: new () => ThreeLegacyGeometryLike & { vertices: ThreeVector3Like[] };
  Vector3: new (x?: number, y?: number, z?: number) => ThreeVector3Like;
  LineBasicMaterial: new (parameters: {
    color: unknown;
    transparent: boolean;
    side: unknown;
  }) => ThreeLineBasicMaterialLike;
  Line: new (
    geometry: ThreeLegacyGeometryLike,
    material: ThreeLineBasicMaterialLike,
  ) => ThreeObject3DLike;
  DoubleSide: unknown;
}

const ThreeRuntime = THREE as never as SidebarCardThreeRuntime;

export interface SidebarCardClickEvent {
  altKey: boolean;
  button: number;
  ctrlKey: boolean;
  isTouch: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  target: SidebarItem['target'];
  touchDuration: number | undefined;
}

export interface SidebarCardProps {
  cameoImages: ShpFileLike;
  cameoNameToIdMap: ReadonlyMap<string, number>;
  cameoPalette: Palette;
  sidebarModel: SidebarModel;
  slots: number;
  strings: StringLookup;
  textColor: string;
  columnGap?: number;
  columns?: number;
  hitPadding?: number;
  itemsProvider?(): SidebarItem[];
  onEmptySlotClick?(event: SidebarPointerEvent): void;
  onSlotClick?(event: SidebarCardClickEvent): void;
  pagingStride?: number;
  persistentHoverTags?: { value: boolean };
  rowGap?: number;
  x?: number;
  y?: number;
  zIndex?: number;
}

interface SidebarSprite {
  builder: {
    setAlign(x: number, y: number): void;
  };
  get3DObject(): ThreeObject3DLike;
  getFrameCount(): number;
  setFrame(frame: number): void;
  setLightMult(lightMult: number): void;
  setPosition(x: number, y: number): void;
  setVisible(visible: boolean): void;
}

interface SidebarTagSpriteBuilder {
  atlas: { getTexture?(): unknown } | undefined;
  frameCount: number;
  frameGeometries: Map<unknown, { dispose(): void }> | undefined;
  frameNo: number;
  getFrame?(): number;
  images: HTMLCanvasElement[];
  initTexture?(): void;
  mesh: { material: { map: unknown; needsUpdate: boolean } | undefined } | undefined;
  setAlign(x: number, y: number): void;
  setFrame(frame: number): void;
}

interface SidebarTagSprite extends SidebarSprite {
  builder: SidebarTagSpriteBuilder;
}

type JsxFactory = (type: string, props: Record<string, unknown>, ...children: unknown[]) => JsxRenderable;

const sidebarJsx = jsx as JsxFactory;

class u extends UiComponent<SidebarCardProps, UiObject> {
  static MAX_QUANTITY = SIDEBAR_MAX_QUANTITY;
  static labelImageCache = sidebarLabelImageCache;
  static quantityImageCache = sidebarQuantityImageCache;

  declare hitObjects: UiObject[];
  declare justCreated: boolean;
  declare labelImages: HTMLCanvasElement[];
  declare labelObjects: SidebarSprite[];
  declare lastActiveTab: SidebarModel['activeTab'] | undefined;
  declare lastItemCount: number;
  declare pagingOffset: number;
  declare progressOverlays: SidebarSprite[];
  declare quantityImages: HTMLCanvasElement[];
  declare quantityObjects: SidebarSprite[];
  declare slotContainers: UiObject[];
  declare slotHitImage: HTMLCanvasElement | undefined;
  declare slotObjects: SidebarSprite[];
  declare slotOutline: UiObject;
  declare tagFrameByText: Map<string, number>;
  declare tagImages: HTMLCanvasElement[];
  declare tagObjects: SidebarTagSprite[];
  declare visible: boolean;
  declare hoverSlotIndex: number | undefined;
  declare readonly handleWheel: (event: SidebarPointerEvent) => void;

  constructor(props: SidebarCardProps) {
    super(props);
    this.slotContainers = [];
    this.hitObjects = [];
    this.slotObjects = [];
    this.progressOverlays = [];
    this.visible = true;
    this.labelObjects = [];
    this.quantityObjects = [];
    this.tagObjects = [];
    this.justCreated = true;
    this.lastItemCount = 0;
    this.pagingOffset = 0;
    this.handleWheel = (event) => {
      this.scrollToOffset(this.pagingOffset + (0 < event.wheelDeltaY ? 2 : -2));
    };
  }

  createUiObject(): UiObject {
    const root = new UiObject(new THREE.Object3D(), new HtmlContainer());
    root.setPosition(this.props.x || 0, this.props.y || 0);
    root.onFrame.subscribe(() => this.handleFrame());
    this.slotOutline = new UiObject(this.createSlotOutline());
    this.slotOutline.setVisible(false);
    this.slotOutline.setZIndex((this.props.zIndex ?? 0) + 1);
    root.add(this.slotOutline);

    let labelImages = u.labelImageCache.get(this.props.textColor);
    if (!labelImages) {
      labelImages = this.createLabelImages(this.props.textColor);
      u.labelImageCache.set(this.props.textColor, labelImages);
    }
    this.labelImages = labelImages;

    let quantityImages = u.quantityImageCache.get(this.props.textColor);
    if (!quantityImages) {
      quantityImages = this.createQuantityImages(this.props.textColor);
      u.quantityImageCache.set(this.props.textColor, quantityImages);
    }
    this.quantityImages = quantityImages;
    this.tagImages = [
      this.createTextBox('', this.props.textColor, {
        fontSize: 12,
        fontWeight: '400',
        paddingTop: 2,
        paddingBottom: 2,
        paddingLeft: 2,
        paddingRight: 2,
      }),
    ];
    this.tagFrameByText = new Map();
    this.tagFrameByText.set('', 0);
    return root;
  }

  defineChildren(): JsxRenderable[] {
    const { slots, cameoImages, cameoPalette, zIndex } = this.props;
    const cameoSize = this.getCameoSize();
    const columnGap = this.props.columnGap ?? 3;
    const rowGap = this.props.rowGap ?? 2;
    const columns = this.props.columns ?? 2;
    const children: JsxRenderable[] = [];
    for (let slotIndex = 0; slotIndex < slots; slotIndex++) {
      const position = {
        x: (columnGap + cameoSize.width) * (slotIndex % columns),
        y: (rowGap + cameoSize.height) * Math.floor(slotIndex / columns),
      };
      children.push(
        sidebarJsx(
          'container',
          {
            x: position.x,
            y: position.y,
            zIndex,
            ref: (container: UiObject) => this.slotContainers.push(container),
            onWheel: this.handleWheel,
            onMouseDown: (event: SidebarPointerEvent) => event.stopPropagation?.(),
            onMouseUp: (event: SidebarPointerEvent) => event.stopPropagation?.(),
            onClick: (event: SidebarPointerEvent) => {
              this.handleSlotClick(slotIndex, event);
            },
            onMouseEnter: () => {
              const item = this.getItems()[this.getItemIndexAtSlot(slotIndex)];
              if (item) {
                item.disabled || this.slotOutline.setPosition(position.x, position.y);
                this.slotOutline.setVisible(!item.disabled);
                this.hoverSlotIndex = slotIndex;
              }
            },
            onMouseLeave: () => {
              if (this.hoverSlotIndex === slotIndex) {
                this.slotOutline.setVisible(false);
                this.hoverSlotIndex = undefined;
              }
            },
          },
          this.props.hitPadding !== undefined &&
            sidebarJsx('sprite', {
              images: [this.createSlotHitImage(this.props.hitPadding)],
              x: cameoSize.width / 2,
              y: cameoSize.height / 2,
              opacity: 0,
              transparent: true,
              zIndex: (zIndex ?? 0) + 10,
              ref: (hitObject: UiObject) => this.hitObjects.push(hitObject),
              onMouseDown: (event: SidebarPointerEvent) => event.stopPropagation?.(),
              onMouseUp: (event: SidebarPointerEvent) => event.stopPropagation?.(),
              onClick: (event: SidebarPointerEvent) => this.handleSlotClick(slotIndex, event),
            }),
          sidebarJsx('sprite', {
            image: 'gclock2.shp',
            palette: 'sidebar.pal',
            zIndex: 1,
            frame: 0,
            opacity: 0.5,
            transparent: true,
            ref: (sprite: SidebarSprite) => this.progressOverlays.push(sprite),
          }),
          sidebarJsx('sprite', {
            images: this.tagImages,
            zIndex: 0.5,
            x: cameoSize.width / 2,
            y: cameoSize.height / 2,
            transparent: true,
            ref: (sprite: SidebarTagSprite) => this.tagObjects.push(sprite),
          }),
          sidebarJsx('sprite', {
            images: this.labelImages,
            zIndex: 2,
            x: cameoSize.width / 2,
            transparent: true,
            ref: (sprite: SidebarSprite) => this.labelObjects.push(sprite),
          }),
          sidebarJsx('sprite', {
            images: this.quantityImages,
            zIndex: 2,
            x: cameoSize.width,
            alignX: 1,
            alignY: -1,
            transparent: true,
            ref: (sprite: SidebarSprite) => this.quantityObjects.push(sprite),
          }),
          sidebarJsx('sprite', {
            image: cameoImages,
            palette: cameoPalette,
            ref: (sprite: SidebarSprite) => this.slotObjects.push(sprite),
          }),
        ),
      );
    }
    return children;
  }

  handleSlotClick(slotIndex: number, event: SidebarPointerEvent): void {
    event.stopPropagation?.();
    const item = this.getItems()[this.getItemIndexAtSlot(slotIndex)];
    if (item && !item.disabled) this.props.onSlotClick?.(this.createSlotClickEvent(item, event));
    else this.props.onEmptySlotClick?.(event);
  }

  createSlotClickEvent(item: SidebarItem, event: SidebarPointerEvent): SidebarCardClickEvent {
    return {
      target: item.target,
      button: event.button,
      altKey: event.altKey,
      ctrlKey: event.ctrlKey,
      metaKey: event.metaKey,
      shiftKey: event.shiftKey,
      isTouch: event.isTouch,
      touchDuration: event.touchDuration,
    };
  }

  handleFrame(): void {
    const { sidebarModel, slots } = this.props;
    const object = this.getUiObject().get3DObject();
    object!.visible = this.visible;
    if (this.justCreated || this.props.itemsProvider || sidebarModel.activeTab.needsUpdate || this.lastActiveTab !== sidebarModel.activeTab) {
      this.justCreated = false;
      const itemCount = this.getItems().length;
      if (this.lastActiveTab !== sidebarModel.activeTab || this.lastItemCount !== itemCount) {
        if (this.lastItemCount > itemCount) this.pagingOffset = 0;
        this.lastItemCount = itemCount;
      }
      this.lastActiveTab = sidebarModel.activeTab;
      sidebarModel.activeTab.needsUpdate = false;
      this.updateSlots(this.getItems(), slots);
    }
  }

  updateSlots(items: SidebarItem[], slots: number): void {
    for (let slotIndex = 0; slotIndex < slots; slotIndex++) {
      const item = items[this.getItemIndexAtSlot(slotIndex)];
      const slotObject = this.slotObjects[slotIndex]!;
      const hitObject = this.hitObjects[slotIndex];
      const progressOverlay = this.progressOverlays[slotIndex]!;
      const labelObject = this.labelObjects[slotIndex]!;
      const quantityObject = this.quantityObjects[slotIndex]!;
      const tagObject = this.tagObjects[slotIndex];
      if (items.length - this.pagingOffset <= slotIndex) {
        hitObject?.setVisible(false);
        slotObject.get3DObject().visible = false;
        progressOverlay.get3DObject().visible = false;
        labelObject.get3DObject().visible = false;
        quantityObject.get3DObject().visible = false;
        if (tagObject) tagObject.get3DObject().visible = false;
      } else {
        hitObject?.setVisible(true);
        this.updateCameo(item!, slotObject);
        this.updatePersistentTag(item!, tagObject);
        this.updateProgressOverlay(item!, progressOverlay);
        this.updateStatusText(item!, labelObject);
        this.updateQuantities(item!, quantityObject);
        this.updateTooltip(item!, this.slotContainers[slotIndex]!);
      }
    }
  }

  updateCameo(item: SidebarItem, sprite: SidebarSprite): void {
    const { frame } = resolveSidebarCameo(item.cameo, this.props.cameoNameToIdMap);
    sprite.setFrame(frame);
    sprite.get3DObject().visible = true;
    sprite.setLightMult(item.disabled ? 0.5 : 1);
  }

  updateProgressOverlay(item: SidebarItem, sprite: SidebarSprite): void {
    const frame = getSidebarCameoClockFrame(item, sprite.getFrameCount());
    sprite.setFrame(frame);
    sprite.get3DObject().visible = 0 < frame;
  }

  updateStatusText(item: SidebarItem, sprite: SidebarSprite): void {
    const frame = getSidebarCameoLabelFrame(item);
    sprite.get3DObject().visible = frame !== undefined;
    if (frame === undefined) return;
    const { width, height } = this.getCameoSize();
    const bottom = frame === h.ExitBlocked;
    const left = frame === h.OnHold && item.quantity > 1;
    sprite.setFrame(frame);
    sprite.setPosition(left ? 0 : width / 2, bottom ? height : 0);
    sprite.builder.setAlign(left ? -1 : 0, bottom ? 1 : -1);
  }

  updateQuantities(item: SidebarItem, sprite: SidebarSprite): void {
    const frame = getSidebarCameoQuantityFrame(item);
    if (frame !== undefined) {
      sprite.setFrame(frame);
      sprite.setVisible(true);
    } else sprite.setVisible(false);
  }

  updateTooltip(item: SidebarItem, container: UiObject): void {
    let tooltip: string;
    if (item.target.type === SidebarItemTargetType.Techno) {
      let cost = item.target.rules.cost;
      if (this.props.sidebarModel instanceof CombatantSidebarModel) {
        cost = this.props.sidebarModel.computePurchaseCost(
          item.target.rules as Parameters<CombatantSidebarModel['computePurchaseCost']>[0],
        );
      }
      tooltip = this.props.strings.get(item.target.rules.uiName) + '\n$' + cost;
    } else {
      tooltip = this.props.strings.get(item.target.rules.uiName);
    }
    if (item.deliveryBlocked) tooltip += '\n' + this.props.strings.get(SIDEBAR_EXIT_BLOCKED_KEY);
    container.setTooltip(tooltip);
  }

  ensureTagFrame(text: string | undefined): number | undefined {
    const tagText = text ?? '';
    if (this.tagFrameByText.has(tagText)) return this.tagFrameByText.get(tagText);
    const frame = this.tagImages.length;
    const image = this.createTextBox(tagText, this.props.textColor, {
      fontSize: 12,
      fontWeight: '400',
      paddingTop: 2,
      paddingBottom: 2,
      paddingLeft: 2,
      paddingRight: 2,
    });
    this.tagImages = [...this.tagImages, image];
    this.tagFrameByText.set(tagText, frame);
    this.tagObjects.forEach((sprite) => {
      const builder = sprite?.builder;
      if (!builder) return;
      const previousFrame = builder.getFrame?.() ?? 0;
      builder.images = this.tagImages;
      builder.atlas = undefined;
      builder.initTexture?.();
      builder.frameGeometries?.forEach((geometry) => geometry.dispose());
      builder.frameGeometries?.clear();
      if (builder.mesh) {
        if (builder.mesh.material) {
          builder.mesh.material.map = (builder.atlas as { getTexture?(): unknown } | undefined)?.getTexture?.();
          builder.mesh.material.needsUpdate = true;
        }
        builder.frameNo = -1;
        builder.setFrame(Math.min(previousFrame, builder.frameCount - 1));
      }
    });
    return frame;
  }

  updatePersistentTag(item: SidebarItem, sprite: SidebarTagSprite | undefined): void {
    if (!sprite) return;
    if (!this.props.persistentHoverTags?.value) {
      sprite.setVisible(false);
      return;
    }
    const text = resolveSidebarItemTooltipText(item, this.props.sidebarModel as PurchaseCostResolver, this.props.strings);
    if (!text) {
      sprite.setVisible(false);
      return;
    }
    const frame = this.ensureTagFrame(text);
    sprite.setFrame(frame!);
    sprite.setVisible(true);
  }

  getItemIndexAtSlot(slotIndex: number): number {
    return slotIndex + this.pagingOffset;
  }

  getItems(): SidebarItem[] {
    return this.props.itemsProvider?.() ?? this.props.sidebarModel.activeTab.items;
  }

  getCameoSize(): { width: number; height: number } {
    return {
      width: this.props.cameoImages.width,
      height: this.props.cameoImages.height,
    };
  }

  createSlotHitImage(padding = 0): HTMLCanvasElement {
    if (this.slotHitImage) return this.slotHitImage;
    const cameoSize = this.getCameoSize();
    const roundedPadding = Math.max(0, Math.floor(padding));
    const image = document.createElement('canvas');
    image.width = Math.max(1, cameoSize.width + roundedPadding * 2);
    image.height = Math.max(1, cameoSize.height + roundedPadding * 2);
    this.slotHitImage = image;
    return image;
  }

  createSlotOutline(): ThreeObject3DLike {
    const cameoSize = this.getCameoSize();
    const geometry = new ThreeRuntime.Geometry();
    geometry.vertices.push(
      new ThreeRuntime.Vector3(0, 0, 0),
      new ThreeRuntime.Vector3(0, cameoSize.height, 0),
      new ThreeRuntime.Vector3(cameoSize.width, cameoSize.height, 0),
      new ThreeRuntime.Vector3(cameoSize.width, 0, 0),
      new ThreeRuntime.Vector3(0, 0, 0),
    );
    const material = new ThreeRuntime.LineBasicMaterial({
      color: this.props.textColor,
      transparent: true,
      side: ThreeRuntime.DoubleSide,
    });
    return new ThreeRuntime.Line(geometry, material);
  }

  hide(): void {
    this.visible = false;
  }

  show(): void {
    this.visible = true;
  }

  scrollToOffset(offset: number): boolean {
    const previousOffset = this.pagingOffset;
    const lastOffset = Math.max(0, this.getItems().length - this.props.slots);
    const stride = Math.max(1, this.props.pagingStride ?? this.props.columns ?? 2);
    this.pagingOffset = clamp(offset, 0, lastOffset);
    if (this.pagingOffset % stride) this.pagingOffset += stride - (this.pagingOffset % stride);
    this.pagingOffset = clamp(this.pagingOffset, 0, lastOffset);
    this.updateSlots(this.getItems(), this.props.slots);
    return previousOffset !== this.pagingOffset;
  }

  pageDown(): boolean {
    return this.scrollToOffset(this.pagingOffset + this.props.slots);
  }

  pageUp(): boolean {
    return this.scrollToOffset(this.pagingOffset - this.props.slots);
  }

  createLabelImages(color: string): HTMLCanvasElement[] {
    return createSidebarCameoLabelImages(this.props.strings, color);
  }

  createQuantityImages(color: string): HTMLCanvasElement[] {
    return createSidebarCameoQuantityImages(color);
  }

  createTextBox(text: string, color: string, options?: DrawTextOptions): HTMLCanvasElement {
    const textOptions = createSidebarCameoTextOptions(color, options);
    if (text.includes('\n')) {
      const lines = text.split(/\r?\n/);
      const fontSize = Math.max(1, textOptions.fontSize ?? 12);
      const lineSpacing = 2;
      const image = document.createElement('canvas');
      const alpha = !textOptions.backgroundColor || !!textOptions.backgroundColor.match(/^rgba/);
      const context = image.getContext('2d', { alpha });
      if (!context) return image;
      context.font = textOptions.fontWeight + ` ${fontSize}px ` + textOptions.fontFamily;
      let textWidth = 0;
      const metrics = context.measureText('A');
      const lineHeight = Math.ceil(metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent || 1.2 * fontSize);
      for (const line of lines) {
        const lineMetrics = context.measureText(line);
        textWidth = Math.max(
          textWidth,
          Math.ceil(Math.max(lineMetrics.width, Math.abs(lineMetrics.actualBoundingBoxLeft) + Math.abs(lineMetrics.actualBoundingBoxRight))),
        );
      }
      const paddingLeft = textOptions.paddingLeft ?? 0;
      const paddingRight = textOptions.paddingRight ?? 0;
      const paddingTop = textOptions.paddingTop ?? 0;
      const paddingBottom = textOptions.paddingBottom ?? 0;
      const textHeight = lines.length * lineHeight + Math.max(0, lines.length - 1) * lineSpacing;
      image.width = Math.max(1, textWidth + paddingLeft + paddingRight);
      image.height = Math.max(1, textHeight + paddingTop + paddingBottom);
      const drawContext = image.getContext('2d', { alpha });
      if (!drawContext) return image;
      if (textOptions.backgroundColor) {
        drawContext.fillStyle = textOptions.backgroundColor;
        drawContext.fillRect(0, 0, image.width, image.height);
      }
      drawContext.font = textOptions.fontWeight + ` ${fontSize}px ` + textOptions.fontFamily;
      drawContext.fillStyle = textOptions.color!;
      drawContext.textAlign = 'center';
      drawContext.textBaseline = 'top';
      const centerX = image.width / 2;
      const top = (image.height - textHeight) / 2;
      for (let index = 0; index < lines.length; index++) drawContext.fillText(lines[index]!, centerX + 0.5, top + index * (lineHeight + lineSpacing) + 0.5);
      return image;
    }
    return OverlayUtils.createTextBox(text, textOptions);
  }
}

export { u as SidebarCard };
