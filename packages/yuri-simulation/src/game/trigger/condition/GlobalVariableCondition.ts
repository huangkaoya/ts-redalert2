import { TriggerCondition, type TriggerConditionRef, type TriggerEventRef } from '../TriggerCondition';
type VariableRuntime = { triggers: { getGlobalVariable(index: number): boolean } };
let __export_GlobalVariableCondition: typeof r;
class r extends TriggerCondition {
  value: boolean;
  variableIdx: number;
  constructor(event: TriggerEventRef, trigger: TriggerConditionRef, value: boolean) {
    (super(event, trigger), (this.value = value), (this.blocking = !0), (this.variableIdx = Number(event.params[1])));
  }
  check(game: VariableRuntime): boolean {
    return game.triggers.getGlobalVariable(this.variableIdx) === this.value;
  }
}
__export_GlobalVariableCondition = r;
export { __export_GlobalVariableCondition as GlobalVariableCondition };
