import { GameSpeed } from '../../GameSpeed';
import { TriggerCondition } from '../TriggerCondition';

type RandomRuntime = { generateRandomInt(min: number, max: number): number };

let __export_RandomDelayCondition: typeof s;
class s extends TriggerCondition {
  elapsedTicks: number;
  timerTicks: number | undefined;

  constructor(...args: ConstructorParameters<typeof TriggerCondition>) {
    (super(...args), (this.elapsedTicks = 0));
  }
  check(game: RandomRuntime): boolean {
    return (
      this.timerTicks ??
        (this.timerTicks =
          Math.floor((game.generateRandomInt(50, 150) / 100) * Number(this.event.params[1])) *
          GameSpeed.BASE_TICKS_PER_SECOND),
      this.elapsedTicks++ > this.timerTicks
    );
  }
  reset(): void {
    ((this.timerTicks = void 0), (this.elapsedTicks = 0));
  }
}
__export_RandomDelayCondition = s;
export { __export_RandomDelayCondition as RandomDelayCondition };
