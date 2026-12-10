import { GameSpeed } from '../../GameSpeed';
import type { TickRuntime } from '../../GameTimeTypes';
import { TriggerCondition } from '../TriggerCondition';

let __export_ElapsedScenarioTimeCondition: typeof s;
class s extends TriggerCondition {
  timerTicks: number;

  constructor(event: ConstructorParameters<typeof TriggerCondition>[0], trigger: ConstructorParameters<typeof TriggerCondition>[1]) {
    (super(event, trigger), (this.timerTicks = Number(this.event.params[1]) * GameSpeed.BASE_TICKS_PER_SECOND));
  }
  check(game: TickRuntime): boolean {
    return game.currentTick > this.timerTicks;
  }
}
__export_ElapsedScenarioTimeCondition = s;
export { __export_ElapsedScenarioTimeCondition as ElapsedScenarioTimeCondition };
