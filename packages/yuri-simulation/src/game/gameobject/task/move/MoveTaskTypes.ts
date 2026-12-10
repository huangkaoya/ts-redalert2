import type { MapTilePosition } from '../../../map/TileTypes';

/** Destination tile at the MoveTask constructor boundary (runtime values are full map tiles). */
export type MoveTaskDestination = MapTilePosition;

/** Tile accepted by MoveTask.updateTarget / canStopAtTile (runtime values are full map tiles). */
export type MoveTaskMethodTile = MapTilePosition;

/**
 * Unit duck accepted by MoveTask lifecycle methods (`onStart` / `onTick` / …).
 * Subclasses (MoveInWeaponRangeTask, ExitFactoryTask) pass richer objects that
 * satisfy this minimum; runtime values are always full move units.
 */
export interface MoveTaskMethodUnit {
  isSpawned: boolean;
  onBridge?: boolean;
  tile: MapTilePosition;
}

export interface MoveTaskTarget {
  tile: MapTilePosition;
}

/** Ordered ground cells from a producer's spawn point to its exterior. */
export interface FactoryExitLane<Target = MoveTaskTarget> {
  readonly tiles: readonly MoveTaskDestination[];
  readonly factory: Target;
}

export interface MoveTaskGame<Target extends MoveTaskTarget = MoveTaskTarget> {
  map: { tileOccupation: { isTileOccupiedBy(tile: MapTilePosition, target: Target): boolean } };
}

export interface MoveTaskBuildingTarget extends MoveTaskTarget {
  isBuilding(): boolean;
  centerTile?: MapTilePosition;
}

export interface MoveTaskBuildingGame<Target extends MoveTaskBuildingTarget = MoveTaskBuildingTarget>
  extends MoveTaskGame<Target> {
  map: MoveTaskGame<Target>['map'] & {
    mapBounds: { isWithinBounds(tile: MapTilePosition): boolean };
    tileOccupation: MoveTaskGame<Target>['map']['tileOccupation'] & {
      calculateTilesForGameObject(tile: MapTilePosition, target: Target): MapTilePosition[];
    };
  };
}

export interface MoveTaskOptions<Target = MoveTaskTarget> {
  factoryExitLane?: FactoryExitLane<Target>;
  forceMove?: boolean;
  ignoredBlockers?: Target[];
  pathFinderIgnoredBlockers?: Target[];
  stopOnBlocker?: Target;
  closeEnoughTiles?: number;
  strictCloseEnough?: boolean;
  allowOutOfBoundsTarget?: boolean;
  allowOutsidePlayableArea?: boolean;
  onEnterPlayableArea?: (from: MapTilePosition, to: MapTilePosition) => void;
  forceWaitOnPathBlocked?: boolean;
  maxExpandedPathNodes?: number;
  targetOffset?: { x: number; y: number };
}

export interface MoveTaskBase<Game, Unit> {
  game: Game;
  cancellable: boolean;
  children: MoveTaskBase<Game, Unit>[];
  canStopAtTile(source: Unit, tile: MapTilePosition, onBridge: boolean | undefined): boolean;
  hasReachedDestination(source: Unit): boolean;
  isCloseEnoughToDest(source: Unit, tile: MapTilePosition, closeEnoughTiles: number | undefined): boolean;
  isCancelling(): boolean;
  setBlocking(blocking: boolean): this;
  setCancellable(cancellable: boolean): this;
}

export interface MoveTaskConstructor<
  Game = MoveTaskGame,
  Target = MoveTaskTarget,
  Unit = { tile: MapTilePosition },
> {
  new (
    game: Game,
    destination: MoveTaskDestination,
    toBridge: boolean,
    options?: MoveTaskOptions<Target>,
  ): MoveTaskBase<Game, Unit>;
}

/**
 * Constructor-facing game union shared by MoveTask and all call sites.
 * Runtime values are the engine Game; call-site ducks must extend MoveTaskGame
 * (or MoveTaskBuildingGame) — no catch-all bag.
 */
export type MoveTaskConstructorGame = MoveTaskGame | MoveTaskBuildingGame;
