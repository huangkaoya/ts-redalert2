import { TriggerExecutor, type TriggerActionWithParams, type TriggerRef } from '../TriggerExecutor';

export type RetintChannel = 'red' | 'green' | 'blue';

type RetintRuntime = {
  mapLightingTrait: {
    setTargetRed(value: number): void;
    setTargetGreen(value: number): void;
    setTargetBlue(value: number): void;
  };
};

/** Actions 142-144: interpolate one lighting channel to P2 percent. */
export class RetintExecutor extends TriggerExecutor<TriggerActionWithParams, TriggerRef> {
  constructor(
    action: TriggerActionWithParams,
    trigger: TriggerRef,
    private readonly channel: RetintChannel,
  ) {
    super(action, trigger);
  }

  execute(game: RetintRuntime): void {
    const value = Number(this.action.params[1]) / 100;
    if (this.channel === 'red') game.mapLightingTrait.setTargetRed(value);
    else if (this.channel === 'green') game.mapLightingTrait.setTargetGreen(value);
    else game.mapLightingTrait.setTargetBlue(value);
  }
}
