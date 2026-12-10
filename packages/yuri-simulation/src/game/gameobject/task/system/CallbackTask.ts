import { Task, type TaskTarget } from './Task';

class CallbackTaskImpl<Target extends TaskTarget = TaskTarget> extends Task<Target> {
  cb: (target: Target) => void;

  constructor(callback: (target: Target) => void) {
    (super(), (this.cb = callback));
  }
  onTick(target: Target): boolean {
    return (this.cb(target), !0);
  }
}

export const CallbackTask: typeof CallbackTaskImpl = CallbackTaskImpl;
export type CallbackTask<Target extends TaskTarget = TaskTarget> = CallbackTaskImpl<Target>;
