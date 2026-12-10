import { TriggerExecutor, type TriggerActionWithParams, type TriggerRef } from '../TriggerExecutor';
type Runtime = { triggers: { toggleGlobalVariable(index: number, value: boolean): void } };
let __export_GlobalVariableExecutor: typeof r;
class r extends TriggerExecutor<TriggerActionWithParams, TriggerRef> {
  value: boolean;
  variableIdx: number;
  constructor(action: TriggerActionWithParams, trigger: TriggerRef, value: boolean) {
    (super(action, trigger), (this.value = value), (this.variableIdx = Number(action.params[1])));
  }
  execute(game: Runtime): void {
    game.triggers.toggleGlobalVariable(this.variableIdx, this.value);
  }
}
__export_GlobalVariableExecutor = r;
export { __export_GlobalVariableExecutor as GlobalVariableExecutor };
