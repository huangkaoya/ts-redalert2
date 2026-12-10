import { MovePositionHelper } from './MovePositionHelper';
import { RandomTileFinder } from '../../map/tileFinder/RandomTileFinder';
import type {
  ScatterBridge,
  ScatterPosition,
  ScatterTaskGame,
  ScatterTaskObject,
  ScatterTaskOptions,
  ScatterTile,
} from './ScatterPositionTypes';

let __export_ScatterPositionHelper: typeof r;
class r {
  game: ScatterTaskGame;
  movePositionHelper: MovePositionHelper<ScatterTile>;

  constructor(game: ScatterTaskGame) {
    ((this.game = game), (this.movePositionHelper = new MovePositionHelper(game.map)));
  }
  findPositions(objects: ScatterTaskObject[], options?: ScatterTaskOptions): Map<ScatterTaskObject, ScatterPosition> {
    const occupiedTiles = new Set<ScatterTile>();
    const positions = new Map<ScatterTaskObject, ScatterPosition>();
    for (const object of objects) {
      const position = this.findFreeMovePosition(object, occupiedTiles, options);
      position && (positions.set(object, position), occupiedTiles.add(position.tile));
    }
    return positions;
  }
  findFreeMovePosition(
    object: ScatterTaskObject,
    occupiedTiles: Set<ScatterTile>,
    { ignoredBlockers, excludedTiles, noSlopes }: ScatterTaskOptions = {},
  ): ScatterPosition | undefined {
    const map = this.game.map;
    const sourceBridge = object.onBridge ? map.tileOccupation.getBridgeOnTile(object.tile) : undefined;
    const finder = new RandomTileFinder(map.tiles, map.mapBounds, object.tile, 1, this.game, (tile) => {
      if (excludedTiles?.includes(tile)) return !1;
      const bridge = map.tileOccupation.getBridgeOnTile(tile);
      return (
        ((bridge && this.movePositionHelper.isEligibleTile(tile, bridge, sourceBridge, object.tile)) ||
          this.movePositionHelper.isEligibleTile(tile, undefined, sourceBridge, object.tile)) &&
        (!noSlopes || 0 === tile.rampType)
      );
    });
    let selectedTile: ScatterTile | undefined;
    let selectedBridge: ScatterBridge | undefined;
    for (;;) {
      const tile = finder.getNextTile();
      if (!tile) break;
      if (
        ((selectedTile = tile),
        (selectedBridge = map.tileOccupation.getBridgeOnTile(tile)),
        selectedBridge &&
          !this.movePositionHelper.isEligibleTile(tile, selectedBridge, sourceBridge, object.tile) &&
          (selectedBridge = undefined),
        !occupiedTiles.has(tile))
      ) {
        let obstacles = map.terrain.findObstacles(
          {
            tile,
            onBridge: selectedBridge,
          },
          object,
        );
        if (ignoredBlockers && ignoredBlockers.length)
          obstacles = obstacles.filter((obstacle) => !ignoredBlockers.includes(obstacle.obj));
        if (!obstacles.length) break;
      }
    }
    if (selectedTile)
      return {
        tile: selectedTile,
        onBridge: selectedBridge,
      };
  }
}
__export_ScatterPositionHelper = r;
export { __export_ScatterPositionHelper as ScatterPositionHelper };
