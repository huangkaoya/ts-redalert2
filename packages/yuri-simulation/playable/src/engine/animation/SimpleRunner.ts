import * as AnimationModule from '../Animation';
import type { AnimationRunnerTarget, AnimationStateValue } from '../Animation';

const AnimationState: { NOT_STARTED: AnimationStateValue; RUNNING: AnimationStateValue; STOPPED: AnimationStateValue } = AnimationModule.AnimationState as { NOT_STARTED: AnimationStateValue; RUNNING: AnimationStateValue; STOPPED: AnimationStateValue };

let __export_SimpleRunner: typeof r;
class r {
  animation: AnimationRunnerTarget | undefined;

  tick(time: number): void {
    let animation = this.animation;
    if (animation)
      switch (animation.getState()) {
        case AnimationState.STOPPED:
          return;
        case AnimationState.NOT_STARTED:
          animation.start(time);
        case AnimationState.RUNNING:
        default:
          animation.update(time);
      }
  }
  getCurrentFrame(): number {
    return this.animation!.getCurrentFrame();
  }
  shouldUpdate(): boolean {
    return this.animation!.getState() !== AnimationState.STOPPED;
  }
}
__export_SimpleRunner = r;
export { __export_SimpleRunner as SimpleRunner };
