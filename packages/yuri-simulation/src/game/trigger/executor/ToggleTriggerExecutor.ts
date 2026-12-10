import { TriggerExecutor, type TriggerActionWithParams, type TriggerRef } from '../TriggerExecutor';

type ToggleTriggerRuntime = { triggers: { setTriggerEnabled(triggerId: string | number, enabled: boolean): void } };

let __export_ToggleTriggerExecutor: typeof r;
class r extends TriggerExecutor<TriggerActionWithParams, TriggerRef> {
  triggerEnable: boolean;

  constructor(action: TriggerActionWithParams, trigger: TriggerRef, triggerEnable: boolean) {
    (super(action, trigger), (this.triggerEnable = triggerEnable));
  }
  execute(game: ToggleTriggerRuntime): void {
    const triggerId = this.action.params[1];
    game.triggers.setTriggerEnabled(triggerId, this.triggerEnable);
  }
}
__export_ToggleTriggerExecutor = r;
export { __export_ToggleTriggerExecutor as ToggleTriggerExecutor };
