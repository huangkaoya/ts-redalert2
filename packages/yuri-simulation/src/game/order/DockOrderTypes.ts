import type { DockManager, DockableUnit as SharedDockableUnit } from '../gameobject/trait/DockTypes';
import type {
  RefineryDockTrait,
  RefineryTarget,
  RefineryTile,
  ReturnOreGame,
  ReturnOreMiner,
  ReturnOrePlayer,
} from '../gameobject/task/harvester/ReturnOreTaskTypes';
import type {
  DockTarget,
  DockTraitLike,
  DockableUnit,
  MoveToDockGame,
} from '../gameobject/task/MoveToDockTaskTypes';

/**
 * Presence-only trait bags for DockOrder branches that only test truthiness.
 */
export interface DockOrderPresenceTrait {}

/**
 * Order-facing dock unit: MoveToDock + ReturnOre miner facets for validation.
 */
export interface DockUnit
  extends SharedDockableUnit,
    Omit<DockableUnit, 'owner' | 'rules' | 'unitOrderTrait' | 'moveTrait'>,
    Omit<
      ReturnOreMiner,
      'owner' | 'rules' | 'harvesterTrait' | 'unitOrderTrait' | 'moveTrait' | 'isInfantry' | 'tile'
    > {
  owner: ReturnOrePlayer;
  tile: RefineryTile;
  rules: ReturnOreMiner['rules'] &
    DockableUnit['rules'] & { dock: string[]; landable: boolean };
  harvesterTrait?: ReturnOreMiner['harvesterTrait'] | DockOrderPresenceTrait;
  healthTrait: { health: number };
  moveTrait: ReturnOreMiner['moveTrait'] & DockableUnit['moveTrait'];
  unitOrderTrait: ReturnOreMiner['unitOrderTrait'] & Partial<DockableUnit['unitOrderTrait']>;
  isUnit(): boolean;
  isVehicle(): boolean;
}

/**
 * Canonical DockOrder building: assignable to {@link RefineryTarget} & {@link DockTarget}
 * so ReturnOreTask / MoveToDockTask construction needs no castBridge.
 * Tile is {@link RefineryTile} (DockTile + landType) — unique shared identity.
 */
export interface DockOrderBuilding
  extends Omit<RefineryTarget, 'tile' | 'dockTrait' | 'helipadTrait' | 'rules'>,
    Omit<DockTarget, 'tile' | 'dockTrait' | 'helipadTrait'> {
  tile: RefineryTile;
  name: string;
  isBuilding(): boolean;
  isDestroyed: boolean;
  buildStatus: number;
  rules: RefineryTarget['rules'] & {
    bunker?: boolean;
  };
  dockTrait: RefineryDockTrait &
    DockTraitLike &
    Pick<DockManager<DockUnit>, 'isValidUnitForDock' | 'isDocked' | 'getAvailableDockCount' | 'hasReservedDockForUnit'>;
  helipadTrait: DockTarget['helipadTrait'];
  unitRepairTrait?: DockOrderPresenceTrait;
}

export interface DockTargetRef {
  obj?: DockOrderBuilding;
}

/**
 * Dock order game: ReturnOre + MoveToDock surfaces with order-facing areFriendly
 * wide enough to remain assignable to both task games.
 */
export interface DockOrderGame extends Omit<ReturnOreGame, 'areFriendly' | 'map'>, Omit<MoveToDockGame, 'areFriendly' | 'map'> {
  map: ReturnOreGame['map'] & MoveToDockGame['map'];
  areFriendly(
    first: RefineryTarget | DockTarget | ReturnOreMiner | DockableUnit,
    second: RefineryTarget | DockTarget | ReturnOreMiner | DockableUnit,
  ): boolean;
}
