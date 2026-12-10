import { PointerType } from '../../engine/type/PointerType';
import { CaptureBuildingTask } from '../gameobject/task/CaptureBuildingTask';
import type { CaptureBuildingGame, CaptureBuildingTarget, CaptureEngineer } from '../gameobject/task/CaptureBuildingTaskTypes';
import { RangeHelper } from '../gameobject/unit/RangeHelper';
import { Order } from './Order';
import { OrderFeedbackType } from './OrderFeedbackType';
import { OrderType } from './OrderType';

/**
 * Capture order game: uses the unique {@link CaptureBuildingGame} contract
 * so OrderFactory / CaptureBuildingTask need no never bridge.
 */
export type CaptureGame = CaptureBuildingGame;

export interface CaptureOrderTarget {
  obj?: CaptureBuildingTarget;
}

interface CaptureBuildingTaskLike {
  isCancelling(): boolean;
  target: CaptureBuildingTarget;
}

export class CaptureOrder extends Order<CaptureEngineer, CaptureOrderTarget> {
  private readonly game: CaptureGame;

  constructor(game: CaptureGame) {
    super(OrderType.Capture);
    ((this.game = game),
      (this.targetOptional = !1),
      (this.terminal = !0),
      (this.feedbackType = OrderFeedbackType.Capture));
  }

  getPointerType(isMinimapHover: boolean): PointerType {
    if (!this.isAllowed()) return isMinimapHover ? PointerType.NoActionMini : PointerType.NoOccupy;
    if (isMinimapHover) return PointerType.OccupyMini;
    if (this.game.gameOpts.multiEngineer) {
      const rules = this.game.rules.general;
      const target = this.target!.obj!;
      if ((!target.rules.needsEngineer || !rules.engineerAlwaysCaptureTech) && target.healthTrait.health > 100 * rules.engineerCaptureLevel)
        return PointerType.EngineerDamage;
    }
    return PointerType.Occupy;
  }

  isValid(): boolean {
    const target = this.target!.obj;
    const source = this.sourceObject!;
    return (
      !(target?.isDestroyed || !target?.isBuilding() || !source.isInfantry()) &&
      target!.rules.capturable &&
      source.rules.engineer &&
      !target!.secureProgressTrait?.isActiveFrom(source.owner) &&
      !this.game.areFriendly(source, target!)
    );
  }

  isAllowed(): boolean {
    return !0;
  }

  process(): CaptureBuildingTaskLike[] {
    return [new CaptureBuildingTask(this.game, this.target!.obj!)];
  }

  onAdd(tasks: unknown[], target: unknown): boolean {
    if (!target) {
      const task = tasks.find((candidate): candidate is CaptureBuildingTaskLike => candidate instanceof CaptureBuildingTask);
      const source = this.sourceObject!;
      const captureTarget = this.target!.obj!;
      if (this.isValid() && this.isAllowed() && task && !task.isCancelling() && task.target === captureTarget) {
        if (new RangeHelper(this.game.map.tileOccupation).isInTileRange(source, captureTarget, 0, Math.SQRT2)) return !1;
      }
    }
    return !0;
  }
}
