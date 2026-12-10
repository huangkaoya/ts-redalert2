import { Task } from './system/Task';
import { MoveOutsideTask } from './move/MoveOutsideTask';
import { MoveInsideTask } from './move/MoveInsideTask';
import { EnterObjectEvent } from '../../event/EnterObjectEvent';
import { MoveNextToTask } from './move/MoveNextToTask';
import { RangeHelper } from '../unit/RangeHelper';
import type {
  EnterBuildingGame,
  EnterBuildingTarget,
  EnterBuildingUnit,
  EnterTile,
} from './EnterBuildingTaskTypes';
import type { MoveTask } from './move/MoveTask';

enum EnterBuildingState { Initial, MovingNear, WaitingForDelay, MovingIn, MovingOut }

let __export_EnterBuildingTask: typeof EnterBuildingTask;
abstract class EnterBuildingTask<
  Game extends EnterBuildingGame = EnterBuildingGame,
  Target extends EnterBuildingTarget = EnterBuildingTarget,
  Unit extends EnterBuildingUnit = EnterBuildingUnit,
> extends Task<Unit> {
  readonly rangeHelper: RangeHelper;
  protected readonly dispatchEnterObject: boolean = true;
  state: EnterBuildingState;
  lastOutsideTile: EnterTile | undefined;

  constructor(
    readonly game: Game,
    readonly target: Target,
    readonly enterDelaySeconds = 0,
  ) {
    super();
    this.state = EnterBuildingState.Initial;
    this.preventOpportunityFire = false;
    this.rangeHelper = new RangeHelper(this.game.map.tileOccupation);
  }

  abstract isAllowed(unit: Unit): boolean;
  abstract onEnter(unit: Unit): boolean | void;

  private pushMoveChild(task: MoveTask): void {
    this.children.push(task);
  }

  onTick(unit: Unit): boolean {
    if ((this.isCancelling() && this.state === EnterBuildingState.Initial) || unit.moveTrait.isDisabled()) return true;
    if (this.state === EnterBuildingState.MovingOut) return true;
    if (this.state === EnterBuildingState.MovingIn && this.children.length) {
      if (
        unit.tile !== this.lastOutsideTile &&
        !this.game.map.tileOccupation.isTileOccupiedBy(unit.tile, this.target)
      ) this.lastOutsideTile = unit.tile;
      return false;
    }
    const needsDelay = this.state !== EnterBuildingState.MovingIn && this.enterDelaySeconds > 0;
    const occupied = this.game.map.tileOccupation.isTileOccupiedBy(unit.tile, this.target);
    const atTarget = needsDelay
      ? !occupied && this.rangeHelper.isInTileRange(unit.tile, this.target, 0, Math.SQRT2)
      : occupied;
    if (this.state === EnterBuildingState.Initial) {
      if (needsDelay) {
        this.state = EnterBuildingState.MovingNear;
        if (!atTarget) {
          this.pushMoveChild(new MoveNextToTask(this.game, this.target));
          return false;
        }
      } else {
        this.state = EnterBuildingState.MovingIn;
        if (!atTarget) {
          this.pushMoveChild(new MoveInsideTask(this.game, this.target).setBlocking(false));
          this.preventOpportunityFire = true;
          return false;
        }
      }
    }
    if (!atTarget) return true;
    if (!this.isAllowed(unit) || this.isCancelling()) {
      if (this.state === EnterBuildingState.MovingIn) {
        this.pushMoveChild(new MoveOutsideTask(this.game, this.target, this.lastOutsideTile));
        this.state = EnterBuildingState.MovingOut;
        return false;
      }
      return true;
    }
    if (this.state === EnterBuildingState.MovingNear) {
      this.lastOutsideTile = unit.tile;
      const castProgress = unit.castProgressTrait;
      if (!castProgress) throw new Error('Enter delay requires a unit with a cast progress trait');
      castProgress.reset();
      castProgress.start(this.enterDelaySeconds);
      this.state = EnterBuildingState.WaitingForDelay;
    }
    if (this.state !== EnterBuildingState.WaitingForDelay) {
      if (this.dispatchEnterObject) this.game.events.dispatch(new EnterObjectEvent(this.target, unit));
      if (!unit.isSpawned || this.target.isSpawned === false || this.target.isDestroyed) return true;
      if (this.onEnter(unit) === false) {
        this.pushMoveChild(new MoveOutsideTask(this.game, this.target, this.lastOutsideTile));
        this.state = EnterBuildingState.MovingOut;
        return false;
      }
      return true;
    }
    const castProgress = unit.castProgressTrait!;
    if (castProgress.isCasting() || castProgress.isCompleted() || castProgress.start(this.enterDelaySeconds), castProgress.isCompleted()) {
      castProgress.reset();
      this.state = EnterBuildingState.MovingIn;
      this.pushMoveChild(new MoveInsideTask(this.game, this.target).setBlocking(false));
      this.preventOpportunityFire = true;
      return false;
    }
    return false;
  }

  onEnd(unit: Unit): void { unit.castProgressTrait?.reset(); }

  getTargetLinesConfig(_unit: Unit): { target: Target; pathNodes: never[] } {
    return { target: this.target, pathNodes: [] };
  }
}
__export_EnterBuildingTask = EnterBuildingTask;
export { __export_EnterBuildingTask as EnterBuildingTask };
