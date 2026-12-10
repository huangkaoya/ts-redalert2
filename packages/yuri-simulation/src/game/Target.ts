import { Coords } from './Coords';
import { LandType } from './type/LandType';
import type { MapLandTile, MapTilePosition3d } from './map/TileTypes';
import type { AttackTraitObject } from './gameobject/trait/AttackTraitTypes';

export interface TargetTile extends MapTilePosition3d, MapLandTile {}
export interface TargetObject {
  tile: TargetTile;
  centerTile?: TargetTile;
  position: { worldPosition: ThreeVector3Like };
  tileElevation?: number;
  onBridge?: boolean;
  isOverlay(): boolean;
  isBridge(): boolean;
  isTechno(): boolean;
  isTiberium(): boolean;
  isBuilding(): boolean;
  isUnit(): boolean;
}
export interface TargetTileOccupation {
  getBridgeOnTile(tile: TargetTile): TargetObject | undefined;
}

/**
 * Object stored in Target.obj for combat. Aligns with {@link AttackTraitObject}
 * and {@link TargetObject} so constructor narrowing needs no castBridge.
 */
export type TargetTechnoObject = AttackTraitObject & TargetObject;

/** True when the object is the combat techno slot (not bridge/ore overlay). */
function isCombatTechno(e: TargetObject): e is TargetTechnoObject {
  return !(e.isOverlay() && (e.isBridge() || e.isTiberium()));
}

let __export_Target: typeof s;
class s {
  tileOccupation: TargetTileOccupation;
  isOre: boolean;
  bridge?: TargetObject;
  /** Combat object slot — unique contract {@link TargetTechnoObject}. */
  obj?: TargetTechnoObject;
  tile: TargetTile;
  constructor(e: TargetObject | undefined, t: TargetTile, i: TargetTileOccupation) {
    ((this.tileOccupation = i),
      (this.isOre = !1),
      e
        ? e.isOverlay() && e.isBridge()
          ? ((this.bridge = e), (this.tile = t))
          : e.isOverlay() && e.isTiberium()
            ? ((this.isOre = !0), (this.tile = e.tile))
            : isCombatTechno(e)
              ? ((this.obj = e), (this.tile = e.isBuilding() ? e.centerTile! : e.tile))
              : (this.tile = t)
        : (t.landType === LandType.Tiberium && (this.isOre = !0), (this.tile = t)));
  }
  equals(e: s): boolean {
    return this.obj === e.obj && this.tile === e.tile && this.bridge === e.bridge && this.isOre === e.isOre;
  }
  getWorldCoords(): ThreeVector3Like {
    return this.obj
      ? this.obj.position.worldPosition
      : Coords.tile3dToWorld(this.tile.rx + 0.5, this.tile.ry + 0.5, this.tile.z + (this.bridge?.tileElevation ?? 0));
  }
  isBridge(): boolean {
    return !this.obj && !!this.bridge;
  }
  getBridge(): TargetObject | undefined {
    return (
      this.bridge ||
      (this.obj?.isUnit() && this.obj.onBridge ? this.tileOccupation.getBridgeOnTile(this.obj.tile) : void 0)
    );
  }
}
__export_Target = s;
export { __export_Target as Target };
