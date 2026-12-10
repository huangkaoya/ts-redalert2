import { MoveTask } from './MoveTask';
import { MoveState } from '../../trait/MoveTrait';
import { FactoryType } from '../../../rules/TechnoRules';
import { ScatterTask } from '../ScatterTask';
import { AttackTask } from '../AttackTask';
import { AttackMoveTargetTask } from './AttackMoveTargetTask';
import { AttackMoveTask } from './AttackMoveTask';
import type {
  ExitFactory,
  ExitFactoryGame,
  ExitFactoryUnit,
  ExitRallyPoint,
  ExitTile,
} from './ExitFactoryTaskTypes';
let __export_ExitFactoryTask: typeof ExitFactoryTask;
class ExitFactoryTask extends MoveTask {
  readonly factory: ExitFactory;
  private rallyPoint: ExitRallyPoint | undefined;
  checkRampTiles: ExitTile[] | undefined;
  rampBlockersPushed: boolean;

  constructor(game: ExitFactoryGame, factory: ExitFactory, target: ExitTile, rallyPoint: ExitRallyPoint | undefined,
    lane?: readonly ExitTile[]) {
    super(game, target, false, {
      ...(lane ? { factoryExitLane: { tiles: lane, factory } } : { ignoredBlockers: [factory] }),
      closeEnoughTiles: 0,
      strictCloseEnough: true,
      forceWaitOnPathBlocked: factory.factoryTrait?.type !== FactoryType.InfantryType,
    });
    this.factory = factory;
    this.rallyPoint = rallyPoint;
    this.preventOpportunityFire = true;
    this.rampBlockersPushed = false;
    this.cancellable = false;
  }

  onStart(unit: ExitFactoryUnit): void {
    super.onStart(unit);
    if (!this.options?.factoryExitLane && this.factory.factoryTrait?.type === FactoryType.UnitType) {
      this.checkRampTiles = this.game.map.tileOccupation
        .calculateTilesForGameObject(this.factory.tile, this.factory)
        .filter(
          (tile) =>
            this.game.map.terrain.getPassableSpeed(tile, unit.rules.speedType, unit.isInfantry(), false) > 0,
        );
    }
  }

  onControlTransfer(): void {
    this.rallyPoint = undefined;
  }

  isInFactoryExitLane(): boolean {
    return Boolean(this.options?.factoryExitLane);
  }

  canStopAtTile(unit: ExitFactoryUnit, tile: ExitTile, onBridge: boolean | undefined): boolean {
    const unloadTile = this.options?.factoryExitLane?.tiles.at(-1);
    return (tile === unloadTile || !this.game.map.tileOccupation.isTileOccupiedBy(tile, this.factory)) &&
      super.canStopAtTile(unit, tile, !!onBridge);
  }

  onTick(unit: ExitFactoryUnit): boolean {
    if (this.options?.factoryExitLane) {
      const done = super.onTick(unit);
      if (!done || !this.options.factoryExitLane || unit.isDestroyed || unit.tile !== this.targetTile) return done;
      this.options.factoryExitLane = undefined;
      return !this.finishFactoryExit(unit, true);
    }
    if (this.checkRampTiles) {
      for (const tile of this.checkRampTiles) {
        for (const blocker of this.game.map.tileOccupation.getGroundObjectsOnTile(tile)) {
          // The new vehicle starts on the passable factory ramp. Only other
          // occupants need to move before its exit order can start.
          if (blocker !== unit && blocker.isUnit()) {
            if (this.rampBlockersPushed) return false;
            const scatterTask = new ScatterTask(this.game, undefined, {
              excludedTiles: this.checkRampTiles,
            });
            scatterTask.setCancellable(false);
            const task = blocker.unitOrderTrait.getCurrentTask();
            if (task) {
              if (
                task.constructor === MoveTask ||
                task.constructor === AttackTask ||
                task.constructor === AttackMoveTask ||
                task.constructor === AttackMoveTargetTask
              ) {
                const duplicate = task.duplicate();
                task.cancel();
                blocker.unitOrderTrait.addTaskNext(duplicate);
                blocker.unitOrderTrait.addTaskNext(scatterTask);
              }
            } else {
              blocker.unitOrderTrait.addTask(scatterTask);
            }
          }
        }
      }
      if (!this.rampBlockersPushed) return !(this.rampBlockersPushed = true);
      this.checkRampTiles = undefined;
    }
    if (
      unit.moveTrait.moveState === MoveState.ReachedNextWaypoint &&
      this.options?.ignoredBlockers &&
      !this.game.map.tileOccupation.isTileOccupiedBy(unit.tile, this.factory)
    ) this.finishFactoryExit(unit, false);
    return super.onTick(unit);
  }

  private finishFactoryExit(unit: ExitFactoryUnit, reachedLaneEnd: boolean): boolean {
    const options = this.options!;
    options.ignoredBlockers = undefined;
    this.preventOpportunityFire = false;
    if (this.factory.factoryTrait?.type === FactoryType.UnitType && unit.slaveMinerTrait && !unit.rules.harvester) {
      // UnitClass::PerCellProcess starts the Slave Manager before considering the rally.
      if (!unit.unitOrderTrait.orders?.length) unit.slaveMinerTrait.beginHuntAfterFactory();
      return false;
    }
    const factoryPost = this.factory.factoryTrait?.type === FactoryType.UnitType && this.factory.rules?.weaponsFactory
      ? this.game.scenarioTeamRuntime?.queueVehicleFactoryPost(unit) : undefined;
    if (factoryPost && !reachedLaneEnd) {
      // The House post replaces the factory rally after physical clearance.
      this.updateTarget(unit.tile, Boolean(unit.onBridge));
    } else if (!factoryPost && this.rallyPoint) {
      this.updateTarget(this.rallyPoint.tile, Boolean(this.rallyPoint.onBridge));
      this.cancellable = true;
      options.closeEnoughTiles = this.game.rules.general.closeEnough;
      options.strictCloseEnough = false;
      options.forceWaitOnPathBlocked = false;
      return true;
    } else if (reachedLaneEnd && factoryPost !== 'queued' && !unit.unitOrderTrait.orders?.length &&
      this.game.map.tileOccupation.isTileOccupiedBy(unit.tile, this.factory)) {
      unit.unitOrderTrait.addTaskNext(new ScatterTask(this.game, undefined, {
        excludedTiles: this.game.map.tileOccupation.calculateTilesForGameObject(this.factory.tile, this.factory),
      }));
    }
    return false;
  }
}
__export_ExitFactoryTask = ExitFactoryTask;
export { __export_ExitFactoryTask as ExitFactoryTask };
