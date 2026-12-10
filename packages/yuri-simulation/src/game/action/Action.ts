import { ActionType } from './ActionType';
class i {
  actionType: ActionType;
  constructor(actionType: ActionType) {
    this.actionType = actionType;
  }
  unserialize(_data: Uint8Array): void {}
  serialize(): Uint8Array {
    return new Uint8Array();
  }
  print(): string {
    return '';
  }
}
export const Action: typeof i = i;
