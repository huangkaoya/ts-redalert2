import { MoveState } from '../../trait/MoveTrait';
import { MoveTask } from './MoveTask';
import type { MapTilePosition } from '../../../map/TileTypes';
import type { MoveTaskGame } from './MoveTaskTypes';
import type { MoveTaskMethodUnit } from './MoveTaskTypes';

type MoveTargetGame = MoveTaskGame;

interface MoveTargetSource extends MoveTaskMethodUnit {
  moveTrait: {
    moveState: number;
    isIdle(): boolean;
  };
}

interface MoveTarget extends MoveTargetSource {
  onBridge: boolean;
  moveTrait: MoveTargetSource['moveTrait'] & {
    currentWaypoint?: { tile: MapTilePosition; onBridge?: boolean };
  };
}

let __export_MoveTargetTask: typeof s;
class s extends MoveTask {
  target: MoveTarget;
  tilesSinceTargetUpdate: number;

  constructor(e: MoveTargetGame, t: MoveTarget) {
    (super(e, t.tile, t.onBridge, {
      forceMove: !0,
      pathFinderIgnoredBlockers: [t],
    }),
      (this.target = t),
      (this.tilesSinceTargetUpdate = 0));
  }
  onTick(t: MoveTargetSource): boolean {
    if (
      !(
        this.isCancelling() ||
        t.moveTrait.moveState !== MoveState.ReachedNextWaypoint ||
        (this.target.tile === this.targetTile &&
          this.target.onBridge === this.toBridge &&
          this.target.moveTrait.isIdle())
      )
    ) {
      let e = !1;
      var i;
      (((t.tile === this.targetTile && this.target.tile !== this.targetTile) || 10 < this.tilesSinceTargetUpdate++) &&
        (e = !0),
        e &&
          ((this.tilesSinceTargetUpdate = 0),
          (i = this.target.moveTrait.currentWaypoint)
            ? this.updateTarget(i.tile, !!i.onBridge)
            : this.updateTarget(this.target.tile, this.target.onBridge)));
    }
    return super.onTick(t);
  }
  forceCancel(e: MoveTargetSource): boolean {
    return super.forceCancel(e);
  }
  getTargetLinesConfig(_e: MoveTargetSource): { target: MoveTarget; pathNodes: never[] } {
    return {
      target: this.target,
      pathNodes: [],
    };
  }
}
__export_MoveTargetTask = s;
export { __export_MoveTargetTask as MoveTargetTask };
