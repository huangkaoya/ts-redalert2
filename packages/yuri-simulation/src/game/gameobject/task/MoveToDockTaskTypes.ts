import type { MovementZone } from '../../type/MovementZone';
import type { TankBunkerCandidate } from '../tankBunker';
import type { DockManager, DockOffset, DockTile as SharedDockTile, DockableUnit as SharedDockableUnit } from '../trait/DockTypes';
import type { NotifyTick } from '../trait/interface/NotifyTick';
import type { MoveTaskGame } from './move/MoveTaskTypes';
import type { TaskTarget } from './system/Task';

/**
 * Canonical MoveToDock contracts.
 * Dock tile identity comes from {@link SharedDockTile} (unique with DockTypes).
 * Extends {@link MoveTaskGame} so `new MoveTask(this.game, …)` needs no never bridge.
 */
/** Same identity as DockTypes.DockTile — z present at runtime on map tiles. */
export type DockTile = SharedDockTile;

export interface DockFoundation {
  width: number;
  height: number;
}

export interface DockIslandMap {
  get(tile: DockTile, onBridge: boolean | undefined): unknown;
}

export interface MoveToDockTerrain {
  getPassableSpeed(tile: DockTile, speedType: unknown, infantry: boolean, onBridge: boolean): number;
  getIslandIdMap(speedType: unknown, infantry: boolean): DockIslandMap | undefined;
  /** Wide unit/onBridge so MoveGame / Winged terrain ducks assign under strictFunctionTypes. */
  findObstacles(position: { tile: DockTile; onBridge: unknown }, unit: object): unknown[];
}

export interface MoveToDockMap {
  tiles: {
    getByMapCoords(rx: number, ry: number): DockTile | undefined;
  };
  mapBounds: {
    isWithinBounds(tile: DockTile): boolean;
  };
  terrain: MoveToDockTerrain;
  tileOccupation: {
    isTileOccupiedBy(tile: DockTile, target: DockTarget): boolean;
  };
}

export interface MoveToDockGame extends MoveTaskGame {
  map: MoveTaskGame['map'] & MoveToDockMap;
  afterTick(callback: () => void): void;
  /** Loose vs MoveTaskGame.areFriendly — both call sites pass techno ducks. */
  areFriendly(target: object, unit: object): boolean;
}

/** Dock API with loose unit params so Winged/ReturnOre/DockHost ducks assign without castBridge. */
export interface DockTraitLike {
  hasReservedDockForUnit(unit: object): boolean;
  getFirstAvailableDockNumber(): number | undefined;
  reserveDockAt(unit: object, dockNumber: number): void;
  getReservedDockForUnit(unit: object): number | undefined;
  getDockTile(dockNumber: number): DockTile;
  getDockOffset(dockNumber: number): DockOffset;
  undockUnit(unit: object): void;
  unreserveDockForUnit(unit: object): void;
  dockUnitAt(unit: object, dockNumber: number): void;
}

export interface DockTarget extends TaskTarget {
  name: string;
  dockTrait?: DockTraitLike;
  helipadTrait?: unknown;
  tile: DockTile;
  rules: {
    bunker?: boolean;
  };
  position: {
    getMapPosition(): ThreeVector2Like | undefined;
  };
  getFoundation(): DockFoundation;
}

export interface DockableUnit extends TaskTarget, SharedDockableUnit, TankBunkerCandidate {
  direction: number;
  tile: DockTile;
  onBridge: boolean;
  rules: TankBunkerCandidate['rules'] & {
    movementZone: MovementZone;
  };
  moveTrait: {
    lastMoveResult: number | undefined;
  };
  unitOrderTrait: {
    [NotifyTick.onTick](unit: DockableUnit, game: MoveToDockGame): void;
  };
  position: {
    getMapPosition(): ThreeVector2Like;
  };
  airportBoundTrait: {
    preferredAirport: DockTarget | undefined;
  } | undefined;
  isAircraft(): boolean;
  isInfantry(): boolean;
}
