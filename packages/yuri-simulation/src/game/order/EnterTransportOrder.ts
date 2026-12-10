import { PointerType } from '../../engine/type/PointerType';
import {
  EnterTransportTask,
  type EnterTransportGame,
  type EnterTransportTile,
  type TransportTarget,
  type TransportUnit,
} from '../gameobject/task/EnterTransportTask';
import { isActiveTransportTarget } from '../gameobject/task/EnterTransportTaskTypes';
import { CallbackTask } from '../gameobject/task/system/CallbackTask';
import { MoveTask } from '../gameobject/task/move/MoveTask';
import { MoveState } from '../gameobject/trait/MoveTrait';
import { RangeHelper } from '../gameobject/unit/RangeHelper';
import { ZoneType } from '../gameobject/unit/ZoneType';
import { Order } from './Order';
import { OrderFeedbackType } from './OrderFeedbackType';
import { OrderType } from './OrderType';
import type { CreatedOrderTask } from './OrderFactoryTypes';

/** Order-facing unit: transport task unit plus order bookkeeping. */
export interface TransportOrderUnit extends TransportUnit {
  isVehicle(): boolean;
  onBridge: boolean;
  unitOrderTrait: { addTask(task: unknown): void };
}

/**
 * Order-facing transport host (vehicle IFV/APC or YR InfantryAbsorb building).
 */
export interface TransportOrderVehicle extends TransportTarget {
  isVehicle(): boolean;
  unitOrderTrait: { addTask(task: unknown): void };
}

export interface EnterTransportOrderGame
  extends Omit<EnterTransportGame<EnterTransportTile, TransportOrderVehicle>, 'areFriendly'> {
  areFriendly(
    first: TransportUnit | TransportOrderVehicle,
    second: TransportUnit | TransportOrderVehicle,
  ): boolean;
}

function isIdleTransportHost(target: TransportOrderVehicle): boolean {
  // Buildings have no locomotor; treat as always idle for absorb entry.
  if (target.isBuilding()) return true;
  return target.moveTrait?.moveState === MoveState.Idle;
}

function canBoardHost(source: TransportOrderUnit, target: TransportOrderVehicle): boolean {
  if (target.isBuilding()) {
    if (source.isInfantry()) return !!target.rules.infantryAbsorb;
    if (source.isVehicle()) return !!target.rules.unitAbsorb;
    return false;
  }
  return source.isVehicle() || source.isInfantry();
}

let __export_EnterTransportOrder: typeof EnterTransportOrder;
class EnterTransportOrder extends Order<TransportOrderUnit, { obj?: TransportOrderVehicle }> {
  game: EnterTransportOrderGame;

  constructor(game: EnterTransportOrderGame) {
    (super(OrderType.EnterTransport),
      (this.game = game),
      (this.targetOptional = false),
      (this.terminal = true),
      (this.feedbackType = OrderFeedbackType.Enter));
  }

  getPointerType(isMinimapHover: boolean): PointerType {
    return isMinimapHover
      ? this.isAllowed()
        ? PointerType.OccupyMini
        : PointerType.NoActionMini
      : this.isAllowed()
        ? PointerType.Occupy
        : PointerType.NoOccupy;
  }

  isValid(): boolean {
    const target = this.target!.obj;
    const source = this.sourceObject!;
    if (!isActiveTransportTarget(target) || !source.isSpawned || Object.is(target, source)) return false;
    if (!this.game.areFriendly(source, target)) return false;
    if (!(target.isVehicle() || target.isBuilding())) return false;
    return canBoardHost(source, target);
  }

  isAllowed(): boolean {
    const target = this.target!.obj;
    const source = this.sourceObject!;
    return (
      isActiveTransportTarget(target) &&
      source.isSpawned &&
      source.zone !== ZoneType.Air &&
      target.zone !== ZoneType.Air &&
      target.transportTrait.unitFitsInside(source) &&
      isIdleTransportHost(target) &&
      !target.warpedOutTrait.isActive() &&
      !source.mindControllableTrait?.isActive() &&
      !source.mindControllerTrait?.isActive()
    );
  }

  process(): CreatedOrderTask[] {
    const source = this.sourceObject!;
    const target = this.target!.obj;
    if (!isActiveTransportTarget(target) || !source.isSpawned) return [];
    // Absorb buildings never reposition for the passenger; infantry walks in.
    if (target.isBuilding()) {
      return [new EnterTransportTask<EnterTransportTile, TransportOrderVehicle, TransportOrderUnit>(this.game, target)];
    }
    return this.game.map.terrain.getPassableSpeed(target.tile, source.rules.speedType, source.isInfantry(), source.onBridge)
      ? [new EnterTransportTask<EnterTransportTile, TransportOrderVehicle, TransportOrderUnit>(this.game, target)]
      : [
          new CallbackTask(() => {
            if (!isActiveTransportTarget(target) || !source.isSpawned) return;
            (target.unitOrderTrait.addTask(new MoveTask(this.game, source.tile, source.onBridge)),
              target.unitOrderTrait.addTask(
                new CallbackTask(() => {
                  isActiveTransportTarget(target) && source.isSpawned &&
                    this.game.map.terrain.getPassableSpeed(target.tile, source.rules.speedType, source.isInfantry(), source.onBridge) &&
                    source.unitOrderTrait.addTask(
                      new EnterTransportTask<EnterTransportTile, TransportOrderVehicle, TransportOrderUnit>(
                        this.game,
                        target,
                      ),
                    );
                }),
              ));
          }),
        ];
  }

  onAdd(tasks: unknown[], target: { obj?: TransportOrderVehicle } | undefined): boolean {
    if (!target) {
      const currentTask = tasks.find((task): task is EnterTransportTask => task instanceof EnterTransportTask);
      if (this.isValid() && this.isAllowed() && currentTask && !currentTask.isCancelling() && currentTask.target === this.target!.obj)
        if (new RangeHelper(this.game.map.tileOccupation).isInTileRange(this.sourceObject!, this.target!.obj!, 0, Math.SQRT2)) return false;
    }
    return true;
  }
}
__export_EnterTransportOrder = EnterTransportOrder;
export { __export_EnterTransportOrder as EnterTransportOrder };
