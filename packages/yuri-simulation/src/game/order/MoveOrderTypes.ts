import type { MapTilePosition } from '../map/TileTypes';
import type { MorphIntoGame } from '../gameobject/task/morph/MorphIntoTaskTypes';
import type { MoveTaskGame } from '../gameobject/task/move/MoveTaskTypes';
import type { LandType } from '../type/LandType';
import type { MovementZone } from '../type/MovementZone';
import type { SpeedType } from '../type/SpeedType';

/**
 * Canonical MoveOrder contracts.
 * Shared by OrderFactory move construction and AttackMove cancellation surfaces.
 * Extends {@link MoveTaskGame} / {@link MorphIntoGame} so MoveTask / UndeployIntoTask
 * need no never bridge.
 */
export interface MoveOrderTile extends MapTilePosition {
  landType: LandType;
  tileElevation?: number;
}

export interface MoveOrderObject {
  owner: unknown;
  centerTile?: MapTilePosition;
  disguiseTrait?: {
    hasTerrainDisguise(): boolean;
  };
  moveTrait?: {
    isIdle(): boolean;
    currentWaypoint?: { tile: MapTilePosition; onBridge?: boolean };
    moveState?: number;
  };
  onBridge?: boolean;
  tile?: MapTilePosition;
  rules: {
    wall: boolean;
  };
  tileElevation?: number;
  isBuilding(): boolean;
  isInfantry(): boolean;
  isOverlay(): boolean;
  isTechno(): boolean;
  isVehicle(): boolean;
  isSpawned?: boolean;
}

export interface MoveOrderTarget<Tile extends MoveOrderTile = MoveOrderTile> {
  obj?: MoveOrderObject;
  tile: Tile;
  getBridge(): unknown;
}

export interface MoveOrderTask<Source extends MoveOrderSource = MoveOrderSource> {
  children: MoveOrderTask<Source>[];
  constructor: Function;
  forceCancel(source: Source): boolean;
  isCancelling(): boolean;
}

export interface MoveOrderSource<Tile extends MoveOrderTile = MoveOrderTile> {
  attackTrait?: {
    cancelOpportunityFire(): void;
  };
  mindControllableTrait?: { getController(): object | undefined };
  buildStatus?: number;
  crusher?: boolean;
  moveTrait?: {
    isDisabled(): boolean;
  };
  owner: unknown;
  rallyTrait?: {
    changeRallyPoint(tile: Tile, source: MoveOrderSource<Tile>, game: MoveOrderGame<Tile>): void;
    getRallyPoint(): unknown;
  };
  rules: {
    airportBound: boolean;
    consideredAircraft: boolean;
    constructionYard: boolean;
    moveToShroud: boolean;
    movementZone: MovementZone;
    resourceDestination?: boolean;
    resourceGatherer?: boolean;
    speedType: SpeedType;
    undeploysInto: boolean;
  };
  unitOrderTrait: {
    clearOrders(): void;
    getTasks(): MoveOrderTask<MoveOrderSource<Tile>>[];
  };
  isBuilding(): boolean;
  isInfantry(): boolean;
  isUnit(): boolean;
  isVehicle(): boolean;
}

export type MoveOrderGame<Tile extends MoveOrderTile = MoveOrderTile> = MoveTaskGame &
  MorphIntoGame & {
    areFriendly(
      first: MoveOrderObject | MoveOrderSource<Tile>,
      second: MoveOrderObject | MoveOrderSource<Tile>,
    ): boolean;
    events: {
      dispatch(event: unknown): void;
    };
    gameOpts: {
      mcvRepacks: boolean;
    };
    mapShroudTrait: {
      getCommandShroud(player: unknown): {
        isShrouded(tile: Tile, elevation?: number): boolean;
      } | undefined;
    };
    rules: MorphIntoGame['rules'] & {
      general: {
        closeEnough: number;
      };
    };
  };

export interface MoveOrderMap<Tile extends MoveOrderTile = MoveOrderTile> {
  getObjectsOnTile(tile: Tile): MoveOrderObject[];
  terrain: {
    getPassableSpeed(tile: Tile, speedType: SpeedType, isInfantry: boolean, onBridge: boolean, ignoredBlockers?: undefined, ignoreOccupants?: boolean, forceLandSpeed?: number, crushWalls?: boolean): number;
  };
}

export interface MoveOrderSelection {
  isSelected(object: MoveOrderObject): boolean;
}
