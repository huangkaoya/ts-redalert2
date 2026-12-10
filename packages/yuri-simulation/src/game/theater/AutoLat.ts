import { TileDirection } from '../map/TileCollection';

export interface AutoLatTile {
  tileNum: number;
  rampType: number;
  terrainType: number;
}
export interface AutoLatTiles {
  forEach(callback: (tile: AutoLatTile, index?: number) => void): void;
  getNeighbourTile(tile: Pick<AutoLatTile, 'tileNum' | 'rampType' | 'terrainType'> | { rx: number; ry: number }, direction: number): AutoLatTile | undefined;
}
export interface AutoLatTileSets {
  getSetNum(tileNum: number): number;
  isCLAT(setNum: number): boolean;
  getLAT(setNum: number): number;
  getTileNumFromSet(setNum: number, tileIndex?: number): number;
  isLAT(setNum: number | undefined): boolean;
  canConnectTiles(first: number | undefined, second: number | undefined): boolean;
  getCLATSet(setNum: number): number;
  getGeneralValue(name: string): number;
}

let __export_AutoLat: typeof i;
class i {
  static calculate(u: AutoLatTiles, d: AutoLatTileSets): void {
    const g = new Map<AutoLatTile, number>();
    (u.forEach((e) => {
      let t = d.getSetNum(e.tileNum);
      (g.set(e, t), d.isCLAT(t) && ((t = d.getLAT(t)), g.set(e, t), (e.tileNum = d.getTileNumFromSet(t))));
    }),
      u.forEach((t) => {
        const i = g.get(t);
        if (d.isLAT(i)) {
          let e = 0;
          const r = u.getNeighbourTile(t, TileDirection.TopRight),
            s = u.getNeighbourTile(t, TileDirection.BottomRight),
            a = u.getNeighbourTile(t, TileDirection.BottomLeft),
            n = u.getNeighbourTile(t, TileDirection.TopLeft);
          (r && d.canConnectTiles(i, g.get(r)) && (e += 1),
            s && d.canConnectTiles(i, g.get(s)) && (e += 2),
            a && d.canConnectTiles(i, g.get(a)) && (e += 4),
            n && d.canConnectTiles(i, g.get(n)) && (e += 8),
            0 < e && ((t.tileNum = d.getTileNumFromSet(d.getCLATSet(i!), e))));
        } else if (i === d.getGeneralValue('RampBase') && !(t.rampType < 1 || 4 < t.terrainType)) {
          let e = -1;
          const o = u.getNeighbourTile(t, TileDirection.TopRight),
            l = u.getNeighbourTile(t, TileDirection.BottomRight),
            c = u.getNeighbourTile(t, TileDirection.BottomLeft),
            h = u.getNeighbourTile(t, TileDirection.TopLeft);
          switch (t.rampType) {
            case 1:
              (h && 0 === h.rampType && e++, l && 0 === l.rampType && (e += 2));
              break;
            case 2:
              (o && 0 === o.rampType && e++, c && 0 === c.rampType && (e += 2));
              break;
            case 3:
              (l && 0 === l.rampType && e++, h && 0 === h.rampType && (e += 2));
              break;
            case 4:
              (c && 0 === c.rampType && e++, o && 0 === o.rampType && (e += 2));
          }
          -1 !== e && (t.tileNum = d.getTileNumFromSet(d.getGeneralValue('RampSmooth'), 3 * (t.rampType - 1) + e));
        }
      }));
  }
}
__export_AutoLat = i;
export { __export_AutoLat as AutoLat };
