import type { MovementZone } from '../../type/MovementZone';
import type {
  MovePositionBridge,
  MovePositionGroundObject,
  MovePositionTile,
} from '../unit/MovePositionHelper';
import type { MoveTaskBuildingGame, MoveTaskBuildingTarget } from './move/MoveTaskTypes';
import type { TaskTarget } from './system/Task';

/**
 * Canonical enter-hospital contracts.
 * Tile identity comes from {@link MovePositionTile}; building/move shape from {@link MoveTaskBuilding*}.
 */
export type EnterHospitalTile = MovePositionTile;

export interface HospitalUnit<Tile extends EnterHospitalTile = EnterHospitalTile> extends TaskTarget {
  healthTrait: {
    health: number;
  };
  moveTrait: {
    isDisabled(): boolean;
    lastMoveResult: number;
  };
  rules: {
    movementZone: MovementZone;
    speedType: unknown;
  };
  tile: Tile;
  isInfantry(): boolean;
}

export interface HospitalTarget<Tile extends EnterHospitalTile = EnterHospitalTile>
  extends MoveTaskBuildingTarget {
  ammoTrait?: {
    ammo: number;
  };
  hospitalTrait?: {
    addToHealQueue(unit: HospitalUnit<Tile>): number;
    removeFromHealQueue(unit: HospitalUnit<Tile>): void;
    startHealing(unit: HospitalUnit<Tile>): void;
    unitIsFirstInHealQueue(unit: HospitalUnit<Tile>): boolean;
  };
  isDestroyed: boolean;
  name: string;
  tile: Tile;
  warpedOutTrait: {
    isActive(): boolean;
  };
  getFoundation(): {
    height: number;
    width: number;
  };
}

export interface EnterHospitalGame<
  Tile extends EnterHospitalTile = EnterHospitalTile,
  Target extends HospitalTarget<Tile> = HospitalTarget<Tile>,
> extends MoveTaskBuildingGame<Target> {
  areFriendly(source: HospitalUnit<Tile>, target: Target): boolean;
  events: {
    dispatch(event: unknown): void;
  };
  getUnitSelection(): {
    getOrCreateSelectionModel(unit: HospitalUnit<Tile>): {
      getControlGroupNumber(): number;
    };
  };
  limboObject(unit: HospitalUnit<Tile>, options: { selected: boolean; controlGroup: number }): void;
  map: MoveTaskBuildingGame<Target>['map'] & {
    mapBounds: { isWithinBounds(tile: Tile): boolean };
    terrain: {
      getPassableSpeed(tile: Tile, speedType: unknown, infantry: boolean, onBridge: boolean): number;
    };
    tileOccupation: MoveTaskBuildingGame<Target>['map']['tileOccupation'] & {
      getBridgeOnTile(tile: Tile): MovePositionBridge | undefined;
      getGroundObjectsOnTile(tile: Tile): MovePositionGroundObject[];
    };
    tiles: {
      getByMapCoords(rx: number, ry: number): Tile | undefined;
    };
  };
}
