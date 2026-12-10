import { ActionType } from './ActionType';
export interface ActionCreator<Action> { create(): Action }
let __export_ActionFactory: typeof i;
class i<Action = unknown> {
  factories: Map<ActionType, ActionCreator<Action>>;
  constructor() {
    this.factories = new Map();
  }
  registerFactory(actionType: ActionType, factory: ActionCreator<Action>): void {
    this.factories.set(actionType, factory);
  }
  create(actionType: ActionType): Action {
    let factory = this.factories.get(actionType);
    if (!factory) throw new Error('No factory registered for action type ' + actionType);
    return factory.create();
  }
}
__export_ActionFactory = i;
export { __export_ActionFactory as ActionFactory };
