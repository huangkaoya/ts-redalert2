import { DeathType } from '../common/DeathType';
import { Timer } from '../unit/Timer';
import type { CombatAttacker } from '../../trigger/condition/CombatConditionTypes';
import type { TickRuntime } from '../../GameTimeTypes';
import { NotifyTick } from './interface/NotifyTick';

interface C4ChargeObject {
  invulnerableTrait: { isActive(): boolean };
  cabHutTrait?: { demolishBridge(game: C4ChargeGame, attackerInfo: CombatAttacker | undefined): void };
  deathType: DeathType;
  isBuilding(): boolean;
}

interface C4ChargeGame extends TickRuntime {
  destroyObject(object: C4ChargeObject, attackerInfo: CombatAttacker | undefined, force: boolean): void;
}

let __export_C4ChargeTrait: typeof a;
class a {
  timer: Timer;
  attackerInfo: CombatAttacker | undefined;

  constructor() {
    this.timer = new Timer();
  }
  hasCharge(): boolean {
    return this.timer.isActive();
  }
  clearCharge(): void {
    this.timer.reset();
    this.attackerInfo = undefined;
  }
  setCharge(ticks: number, attackerInfo: CombatAttacker): void {
    this.hasCharge() || (this.timer.setActiveFor(ticks), (this.attackerInfo = attackerInfo));
  }
  [NotifyTick.onTick](object: C4ChargeObject, game: C4ChargeGame): void {
    this.timer.isActive() &&
      !0 === this.timer.tick(game.currentTick) &&
      (object.invulnerableTrait.isActive() ||
        (object.isBuilding() && object.cabHutTrait
          ? object.cabHutTrait.demolishBridge(game, this.attackerInfo)
          : ((object.deathType = DeathType.Demolish), game.destroyObject(object, this.attackerInfo, !0))));
  }
}
__export_C4ChargeTrait = a;
export { __export_C4ChargeTrait as C4ChargeTrait };
