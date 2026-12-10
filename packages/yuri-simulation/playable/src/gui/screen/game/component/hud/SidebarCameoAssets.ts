import type { DrawTextOptions } from '../../../../../engine/gfx/CanvasUtils';
import { OverlayUtils } from '../../../../../engine/gfx/OverlayUtils';
import { SidebarItemStatus, type SidebarItem } from './viewmodel/SidebarModel';

export const SIDEBAR_MAX_QUANTITY = 99;
export const SIDEBAR_EXIT_BLOCKED_KEY = 'gui:factoryexitblocked';
export enum SidebarCameoLabel { Ready, OnHold, ExitBlocked }

// Both presentations use these exact raster images, including their original
// font, translucent background, padding, localization and faction color.
export const sidebarLabelImageCache = new Map<string, HTMLCanvasElement[]>();
export const sidebarQuantityImageCache = new Map<string, HTMLCanvasElement[]>();

export interface SidebarCameoAssets {
  labels: readonly HTMLCanvasElement[];
  quantities: readonly HTMLCanvasElement[];
}

export type SidebarCameoState = Pick<SidebarItem, 'status' | 'progress' | 'quantity' | 'deliveryBlocked'>;

export function createSidebarCameoTextOptions(color: string, options?: DrawTextOptions): DrawTextOptions {
  return {
    color,
    backgroundColor: 'rgba(0, 0, 0, .5)',
    fontFamily: "'Fira Sans Condensed', Arial, sans-serif",
    fontSize: 12,
    fontWeight: '500',
    paddingTop: 5,
    paddingBottom: 5,
    paddingLeft: 2,
    paddingRight: 4,
    ...options,
  };
}

export function createSidebarCameoLabelImages(strings: StringLookup, color: string): HTMLCanvasElement[] {
  const options = createSidebarCameoTextOptions(color);
  return [
    OverlayUtils.createTextBox(strings.get('TXT_READY'), options),
    OverlayUtils.createTextBox(strings.get('TXT_HOLD'), options),
    OverlayUtils.createTextBox(strings.get(SIDEBAR_EXIT_BLOCKED_KEY), { ...options, fontSize: 10, paddingRight: 2 }),
  ];
}

export function createSidebarCameoQuantityImages(color: string): HTMLCanvasElement[] {
  const options = createSidebarCameoTextOptions(color, { paddingRight: 2 });
  const images = Array.from({ length: SIDEBAR_MAX_QUANTITY }, (_, index) =>
    OverlayUtils.createTextBox(String(index + 1), options));
  images.push(OverlayUtils.createTextBox('∞', options));
  return images;
}

export function getSidebarCameoAssets(strings: StringLookup, color: string): SidebarCameoAssets {
  let labels = sidebarLabelImageCache.get(color);
  if (!labels) {
    labels = createSidebarCameoLabelImages(strings, color);
    sidebarLabelImageCache.set(color, labels);
  }
  let quantities = sidebarQuantityImageCache.get(color);
  if (!quantities) {
    quantities = createSidebarCameoQuantityImages(color);
    sidebarQuantityImageCache.set(color, quantities);
  }
  return { labels, quantities };
}

export function getSidebarCameoClockFrame(item: SidebarCameoState, frameCount: number): number {
  return item.status === SidebarItemStatus.Started || item.status === SidebarItemStatus.OnHold
    ? Math.max(1, Math.ceil(item.progress * (frameCount - 1))) % frameCount
    : 0;
}

export function getSidebarCameoQuantityFrame(item: SidebarCameoState): number | undefined {
  return item.quantity > (item.status === SidebarItemStatus.InQueue ? 0 : 1)
    ? item.quantity > SIDEBAR_MAX_QUANTITY ? SIDEBAR_MAX_QUANTITY : item.quantity - 1
    : undefined;
}

export function getSidebarCameoLabelFrame(item: SidebarCameoState): SidebarCameoLabel | undefined {
  if (item.status === SidebarItemStatus.Ready) {
    return item.deliveryBlocked ? SidebarCameoLabel.ExitBlocked : SidebarCameoLabel.Ready;
  }
  if (item.status === SidebarItemStatus.OnHold) return SidebarCameoLabel.OnHold;
}
