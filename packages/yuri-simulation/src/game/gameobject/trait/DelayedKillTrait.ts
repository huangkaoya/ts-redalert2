import { Timer } from '../unit/Timer';
import type { CombatAttacker } from '../../trigger/condition/CombatConditionTypes';
import type { TickRuntime } from '../../GameTimeTypes';
import { NotifyTick } from './interface/NotifyTick';

interface DelayedKillObject {
  invulnerableTrait: { isActive(): boolean };
  cabHutTrait?: unknown;
  isBuilding(): boolean;
}

interface DelayedKillGame extends TickRuntime {
  destroyObject(object: DelayedKillObject, attackerInfo: CombatAttacker | undefined, force: boolean, silent: boolean): void;
}

let __export_DelayedKillTrait: typeof s;
class s {
  timer: Timer;
  attackerInfo: CombatAttacker | undefined;

  constructor() {
    this.timer = new Timer();
  }
  isActive(): boolean {
    return this.timer.isActive();
  }
  activate(ticks: number, attackerInfo: CombatAttacker): void {
    this.isActive() || (this.timer.setActiveFor(ticks), (this.attackerInfo = attackerInfo));
  }
  [NotifyTick.onTick](object: DelayedKillObject, game: DelayedKillGame): void {
    this.timer.isActive() &&
      !0 === this.timer.tick(game.currentTick) &&
      (object.invulnerableTrait.isActive() ||
        (object.isBuilding() && object.cabHutTrait) ||
        game.destroyObject(object, this.attackerInfo, !0, !0));
  }
}
__export_DelayedKillTrait = s;
export { __export_DelayedKillTrait as DelayedKillTrait };
