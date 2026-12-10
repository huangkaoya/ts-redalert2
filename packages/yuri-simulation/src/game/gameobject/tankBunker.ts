/**
 * YR Tank Bunker (`Bunker=yes`) occupancy helpers.
 *
 * Recomp (`redalert2-recomp` / gamemd UpdateBunker):
 * - Install snaps body facing to South (`0x8000` → engine degrees 180).
 * - Deselects the unit and clears its control group on install.
 * - Band/box/TypeSelect exclude installed occupants (`selection_dynamic_prefix`);
 *   point-click still selects.
 * - Deploy / Unload empties the bunker (`EmptyBunker`); Move does not —
 *   bunkered units fail `techno_player_controllable`.
 */

import { RadialTileFinder } from '../map/tileFinder/RadialTileFinder';
import { SpeedType } from '../type/SpeedType';

/** Recomp SOUTH_FACING 0x8000 → this engine's MorphInto/South convention. */
export const TANK_BUNKER_SOUTH_FACING = 180;

export interface TankBunkerCandidate {
  rules: { bunkerable: boolean; turret: boolean; speedType: SpeedType | undefined };
  /** GetTurretWeapon (0x70E1A0): the selected WeaponN on WeaponCount types, Primary otherwise. */
  primaryWeapon?: object;
  parasiteableTrait?: { getParasite(): object | undefined };
}

/**
 * gamemd TechnoClass 0x70FB50, the only reader of `Bunkerable=`. The bunker
 * asks on QueryCanEnter (0x43C512) and again when the vehicle reaches the pit
 * (0x43C86A); House AI asks before picking a bunker (0x4DFF4F).
 */
export function canEnterTankBunker(unit: TankBunkerCandidate): boolean {
  return (
    unit.rules.bunkerable &&
    unit.rules.turret &&
    !!unit.primaryWeapon &&
    unit.rules.speedType !== SpeedType.Hover &&
    !unit.parasiteableTrait?.getParasite()
  );
}

export interface TankBunkerDockBuilding {
  name?: string;
  rules?: { bunker?: boolean };
  dockTrait?: {
    undockUnit(unit: object): void;
    getDockedUnits?(): object[];
  };
  tile?: { rx: number; ry: number; z?: number };
  getFoundation?(): { width: number; height: number };
}

export interface TankBunkerOccupant {
  isVehicle(): boolean;
  name?: string;
  direction?: number;
  rules?: { speedType?: unknown };
  dockableTrait?: { dock?: TankBunkerDockBuilding };
}

export interface TankBunkerExitMap {
  tiles: {
    getByMapCoords(rx: number, ry: number): { rx: number; ry: number; z?: number } | undefined;
  };
  mapBounds: { isWithinBounds(tile: { rx: number; ry: number }): boolean };
  terrain: {
    getPassableSpeed(tile: object, speedType: unknown, infantry: boolean, onBridge: boolean): number;
    findObstacles(position: { tile: object; onBridge: undefined }, unit: object): unknown[];
  };
}

export function isBunkeredVehicle(unit: TankBunkerOccupant | undefined | null): boolean {
  return !!unit?.isVehicle() && !!unit.dockableTrait?.dock?.rules?.bunker;
}

export function getBunkerBuilding(unit: TankBunkerOccupant): TankBunkerDockBuilding | undefined {
  const dock = unit.dockableTrait?.dock;
  return dock?.rules?.bunker ? dock : undefined;
}

/**
 * EmptyBunker exit cell: FNPC seeded one west / one south of the building cell,
 * then radial passable search around the foundation (MovementZone Normal / bridges).
 */
export function findBunkerExitTile(
  map: TankBunkerExitMap,
  bunker: TankBunkerDockBuilding,
  unit: TankBunkerOccupant,
): { rx: number; ry: number; z?: number } | undefined {
  const tile = bunker.tile;
  const foundation = bunker.getFoundation?.() ?? { width: 1, height: 1 };
  if (!tile) return undefined;
  const speedType = unit.rules?.speedType;
  const isPassable = (candidate: { rx: number; ry: number; z?: number }): boolean => {
    if (!map.mapBounds.isWithinBounds(candidate)) return false;
    if (!(0 < map.terrain.getPassableSpeed(candidate, speedType, false, false))) return false;
    if (Math.abs((candidate.z ?? 0) - (tile.z ?? 0)) >= 2) return false;
    return !map.terrain.findObstacles({ tile: candidate, onBridge: undefined }, unit).length;
  };
  // Native seed: building cell (−1, +1).
  const seed = map.tiles.getByMapCoords(tile.rx - 1, tile.ry + 1);
  if (seed && isPassable(seed)) return seed;
  return new RadialTileFinder(
    map.tiles as never,
    map.mapBounds as never,
    tile as never,
    foundation,
    1,
    4,
    (candidate) => isPassable(candidate as { rx: number; ry: number; z?: number }),
  ).getNextTile() as { rx: number; ry: number; z?: number } | undefined;
}
