import { Task, type TaskTarget } from './Task';

let __export_WaitTicksTask: typeof r;
class r<Target extends TaskTarget = TaskTarget> extends Task<Target> {
  ticks: number;

  constructor(ticks: number) {
    (super(), (this.ticks = ticks));
  }
  onTick(): boolean {
    return !!this.isCancelling() || !(0 < this.ticks--);
  }
}
__export_WaitTicksTask = r;
export { __export_WaitTicksTask as WaitTicksTask };
