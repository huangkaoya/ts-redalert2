import { PointerType } from '../../engine/type/PointerType';
import { AttackTask } from '../gameobject/task/AttackTask';
import { PlantC4Task } from '../gameobject/task/PlantC4Task';
import { AttackMoveTargetTask } from '../gameobject/task/move/AttackMoveTargetTask';
import { AttackMoveTask } from '../gameobject/task/move/AttackMoveTask';
import { MoveTask } from '../gameobject/task/move/MoveTask';
import { LocomotorType } from '../type/LocomotorType';
import { MovementZone } from '../type/MovementZone';
import { AttackOrder } from './AttackOrder';
import type {
  AttackMoveGame,
  AttackMoveMap,
  AttackMoveSource,
  AttackMoveTarget,
  AttackMoveTask as AttackMoveOrderTask,
  AttackMoveTile,
} from './AttackMoveOrderTypes';
import type { AttackOrderC4Target } from './AttackOrderTypes';
import { OrderFeedbackType } from './OrderFeedbackType';
import { OrderType } from './OrderType';
import type { CreatedOrderTask } from './OrderFactoryTypes';

export type {
  AttackMoveGame,
  AttackMoveMap,
  AttackMoveSource,
  AttackMoveTarget,
  AttackMoveTask,
  AttackMoveTile,
} from './AttackMoveOrderTypes';

export class AttackMoveOrder extends AttackOrder {
  protected declare readonly game: AttackMoveGame;
  private readonly map: AttackMoveMap;

  constructor(game: AttackMoveGame, map: AttackMoveMap) {
    super(game as AttackMoveGame);
    this.map = map;
    this.orderType = OrderType.AttackMove;
    this.targetOptional = false;
    this.feedbackType = OrderFeedbackType.Move;
  }

  getPointerType(isMinimapHover: boolean, targets: AttackMoveSource[]): PointerType {
    if (this.isTargetted()) {
      let pointer = super.getPointerType(isMinimapHover, targets);
      if (pointer === PointerType.AttackRange || pointer === PointerType.AttackNoRange) pointer = PointerType.AttackMove;
      return pointer;
    }
    let allowed = this.isAllowed();
    if (allowed) {
      const target = this.target as AttackMoveTarget;
      const source = this.sourceObject as AttackMoveSource;
      const onBridge = !!target.getBridge?.();
      const speedType = source.rules.speedType;
      const infantry = source.isInfantry();
      const flies = source.rules.movementZone === MovementZone.Fly;
      allowed =
        flies ||
        this.map.terrain.getPassableSpeed(target.tile, speedType, infantry, onBridge) > 0 ||
        !!this.game.mapShroudTrait.getCommandShroud(source.owner)?.isShrouded(target.tile, target.obj?.tileElevation);
    }
    return isMinimapHover
      ? allowed
        ? PointerType.AttackMini
        : PointerType.NoActionMini
      : allowed
        ? PointerType.AttackMove
        : PointerType.NoMove;
  }

  isValid(): boolean {
    const source = this.sourceObject as AttackMoveSource;
    const target = this.target as AttackMoveTarget;
    const valid =
      source.isUnit() &&
      !!source.attackTrait &&
      !source.rules.preventAttackMove &&
      !(this.game.mapShroudTrait.getCommandShroud(source.owner)?.isShrouded(target.tile, target.obj?.tileElevation) && !source.rules.moveToShroud) &&
      (!this.isTargetted() || super.isValid());
    this.feedbackType = OrderFeedbackType.Move;
    return valid;
  }

  isAllowed(): boolean {
    const source = this.sourceObject as AttackMoveSource;
    return (this.isTargetted() || !source.moveTrait.isDisabled()) && super.isAllowed();
  }

  process(): CreatedOrderTask[] {
    const source = this.sourceObject as AttackMoveSource;
    const target = this.target as AttackMoveTarget;
    if (this.isTargetted()) {
      if (this.isC4) return [new PlantC4Task(this.game, target.obj! as AttackOrderC4Target)];
      const weapon = source.attackTrait!.selectWeaponVersus(source, target, this.game)!;
      return [new AttackMoveTargetTask(this.game, target, weapon)];
    }
    return [
      new AttackMoveTask(this.game, target.tile, !!target.getBridge?.(), {
        closeEnoughTiles: this.game.rules.general.closeEnough,
      }),
    ];
  }

  isTargetted(): boolean | undefined {
    return (this.target as AttackMoveTarget).obj?.isTechno();
  }

  onAdd(tasks: AttackMoveOrderTask[], queued: boolean): boolean {
    const source = this.sourceObject as AttackMoveSource;
    const target = this.target as AttackMoveTarget;
    if (!queued && source.isUnit() && this.isValid() && this.isAllowed()) {
      if (source.rules.movementZone === MovementZone.Fly) {
        const task = tasks.find(
          (candidate) =>
            (candidate.constructor === MoveTask ||
              candidate.constructor === AttackTask ||
              candidate.constructor === AttackMoveTask ||
              candidate.constructor === AttackMoveTargetTask) &&
            !candidate.isCancelling(),
        );
        if (task)
          if (this.isTargetted()) {
            if ((source.moveTrait.currentWaypoint?.tile === target.tile || source.isAircraft() || task.constructor !== MoveTask) && task.forceCancel(source))
              tasks.splice(tasks.indexOf(task));
          } else {
            if (task.constructor === AttackMoveTask) {
              (task as AttackMoveOrderTask).updateTarget?.(target.tile, !!target.getBridge?.());
              tasks.splice(tasks.indexOf(task) + 1);
              source.unitOrderTrait.clearOrders();
              return false;
            }
            if (task.forceCancel(source)) tasks.splice(tasks.indexOf(task));
          }
      } else if (
        this.isTargetted() &&
        tasks.length &&
        source.isUnit() &&
        (source.rules.locomotor === LocomotorType.Vehicle || source.rules.locomotor === LocomotorType.Ship)
      )
        source.moveTrait.speedPenalty = 0.5;
    }
    return true;
  }
}
