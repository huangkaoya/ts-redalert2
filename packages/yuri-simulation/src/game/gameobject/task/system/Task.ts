import type { MoveTask } from '../move/MoveTask';
import { TaskStatus } from './TaskStatus';

export type TaskTarget = { isSpawned: boolean };
export type TaskTargetLinesConfig = unknown;

/**
 * Structural child-task surface for Task.children.
 * Target-parameter methods use TaskTarget so concrete Task subclasses can be pushed
 * without castBridge (Task&lt;Target&gt;[] is invariant in Target).
 */
export interface TaskChild {
  status: TaskStatus;
  children: TaskChildSlot[];
  cancellable: boolean;
  useChildTargetLines: boolean;
  blocking: boolean;
  waitingForChildrenToFinish: boolean;
  preventOpportunityFire: boolean;
  preventLanding: boolean;
  isAttackMove: boolean;
  isRunning(): boolean;
  isCancelling(): boolean;
  setCancellable(cancellable: boolean): TaskChild;
  setBlocking(blocking: boolean): TaskChild;
  onStart(target: TaskTarget): void;
  onEnd(target: TaskTarget): void;
  onControlTransfer?(): void;
  finishCommittedMoveOnControlTransfer?(target: TaskTarget): boolean;
  onTick(target: TaskTarget): boolean;
  cancel(): void;
  getTargetLinesConfig(target: TaskTarget): TaskTargetLinesConfig | undefined;
}

/**
 * Children slot: TaskChild plus MoveTask — MoveTask subclasses are assignable to
 * MoveTask but not always to the generic Task alias across the MoveTask export cycle.
 */
export type TaskChildSlot = TaskChild | MoveTask;

let __export_Task: typeof r;
abstract class r<Target extends TaskTarget = TaskTarget> {
  status: TaskStatus;
  children: TaskChildSlot[];
  cancellable: boolean;
  useChildTargetLines: boolean;
  blocking: boolean;
  waitingForChildrenToFinish: boolean;
  preventOpportunityFire: boolean;
  preventLanding: boolean;
  isAttackMove: boolean;

  constructor() {
    ((this.status = TaskStatus.NotStarted),
      (this.children = []),
      (this.cancellable = !0),
      (this.useChildTargetLines = !1),
      (this.blocking = !0),
      (this.waitingForChildrenToFinish = !1),
      (this.preventOpportunityFire = !0),
      (this.preventLanding = !0),
      (this.isAttackMove = !1));
  }
  isRunning(): boolean {
    return this.status === TaskStatus.Running;
  }
  isCancelling(): boolean {
    return this.status === TaskStatus.Cancelling;
  }
  setCancellable(cancellable: boolean): this {
    return ((this.cancellable = cancellable), this);
  }
  setBlocking(blocking: boolean): this {
    return ((this.blocking = blocking), this);
  }
  onStart(target: Target): void {}
  onEnd(target: Target): void {}
  onControlTransfer(): void {}
  finishCommittedMoveOnControlTransfer(_target: Target): boolean { return false; }
  abstract onTick(target: Target): boolean;
  cancel(): void {
    if (this.cancellable)
      if (this.status === TaskStatus.Running)
        ((this.status = TaskStatus.Cancelling), this.children.length && this.children.forEach((child) => child.cancel()));
      else if (
        this.status === TaskStatus.NotStarted &&
        ((this.status = TaskStatus.Cancelled), this.children.length)
      )
        throw new Error("Should't have any children before starting a task");
  }
  getTargetLinesConfig(target: Target): TaskTargetLinesConfig | undefined {
    return void 0;
  }
}
__export_Task = r;
export type Task<Target extends TaskTarget = TaskTarget> = r<Target>;
export { __export_Task as Task };
