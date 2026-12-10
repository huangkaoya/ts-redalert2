import { NotifyTick } from './interface/NotifyTick';
import { GameSpeed } from '../../GameSpeed';
import type { ConfiguredRepairRuleValues } from '../../rules/general/RepairRules';

export type SelfHealingGame = { rules: { general: { repair: Pick<ConfiguredRepairRuleValues, 'repairRate'> } } };
export type SelfHealingObject<Game extends SelfHealingGame = SelfHealingGame> = {
  healthTrait: { health: number; healBy(amount: number, source: SelfHealingObject<Game>, game: Game): void };
};

let __export_SelfHealingTrait: typeof s;
class s {
  cooldownTicks: number;

  constructor() {
    this.cooldownTicks = 0;
  }
  [NotifyTick.onTick]<Game extends SelfHealingGame>(object: SelfHealingObject<Game>, game: Game): void {
    100 !== object.healthTrait.health &&
      (this.cooldownTicks <= 0
        ? ((this.cooldownTicks += GameSpeed.BASE_TICKS_PER_SECOND * game.rules.general.repair.repairRate * 60),
          object.healthTrait.healBy(1, object, game))
        : this.cooldownTicks--);
  }
}
__export_SelfHealingTrait = s;
export { __export_SelfHealingTrait as SelfHealingTrait };
