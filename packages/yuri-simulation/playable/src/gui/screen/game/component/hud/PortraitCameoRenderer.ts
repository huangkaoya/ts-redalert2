import {
  getSidebarCameoAssets,
  getSidebarCameoClockFrame,
  getSidebarCameoLabelFrame,
  getSidebarCameoQuantityFrame,
  SidebarCameoLabel,
  type SidebarCameoAssets,
  type SidebarCameoState,
} from './SidebarCameoAssets';

export interface PortraitCameoRendererOptions {
  strings: StringLookup;
  textColor: string;
  clock: { sheet: HTMLCanvasElement; frameCount: number };
}

export interface PortraitCameoOverlayFrame {
  clockFrame: number;
  statusFrame: SidebarCameoLabel | undefined;
  quantityFrame: number | undefined;
}

/** Rasterizes the landscape sidebar's original overlays above a portrait cameo. */
export class PortraitCameoRenderer {
  readonly width: number;
  readonly height: number;
  readonly assets: SidebarCameoAssets;
  private readonly rendered = new WeakMap<HTMLCanvasElement, string>();

  constructor(private readonly options: PortraitCameoRendererOptions) {
    const { sheet, frameCount } = options.clock;
    if (!Number.isInteger(frameCount) || frameCount <= 0 || sheet.width <= 0 || sheet.height <= 0 || sheet.width % frameCount !== 0) {
      throw new RangeError('Portrait cameo clock requires a complete horizontal frame sheet');
    }
    this.width = sheet.width / frameCount;
    this.height = sheet.height;
    this.assets = getSidebarCameoAssets(options.strings, options.textColor);
  }

  render(canvas: HTMLCanvasElement, item: SidebarCameoState): PortraitCameoOverlayFrame {
    const frame = {
      clockFrame: getSidebarCameoClockFrame(item, this.options.clock.frameCount),
      statusFrame: getSidebarCameoLabelFrame(item),
      quantityFrame: getSidebarCameoQuantityFrame(item),
    };
    const leftAlignedHold = frame.statusFrame === SidebarCameoLabel.OnHold && item.quantity > 1;
    const signature = `${frame.clockFrame}:${frame.statusFrame}:${frame.quantityFrame}:${leftAlignedHold}`;
    const resized = canvas.width !== this.width || canvas.height !== this.height;
    if (!resized && this.rendered.get(canvas) === signature) return frame;
    if (resized) { canvas.width = this.width; canvas.height = this.height; }
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Cannot acquire portrait cameo overlay context');
    context.clearRect(0, 0, this.width, this.height);
    context.save();
    context.imageSmoothingEnabled = false;
    if (frame.clockFrame > 0) {
      context.globalAlpha = 0.5;
      context.drawImage(this.options.clock.sheet, frame.clockFrame * this.width, 0, this.width, this.height, 0, 0, this.width, this.height);
    }
    context.globalAlpha = 1;
    if (frame.statusFrame !== undefined) {
      const image = this.assets.labels[frame.statusFrame];
      if (!image) throw new Error(`Missing sidebar status image ${frame.statusFrame}`);
      const top = frame.statusFrame === SidebarCameoLabel.ExitBlocked ? this.height - image.height : 0;
      context.drawImage(image, leftAlignedHold ? 0 : (this.width - image.width) / 2, top);
    }
    if (frame.quantityFrame !== undefined) {
      const image = this.assets.quantities[frame.quantityFrame];
      if (!image) throw new Error(`Missing sidebar quantity image ${frame.quantityFrame}`);
      context.drawImage(image, this.width - image.width, 0);
    }
    context.restore();
    this.rendered.set(canvas, signature);
    return frame;
  }
}
