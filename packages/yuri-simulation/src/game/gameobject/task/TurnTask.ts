import { Task } from './system/Task';
import type { TaskTarget } from './system/Task';
import * as FacingUtilModule from '../unit/FacingUtil';
import type { FacingUtilLike } from '../unit/FacingUtil';

const FacingUtil = FacingUtilModule.FacingUtil as FacingUtilLike;

export interface TurnTaskTarget extends TaskTarget {
  direction: number;
  spinVelocity: number;
  rules: { rot: number };
}

let __export_TurnTask: typeof s;
class s extends Task<TurnTaskTarget> {
  direction: number;

  constructor(direction: number) {
    (super(), (this.direction = direction), (this.cancellable = !1));
  }

  onTick(target: TurnTaskTarget): boolean {
    if (target.direction === this.direction) return !(target.spinVelocity = 0);
    const { facing, delta } = FacingUtil.tick(target.direction, this.direction, target.rules.rot);
    return ((target.direction = facing), (target.spinVelocity = delta), !1);
  }
}
__export_TurnTask = s;
export { __export_TurnTask as TurnTask };
