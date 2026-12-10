import { GameMath } from './math/GameMath';
import { Vector2 } from './math/Vector2';
import { Vector3 } from './math/Vector3';

class n {
  static ISO_TILE_SIZE: number;
  static LEPTONS_PER_TILE: number;
  static ISO_WORLD_SCALE: number;
  static ISO_CAMERA_ALPHA: number;
  static ISO_CAMERA_BETA: number;
  static COS_ISO_CAMERA_BETA: number;
  static zScale: number;

  static tileToWorld(e: number, t: number): Pick<ThreeVector2Like, 'x' | 'y'> {
    return {
      x: e * n.LEPTONS_PER_TILE,
      y: t * n.LEPTONS_PER_TILE,
    };
  }
  static vecWorldToGround(e: Pick<ThreeVector3Like, 'x' | 'z'>): Vector2 {
    return new Vector2(e.x, e.z);
  }
  static vecGroundToWorld(e: Pick<ThreeVector2Like, 'x' | 'y'>): Vector3 {
    return new Vector3(e.x, 0, e.y);
  }
  static tileHeightToWorld(e: number): number {
    return e * (n.LEPTONS_PER_TILE / 2) * n.zScale;
  }
  static worldToTileHeight(e: number): number {
    return e / ((n.LEPTONS_PER_TILE / 2) * n.zScale);
  }
  static tile3dToWorld(e: number, t: number, i: number): Vector3 {
    var r = n.tileToWorld(e, t),
      s = n.tileHeightToWorld(i);
    return new Vector3(r.x, s, r.y);
  }
  static screenDistanceToWorld(e: number, t: number): Pick<ThreeVector2Like, 'x' | 'y'> {
    return {
      x: Math.floor(((e + 2 * t) / 2) * n.ISO_WORLD_SCALE),
      y: Math.floor(((2 * t - e) / 2) * n.ISO_WORLD_SCALE),
    };
  }
  static getWorldTileSize(): number {
    return n.LEPTONS_PER_TILE;
  }
}
((n.ISO_TILE_SIZE = 30),
  (n.LEPTONS_PER_TILE = 256),
  (n.ISO_WORLD_SCALE = n.LEPTONS_PER_TILE / n.ISO_TILE_SIZE),
  (n.ISO_CAMERA_ALPHA = Math.PI / 6),
  (n.ISO_CAMERA_BETA = Math.PI / 4),
  (n.COS_ISO_CAMERA_BETA = GameMath.cos(n.ISO_CAMERA_BETA)),
  (n.zScale = n.COS_ISO_CAMERA_BETA / GameMath.cos(n.ISO_CAMERA_ALPHA)));
export const Coords: typeof n = n;
