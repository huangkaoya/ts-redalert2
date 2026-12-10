import { TaskStatus } from './TaskStatus';
import type { TaskChildSlot, TaskTarget } from './Task';

let __export_TaskRunner: typeof i;
class i<Target extends TaskTarget = TaskTarget> {
  tick(tasks: TaskChildSlot[], target: Target): void {
    this.tickChildren(tasks, target);
  }
  interruptAll(tasks: TaskChildSlot[], target: Target): void {
    for (const task of tasks.splice(0)) {
      this.interruptAll(task.children, target);
      if (task.isRunning() || task.isCancelling()) task.onEnd(target);
      task.status = TaskStatus.Cancelled;
    }
  }
  startTask(task: TaskChildSlot, target: Target): void {
    if (task.status !== TaskStatus.NotStarted) throw new Error('Attempted to start a task with status ' + task.status);
    ((task.status = TaskStatus.Running), task.onStart(target));
  }
  tickTask(e: TaskChildSlot, t: Target): boolean {
    let i = this.tickChildren(e.children, t);
    var r = e.children.find((child) => child.blocking);
    if (!i && r) return !1;
    if (!t.isSpawned) return !1;
    if (e.status === TaskStatus.NotStarted) throw new Error('Attempted tick on a non-started task');
    if (e.isRunning() || e.isCancelling()) {
      var s = e.isCancelling(),
        a = !!e.waitingForChildrenToFinish || e.onTick(t);
      e.children.length &&
        !r &&
        a &&
        ((i = e.children.every((child) => child.status === TaskStatus.Cancelled || child.status === TaskStatus.Finished)),
        (e.waitingForChildrenToFinish = !i));
      a = a && i;
      return (a && (e.onEnd(t), (e.status = s ? TaskStatus.Cancelled : TaskStatus.Finished)), a);
    }
    return !0;
  }
  tickChildren(r: TaskChildSlot[], s: Target): boolean {
    let a = !0;
    if (r.length) {
      let t = new Set<TaskChildSlot>(),
        i;
      for (; s.isSpawned && (i = r.find((e) => !t.has(e))); ) {
        let e;
        if (
          (i.status === TaskStatus.NotStarted && this.startTask(i, s),
          i.status === TaskStatus.Running || i.status === TaskStatus.Cancelling)
        )
          e = !0 === this.tickTask(i, s);
        else {
          if (i.status !== TaskStatus.Cancelled) throw new Error('Unhandled task status ' + TaskStatus[i.status]);
          e = !0;
        }
        if (e) {
          var n = r.indexOf(i);
          -1 !== n && r.splice(n, 1);
        } else {
          if (((a = !1), i.blocking)) break;
          t.add(i);
        }
      }
    }
    return a;
  }
}
__export_TaskRunner = i;
export type TaskRunner<Target extends TaskTarget = TaskTarget> = i<Target>;
export { __export_TaskRunner as TaskRunner };
