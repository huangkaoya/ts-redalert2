export interface PortraitRadarSize {
  width: number;
  height: number;
}

export type PortraitRadarSkin = 'allied' | 'soviet';

export interface PortraitRadarLayout {
  frameSize: PortraitRadarSize;
  minimapSize: PortraitRadarSize;
  minimapOffset: { x: number; y: number };
  frameBorderWidth: number;
  controlsTop: number;
  expandedHeight: number;
}

export const PORTRAIT_RADAR_CONTROLS_SIZE = { width: 140, height: 44 } as const;
export const PORTRAIT_RADAR_CONTROLS_GAP = 4;
export const PORTRAIT_RADAR_FRAME_SLICE = 96;

const FRAME_SOURCE_SIZE = 512;
// Measured transparent apertures of the two bundled 512px PNG frames.
const FRAME_INSETS: Record<PortraitRadarSkin, { left: number; top: number; right: number; bottom: number }> = {
  allied: { left: 38, top: 38, right: 38, bottom: 42 },
  soviet: { left: 72, top: 72, right: 72, bottom: 73 },
};

export function createPortraitRadarLayout(
  viewportWidth: number,
  coverSize: PortraitRadarSize,
  skin: PortraitRadarSkin,
): PortraitRadarLayout {
  if (![viewportWidth, coverSize.width, coverSize.height].every((value) => Number.isFinite(value) && value > 0)) {
    throw new RangeError('Portrait radar requires a positive viewport and cover size');
  }
  const width = viewportWidth >= 390 ? 156 : 144;
  const sourceInsets = FRAME_INSETS[skin];
  const left = Math.ceil(sourceInsets.left * width / FRAME_SOURCE_SIZE);
  const right = Math.ceil(sourceInsets.right * width / FRAME_SOURCE_SIZE);
  const top = Math.ceil(sourceInsets.top * width / FRAME_SOURCE_SIZE);
  const bottom = Math.ceil(sourceInsets.bottom * width / FRAME_SOURCE_SIZE);
  const minimapWidth = width - left - right;
  // Match the whole source cover, then round the canvas height up by less than
  // one pixel. No emblem pixels are cropped or stretched to fill a square.
  const minimapHeight = Math.ceil(minimapWidth * coverSize.height / coverSize.width);
  const frameSize = { width, height: top + minimapHeight + bottom };
  const controlsTop = frameSize.height + PORTRAIT_RADAR_CONTROLS_GAP;
  return {
    frameSize,
    minimapSize: { width: minimapWidth, height: minimapHeight },
    minimapOffset: { x: left, y: top },
    frameBorderWidth: width * PORTRAIT_RADAR_FRAME_SLICE / FRAME_SOURCE_SIZE,
    controlsTop,
    expandedHeight: controlsTop + PORTRAIT_RADAR_CONTROLS_SIZE.height,
  };
}
