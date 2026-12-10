import { AttackMoveOrder } from './AttackMoveOrder';
import type { AttackMoveGame, AttackMoveMap } from './AttackMoveOrderTypes';
import { AttackOrder } from './AttackOrder';
import type { AttackOrderGame } from './AttackOrderTypes';
import { CaptureOrder } from './CaptureOrder';
import type { CaptureGame } from './CaptureOrder';
import { CheerOrder } from './CheerOrder';
import { DeployOrder } from './DeployOrder';
import type { DeployGame } from './DeployOrderTypes';
import { DockOrder } from './DockOrder';
import type { DockOrderGame } from './DockOrderTypes';
import { EnterTransportOrder } from './EnterTransportOrder';
import type { EnterTransportOrderGame } from './EnterTransportOrder';
import { GatherOrder } from './GatherOrder';
import type { GatherOrderGame } from './GatherOrderTypes';
import { GuardAreaOrder } from './GuardAreaOrder';
import type { GuardGame } from './GuardAreaOrder';
import { MoveOrder } from './MoveOrder';
import type { MoveOrderGame, MoveOrderMap, MoveOrderSelection } from './MoveOrderTypes';
import { OccupyOrder } from './OccupyOrder';
import type { OccupyGame } from './OccupyOrder';
import type { CreatedOrder, OrderFactoryGame, OrderFactoryLike, OrderFactoryMap } from './OrderFactoryTypes';
import { OrderType } from './OrderType';
import { RepairOrder } from './RepairOrder';
import { RepeatCaptureOrder } from './RepeatCaptureOrder';
import type { RepeatCaptureGame } from '../gameobject/task/RepeatCaptureBuildingTask';
import type { RepairGame } from './RepairOrder';
import { ScatterOrder } from './ScatterOrder';
import type { ScatterOrderGame } from './ScatterOrder';
import { StopOrder } from './StopOrder';

export type {
  CreatedOrder,
  CreatedOrderTask,
  OrderFactoryGame,
  OrderFactoryLike,
  OrderFactoryMap,
} from './OrderFactoryTypes';

/**
 * Second `create` argument is the unit selection for Move/ForceMove
 * (historical parameter name `moveTarget` in call sites).
 *
 * Constructor stays generic so GUI/action callers can pass the real engine Game.
 * Each create() branch narrows game/map to that order's contract.
 */
class y<Game = OrderFactoryGame, Map = OrderFactoryMap> implements OrderFactoryLike {
  game: Game;
  map: Map;

  constructor(game: Game, map: Map) {
    ((this.game = game), (this.map = map));
  }

  create(orderType: OrderType, unitSelection?: MoveOrderSelection): CreatedOrder {
    switch (orderType) {
      case OrderType.Deploy:
        return new DeployOrder(this.game as DeployGame, true);
      case OrderType.DeploySelected:
        return new DeployOrder(this.game as DeployGame, false);
      case OrderType.ForceMove:
        return new MoveOrder(this.game as MoveOrderGame, this.map as MoveOrderMap, unitSelection!, true);
      case OrderType.Move:
        return new MoveOrder(this.game as MoveOrderGame, this.map as MoveOrderMap, unitSelection!);
      case OrderType.ForceAttack:
        return new AttackOrder(this.game as AttackOrderGame, { forceAttack: true });
      case OrderType.Attack:
        return new AttackOrder(this.game as AttackOrderGame, { noIvanBomb: true });
      case OrderType.PlaceBomb:
        return new AttackOrder(this.game as AttackOrderGame);
      case OrderType.AttackMove:
        return new AttackMoveOrder(this.game as AttackMoveGame, this.map as AttackMoveMap);
      case OrderType.Capture:
        return new CaptureOrder(this.game as CaptureGame);
      case OrderType.RepeatCapture:
        return new RepeatCaptureOrder(this.game as RepeatCaptureGame);
      case OrderType.Occupy:
        return new OccupyOrder(this.game as OccupyGame);
      case OrderType.Stop:
        return new StopOrder(this.game);
      case OrderType.Cheer:
        return new CheerOrder();
      case OrderType.Dock:
        return new DockOrder(this.game as DockOrderGame);
      case OrderType.Gather:
        return new GatherOrder(this.game as GatherOrderGame);
      case OrderType.Repair:
        return new RepairOrder(this.game as RepairGame);
      case OrderType.Guard:
        return new GuardAreaOrder(this.game as GuardGame, false);
      case OrderType.GuardArea:
        return new GuardAreaOrder(this.game as GuardGame, true);
      case OrderType.Scatter:
        return new ScatterOrder(this.game as ScatterOrderGame);
      case OrderType.EnterTransport:
        return new EnterTransportOrder(this.game as EnterTransportOrderGame);
      default:
        throw new Error('Unhandled order type ' + OrderType[orderType]);
    }
  }
}
export const OrderFactory: typeof y = y;
