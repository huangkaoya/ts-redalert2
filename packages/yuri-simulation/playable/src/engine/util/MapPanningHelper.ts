import type { CameraPanLimits, CameraPanPoint } from '../renderable/CameraPan';
import { IsoCoords } from '../IsoCoords';
import { visibleViewportSize } from './WorldCameraProjection';

export interface MapPanningTile {
  z: number;
}
export interface MapPanningMap {
  tiles: {
    getByMapCoords(rx: number, ry: number): MapPanningTile | undefined;
    getPlaceholderTile(rx: number, ry: number): MapPanningTile;
  };
}
export interface MapPanningWorldPosition {
  x: number;
  y: number;
  z: number;
}
export interface MapPanningHelperLike {
  computeCameraPanFromTile(rx: number, ry: number): CameraPanPoint;
  computeCameraPanFromWorld(position: MapPanningWorldPosition): CameraPanPoint;
}

let __export_MapPanningHelper: typeof i;
class i implements MapPanningHelperLike {
  map: MapPanningMap;

  constructor(e: MapPanningMap) {
    this.map = e;
  }
  computeCameraPanFromTile(e: number, t: number): CameraPanPoint {
    const i = this.map.tiles.getByMapCoords(e, t) ?? this.map.tiles.getPlaceholderTile(e, t),
      r = IsoCoords.tile3dToScreen(e + 0.5, t + 0.5, i.z);
    return this.computeCameraPanFromScreen(r);
  }
  computeCameraPanFromWorld(e: MapPanningWorldPosition): CameraPanPoint {
    const t = IsoCoords.vecWorldToScreen(e);
    return this.computeCameraPanFromScreen(t);
  }
  computeCameraPanFromScreen(e: CameraPanPoint): CameraPanPoint {
    const t = this.getScreenPanOrigin();
    return {
      x: Math.floor(e.x - t.x),
      y: Math.floor(e.y - t.y),
    };
  }
  getScreenPanOrigin(): CameraPanPoint {
    return IsoCoords.worldToScreen(0, 0);
  }
  computeCameraPanLimits(e: ScreenRect, t: ScreenRect, zoom = 1): CameraPanLimits {
    const i = this.getScreenPanOrigin();
    const visible = visibleViewportSize(e, zoom);
    return {
      x: Math.ceil(t.x - i.x + visible.width / 2),
      y: Math.ceil(t.y - i.y + visible.height / 2 - 1),
      width: t.width - visible.width - 1,
      height: t.height - visible.height - 1,
    };
  }
}
__export_MapPanningHelper = i;
export { __export_MapPanningHelper as MapPanningHelper };
