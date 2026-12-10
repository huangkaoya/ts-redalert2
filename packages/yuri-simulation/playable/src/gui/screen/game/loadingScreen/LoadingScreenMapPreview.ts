import { CanvasUtils } from '../../../../engine/gfx/CanvasUtils';

export interface LoadingScreenMapFile {
  decodePreviewImage?(): { data: Uint8Array; width: number; height: number } | undefined;
  fullSize?: { width: number; height?: number };
  localSize?: { x: number; y: number; width: number; height: number };
  startingLocations?: ReadonlyMap<number, { x: number; y: number }> | readonly { x: number; y: number }[];
}

export interface LoadingScreenStartMarker {
  index: number;
  number: number;
  tileX: number;
  tileY: number;
  previewX: number;
  previewY: number;
}

export interface LoadingScreenMapPreviewGeometry {
  width: number;
  height: number;
  markers: LoadingScreenStartMarker[];
}

export interface PreparedLoadingScreenMapPreview extends LoadingScreenMapPreviewGeometry {
  src: string;
}

// Match the lobby map's public waypoint numbering. Player rows resolve their
// assigned positions separately using the battle's seed and generator order.
export function getLoadingScreenStartMarkers(
  mapFile: LoadingScreenMapFile,
  previewWidth: number,
  previewHeight: number,
): LoadingScreenStartMarker[] {
  const fullWidth = mapFile.fullSize?.width;
  const fullHeight = mapFile.fullSize?.height;
  const local = mapFile.localSize;
  if (!fullWidth || !local || !mapFile.startingLocations ||
      ![fullWidth, local.x, local.y, local.width, local.height, previewWidth, previewHeight].every(Number.isFinite) ||
      fullWidth <= 0 || local.width <= 0 || local.height <= 0 || previewWidth <= 0 || previewHeight <= 0) return [];

  // Native full-map PreviewPacks have one raster row per map height and two
  // columns per map width (e.g. Yellowstone: 156x86 for a 78x86 map). Their
  // bitmap includes the LocalSize margins; cropping the coordinates to LocalSize
  // both shifts the numbers and can discard a valid edge start. PreviewPack is
  // a flat radar raster: adding the world's height offset would misalign it.
  // Other sizes can be cropped/rescaled author previews with no recorded crop
  // transform, so retain the existing lobby LocalSize projection for those.
  const nativeFullPreview = Number.isSafeInteger(fullWidth) &&
    typeof fullHeight === 'number' && Number.isSafeInteger(fullHeight) && fullHeight > 0 &&
    previewWidth === 2 * fullWidth && previewHeight === fullHeight;
  const originX = nativeFullPreview ? 0 : local.x;
  const originY = nativeFullPreview ? 0 : local.y;
  const projectionWidth = nativeFullPreview ? fullWidth : local.width;
  const projectionHeight = nativeFullPreview ? fullHeight! : local.height;

  const markers: LoadingScreenStartMarker[] = [];
  for (const [index, location] of mapFile.startingLocations.entries()) {
    if (!Number.isSafeInteger(index) || index < 0 || !location ||
        !Number.isFinite(location.x) || !Number.isFinite(location.y)) continue;
    // Use the same flat isometric basis as MapPreviewRenderer, with the bitmap
    // extent selected above. Do not call IsoCoords.init here: it owns global camera
    // coordinates and may already be initialized for the battle being loaded.
    const previewX = (location.x - location.y + fullWidth - 2 * originX) * previewWidth / (2 * projectionWidth);
    const previewY = (location.x + location.y - fullWidth - 2 * originY) * previewHeight / (2 * projectionHeight);
    if (previewX < 0 || previewY < 0 || previewX > previewWidth || previewY > previewHeight) continue;
    markers.push({ index, number: index + 1, tileX: location.x, tileY: location.y, previewX, previewY });
  }
  return markers;
}

// Decode once. Preserve the bitmap pixels and send waypoint geometry separately
// so the loading screen draws crisp vector numbers at its actual display size.
// The returned object owns no parsed map or packed terrain data.
export function prepareLoadingScreenMapPreview(mapFile?: LoadingScreenMapFile): PreparedLoadingScreenMapPreview | undefined {
  try {
    const preview = mapFile?.decodePreviewImage?.();
    if (!preview) return undefined;
    const { data, width, height } = preview;
    if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width <= 0 || height <= 0 ||
        !Number.isSafeInteger(width * height * 3) || data.length !== width * height * 3) {
      throw new Error('Invalid loading map preview dimensions or RGB data');
    }
    const src = CanvasUtils.canvasFromRgbImageData(data, width, height).toDataURL('image/png');
    let markers: LoadingScreenStartMarker[] = [];
    try {
      if (mapFile) markers = getLoadingScreenStartMarkers(mapFile, width, height);
    } catch (error) {
      // Optional waypoint metadata must not discard a valid thumbnail.
      console.warn('Could not prepare loading map starting locations', error);
    }
    return { src, width, height, markers };
  } catch (error) {
    // A missing/corrupt optional thumbnail must not prevent the battle loading.
    console.warn('Could not prepare loading map preview', error);
    return undefined;
  }
}

export function createLoadingScreenMapPreview(mapFile?: LoadingScreenMapFile): string | undefined {
  return prepareLoadingScreenMapPreview(mapFile)?.src;
}
