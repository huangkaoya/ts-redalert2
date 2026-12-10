import { ZoneType } from '../gameobject/unit/ZoneType';
import { SpeedType } from '../type/SpeedType';

interface LandingOccupant {
  isUnit(): boolean;
  isBuilding(): boolean;
  isTerrain(): boolean;
}

interface LandingUnit<Tile> extends LandingOccupant {
  tile: Tile;
  onBridge: boolean;
}

export interface LandDeploymentMap<Tile> {
  getTileZone(tile: Tile, onBridge: boolean): ZoneType;
  terrain: { getPassableSpeed(tile: Tile, speed: SpeedType, infantry: boolean, onBridge: boolean): number };
  getGroundObjectsOnTile(tile: Tile): readonly LandingOccupant[];
}

export function canLandForDeployment<Tile>(object: LandingUnit<Tile>, map: LandDeploymentMap<Tile>): boolean {
  const { tile } = object;
  return !object.onBridge && map.getTileZone(tile, false) === ZoneType.Ground &&
    map.terrain.getPassableSpeed(tile, SpeedType.Foot, true, false) > 0 &&
    !map.getGroundObjectsOnTile(tile).some(occupant => occupant !== object &&
      (occupant.isUnit() || occupant.isBuilding() || occupant.isTerrain()));
}

export function canToggleLandDeployment<Tile>(object: LandingUnit<Tile> & {
  deployerTrait?: { isDeployed(): boolean; landDeploymentFrame?: unknown };
}, map: LandDeploymentMap<Tile>): boolean {
  const trait = object.deployerTrait;
  return !!trait && !trait.landDeploymentFrame && (trait.isDeployed() || canLandForDeployment(object, map));
}
