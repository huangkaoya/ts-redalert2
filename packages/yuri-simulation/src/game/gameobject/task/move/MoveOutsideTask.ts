import { MoveTask } from './MoveTask';
import type { MapTilePosition } from '../../../map/TileTypes';
import type { MoveTaskGame, MoveTaskTarget } from './MoveTaskTypes';
import type { MoveTaskMethodUnit } from './MoveTaskTypes';

/** @deprecated Use MoveTaskTarget — kept as alias for call-site clarity. */
export type MoveOutsideTarget = MoveTaskTarget;
/** @deprecated Use MoveTaskGame — kept as alias for call-site clarity. */
export type MoveOutsideGame = MoveTaskGame<MoveTaskTarget>;

let __export_MoveOutsideTask: typeof MoveOutsideTask;
class MoveOutsideTask extends MoveTask {
  target: MoveTaskTarget;
  constructor(e: MoveTaskGame<MoveTaskTarget>, t: MoveTaskTarget, i?: MapTilePosition) {
    (super(e, i ?? t.tile, !1, { ignoredBlockers: [t] }), (this.target = t), (this.cancellable = !1));
  }
  canStopAtTile(e: MoveTaskMethodUnit, t: MapTilePosition, i: boolean | undefined): boolean {
    return (
      !this.game.map.tileOccupation.isTileOccupiedBy(t, this.target) &&
      super.canStopAtTile(e, t, !!i)
    );
  }
}
__export_MoveOutsideTask = MoveOutsideTask;
export { __export_MoveOutsideTask as MoveOutsideTask };
