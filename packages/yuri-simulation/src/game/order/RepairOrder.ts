import { PointerType } from '../../engine/type/PointerType';
import {
  RepairBuildingTask,
  type RepairAgent,
  type RepairGame,
  type RepairTarget,
} from '../gameobject/task/RepairBuildingTask';
import { RangeHelper, type RangeTileInput } from '../gameobject/unit/RangeHelper';
import { Order } from './Order';
import { OrderFeedbackType } from './OrderFeedbackType';
import { OrderType } from './OrderType';

export type { RepairGame } from '../gameobject/task/RepairBuildingTask';

export interface RepairOrderTarget {
  obj?: RepairTarget;
}

interface RepairBuildingTaskLike {
  isCancelling(): boolean;
  target: RepairTarget;
}

type RepairOrderSource = RepairAgent & { isInfantry(): boolean };

export class RepairOrder extends Order<RepairOrderSource, RepairOrderTarget> {
  private readonly game: RepairGame;

  constructor(game: RepairGame) {
    super(OrderType.Repair);
    ((this.game = game),
      (this.targetOptional = !1),
      (this.terminal = !0),
      (this.feedbackType = OrderFeedbackType.Capture));
  }

  getPointerType(isMinimapHover: boolean): PointerType {
    return isMinimapHover
      ? this.isAllowed()
        ? PointerType.OccupyMini
        : PointerType.NoActionMini
      : this.isAllowed()
        ? PointerType.RepairMove
        : PointerType.NoRepair;
  }

  isValid(): boolean {
    const target = this.target!.obj;
    const source = this.sourceObject!;
    return (
      !!target?.isBuilding() &&
      !target.isDestroyed &&
      source.isInfantry() &&
      source.rules.engineer &&
      // areFriendly is symmetric on the real Game; arg order matches RepairGame contract.
      ((!target.owner.isCombatant() && (!!target.garrisonTrait || !!target.cabHutTrait)) || this.game.areFriendly(source, target))
    );
  }

  isAllowed(): boolean {
    const target = this.target!.obj!;
    return target.cabHutTrait ? target.cabHutTrait.canRepairBridge() : !!(target.rules.repairable && target.healthTrait.health < 100);
  }

  process(): RepairBuildingTaskLike[] {
    return [new RepairBuildingTask(this.game, this.target!.obj!)];
  }

  onAdd(tasks: unknown[], target: unknown): boolean {
    if (!target) {
      const task = tasks.find((candidate): candidate is RepairBuildingTaskLike => candidate instanceof RepairBuildingTask);
      const source = this.sourceObject!;
      const repairTarget = this.target!.obj!;
      if (this.isValid() && this.isAllowed() && task && !task.isCancelling() && task.target === repairTarget) {
        if (
          new RangeHelper(this.game.map.tileOccupation).isInTileRange(
            source as RangeTileInput,
            repairTarget as RangeTileInput,
            0,
            Math.SQRT2,
          )
        )
          return !1;
      }
    }
    return !0;
  }
}
