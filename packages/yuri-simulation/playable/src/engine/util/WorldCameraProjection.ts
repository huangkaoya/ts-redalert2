export interface WorldScreenPoint {
  readonly x: number;
  readonly y: number;
}

export interface WorldProjectionViewport {
  readonly height: number;
  readonly width: number;
  readonly x: number;
  readonly y: number;
}

export interface WorldProjectionPan {
  readonly x: number;
  readonly y: number;
}

export interface WorldZoomSource {
  getZoom(): number;
}

export function resolveSceneZoom(scene: { cameraZoom?: WorldZoomSource } | undefined): number {
  const zoom = scene?.cameraZoom?.getZoom();
  return typeof zoom === 'number' && Number.isFinite(zoom) && zoom > 0 ? zoom : 1;
}

export function getViewportCenter(viewport: WorldProjectionViewport): WorldScreenPoint {
  return {
    x: viewport.x + viewport.width / 2,
    y: viewport.y + viewport.height / 2,
  };
}

export function visibleViewportSize(
  viewport: WorldProjectionViewport,
  zoom: number,
): { height: number; width: number } {
  const scale = zoom > 0 ? zoom : 1;
  return {
    width: viewport.width / scale,
    height: viewport.height / scale,
  };
}

export function canvasToWorldScreen(
  canvas: WorldScreenPoint,
  viewport: WorldProjectionViewport,
  pan: WorldProjectionPan,
  origin: WorldScreenPoint,
  zoom: number,
): WorldScreenPoint {
  const scale = zoom > 0 ? zoom : 1;
  const center = getViewportCenter(viewport);
  return {
    x: (canvas.x - center.x) / scale + origin.x + pan.x,
    y: (canvas.y - center.y) / scale + origin.y + pan.y,
  };
}

export function worldScreenToCanvas(
  worldScreen: WorldScreenPoint,
  viewport: WorldProjectionViewport,
  pan: WorldProjectionPan,
  origin: WorldScreenPoint,
  zoom: number,
): WorldScreenPoint {
  const scale = zoom > 0 ? zoom : 1;
  const center = getViewportCenter(viewport);
  return {
    x: (worldScreen.x - origin.x - pan.x) * scale + center.x,
    y: (worldScreen.y - origin.y - pan.y) * scale + center.y,
  };
}

export function panForZoomAtCanvas(
  currentPan: WorldProjectionPan,
  canvas: WorldScreenPoint,
  viewport: WorldProjectionViewport,
  fromZoom: number,
  toZoom: number,
): WorldProjectionPan {
  const from = fromZoom > 0 ? fromZoom : 1;
  const to = toZoom > 0 ? toZoom : 1;
  const center = getViewportCenter(viewport);
  return {
    x: currentPan.x + (canvas.x - center.x) * (1 / from - 1 / to),
    y: currentPan.y + (canvas.y - center.y) * (1 / from - 1 / to),
  };
}
