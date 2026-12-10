import { PointerType } from '../../engine/type/PointerType';
import { StanceType } from '../gameobject/infantry/StanceType';
import { CheerTask } from '../gameobject/task/CheerTask';
import type { CheerTaskLike } from '../gameobject/task/CheerTask';
import { Order } from './Order';
import { OrderType } from './OrderType';

interface CheerOrderSource {
  stance: StanceType;
  isInfantry(): boolean;
}

let __export_CheerOrder: typeof o;
class o extends Order<CheerOrderSource, undefined> {
  constructor() {
    (super(OrderType.Cheer), (this.getPointerType = () => PointerType.NoAction));
  }
  isValid(): boolean {
    return this.sourceObject!.isInfantry() && [StanceType.None, StanceType.Guard].includes(this.sourceObject!.stance);
  }
  isAllowed(): boolean {
    return !0;
  }
  process(): CheerTaskLike[] {
    return [new CheerTask()];
  }
}
__export_CheerOrder = o;
export { __export_CheerOrder as CheerOrder };
