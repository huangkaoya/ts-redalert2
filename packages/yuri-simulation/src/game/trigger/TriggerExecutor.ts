export type TriggerActionRef = {
  triggerId: string | number;
  index: number;
};
export type TriggerActionWithParams = TriggerActionRef & { params: Array<string | number> };

export type TriggerRef = {
  name: string;
};
export type TriggerRefWithHouseName = TriggerRef & { houseName?: string };

let __export_TriggerExecutor: typeof i;
class i<Action extends TriggerActionRef = TriggerActionRef, Trigger extends TriggerRef = TriggerRef> {
  action: Action;
  trigger: Trigger;

  constructor(action: Action, trigger: Trigger) {
    ((this.action = action), (this.trigger = trigger));
  }

  getDebugName(): string {
    return `${this.action.triggerId}[${this.action.index}] (${this.trigger.name}).`;
  }
}
__export_TriggerExecutor = i;
export { __export_TriggerExecutor as TriggerExecutor };
