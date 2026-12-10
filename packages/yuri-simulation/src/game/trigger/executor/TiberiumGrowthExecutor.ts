import { TriggerExecutor, type TriggerActionWithParams, type TriggerRef } from '../TriggerExecutor';

type TiberiumGrowthRuntime = {
  tiberiumGrowthTrait: { setTiberiumGrowth(enabled: boolean): void };
};

/** Action 86: toggle the runtime ore-growth switch. */
export class TiberiumGrowthExecutor extends TriggerExecutor<TriggerActionWithParams, TriggerRef> {
  execute(game: TiberiumGrowthRuntime): void {
    game.tiberiumGrowthTrait.setTiberiumGrowth(Number(this.action.params[1]) !== 0);
  }
}
