import { GameSpeed } from '../../GameSpeed';
import { ScatterTask } from '../task/ScatterTask';
import type { ScatterTaskGame } from '../unit/ScatterPositionTypes';
import type { NeutralPlayer } from '../../EconomyTypes';
import { NotifyTick } from './interface/NotifyTick';

export interface IdleActionObject {
  unitOrderTrait: { hasTasks(): boolean; addTask(task: unknown): void };
  isInfantry(): boolean;
  rules: { fraidycat: boolean };
  owner: NeutralPlayer;
}
export interface IdleActionGame extends ScatterTaskGame {
  rules: { audioVisual: { idleActionFrequency: number } };
  generateRandom(): number;
}

let __export_IdleActionTrait: typeof a;
class a {
  cooldownTicks: number;
  _actionDueThisTick: boolean;
  idle: boolean | undefined;
  constructor() {
    ((this.cooldownTicks = Number.POSITIVE_INFINITY), (this._actionDueThisTick = !1));
  }
  [NotifyTick.onTick](e: IdleActionObject, t: IdleActionGame): void {
    this._actionDueThisTick = !1;
    const i = !e.unitOrderTrait.hasTasks();
    (i && !this.idle
      ? this.resetCooldown(t)
      : i
        ? 0 === this.cooldownTicks
          ? (this.doIdleAction(e, t), this.resetCooldown(t))
          : this.cooldownTicks--
        : (this.cooldownTicks = Number.POSITIVE_INFINITY),
      (this.idle = i));
  }
  doIdleAction(e: IdleActionObject, t: IdleActionGame): void {
    if (e.isInfantry()) {
      if (e.rules.fraidycat)
        if (e.owner.isNeutral && 0.5 < t.generateRandom())
          return void e.unitOrderTrait.addTask(
            new ScatterTask(t, void 0, {
              noSlopes: !0,
            }),
          );
      this._actionDueThisTick = !0;
    }
  }
  actionDueThisTick(): boolean {
    return this._actionDueThisTick;
  }
  resetCooldown(e: IdleActionGame): void {
    const t = e.rules.audioVisual.idleActionFrequency;
    const i = Math.max(0, t - e.generateRandom() * t * 0.5);
    this.cooldownTicks = Math.floor(i * GameSpeed.BASE_TICKS_PER_SECOND);
  }
}
__export_IdleActionTrait = a;
export { __export_IdleActionTrait as IdleActionTrait };
