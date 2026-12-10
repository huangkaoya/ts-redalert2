import type { MoveTask } from '../gameobject/task/move/MoveTask';
import type { Task } from '../gameobject/task/system/Task';
import type { MoveOrderSelection } from './MoveOrderTypes';
import type { Order } from './Order';
import type { OrderType } from './OrderType';

/** Shared create() result — concrete orders all extend Order. */
export type CreatedOrder = InstanceType<typeof Order>;

/**
 * Tasks produced by Order.process().
 * `MoveTask` is included explicitly: MoveTask subclasses (AttackMoveTask / MoveTargetTask)
 * are assignable to MoveTask but TypeScript does not always treat them as assignable to
 * the generic `Task` alias across the MoveTask export cycle.
 */
export type CreatedOrderTask = Task | MoveTask;

/**
 * Factory-held game at construction. Runtime value is the engine Game.
 * Per-order surfaces are applied in OrderFactory.create() branches — not a mega-intersection of all Order games.
 */
export type OrderFactoryGame = object;

/**
 * Factory-held map at construction. Runtime value is the engine map.
 * Narrowed per OrderType in create() (MoveOrderMap / AttackMoveMap).
 */
export type OrderFactoryMap = object;

export interface OrderFactoryLike {
  /** Second arg is unit selection for Move/ForceMove (not a map target). */
  create(orderType: OrderType, unitSelection?: MoveOrderSelection): CreatedOrder;
}
