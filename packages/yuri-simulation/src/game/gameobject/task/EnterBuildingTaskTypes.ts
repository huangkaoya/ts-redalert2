import type { MapTilePosition } from '../../map/TileTypes';
import type { MoveTaskBuildingGame, MoveTaskBuildingTarget } from './move/MoveTaskTypes';
import type { TaskTarget } from './system/Task';

/**
 * Canonical enter-building contracts.
 * Tile identity comes from {@link MapTilePosition}; map/building shape comes from {@link MoveTaskBuilding*}.
 * Subtasks (capture / recycle / garrison / …) must extend these instead of inventing parallel ducks.
 */
export type EnterTile = MapTilePosition;

export interface EnterBuildingTarget extends MoveTaskBuildingTarget {
  name: string;
  isSpawned?: boolean;
  isDestroyed?: boolean;
}

export interface EnterBuildingUnit extends TaskTarget {
  tile: EnterTile;
  moveTrait: { isDisabled(): boolean };
  castProgressTrait?: {
    isCasting(): boolean;
    isCompleted(): boolean;
    reset(): void;
    start(seconds: number): void;
  };
}

export interface EnterBuildingGame<Target extends EnterBuildingTarget = EnterBuildingTarget>
  extends MoveTaskBuildingGame<Target> {
  events: { dispatch(event: unknown): void };
}

export interface EnterBuildingTaskBase<
  Game extends EnterBuildingGame = EnterBuildingGame,
  Target extends EnterBuildingTarget = EnterBuildingTarget,
> {
  game: Game;
  target: Target;
}
