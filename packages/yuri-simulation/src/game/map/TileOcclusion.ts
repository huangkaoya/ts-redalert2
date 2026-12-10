import { Vector2 } from '../math/Vector2';
import type { MapTilePosition } from './TileTypes';

interface TileOffset {
  x: number;
  y: number;
}

export interface TileOcclusionTile extends MapTilePosition {
  occluded: boolean;
}

export interface TileOcclusionTiles<Tile extends TileOcclusionTile> {
  getAll(): Iterable<Tile>;
  getByMapCoords(rx: number, ry: number): Tile | undefined;
}

export interface TileOcclusionGameObject<Tile extends TileOcclusionTile> {
  art: {
    occupyHeight: number;
    addOccupy: Array<{ x: number; y: number }>;
    removeOccupy: Array<{ x: number; y: number }>;
  };
  tile: Tile;
  getFoundation(): { width: number; height: number };
}

let __export_TileOcclusion: typeof i;
class i<Tile extends TileOcclusionTile, Occluder extends TileOcclusionGameObject<Tile>> {
  tiles: TileOcclusionTiles<Tile>;
  tileOcclusion: Array<Array<Set<Occluder>>>;

  constructor(e: TileOcclusionTiles<Tile>) {
    ((this.tiles = e), (this.tileOcclusion = []));
    let t = this.tileOcclusion;
    for (var i of e.getAll()) ((t[i.rx] = t[i.rx] || []), (t[i.rx][i.ry] = new Set()));
  }
  addOccluder(t: Occluder): void {
    let e = this.calculateTilesForGameObject(t);
    e.forEach((e) => this.occludeTile(e, t));
  }
  removeOccluder(t: Occluder): void {
    let e = this.calculateTilesForGameObject(t);
    e.forEach((e) => this.unoccludeTile(e, t));
  }
  calculateTilesForGameObject(e: Occluder): Tile[] {
    var t = e.art.occupyHeight,
      i = Math.max(0, t - 2);
    let r: TileOffset[] = [];
    var s = e.getFoundation();
    for (let u = 1; u <= i; u++) for (let e = 0; e < s.width; e++) r.push(new Vector2(e - u, -u));
    for (let d = 1; d <= i; d++) for (let e = 1; e < s.height; e++) r.push(new Vector2(-d, e - d));
    r.push(...e.art.addOccupy);
    for (let { x: g, y: p } of e.art.removeOccupy) {
      var a = r.findIndex((e) => e.x === g && e.y === p);
      -1 !== a && r.splice(a, 1);
    }
    var n,
      o,
      l = e.tile;
    let c: Tile[] = [];
    for ({ x: n, y: o } of r) {
      var h = this.tiles.getByMapCoords(l.rx + n, l.ry + o);
      h && c.push(h);
    }
    return c;
  }
  occludeTile(e: Tile, t: Occluder): void {
    (this.tileOcclusion[e.rx][e.ry].add(t), (e.occluded = !0));
  }
  unoccludeTile(e: Tile, t: Occluder): void {
    let i = this.tileOcclusion[e.rx][e.ry];
    (i.delete(t), (e.occluded = 0 < i.size));
  }
  isTileOccluded(e: Tile): boolean {
    return 0 < this.tileOcclusion[e.rx][e.ry].size;
  }
}
__export_TileOcclusion = i;
export { __export_TileOcclusion as TileOcclusion };
