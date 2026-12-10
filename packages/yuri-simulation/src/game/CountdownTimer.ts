import { TimerExpireEvent } from './event/TimerExpireEvent';
import { GameSpeed } from './GameSpeed';

export type CountdownTimerRuntime = { events: { dispatch(event: TimerExpireEvent<CountdownTimer>): unknown } };

let __export_CountdownTimer: typeof s;
class s {
  ticks: number;
  running: boolean;

  constructor() {
    ((this.ticks = 0), (this.running = !1));
  }
  getSeconds(): number {
    return Math.floor(this.ticks / GameSpeed.BASE_TICKS_PER_SECOND);
  }
  setSeconds(seconds: number): void {
    this.ticks = Math.max(0, Math.floor(GameSpeed.BASE_TICKS_PER_SECOND * seconds));
  }
  addSeconds(seconds: number): void {
    this.ticks = Math.max(0, this.ticks + Math.floor(GameSpeed.BASE_TICKS_PER_SECOND * seconds));
  }
  start(): void {
    this.running = !0;
  }
  stop(): void {
    this.running = !1;
  }
  isRunning(): boolean {
    return this.running;
  }
  update(game: CountdownTimerRuntime): void {
    this.running &&
      (0 < this.ticks ? this.ticks-- : ((this.running = !1), game.events.dispatch(new TimerExpireEvent(this))));
  }
}
__export_CountdownTimer = s;
export type CountdownTimer = s;
export { __export_CountdownTimer as CountdownTimer };
