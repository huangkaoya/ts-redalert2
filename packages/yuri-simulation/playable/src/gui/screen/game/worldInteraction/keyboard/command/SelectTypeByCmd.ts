import { TriggerMode } from '../KeyCommand';
import { CompositeDisposable } from '../../../../../../util/disposable/CompositeDisposable';
import type { SelectByTypeSelectionHandler, UnitSelectionUpdate } from '../../UnitSelectionTypes';

let __export_SelectByTypeCmd: typeof s;
class s {
  unitSelectionHandler: SelectByTypeSelectionHandler;
  triggerMode: TriggerMode;
  disposables: CompositeDisposable;
  keyDownTime: number | undefined;
  handleUserSelectionUpdate: (event: UnitSelectionUpdate) => void;

  constructor(e: SelectByTypeSelectionHandler) {
    ((this.unitSelectionHandler = e),
      (this.triggerMode = TriggerMode.KeyDownUp),
      (this.disposables = new CompositeDisposable()),
      (this.handleUserSelectionUpdate = (e) => {
        !e.queryType && this.keyDownTime && this.unitSelectionHandler.selectByType();
      }));
  }
  init(): void {
    (this.unitSelectionHandler.onUserSelectionUpdate.subscribe(this.handleUserSelectionUpdate),
      this.disposables.add(() =>
        this.unitSelectionHandler.onUserSelectionUpdate.unsubscribe(this.handleUserSelectionUpdate),
      ));
  }
  execute(e: boolean): void {
    var t = Date.now();
    e
      ? (this.keyDownTime && t - this.keyDownTime <= 1e3 && this.unitSelectionHandler.selectByType(),
        (this.keyDownTime = void 0))
      : (this.keyDownTime ?? (this.keyDownTime = t));
  }
  dispose(): void {
    this.disposables.dispose();
  }
}
__export_SelectByTypeCmd = s;
export { __export_SelectByTypeCmd as SelectByTypeCmd };
