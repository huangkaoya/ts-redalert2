import { Coords } from '../game/Coords';

let __export_IsoCoords: typeof s;
class s {
  static worldOrigin: Point2 | undefined;

  static init(e: Point2): void {
    s.worldOrigin = e;
  }
  static worldToScreen(e: number, t: number): Point2 {
    if (!s.worldOrigin) throw new Error('Coords not initialized with world origin');
    return (
      (e -= s.worldOrigin.x),
      (t -= s.worldOrigin.y),
      {
        x: (e /= Coords.ISO_WORLD_SCALE) - (t /= Coords.ISO_WORLD_SCALE),
        y: (e + t) / 2,
      }
    );
  }
  static screenToWorld(e: number, t: number): Point2 {
    if (!s.worldOrigin) throw new Error('Coords not initialized with world origin');
    return {
      x: ((e + 2 * t) / 2) * Coords.ISO_WORLD_SCALE + s.worldOrigin.x,
      y: ((2 * t - e) / 2) * Coords.ISO_WORLD_SCALE + s.worldOrigin.y,
    };
  }
  static vecWorldToScreen(e: Pick<ThreeVector3Like, 'x' | 'y' | 'z'>): Point2 {
    let t = s.worldToScreen(e.x, e.z);
    return ((t.y -= s.tileHeightToScreen(Coords.worldToTileHeight(e.y))), t);
  }
  static tileToScreen(e: number, t: number): Point2 {
    var i = Coords.tileToWorld(e, t);
    return s.worldToScreen(i.x, i.y);
  }
  static tileHeightToScreen(e: number): number {
    return e * (Coords.ISO_TILE_SIZE / 2);
  }
  static tile3dToScreen(e: number, t: number, i: number): Point2 {
    let r = s.tileToScreen(e, t);
    return ((r.y -= s.tileHeightToScreen(i)), r);
  }
  static screenTileToScreen(e: number, t: number): Point2 {
    return {
      x: e * Coords.ISO_TILE_SIZE,
      y: (t * Coords.ISO_TILE_SIZE) / 2,
    };
  }
  static screenToScreenTile(e: number, t: number): Point2 {
    return {
      x: e / Coords.ISO_TILE_SIZE,
      y: t / (Coords.ISO_TILE_SIZE / 2),
    };
  }
  static screenTileToWorld(e: number, t: number): Point2 {
    var i = s.screenTileToScreen(e, t);
    return s.screenToWorld(i.x, i.y);
  }
  static getScreenTileSize(): Pick<ScreenRect, 'width' | 'height'> {
    return {
      width: s.tileToScreen(1, 0).x - s.tileToScreen(0, 1).x,
      height: s.tileToScreen(1, 1).y - s.tileToScreen(0, 0).y,
    };
  }
  static screenDistanceToWorld(e: number, t: number): Point2 {
    return Coords.screenDistanceToWorld(e, t);
  }
}
__export_IsoCoords = s;
export { __export_IsoCoords as IsoCoords };
