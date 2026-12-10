import { TriggerExecutor, type TriggerActionWithParams } from '../TriggerExecutor';
type Runtime = { triggers: { destroyTag(tag: string | number | undefined): void } };
let __export_DestroyTagExecutor: typeof r;
class r extends TriggerExecutor<TriggerActionWithParams> {
  execute(game: Runtime): void {
    var tag = this.action.params[1];
    game.triggers.destroyTag(tag);
  }
}
__export_DestroyTagExecutor = r;
export { __export_DestroyTagExecutor as DestroyTagExecutor };
