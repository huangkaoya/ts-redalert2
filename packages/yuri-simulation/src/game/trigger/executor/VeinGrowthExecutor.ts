import { TriggerExecutor, type TriggerActionWithParams, type TriggerRef } from '../TriggerExecutor';

type VeinGrowthRuntime = {
  tiberiumGrowthTrait: { setVeinGrowth(enabled: boolean): void };
};

/** Action 85: toggle the runtime vein-growth switch. */
export class VeinGrowthExecutor extends TriggerExecutor<TriggerActionWithParams, TriggerRef> {
  execute(game: VeinGrowthRuntime): void {
    game.tiberiumGrowthTrait.setVeinGrowth(Number(this.action.params[1]) !== 0);
  }
}
