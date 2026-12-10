import { OrderUnitsAction } from '../OrderUnitsAction';
import { OrderFactory } from '../../order/OrderFactory';

/**
 * Loose ctor face for ActionFactoryReg engine Game/map/context
 * (same pattern as PlaceBuildingActionFactory / SelectUnitsActionFactory).
 */
type OrderUnitsActionConstructor = new (
  game: object,
  map: object,
  orderActionContext: object,
  orderFactory: object,
) => InstanceType<typeof OrderUnitsAction>;

const OrderUnitsActionCtor = OrderUnitsAction as OrderUnitsActionConstructor;

let __export_OrderUnitsActionFactory: typeof s;
class s<Game extends object = object, Map extends object = object, Context extends object = object> {
  game: Game;
  map: Map;
  orderActionContext: Context;
  constructor(e: Game, t: Map, i: Context) {
    ((this.game = e), (this.map = t), (this.orderActionContext = i));
  }
  create(): InstanceType<typeof OrderUnitsAction> {
    return new OrderUnitsActionCtor(
      this.game,
      this.map,
      this.orderActionContext,
      new OrderFactory(this.game, this.map),
    );
  }
}
__export_OrderUnitsActionFactory = s;
export { __export_OrderUnitsActionFactory as OrderUnitsActionFactory };
