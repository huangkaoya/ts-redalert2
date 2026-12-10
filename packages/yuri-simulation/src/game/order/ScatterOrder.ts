import { PointerType } from '../../engine/type/PointerType';
import { ScatterTask } from '../gameobject/task/ScatterTask';
import type { ScatterTaskGame, ScatterTaskObject, ScatterTaskTarget } from '../gameobject/unit/ScatterPositionTypes';
import { MovementZone } from '../type/MovementZone';
import { Order } from './Order';
import { OrderType } from './OrderType';
import type { CreatedOrderTask } from './OrderFactoryTypes';

export interface ScatterOrderObject extends ScatterTaskObject {
  isInfantry(): boolean;
  isVehicle(): boolean;
}
export interface ScatterOrderTarget extends Pick<ScatterTaskTarget, 'tile'> {
  getBridge(): unknown;
}
export type ScatterOrderGame = ScatterTaskGame;

let __export_ScatterOrder: typeof o;
class o extends Order<ScatterOrderObject, ScatterOrderTarget> {
  game: ScatterOrderGame;
  getPointerType: () => PointerType;

  constructor(e: ScatterOrderGame) {
    super(OrderType.Scatter);
    this.game = e;
    this.getPointerType = () => PointerType.NoAction;
  }
  isValid(): boolean {
    return (
      (this.sourceObject!.isInfantry() || this.sourceObject!.isVehicle()) &&
      this.sourceObject!.rules.movementZone !== MovementZone.Fly &&
      !this.sourceObject!.moveTrait.isDisabled()
    );
  }
  isAllowed(): boolean {
    return !0;
  }
  process(): CreatedOrderTask[] {
    if (!this.target) throw new Error('Target should be set for executing a scatter order. See OrderUnitsAction.');
    return [
      new ScatterTask(this.game, {
        tile: this.target.tile,
        toBridge: !!this.target.getBridge(),
      }),
    ];
  }
}
__export_ScatterOrder = o;
export { __export_ScatterOrder as ScatterOrder };
