import { MoveTask } from './MoveTask';
import { RangeHelper } from '../../unit/RangeHelper';
import type { MapTilePosition } from '../../../map/TileTypes';
import type {
  MoveTaskBuildingGame,
  MoveTaskBuildingTarget,
} from './MoveTaskTypes';
import type { MoveTaskMethodUnit } from './MoveTaskTypes';

/** @deprecated Use MoveTaskBuildingTarget — kept as alias for call-site clarity. */
export type MoveNextToTarget = MoveTaskBuildingTarget;
/** @deprecated Use MoveTaskBuildingGame — kept as alias for call-site clarity. */
export type MoveNextToGame = MoveTaskBuildingGame<MoveTaskBuildingTarget>;
export interface MoveNextToUnit extends MoveTaskMethodUnit {
  onBridge: boolean | undefined;
}

let __export_MoveNextToTask: typeof MoveNextToTask;
class MoveNextToTask extends MoveTask {
  target: MoveTaskBuildingTarget;
  rangeHelper: RangeHelper;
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
    (super(e, MoveNextToTask.chooseTargetFoundationTile(t, e), !1, {
      ignoredBlockers: [t],
      closeEnoughTiles: Math.SQRT2,
      strictCloseEnough: !0,
    }),
      (this.target = t),
      (this.rangeHelper = new RangeHelper(e.map.tileOccupation)));
  }
  hasReachedDestination(e: MoveNextToUnit): boolean {
    return super.hasReachedDestination(e) || this.canStopAtTile(e, e.tile, e.onBridge);
  }
  canStopAtTile(e: MoveNextToUnit, t: MapTilePosition, i: boolean | undefined): boolean {
    return (
      !this.game.map.tileOccupation.isTileOccupiedBy(t, this.target) &&
      super.canStopAtTile(e, t, !!i)
    );
  }
  isCloseEnoughToDest(e: MoveNextToUnit, t: MapTilePosition, i: number | undefined): boolean {
    return (
      void 0 === i ||
      (this.rangeHelper.isInTileRange(t, this.target, 0, i) &&
        !this.game.map.tileOccupation.isTileOccupiedBy(t, this.target))
    );
  }
}
__export_MoveNextToTask = MoveNextToTask;
export { __export_MoveNextToTask as MoveNextToTask };
