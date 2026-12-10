import { Task, type TaskChildSlot, type TaskTarget } from './Task';

class TaskGroupImpl<Target extends TaskTarget = TaskTarget> extends Task<Target> {
  constructor(...children: TaskChildSlot[]) {
    (super(), this.children.push(...children));
  }
  onTick(target: Target): boolean {
    return !0;
  }
}

export const TaskGroup: typeof TaskGroupImpl = TaskGroupImpl;
export type TaskGroup<Target extends TaskTarget = TaskTarget> = TaskGroupImpl<Target>;
