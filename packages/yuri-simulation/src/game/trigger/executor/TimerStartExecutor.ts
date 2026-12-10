import { TriggerExecutor } from '../TriggerExecutor';
type TimerRuntime = { countdownTimer: { start(): void } };
let __export_TimerStartExecutor: typeof r;
class r extends TriggerExecutor {
  execute(game: TimerRuntime): void {
    game.countdownTimer.start();
  }
}
__export_TimerStartExecutor = r;
export { __export_TimerStartExecutor as TimerStartExecutor };
