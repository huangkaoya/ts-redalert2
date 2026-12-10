import { TriggerExecutor, type TriggerActionWithParams, type TriggerRef } from '../TriggerExecutor';
type Runtime = { triggers: { toggleLocalVariable(index: number, value: boolean): void } };
let __export_LocalVariableExecutor: typeof r;
class r extends TriggerExecutor<TriggerActionWithParams, TriggerRef> {
  value: boolean;
  variableIdx: number;
  constructor(action: TriggerActionWithParams, trigger: TriggerRef, value: boolean) {
    (super(action, trigger), (this.value = value), (this.variableIdx = Number(action.params[1])));
  }
  execute(game: Runtime): void {
    game.triggers.toggleLocalVariable(this.variableIdx, this.value);
  }
}
__export_LocalVariableExecutor = r;
export { __export_LocalVariableExecutor as LocalVariableExecutor };
