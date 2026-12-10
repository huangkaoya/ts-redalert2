import { TriggerExecutor, type TriggerActionWithParams } from '../TriggerExecutor';
type TimerRuntime = { countdownTimer: { text: string | number | undefined } };
let __export_TimerTextExecutor: typeof r;
class r extends TriggerExecutor<TriggerActionWithParams> {
  execute(game: TimerRuntime): void {
    game.countdownTimer.text = this.action.params[1];
  }
}
__export_TimerTextExecutor = r;
export { __export_TimerTextExecutor as TimerTextExecutor };
