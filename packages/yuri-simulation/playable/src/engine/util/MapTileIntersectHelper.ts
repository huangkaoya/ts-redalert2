import { rectContainsPoint } from '../../util/geometry';
import { Coords } from '../../game/Coords';
import { IsoCoords } from '../IsoCoords';
import { canvasToWorldScreen, resolveSceneZoom } from './WorldCameraProjection';

export interface IntersectMapTile {
  rx: number;
  ry: number;
  z?: number;
  /** Present on display-oriented map tiles (minimap). */
  dx?: number;
  dy?: number;
}

interface IntersectMap {
  tiles: {
    getByMapCoords(x: number, y: number): IntersectMapTile | undefined;
  };
}

interface IntersectScene {
  viewport: { x: number; y: number; width: number; height: number };
  cameraPan: { getPan(): { x: number; y: number } };
  cameraZoom?: { getZoom(): number };
}

interface IntersectVector2 {
  x: number;
  y: number;
  multiplyScalar(value: number): IntersectVector2;
  floor(): IntersectVector2;
}

interface IntersectTriangle {
  a: { x: number; z: number };
  b: { x: number; z: number };
  c: { x: number; z: number };
  containsPoint(point: { x: number; y: number; z: number }): boolean;
}

interface IntersectThreeRuntime {
  Vector2: new (x: number, y: number) => IntersectVector2;
  Vector3: new (x: number, y: number, z: number) => { x: number; y: number; z: number };
  Triangle: new () => IntersectTriangle;
}

const ThreeRuntime = THREE as never as IntersectThreeRuntime;

let __export_MapTileIntersectHelper: typeof MapTileIntersectHelper;
class MapTileIntersectHelper {
  map: IntersectMap;
  scene: IntersectScene;

  constructor(map: IntersectMap, scene: IntersectScene) {
    ((this.map = map), (this.scene = scene));
  }

  getTileAtScreenPoint(point: { x: number; y: number }): IntersectMapTile | undefined {
    const viewport = this.scene.viewport;
    if (rectContainsPoint(viewport, point)) {
      const tiles = this.intersectTilesByScreenPos({ x: point.x - viewport.x, y: point.y - viewport.y });
      return tiles.length ? tiles[0] : undefined;
    }
  }

  intersectTilesByScreenPos(point: { x: number; y: number }): IntersectMapTile[] {
    const origin = IsoCoords.worldToScreen(0, 0);
    const pan = this.scene.cameraPan.getPan();
    const viewport = this.scene.viewport;
    const worldScreen = canvasToWorldScreen(
      { x: point.x + viewport.x, y: point.y + viewport.y },
      viewport,
      pan,
      origin,
      resolveSceneZoom(this.scene),
    );
    const screenPosition = {
      x: worldScreen.x,
      y: worldScreen.y,
    };
    const worldPosition = IsoCoords.screenToWorld(screenPosition.x, screenPosition.y);
    const tilePosition = new ThreeRuntime.Vector2(worldPosition.x, worldPosition.y).multiplyScalar(1 / Coords.LEPTONS_PER_TILE).floor();
    let tile = this.map.tiles.getByMapCoords(tilePosition.x, tilePosition.y);
    if (!tile) {
      for (let index = 0; index < 15 && ((tile = this.map.tiles.getByMapCoords(tilePosition.x + index, tilePosition.y + index)), !tile); index++);
      if (!tile) return [];
    }
    const candidateTiles: IntersectMapTile[] = [];
    for (let offset = 0; offset < 15; offset++)
      for (const candidate of [
        { x: tile.rx + offset, y: tile.ry + offset },
        { x: tile.rx + offset + 1, y: tile.ry + offset },
        { x: tile.rx + offset, y: tile.ry + offset + 1 },
      ]) {
        const candidateTile = this.map.tiles.getByMapCoords(candidate.x, candidate.y);
        candidateTile && candidateTiles.push(candidateTile);
      }
    let intersected: IntersectMapTile[] = [];
    const triangle = new ThreeRuntime.Triangle();
    const target = new ThreeRuntime.Vector3(screenPosition.x, 0, screenPosition.y);
    for (const candidateTile of candidateTiles) {
      const topLeft = IsoCoords.tile3dToScreen(candidateTile.rx, candidateTile.ry, candidateTile.z);
      const bottomLeft = IsoCoords.tile3dToScreen(candidateTile.rx, candidateTile.ry + 1.1, candidateTile.z);
      const topRight = IsoCoords.tile3dToScreen(candidateTile.rx + 1.1, candidateTile.ry, candidateTile.z);
      const bottomRight = IsoCoords.tile3dToScreen(candidateTile.rx + 1.1, candidateTile.ry + 1.1, candidateTile.z);
      ((triangle.b.x = bottomLeft.x), (triangle.b.z = bottomLeft.y), (triangle.c.x = topRight.x), (triangle.c.z = topRight.y), (triangle.a.x = topLeft.x), (triangle.a.z = topLeft.y));
      const firstHalf = triangle.containsPoint(target);
      ((triangle.a.x = bottomRight.x), (triangle.a.z = bottomRight.y));
      const secondHalf = triangle.containsPoint(target);
      (firstHalf || secondHalf) && intersected.unshift(candidateTile);
    }
    return (
      intersected.length ||
        (intersected = this.intersectTilesByScreenPos({ x: point.x, y: point.y - IsoCoords.tileHeightToScreen(1) })),
      intersected
    );
  }
}
__export_MapTileIntersectHelper = MapTileIntersectHelper;
export { __export_MapTileIntersectHelper as MapTileIntersectHelper };
