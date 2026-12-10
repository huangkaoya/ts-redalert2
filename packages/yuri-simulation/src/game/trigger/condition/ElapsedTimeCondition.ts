import { GameSpeed } from '../../GameSpeed';
import { TriggerCondition, type TriggerConditionRef, type TriggerEventRef } from '../TriggerCondition';

let __export_ElapsedTimeCondition: typeof s;
class s extends TriggerCondition {
  elapsedTicks: number;
  timerTicks: number;
  constructor(event: TriggerEventRef, trigger: TriggerConditionRef) {
    (super(event, trigger), (this.elapsedTicks = 0), (this.timerTicks = Number(this.event.params[1]) * GameSpeed.BASE_TICKS_PER_SECOND));
  }
  check(_game: unknown): boolean { return this.elapsedTicks++ > this.timerTicks; }
  reset(): void { this.elapsedTicks = 0; }
}
__export_ElapsedTimeCondition = s;
export { __export_ElapsedTimeCondition as ElapsedTimeCondition };
