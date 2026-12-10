import { Engine } from '../../engine/Engine';
import { EngineType } from '../../engine/EngineType';
import { BuildStatus } from '../gameobject/BuildStatus';
import type { MapTilePosition } from '../map/TileTypes';

export interface GarrisonAdmissionHouse {
  scenarioMultiplayPassive?: boolean;
  country?: { rules?: { multiplayPassive?: boolean } };
}

export interface GarrisonAdmissionUnit {
  isInfantry?(): boolean;
  owner: GarrisonAdmissionHouse;
  rules?: { occupier?: boolean };
  mindControllableTrait?: { isActive(): boolean };
}

export interface GarrisonAdmissionTarget<Tile extends MapTilePosition = MapTilePosition> {
  isBuilding(): boolean;
  isSpawned?: boolean;
  isDestroyed?: boolean;
  owner: GarrisonAdmissionHouse;
  tile: Tile;
  centerTile?: Tile;
  buildStatus?: BuildStatus;
  warpedOutTrait?: { isActive(): boolean };
  garrisonTrait?: {
    canBeOccupied(): boolean;
    maxOccupants: number;
    units: readonly { owner: GarrisonAdmissionHouse }[];
  };
}

export function permitsGarrisonOwner(owner: GarrisonAdmissionHouse, occupant: GarrisonAdmissionHouse): boolean {
  return owner === occupant || !!(owner.scenarioMultiplayPassive || owner.country?.rules?.multiplayPassive);
}

export function canGarrisonBuilding<Tile extends MapTilePosition>(
  unit: GarrisonAdmissionUnit,
  building: GarrisonAdmissionTarget<Tile>,
  map: { isWithinBounds?(tile: Tile): boolean },
): boolean {
  const garrison = building.garrisonTrait;
  if (!unit.isInfantry?.() || !unit.rules?.occupier || !building.isBuilding() ||
      !building.isSpawned || building.isDestroyed || !garrison) return false;

  // CanBeOccupiedBy: RA2 0x00452EB0 and YR 0x00457CE0. The extra
  // construction, sale, playfield and warp checks belong to YR.
  if (Engine.activeEngine === EngineType.YurisRevenge &&
      (building.buildStatus !== BuildStatus.Ready || building.warpedOutTrait?.isActive() ||
        map.isWithinBounds?.(building.centerTile ?? building.tile) === false)) return false;

  const owner = building.owner;
  return permitsGarrisonOwner(owner, unit.owner) &&
    garrison.units.length < garrison.maxOccupants &&
    (!garrison.units.length || garrison.units[0].owner === unit.owner) &&
    garrison.canBeOccupied() && !unit.mindControllableTrait?.isActive();
}
