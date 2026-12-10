import type { ZoneType } from '../unit/ZoneType';
import type {
  MovePositionBridge,
  MovePositionGroundObject,
  MovePositionTile,
} from '../unit/MovePositionHelper';
import type { MoveTaskBuildingGame, MoveTaskBuildingTarget } from './move/MoveTaskTypes';
import type { TaskTarget } from './system/Task';

/**
 * Canonical enter-transport contracts.
 * Tile identity comes from {@link MovePositionTile} (unique with MovePositionHelper);
 * building/move shape comes from {@link MoveTaskBuilding*}.
 */
export type EnterTransportTile = MovePositionTile;
export type EnterTransportBridge = MovePositionBridge;

export interface TransportUnit<Tile extends EnterTransportTile = EnterTransportTile> extends TaskTarget {
  mindControllableTrait?: {
    isActive(): boolean;
  };
  mindControllerTrait?: {
    isActive(): boolean;
  };
  moveTrait: {
    isDisabled(): boolean;
    lastMoveResult: number;
  };
  rules: {
    speedType: unknown;
  };
  tile: Tile;
  zone: ZoneType;
  isInfantry(): boolean;
}

export interface TransportTarget<Tile extends EnterTransportTile = EnterTransportTile>
  extends MoveTaskBuildingTarget {
  isCrashing: boolean;
  isDestroyed: boolean;
  isSpawned: boolean;
  isDisposed?: boolean;
  isBuilding(): boolean;
  /** Vehicles have a locomotor; InfantryAbsorb buildings omit this. */
  moveTrait?: {
    moveState: number;
  };
  name: string;
  onBridge: boolean;
  tile: Tile;
  rules?: {
    infantryAbsorb?: boolean;
    unitAbsorb?: boolean;
  };
  transportTrait?: {
    addToLoadQueue(unit: TransportUnit<Tile>, onUnavailable: () => void): number;
    removeFromLoadQueue(unit: TransportUnit<Tile>): void;
    unitFitsInside(unit: TransportUnit<Tile>): boolean;
    unitIsFirstInLoadQueue(unit: TransportUnit<Tile>): boolean;
    units: TransportUnit<Tile>[];
  };
  warpedOutTrait: {
    isActive(): boolean;
  };
  zone: ZoneType;
  getFoundation(): {
    height: number;
    width: number;
  };
}

export function isActiveTransportTarget<Target extends TransportTarget>(
  target: Target | undefined,
): target is Target & { transportTrait: NonNullable<Target['transportTrait']> } {
  return !!target?.transportTrait && target.isSpawned && !target.isDisposed && !target.isDestroyed && !target.isCrashing;
}

export interface EnterTransportGame<
  Tile extends EnterTransportTile = EnterTransportTile,
  Target extends TransportTarget<Tile> = TransportTarget<Tile>,
> extends MoveTaskBuildingGame<Target> {
  areFriendly(first: Target, second: TransportUnit<Tile>): boolean;
  events: {
    dispatch(event: unknown): void;
  };
  getUnitSelection(): {
    getOrCreateSelectionModel(unit: TransportUnit<Tile>): {
      getControlGroupNumber(): number;
    };
  };
  limboObject(
    unit: TransportUnit<Tile>,
    options: { selected: boolean; controlGroup: number; inTransport: boolean; boardedTransport?: object },
  ): void;
  map: MoveTaskBuildingGame<Target>['map'] & {
    mapBounds: { isWithinBounds(tile: Tile): boolean };
    terrain: {
      getPassableSpeed(tile: Tile, speedType: unknown, infantry: boolean, onBridge: boolean): number;
    };
    tileOccupation: MoveTaskBuildingGame<Target>['map']['tileOccupation'] & {
      getBridgeOnTile(tile: Tile): EnterTransportBridge | undefined;
      getGroundObjectsOnTile(tile: Tile): MovePositionGroundObject[];
    };
    tiles: {
      getByMapCoords(rx: number, ry: number): Tile | undefined;
    };
  };
}
