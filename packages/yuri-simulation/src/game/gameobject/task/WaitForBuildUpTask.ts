import { BuildStatus } from '../Building';
import { CallbackTask } from './system/CallbackTask';
import { TaskGroup } from './system/TaskGroup';
import type { Task } from './system/Task';
import { WaitMinutesTask } from './system/WaitMinutesTask';
import type { BuildStatusTarget } from './BuildingTaskTypes';

export interface BuildUpTaskGroup {
  cancellable: boolean;
}

type BuildUpTarget = BuildStatusTarget & { isSpawned: boolean };

let __export_WaitForBuildUpTask: typeof n;
class n extends TaskGroup {
  constructor(e: number, t: unknown) {
    (super(
      new WaitMinutesTask(e) as Task,
      new CallbackTask<BuildUpTarget>((target) => target.setBuildStatus(BuildStatus.Ready, t)) as Task,
    ),
      (this.cancellable = !1));
  }
}
__export_WaitForBuildUpTask = n;
export { __export_WaitForBuildUpTask as WaitForBuildUpTask };
