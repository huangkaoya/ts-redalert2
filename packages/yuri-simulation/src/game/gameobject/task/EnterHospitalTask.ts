import { EnterObjectEvent } from '../../event/EnterObjectEvent';
import { RadialTileFinder } from '../../map/tileFinder/RadialTileFinder';
import { MovementZone } from '../../type/MovementZone';
import { MovePositionHelper } from '../unit/MovePositionHelper';
import { MoveResult } from '../trait/MoveTrait';
import { MoveInsideTask } from './move/MoveInsideTask';
import { MoveOutsideTask } from './move/MoveOutsideTask';
import { MoveTask, type MoveTask as MoveTaskInstance } from './move/MoveTask';
import { CallbackTask } from './system/CallbackTask';
import { Task } from './system/Task';
import type {
  EnterHospitalGame,
  EnterHospitalTile,
  HospitalTarget,
  HospitalUnit,
} from './EnterHospitalTaskTypes';

export type {
  EnterHospitalGame,
  EnterHospitalTile,
  HospitalTarget,
  HospitalUnit,
} from './EnterHospitalTaskTypes';

enum EnterHospitalTaskState {
  MoveToQueueingTile,
  WaitForTurn,
  MoveToTarget,
  EnterTarget,
  ClearTarget,
}

export class EnterHospitalTask<
  Tile extends EnterHospitalTile = EnterHospitalTile,
  Target extends HospitalTarget<Tile> = HospitalTarget<Tile>,
  Unit extends HospitalUnit<Tile> = HospitalUnit<Tile>,
> extends Task<Unit> {
  protected readonly game: EnterHospitalGame<Tile, Target>;
  readonly target: Target;
  lastOutsideTile?: Tile;
  movePerformed: boolean;
  queueingTile?: Tile;
  state!: EnterHospitalTaskState;

  constructor(game: EnterHospitalGame<Tile, Target>, target: Target) {
    super();
    this.game = game;
    this.target = target;
    this.movePerformed = false;
  }

  private pushMoveChild(task: MoveTaskInstance): void {
    this.children.push(task);
  }

  isAllowed(unit: Unit): boolean | undefined {
    return (
      unit.rules.movementZone !== MovementZone.Fly &&
      unit.healthTrait.health < 100 &&
      this.target.hospitalTrait &&
      !this.target.isDestroyed &&
      !this.target.warpedOutTrait.isActive() &&
      this.game.areFriendly(unit, this.target) &&
      (!this.target.ammoTrait || this.target.ammoTrait.ammo > 0)
    );
  }

  onStart(unit: Unit): void {
    const hospital = this.target.hospitalTrait;
    if (!hospital) throw new Error(`Target ${this.target.name} is not a valid hospital`);
    this.state = hospital.addToHealQueue(unit) > 0 ? EnterHospitalTaskState.MoveToQueueingTile : EnterHospitalTaskState.MoveToTarget;
  }

  onEnd(unit: Unit): void {
    if (!this.target.isDestroyed && unit.isSpawned) this.target.hospitalTrait!.removeFromHealQueue(unit);
  }

  onTick(unit: Unit): boolean {
    if ((this.isCancelling() && this.state !== EnterHospitalTaskState.EnterTarget) || this.state === EnterHospitalTaskState.ClearTarget || unit.moveTrait.isDisabled()) return true;
    if (this.state === EnterHospitalTaskState.MoveToQueueingTile) {
      const movePositionHelper = new MovePositionHelper(this.game.map);
      const queueingTile = new RadialTileFinder(
        this.game.map.tiles,
        this.game.map.mapBounds,
        this.target.tile,
        this.target.getFoundation(),
        1,
        1,
        (tile: Tile) =>
          this.game.map.terrain.getPassableSpeed(tile, unit.rules.speedType, unit.isInfantry(), false) > 0 &&
          movePositionHelper.isEligibleTile(tile, undefined, undefined, this.target.tile),
      ).getNextTile();
      if (!queueingTile) return true;
      this.pushMoveChild(new MoveTask(this.game, queueingTile, false, { closeEnoughTiles: 5 }));
      this.children.push(
        new CallbackTask<Unit>(() => {
          [MoveResult.Success, MoveResult.CloseEnough].includes(unit.moveTrait.lastMoveResult) || this.cancel();
        }),
      );
      this.state = EnterHospitalTaskState.WaitForTurn;
      this.queueingTile = queueingTile;
      return false;
    }
    if (this.state === EnterHospitalTaskState.WaitForTurn) {
      if (!this.target.hospitalTrait!.unitIsFirstInHealQueue(unit)) return false;
      this.queueingTile = undefined;
      this.state = EnterHospitalTaskState.MoveToTarget;
    }
    if (this.state === EnterHospitalTaskState.MoveToTarget) {
      if (this.movePerformed && this.children.length) {
        if (unit.tile !== this.lastOutsideTile && !this.game.map.tileOccupation.isTileOccupiedBy(unit.tile, this.target)) this.lastOutsideTile = unit.tile;
        return false;
      }
      if (!this.isAllowed(unit)) return true;
      if (!this.game.map.tileOccupation.isTileOccupiedBy(unit.tile, this.target)) {
        if (this.movePerformed) return true;
        if (!this.movePerformed) {
          this.pushMoveChild(new MoveInsideTask(this.game, this.target).setBlocking(false));
          this.movePerformed = true;
        }
        return false;
      }
      this.state = EnterHospitalTaskState.EnterTarget;
    }
    if (this.state === EnterHospitalTaskState.EnterTarget)
      if (!this.isAllowed(unit) || this.isCancelling()) {
        this.pushMoveChild(new MoveOutsideTask(this.game, this.target, this.lastOutsideTile));
        this.state = EnterHospitalTaskState.ClearTarget;
        return false;
      } else {
        this.game.limboObject(unit, { selected: false, controlGroup: this.game.getUnitSelection().getOrCreateSelectionModel(unit).getControlGroupNumber() });
        this.target.hospitalTrait!.startHealing(unit);
        this.game.events.dispatch(new EnterObjectEvent(this.target, unit));
        return true;
      }
    return false;
  }

  getTargetLinesConfig(_unit: Unit): { target: Target | undefined; pathNodes: Array<{ tile: Tile; onBridge: undefined }> } {
    return {
      target: this.queueingTile ? undefined : this.target,
      pathNodes: this.queueingTile ? [{ tile: this.queueingTile, onBridge: undefined }] : [],
    };
  }
}
