let __export_ActionQueue: typeof i;
class i<Action = unknown> {
  actions: Action[];

  constructor() {
    this.actions = [];
  }
  push(...actions: Action[]): void {
    this.actions.push(...actions);
  }
  getLast(): Action | undefined {
    return this.actions[this.actions.length - 1];
  }
  dequeueAll(): Action[] {
    var e = [...this.actions];
    return ((this.actions.length = 0), e);
  }
  dequeueLast(): Action | undefined {
    return this.actions.pop();
  }
  clear(): void {
    this.actions.length = 0;
  }
}
__export_ActionQueue = i;
export { __export_ActionQueue as ActionQueue };
