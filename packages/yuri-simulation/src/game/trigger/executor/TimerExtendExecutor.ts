import { TriggerExecutor, type TriggerActionWithParams } from '../TriggerExecutor';
import type { TimerAddSecondsRuntime } from './TimerExecutorTypes';
let __export_TimerExtendExecutor: typeof r;
class r extends TriggerExecutor<TriggerActionWithParams> {
  execute(game: TimerAddSecondsRuntime): void {
    game.countdownTimer.addSeconds(Number(this.action.params[1]));
  }
}
__export_TimerExtendExecutor = r;
export { __export_TimerExtendExecutor as TimerExtendExecutor };
