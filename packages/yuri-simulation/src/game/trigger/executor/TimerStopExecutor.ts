import { TriggerExecutor } from '../TriggerExecutor';
type TimerRuntime = { countdownTimer: { stop(): void } };
let __export_TimerStopExecutor: typeof r;
class r extends TriggerExecutor {
  execute(game: TimerRuntime): void {
    game.countdownTimer.stop();
  }
}
__export_TimerStopExecutor = r;
export { __export_TimerStopExecutor as TimerStopExecutor };
