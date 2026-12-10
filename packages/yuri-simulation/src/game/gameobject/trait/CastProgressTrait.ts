import { GameSpeed } from '../../GameSpeed';
import { clamp, fnv32a } from '../../../util/math';
import { Timer } from '../unit/Timer';
import type { TickRuntime } from '../../GameTimeTypes';
import { NotifyTick } from './interface/NotifyTick';
import { NotifyTeleport } from './interface/NotifyTeleport';
import { NotifyOwnerChange } from './interface/NotifyOwnerChange';

export interface CastProgressGame extends TickRuntime {
}

let __export_CastProgressTrait: typeof l;
class l {
  timer: Timer;
  completed: boolean;
  constructor() {
    ((this.timer = new Timer()), (this.completed = !1));
  }
  isCasting(): boolean {
    return this.timer.isActive();
  }
  isCompleted(): boolean {
    return this.completed;
  }
  getProgress(): number {
    return this.completed
      ? 1
      : this.timer.isActive()
        ? clamp(1 - this.timer.getTicksLeft() / this.timer.getInitialTicks(), 0, 1)
        : 0;
  }
  start(e: number): void {
    let t: number;
    this.completed ||
      this.timer.isActive() ||
      (t = Math.max(0, Math.round(e * GameSpeed.BASE_TICKS_PER_SECOND))) <= 0 ||
      this.timer.setActiveFor(t);
  }
  reset(): void {
    ((this.completed = !1), this.timer.reset());
  }
  [NotifyTick.onTick](_e: unknown, t: CastProgressGame): void {
    this.timer.isActive() && !0 === this.timer.tick(t.currentTick) && (this.completed = !0);
  }
  [NotifyTeleport.onBeforeTeleport](): void {
    this.reset();
  }
  [NotifyOwnerChange.onChange](): void {
    this.reset();
  }
  getHash(): number {
    return fnv32a([this.timer.getTicksLeft(), this.timer.getInitialTicks(), this.completed ? 1 : 0]);
  }
  debugGetState(): { ticksLeft: number; totalTicks: number; completed: boolean } {
    return {
      ticksLeft: this.timer.getTicksLeft(),
      totalTicks: this.timer.getInitialTicks(),
      completed: this.completed,
    };
  }
}
__export_CastProgressTrait = l;
export { __export_CastProgressTrait as CastProgressTrait };
