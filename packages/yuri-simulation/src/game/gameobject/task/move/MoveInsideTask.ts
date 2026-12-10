import { MoveTask } from './MoveTask';
import type { MapTilePosition } from '../../../map/TileTypes';
import type {
  MoveTaskBuildingGame,
  MoveTaskBuildingTarget,
} from './MoveTaskTypes';
import type { MoveTaskMethodUnit } from './MoveTaskTypes';

/** @deprecated Use MoveTaskBuildingTarget — kept as alias for call-site clarity. */
export type MoveInsideTarget = MoveTaskBuildingTarget;
/** @deprecated Use MoveTaskBuildingGame — kept as alias for call-site clarity. */
export type MoveInsideGame = MoveTaskBuildingGame<MoveTaskBuildingTarget>;
export interface MoveInsideUnit extends MoveTaskMethodUnit {
  onBridge: boolean | undefined;
}

let __export_MoveInsideTask: typeof MoveInsideTask;
class MoveInsideTask extends MoveTask {
  target: MoveTaskBuildingTarget;
  static chooseTargetFoundationTile(
    t: MoveTaskBuildingTarget,
    i: MoveTaskBuildingGame<MoveTaskBuildingTarget>,
  ): MapTilePosition {
    if (t.isBuilding() && t.centerTile) {
      let e = t.centerTile;
      return (
        i.map.mapBounds.isWithinBounds(e) ||
          (e =
            i.map.tileOccupation
              .calculateTilesForGameObject(t.tile, t)
              .find((e) => i.map.mapBounds.isWithinBounds(e)) ?? t.tile),
        e
      );
    }
    return t.tile;
  }
  constructor(
    e: MoveTaskBuildingGame<MoveTaskBuildingTarget>,
    t: MoveTaskBuildingTarget,
  ) {
    (super(e, MoveInsideTask.chooseTargetFoundationTile(t, e), !1, {
      ignoredBlockers: [t],
      closeEnoughTiles: 0,
    }),
      (this.target = t));
  }
  hasReachedDestination(e: MoveInsideUnit): boolean {
    return super.hasReachedDestination(e) || this.canStopAtTile(e, e.tile, e.onBridge);
  }
  canStopAtTile(e: MoveInsideUnit, t: MapTilePosition, i: boolean | undefined): boolean {
    const occupied = this.game.map.tileOccupation.isTileOccupiedBy(t, this.target);
    return (!this.isCancelling() || !occupied) && !(!this.isCancelling() && !occupied);
  }
  isCloseEnoughToDest(e: MoveInsideUnit, t: MapTilePosition, _i: number | undefined): boolean {
    return this.game.map.tileOccupation.isTileOccupiedBy(t, this.target);
  }
}
__export_MoveInsideTask = MoveInsideTask;
export { __export_MoveInsideTask as MoveInsideTask };
