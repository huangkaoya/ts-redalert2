import type { ZoneType } from '../../unit/ZoneType';
import type { HarvesterPlayer, HarvesterTile, HarvesterTrait } from '../../trait/HarvesterTrait';
import type { DockManager, DockTile as SharedDockTile, DockableUnit as SharedDockableUnit } from '../../trait/DockTypes';
import type { RangeHelper, RangeTileOccupation } from '../../unit/RangeHelper';
import type { MoveTaskGame } from '../move/MoveTaskTypes';
import type { TaskTarget } from '../system/Task';
import type { TurnTaskTarget } from '../TurnTask';
import type { TeleportMoveToRefineryGame } from './TeleportMoveToRefineryTaskTypes';
import type { GatherOreGame } from './GatherOreTaskTypes';
import type { MiningDockBuilding } from './miningDockRules';
import type { NativeMiningHouse } from '../../../ai/NativeSkirmishEconomy';

/**
 * Canonical ReturnOre contracts.
 * Dock tile identity comes from {@link SharedDockTile}; harvester tile from {@link HarvesterTile}.
 * Miner turn surface extends {@link TurnTaskTarget} so docking `TurnTask` needs no cast bridge.
 * Extends {@link MoveTaskGame} / {@link TeleportMoveToRefineryGame} so MoveTask /
 * TeleportMoveToRefineryTask construction needs no never bridge.
 */
export type RefineryTile = HarvesterTile & SharedDockTile & { z: number };

export interface RefineryFoundation {
  width: number;
  height: number;
}

export interface RefineryIslandMap {
  get(tile: RefineryTile, onBridge: boolean | undefined): unknown;
}

export type RefineryDockTrait = Pick<
  DockManager<ReturnOreMiner, RefineryTile>,
  | 'getFirstAvailableDockNumber'
  | 'getFirstEmptyDockNumber'
  | 'hasReservedDockForUnit'
  | 'reserveDockAt'
  | 'getReservedDockForUnit'
  | 'dockUnitAt'
  | 'undockUnit'
  | 'unreserveDockForUnit'
  | 'getAvailableDockCount'
>;

export interface ReturnOrePlayer extends HarvesterPlayer, NativeMiningHouse {
  buildings: Iterable<RefineryTarget>;
  credits: number;
  creditsGained: number;
  powerTrait: {
    isLowPower(): boolean;
  } | undefined;
}

export interface RefineryTarget extends TaskTarget, Pick<MiningDockBuilding, 'buildStatus' | 'isDestroyed'> {
  tile: RefineryTile;
  centerTile: RefineryTile;
  owner: ReturnOrePlayer;
  rules: {
    name?: string;
    refinery: boolean;
    orePurifier: boolean;
  };
  dockTrait: RefineryDockTrait;
  warpedOutTrait: {
    isActive(): boolean;
  };
  poweredTrait: unknown;
  art: {
    queueingCell: ThreeVector2Like | undefined;
  };
  getFoundation(): RefineryFoundation;
}

export interface ReturnOreMiner extends TaskTarget, SharedDockableUnit, TurnTaskTarget {
  name: string;
  tile: RefineryTile;
  centerTile: RefineryTile;
  owner: ReturnOrePlayer;
  onBridge: boolean;
  zone: ZoneType;
  rules: {
    dock?: readonly string[];
    teleporter: boolean;
    speedType: unknown;
    rot: number;
  };
  harvesterTrait: HarvesterTrait<RefineryTile, ReturnOrePlayer>;
  moveTrait: {
    lastMoveResult: number | undefined;
  };
  unitOrderTrait: {
    getTasks(): unknown[];
    addTask(task: unknown): void;
  };
  isVehicle(): boolean;
  isInfantry(): boolean;
}

export interface ReturnOreTerrain {
  getPassableSpeed(tile: RefineryTile, speedType: unknown, infantry: boolean, onBridge: boolean): unknown;
  getIslandIdMap(speedType: unknown, infantry: boolean): RefineryIslandMap | undefined;
}

export interface ReturnOreMap {
  tileOccupation: RangeTileOccupation;
  tiles: {
    getByMapCoords(rx: number, ry: number): RefineryTile | undefined;
  };
  mapBounds: {
    isWithinBounds(tile: RefineryTile): boolean;
  };
  terrain: ReturnOreTerrain;
}

export interface ReturnOreGame extends MoveTaskGame, TeleportMoveToRefineryGame {
  usesStockResourceEconomy?: boolean;
  map: MoveTaskGame['map'] & TeleportMoveToRefineryGame['map'] & ReturnOreMap;
  rules: {
    general: {
      harvesterTooFarDistance: number;
      purifierBonus: number;
      aiVirtualPurifiers?: readonly number[];
      chronoHarvTooFarDistance: number;
    };
    getTiberium(type: unknown): {
      value: number;
    };
  };
  areFriendly(target: RefineryTarget, miner: ReturnOreMiner): boolean;
}

/** Return→Gather handoff uses the engine Game that satisfies both contracts. */
export type HarvesterOreGame = ReturnOreGame & GatherOreGame;

/** Unique helper — ReturnOre miner/refinery are {@link RangeBuildingLike} / tile inputs. */
export type ReturnOreRangeHelper = RangeHelper;
