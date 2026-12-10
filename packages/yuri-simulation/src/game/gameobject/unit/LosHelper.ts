import { bresenham } from '../../../util/bresenham';
import type { WarheadRules } from '../../rules/WarheadRules';
import type { WeaponRules } from '../../rules/WeaponRules';
import { LandType } from '../../type/LandType';
import type { MapTilePosition3d } from '../../map/TileTypes';

export interface LosTile extends MapTilePosition3d {
  landType: LandType;
}
export interface LosObject {
  position: unknown;
  tile: LosTile;
  centerTile: LosTile;
  onBridge: boolean;
  isBuilding(): boolean;
  isUnit(): boolean;
}
export type LosTarget = LosTile | LosObject;
export interface LosWeapon {
  warhead: { rules: Pick<InstanceType<typeof WarheadRules>, 'wall'> & { mindControl?: boolean } };
  projectileRules: { subjectToWalls: boolean; subjectToCliffs: boolean };
  rules: Pick<InstanceType<typeof WeaponRules>, 'spawner'>;
}
export interface LosTileCollection {
  getByMapCoords(x: number, y: number): LosTile | undefined;
}
export interface LosTileOccupation {
  getBridgeOnTile(tile: LosTile): { tileElevation?: number; isHighBridge(): boolean } | undefined;
}

const hasPosition = (value: LosTarget): value is LosObject => void 0 !== (value as Partial<LosObject>).position;

let __export_LosHelper: typeof i;
class i {
  tiles: LosTileCollection;
  tileOccupation: LosTileOccupation;

  constructor(e: LosTileCollection, t: LosTileOccupation) {
    ((this.tiles = e), (this.tileOccupation = t));
  }
  hasLineOfSight(t: LosTarget, i: LosTarget, e: LosWeapon): boolean {
    // GetFireError checks both cells' bridge flags before rejecting shots across levels.
    if (e.warhead.rules.mindControl && hasPosition(t) && hasPosition(i) &&
        !!t.onBridge !== !!i.onBridge && this.tileOccupation.getBridgeOnTile(t.tile) &&
        this.tileOccupation.getBridgeOnTile(i.tile)) return false;
    const r = e.warhead.rules.wall || !e.projectileRules.subjectToWalls,
      s = e.projectileRules.subjectToCliffs,
      a = e.rules.spawner;
    let n = 0, o = !1;
    if (!r || s || a) {
      const h = hasPosition(t) ? t.tile : t, u = hasPosition(i) ? (i.isBuilding() ? i.centerTile : i.tile) : i;
      let e = h.z;
      s && hasPosition(t) && t.isUnit() && t.onBridge && (e += this.tileOccupation.getBridgeOnTile(h)?.tileElevation ?? 0);
      for (const { x: l, y: c } of bresenham(h.rx, h.ry, u.rx, u.ry)) {
        const d = this.tiles.getByMapCoords(l, c);
        if (!d) return !1;
        if (!r && d.landType === LandType.Wall) return !1;
        if (s)
          if (d.landType === LandType.Cliff) {
            if (d.z > e) return !1;
            o = !0;
          } else {
            if (d.z > e && o) return !1;
            o = !1;
          }
        if (a && n < 2 && this.tileOccupation.getBridgeOnTile(d)?.isHighBridge()) return !1;
        n++;
      }
    }
    return !0;
  }
}
__export_LosHelper = i;
export { __export_LosHelper as LosHelper };
