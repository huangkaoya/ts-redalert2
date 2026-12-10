import { TriggerExecutor, type TriggerActionWithParams } from '../TriggerExecutor';
type Runtime = { triggers: { destroyTrigger(trigger: string | number | undefined): void } };
let __export_DestroyTriggerExecutor: typeof r;
class r extends TriggerExecutor<TriggerActionWithParams> {
  execute(game: Runtime): void {
    var trigger = this.action.params[1];
    game.triggers.destroyTrigger(trigger);
  }
}
__export_DestroyTriggerExecutor = r;
export { __export_DestroyTriggerExecutor as DestroyTriggerExecutor };
