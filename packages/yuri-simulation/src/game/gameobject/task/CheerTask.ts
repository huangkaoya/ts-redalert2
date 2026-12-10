import { Task } from './system/Task';
import type { TaskTarget } from './system/Task';
import { SequenceType } from '../../art/SequenceType';
import { StanceType } from '../infantry/StanceType';
import { WaitMinutesTask } from './system/WaitMinutesTask';

export interface CheerTaskTarget extends TaskTarget {
  stance: StanceType;
  isInfantry(): boolean;
  art: { sequences: Set<SequenceType> };
}

export interface CheerTaskLike {
  onTick(target: CheerTaskTarget): boolean;
}

let __export_CheerTask: typeof n;
class n extends Task<CheerTaskTarget> implements CheerTaskLike {
  executed: boolean;

  constructor() {
    (super(), (this.executed = !1), (this.cancellable = !1));
  }

  onTick(target: CheerTaskTarget): boolean {
    return this.executed
      ? ((target.stance = StanceType.None), !0)
      : !target.isInfantry() ||
          !target.art.sequences.has(SequenceType.Cheer) ||
          (target.stance !== StanceType.None && target.stance !== StanceType.Guard) ||
          ((target.stance = StanceType.Cheer),
          this.children.push(new WaitMinutesTask(1 / 60).setCancellable(!1)),
          !(this.executed = !0));
  }
}
__export_CheerTask = n;
export { __export_CheerTask as CheerTask };
