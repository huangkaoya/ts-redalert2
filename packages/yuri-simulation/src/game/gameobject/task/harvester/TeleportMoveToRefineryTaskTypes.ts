import type { LocomotorType } from '../../../type/LocomotorType';
import type { MapTilePosition } from '../../../map/TileTypes';
import type { ZoneType } from '../../unit/ZoneType';
import type { MoveTaskGame, MoveTaskMethodUnit } from '../move/MoveTaskTypes';

/**
 * Canonical TeleportMoveToRefinery contracts.
 * Extends {@link MoveTaskGame} so the task can `extends MoveTask` without a constructor cast.
 */
export interface TeleportMoveToRefineryGame extends MoveTaskGame {
  map: MoveTaskGame['map'] & {
    terrain: {
      findObstacles(
        target: { tile: MapTilePosition; onBridge: undefined },
        object: TeleportMoveToRefineryMiner,
      ): unknown[];
    };
  };
}

export interface TeleportMoveToRefineryMiner extends MoveTaskMethodUnit {
  name: string;
  harvesterTrait?: unknown;
  rules: { locomotor: LocomotorType };
  moveTrait: {
    moveState: number;
    isDisabled(): boolean;
    teleportUnitToTile(
      tile: MapTilePosition,
      bridge: undefined,
      isInstant: boolean,
      preserveMoveTask: boolean,
      game: TeleportMoveToRefineryGame,
    ): void;
  };
  zone: ZoneType;
  position: { tileElevation: number };
}

export type TeleportCondition = (miner: TeleportMoveToRefineryMiner, tile: MapTilePosition) => unknown;
