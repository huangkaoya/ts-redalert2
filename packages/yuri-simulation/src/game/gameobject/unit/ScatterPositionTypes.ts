import type {
  MapCoordinateTile,
  MapCoordinateTiles,
  RandomIntGenerator,
  TileMapBounds,
} from '../../map/tileFinder/RandomTileFinder';
import type { MovementZone } from '../../type/MovementZone';
import type { MoveTaskGame } from '../task/move/MoveTaskTypes';

export interface ScatterTile extends MapCoordinateTile {
  z: number;
  rampType: number;
}

export interface ScatterBridge {
  isHighBridge?(): boolean;
  tileElevation?: number;
}

export interface ScatterTaskObject {
  isSpawned: boolean;
  tile: ScatterTile;
  onBridge: boolean;
  rules: { movementZone: MovementZone };
  moveTrait: { isDisabled(): boolean };
}

export interface ScatterPosition {
  tile: ScatterTile;
  onBridge?: ScatterBridge;
}

export interface ScatterTaskTarget {
  tile: ScatterTile;
  toBridge: boolean;
}

export interface ScatterTaskOptions {
  ignoredBlockers?: unknown[];
  excludedTiles?: ScatterTile[];
  noSlopes?: boolean;
}

export interface ScatterPositionMap {
  tiles: MapCoordinateTiles<ScatterTile>;
  mapBounds: TileMapBounds<ScatterTile>;
  tileOccupation: {
    getBridgeOnTile(tile: ScatterTile): ScatterBridge | undefined;
  };
  terrain: {
    findObstacles(
      position: {
        tile: ScatterTile | MapCoordinateTile;
        onBridge?: ScatterBridge | { tileElevation?: number; isHighBridge?(): boolean } | boolean;
      },
      object: ScatterTaskObject | object,
    ): { obj: unknown }[];
  };
}

export interface ScatterTaskGame extends RandomIntGenerator, MoveTaskGame {
  map: ScatterPositionMap & MoveTaskGame['map'];
}
