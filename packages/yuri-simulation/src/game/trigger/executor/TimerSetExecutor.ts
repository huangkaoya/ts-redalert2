import { TriggerExecutor, type TriggerActionWithParams } from '../TriggerExecutor';
type TimerRuntime = { countdownTimer: { setSeconds(seconds: number): void; start(): void } };
let __export_TimerSetExecutor: typeof r;
class r extends TriggerExecutor<TriggerActionWithParams> {
  execute(game: TimerRuntime): void {
    game.countdownTimer.setSeconds(Number(this.action.params[1]));
    // RA2 action 27 starts the newly assigned countdown. Action 23 is used to
    // resume an existing stopped timer; SOV10 intentionally has no separate
    // TimerStart after setting its five-minute weather strike countdown.
    game.countdownTimer.start();
  }
}
__export_TimerSetExecutor = r;
export { __export_TimerSetExecutor as TimerSetExecutor };
