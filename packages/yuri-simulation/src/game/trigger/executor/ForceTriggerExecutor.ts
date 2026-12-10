import { TriggerExecutor, type TriggerActionWithParams } from '../TriggerExecutor';
type Runtime = { triggers: { forceTrigger(trigger: string | number | undefined, game: Runtime): void } };
let __export_ForceTriggerExecutor: typeof r;
class r extends TriggerExecutor<TriggerActionWithParams> {
  execute(game: Runtime): void {
    var trigger = this.action.params[1];
    game.triggers.forceTrigger(trigger, game);
  }
}
__export_ForceTriggerExecutor = r;
export { __export_ForceTriggerExecutor as ForceTriggerExecutor };
