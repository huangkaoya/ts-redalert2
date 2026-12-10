import { Action } from './Action';
import { ActionType } from './ActionType';
let __export_NoAction: typeof s;
class s extends Action {
  constructor() {
    super(ActionType.NoAction);
  }
  process(): void {}
}
__export_NoAction = s;
export { __export_NoAction as NoAction };
