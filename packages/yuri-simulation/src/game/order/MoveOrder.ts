import { PointerType } from '../../engine/type/PointerType';
import { BuildStatus } from '../gameobject/Building';
import { AttackTask } from '../gameobject/task/AttackTask';
import { WaitForBuildUpTask } from '../gameobject/task/WaitForBuildUpTask';
import { UndeployIntoTask } from '../gameobject/task/morph/UndeployIntoTask';
import { AttackMoveTargetTask } from '../gameobject/task/move/AttackMoveTargetTask';
import { AttackMoveTask } from '../gameobject/task/move/AttackMoveTask';
import { MoveTargetTask } from '../gameobject/task/move/MoveTargetTask';
import { MoveTask } from '../gameobject/task/move/MoveTask';
import { MoveToBlockTask } from '../gameobject/task/move/MoveToBlockTask';
import { RallyPointChangeEvent } from '../event/RallyPointChangeEvent';
import { isBunkeredVehicle } from '../gameobject/tankBunker';
import { canCrushConcreteWalls } from '../gameobject/unit/Crushing';
import { LandType } from '../type/LandType';
import { MovementZone } from '../type/MovementZone';
import { SpeedType } from '../type/SpeedType';
import { Order } from './Order';
import { OrderFeedbackType } from './OrderFeedbackType';
import { OrderType } from './OrderType';
import type { CreatedOrderTask } from './OrderFactoryTypes';
import type {
  MoveOrderGame,
  MoveOrderMap,
  MoveOrderObject,
  MoveOrderSelection,
  MoveOrderSource,
  MoveOrderTarget,
  MoveOrderTask,
  MoveOrderTile,
} from './MoveOrderTypes';

export type {
  MoveOrderGame,
  MoveOrderMap,
  MoveOrderObject,
  MoveOrderSelection,
  MoveOrderSource,
  MoveOrderTarget,
  MoveOrderTask,
  MoveOrderTile,
} from './MoveOrderTypes';

interface MoveTaskLike<Source extends MoveOrderSource = MoveOrderSource, Tile extends MoveOrderTile = MoveOrderTile>
  extends MoveOrderTask<Source> {
  setForceMove(forceMove: boolean): void;
  updateTarget(tile: Tile, bridge: boolean, reset: boolean): void;
}

interface AttackTaskLike<Source extends MoveOrderSource = MoveOrderSource> extends MoveOrderTask<Source> {
  cancel(): void;
}

interface WaitForBuildUpTaskLike extends MoveOrderTask {
  setCancellable(cancellable: boolean): void;
}

export class MoveOrder<Tile extends MoveOrderTile = MoveOrderTile> extends Order<
  MoveOrderSource<Tile>,
  MoveOrderTarget<Tile>
> {
  forceMove: boolean;
  protected readonly game: MoveOrderGame<Tile>;
  private readonly map: MoveOrderMap<Tile>;
  private readonly unitSelection: MoveOrderSelection;

  constructor(game: MoveOrderGame<Tile>, map: MoveOrderMap<Tile>, unitSelection: MoveOrderSelection, forceMove = false) {
    super(forceMove ? OrderType.ForceMove : OrderType.Move);
    this.game = game;
    this.map = map;
    this.unitSelection = unitSelection;
    this.forceMove = forceMove;
    this.targetOptional = false;
    this.feedbackType = OrderFeedbackType.Move;
  }

  getPointerType(isMinimapHover: boolean): PointerType {
    const source = this.sourceObject!;
    const target = this.target!;
    // Recomp: bunkered units are not techno_player_controllable — bare ground
    // stays the default arrow, not NoMove/Invalid.
    if (isBunkeredVehicle(source as never)) {
      return isMinimapHover ? PointerType.Mini : PointerType.Default;
    }
    // Recomp What_Action: SlaveOwner set → not controllable → NoMove (not Move).
    if ((source as { slaveOwner?: unknown }).slaveOwner) {
      return isMinimapHover ? PointerType.NoActionMini : PointerType.NoMove;
    }
    let allowed = this.isAllowed();
    if (
      allowed &&
      !this.forceMove &&
      !source.isBuilding() &&
      !this.game.mapShroudTrait.getCommandShroud(source.owner)?.isShrouded(target.tile, target.obj?.tileElevation)
    ) {
      const onBridge = !!this.target!.getBridge();
      const speedType = source.rules.speedType;
      const infantry = source.isInfantry();
      const flies = source.rules.movementZone === MovementZone.Fly;
      const terrainDisguise = this.map
        .getObjectsOnTile(this.target!.tile)
        .some((object) => (object.isInfantry() || object.isVehicle()) && object.disguiseTrait?.hasTerrainDisguise());
      allowed = flies
        ? source.rules.airportBound ||
          this.target!.tile.landType === LandType.Cliff ||
          (this.map.terrain.getPassableSpeed(this.target!.tile, SpeedType.Amphibious, false, onBridge) > 0 && !terrainDisguise)
        : this.map.terrain.getPassableSpeed(this.target!.tile, speedType, infantry, onBridge, undefined, false, undefined, canCrushConcreteWalls(source)) > 0 &&
          !terrainDisguise &&
          !(this.target!.obj?.isTechno() && !this.game.areFriendly(source, this.target!.obj));
    }
    // Building What_Action_OnCell (0x447563) changes the hover feedback to
    // Harvest on visible ore. The click still uses the move/undeploy path.
    if (allowed && !isMinimapHover && source.isBuilding() && source.rules.undeploysInto &&
        source.rules.resourceGatherer && source.rules.resourceDestination && !target.obj &&
        target.tile.landType === LandType.Tiberium &&
        !this.game.mapShroudTrait.getCommandShroud(source.owner)?.isShrouded(target.tile)) {
      return PointerType.AttackNoRange;
    }
    return isMinimapHover ? (allowed ? PointerType.MoveMini : PointerType.NoActionMini) : allowed ? PointerType.Move : PointerType.NoMove;
  }

  isValid(): boolean {
    const source = this.sourceObject!;
    // Exclude Move from default-action pick so the cursor falls through to Default.
    if (isBunkeredVehicle(source as never)) return false;
    if (source.isBuilding() && source.rules.constructionYard && source.mindControllableTrait?.getController()) return false;
    const target = this.target!.obj;
    return (
      !(source.isBuilding() && (!source.rules.undeploysInto || (source.rules.constructionYard && !this.game.gameOpts.mcvRepacks)) && !source.rallyTrait?.getRallyPoint()) &&
      (this.forceMove ||
        !target ||
        ((target.isOverlay() || target.isBuilding()) && target.rules.wall) ||
        (target.isTechno() && target.owner === source.owner && this.unitSelection.isSelected(target)) ||
        ((target.isInfantry() || target.isVehicle()) && !!target.disguiseTrait?.hasTerrainDisguise()) ||
        (target.isTechno() && !this.game.areFriendly(source, target)))
    );
  }

  isAllowed(): boolean {
    const source = this.sourceObject!;
    const target = this.target!;
    const bunkered = isBunkeredVehicle(source as never);
    // Recomp techno_player_controllable: installed bunker link refuses Move.
    if (bunkered) return false;
    // Recomp: SlaveOwner refuses player Move (manager still uses MoveTask).
    if ((source as { slaveOwner?: unknown }).slaveOwner) return false;
    return (
      (!source.isUnit() || !source.moveTrait!.isDisabled()) &&
      (this.game.mapShroudTrait.getCommandShroud(source.owner)?.isShrouded(target.tile, target.obj?.tileElevation)
        ? source.rules.moveToShroud
        : !(!this.forceMove && target.obj?.isTechno() && target.obj.owner === source.owner && this.unitSelection.isSelected(target.obj)))
    );
  }

  process(): CreatedOrderTask[] | undefined {
    const source = this.sourceObject!;
    if (!source.isBuilding() || !source.rallyTrait?.getRallyPoint()) {
      const closeEnoughTiles = this.game.rules.general.closeEnough;
      if (source.isBuilding() && source.rules.undeploysInto)
        return [
          new UndeployIntoTask(this.game),
          new MoveTask(this.game, this.target!.tile, !!this.target!.getBridge(), { closeEnoughTiles, forceMove: this.forceMove }),
        ];
      if (source.isUnit()) {
        if (this.isEnemyBuildingBlock())
          return [new MoveToBlockTask(this.game, this.target!.obj! as MoveOrderObject & { centerTile: MoveOrderTile; tile: MoveOrderTile })];
        if (this.isFollowMove())
          return [
            new MoveTargetTask(
              this.game,
              this.target!.obj! as MoveOrderObject & {
                onBridge: boolean;
                tile: MoveOrderTile;
                isSpawned: boolean;
                moveTrait: { isIdle(): boolean; moveState: number; currentWaypoint?: { tile: MoveOrderTile; onBridge?: boolean } };
              },
            ),
          ];
        return [new MoveTask(this.game, this.target!.tile, !!this.target!.getBridge(), { closeEnoughTiles, forceMove: this.forceMove })];
      }
    }
    return undefined;
  }

  isEnemyBuildingBlock(): boolean {
    const source = this.sourceObject!;
    const target = this.target!.obj;
    return this.forceMove && source.isVehicle() && !source.rules.consideredAircraft && !!target?.isBuilding() && !this.game.areFriendly(source, target);
  }

  isFollowMove(): boolean {
    const source = this.sourceObject!;
    const target = this.target!.obj;
    return this.forceMove && !!target?.isInfantry() && source.isVehicle() && !source.rules.consideredAircraft && !target.moveTrait!.isIdle();
  }

  onAdd(tasks: MoveOrderTask<MoveOrderSource<Tile>>[], queued: boolean): boolean {
    const source = this.sourceObject!;
    const undeploysInto = source.isBuilding() && source.rules.undeploysInto;
    if (undeploysInto && source.buildStatus === BuildStatus.BuildUp) {
      source.unitOrderTrait.getTasks().find((task): task is WaitForBuildUpTaskLike => task instanceof WaitForBuildUpTask)?.setCancellable(true);
      return true;
    }
    if (!undeploysInto && source.isBuilding() && source.rallyTrait?.getRallyPoint()) {
      source.rallyTrait.changeRallyPoint(this.target!.tile, source, this.game);
      this.game.events.dispatch(new RallyPointChangeEvent(source));
      return false;
    }
    if (!this.isEnemyBuildingBlock() && !this.isFollowMove() && !queued && this.isValid() && this.isAllowed()) {
      source.attackTrait?.cancelOpportunityFire();
      const task = tasks.find((candidate): candidate is MoveTaskLike<MoveOrderSource<Tile>, Tile> => candidate.constructor === MoveTask && !candidate.isCancelling());
      if (task) {
        task.setForceMove(this.forceMove);
        task.updateTarget(this.target!.tile, !!this.target!.getBridge(), true);
        if (task.children.length && task.children[0] instanceof AttackTask) (task.children[0] as AttackTaskLike).cancel();
        tasks.splice(tasks.indexOf(task) + 1);
        source.unitOrderTrait.clearOrders();
        return false;
      }
      if (source.isUnit() && source.rules.movementZone === MovementZone.Fly) {
        const isFlyCancelTask = (ctor: unknown) =>
          Object.is(ctor, AttackTask) || Object.is(ctor, AttackMoveTask) || Object.is(ctor, AttackMoveTargetTask);
        const taskToCancel = tasks.find((candidate) => isFlyCancelTask(candidate.constructor) && !candidate.isCancelling());
        if (taskToCancel?.forceCancel(source)) tasks.splice(tasks.indexOf(taskToCancel));
      }
    }
    return true;
  }
}
