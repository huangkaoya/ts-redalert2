import * as MoveTaskModule from './move/MoveTask';
import { Task as TaskBase } from './system/Task';
import { ScatterPositionHelper } from '../unit/ScatterPositionHelper';
import { MovementZone } from '../../type/MovementZone';
import type { MapTilePosition } from '../../map/TileTypes';
import type { MoveTaskOptions } from './move/MoveTaskTypes';
import type {
  ScatterPosition,
  ScatterTaskGame,
  ScatterTaskObject,
  ScatterTaskOptions,
  ScatterTaskTarget,
} from '../unit/ScatterPositionTypes';

export type {
  ScatterPosition,
  ScatterTaskGame,
  ScatterTaskObject,
  ScatterTaskOptions,
  ScatterTaskTarget,
} from '../unit/ScatterPositionTypes';

class ScatterTaskImpl extends TaskBase<ScatterTaskObject> {
  game: ScatterTaskGame;
  target: ScatterTaskTarget | undefined;
  options: ScatterTaskOptions | undefined;

  constructor(e: ScatterTaskGame, t?: ScatterTaskTarget, i?: ScatterTaskOptions) {
    (super(), (this.game = e), (this.target = t), (this.options = i));
  }
  onStart(i: ScatterTaskObject): void {
    if (!i.moveTrait.isDisabled() && i.rules.movementZone !== MovementZone.Fly) {
      let e: MapTilePosition, t: boolean;
      if (this.target) ({ tile: e, toBridge: t } = this.target);
      else {
        const r = new ScatterPositionHelper(this.game).findPositions([i], this.options).get(i);
        if (!r) return;
        ((e = r.tile), (t = !!r.onBridge));
      }
      // MoveTask imports ScatterTask, so preserve the original lazy module-member
      // read and avoid accessing its live ESM binding during cyclic initialization.
      const MoveTask = MoveTaskModule.MoveTask;
      this.children.push(
        new MoveTask(this.game, e, t, {
          closeEnoughTiles: 0,
          ignoredBlockers: this.options?.ignoredBlockers as MoveTaskOptions['ignoredBlockers'],
        }),
      );
    }
  }
  onTick(_e: ScatterTaskObject): boolean {
    return !0;
  }
}
export const ScatterTask: typeof ScatterTaskImpl = ScatterTaskImpl;
export type ScatterTask = ScatterTaskImpl;
