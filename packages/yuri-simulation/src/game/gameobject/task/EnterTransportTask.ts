import { EnterObjectEvent } from '../../event/EnterObjectEvent';
import { EnterTransportEvent } from '../../event/EnterTransportEvent';
import { RadialTileFinder } from '../../map/tileFinder/RadialTileFinder';
import { MoveResult, MoveState } from '../trait/MoveTrait';
import { ZoneType } from '../unit/ZoneType';
import { MovePositionHelper } from '../unit/MovePositionHelper';
import { MoveInsideTask } from './move/MoveInsideTask';
import { MoveOutsideTask } from './move/MoveOutsideTask';
import { MoveTask, type MoveTask as MoveTaskInstance } from './move/MoveTask';
import { CallbackTask } from './system/CallbackTask';
import { Task } from './system/Task';
import { isActiveTransportTarget } from './EnterTransportTaskTypes';
import type {
  EnterTransportBridge,
  EnterTransportGame,
  EnterTransportTile,
  TransportTarget,
  TransportUnit,
} from './EnterTransportTaskTypes';

export type {
  EnterTransportBridge,
  EnterTransportGame,
  EnterTransportTile,
  TransportTarget,
  TransportUnit,
} from './EnterTransportTaskTypes';

enum EnterTransportTaskState {
  MoveToQueueingTile,
  WaitForTurn,
  MoveToTransport,
  EnterTransport,
  ClearTransport,
}

export class EnterTransportTask<
  Tile extends EnterTransportTile = EnterTransportTile,
  Target extends TransportTarget<Tile> = TransportTarget<Tile>,
  Unit extends TransportUnit<Tile> = TransportUnit<Tile>,
> extends Task<Unit> {
  protected readonly game: EnterTransportGame<Tile, Target>;
  readonly target: Target;
  initialTargetTile!: Tile;
  movePerformed: boolean;
  queueingNode?: {
    onBridge: EnterTransportBridge | undefined;
    tile: Tile;
  };
  state!: EnterTransportTaskState;

  constructor(game: EnterTransportGame<Tile, Target>, target: Target) {
    super();
    this.game = game;
    this.target = target;
    this.movePerformed = false;
    this.preventOpportunityFire = false;
  }

  private pushMoveChild(task: MoveTaskInstance): void {
    this.children.push(task);
  }

  isAllowed(unit: Unit): boolean {
    const hostIdle =
      this.target.isBuilding() || this.target.moveTrait?.moveState === MoveState.Idle;
    return (
      isActiveTransportTarget(this.target) &&
      this.game.areFriendly(this.target, unit) &&
      unit.zone !== ZoneType.Air &&
      this.target.zone !== ZoneType.Air &&
      this.target.transportTrait.unitFitsInside(unit) &&
      !!hostIdle &&
      !this.target.warpedOutTrait.isActive() &&
      !unit.mindControllableTrait?.isActive() &&
      !unit.mindControllerTrait?.isActive()
    );
  }

  onStart(unit: Unit): void {
    if (!isActiveTransportTarget(this.target)) return;
    this.initialTargetTile = this.target.tile;
    const queueIndex = this.target.transportTrait.addToLoadQueue(unit, () => this.cancel());
    this.state = queueIndex > 0 ? EnterTransportTaskState.MoveToQueueingTile : EnterTransportTaskState.MoveToTransport;
  }

  onEnd(unit: Unit): void {
    this.target.transportTrait?.removeFromLoadQueue(unit);
  }

  onTick(unit: Unit): boolean {
    if (!isActiveTransportTarget(this.target)) return true;
    if ((this.isCancelling() && this.state !== EnterTransportTaskState.EnterTransport) || this.state === EnterTransportTaskState.ClearTransport || unit.moveTrait.isDisabled()) return true;
    if (
      this.target.tile !== this.initialTargetTile ||
      (!this.target.isBuilding() && this.target.moveTrait?.moveState !== MoveState.Idle)
    )
      return true;
    if (this.state === EnterTransportTaskState.MoveToQueueingTile) {
      const movePositionHelper = new MovePositionHelper(this.game.map);
      const targetBridge = this.target.onBridge ? this.game.map.tileOccupation.getBridgeOnTile(this.target.tile) : undefined;
      let queueingBridge: EnterTransportBridge | undefined;
      const queueingTile = new RadialTileFinder(
        this.game.map.tiles,
        this.game.map.mapBounds,
        this.target.tile,
        this.target.getFoundation(),
        1,
        1,
        (tile: Tile) => {
          const bridges: Array<EnterTransportBridge | undefined> = [this.game.map.tileOccupation.getBridgeOnTile(tile)];
          if (bridges[0]) bridges.push(undefined);
          for (const bridge of bridges)
            if (
              this.game.map.terrain.getPassableSpeed(tile, unit.rules.speedType, unit.isInfantry(), !!bridge) > 0 &&
              movePositionHelper.isEligibleTile(tile, bridge, targetBridge, this.target.tile)
            ) {
              queueingBridge = bridge;
              return true;
            }
          return false;
        },
      ).getNextTile();
      if (!queueingTile) return true;
      this.pushMoveChild(new MoveTask(this.game, queueingTile, !!queueingBridge, { closeEnoughTiles: 5 }));
      this.children.push(
        new CallbackTask<Unit>(() => {
          [MoveResult.Success, MoveResult.CloseEnough].includes(unit.moveTrait.lastMoveResult) || this.cancel();
        }),
      );
      this.queueingNode = { tile: queueingTile, onBridge: queueingBridge };
      this.state = EnterTransportTaskState.WaitForTurn;
      return false;
    }
    if (this.state === EnterTransportTaskState.WaitForTurn) {
      if (!this.target.transportTrait.unitIsFirstInLoadQueue(unit)) return false;
      this.queueingNode = undefined;
      this.state = EnterTransportTaskState.MoveToTransport;
    }
    if (this.state === EnterTransportTaskState.MoveToTransport) {
      if (!this.isAllowed(unit)) return true;
      if (!this.game.map.tileOccupation.isTileOccupiedBy(unit.tile, this.target)) {
        if (this.movePerformed) return true;
        this.pushMoveChild(new MoveInsideTask(this.game, this.target));
        this.movePerformed = true;
        this.preventOpportunityFire = true;
        return false;
      }
      this.state = EnterTransportTaskState.EnterTransport;
    }
    if (this.state === EnterTransportTaskState.EnterTransport)
      if (!this.isAllowed(unit) || this.isCancelling()) {
        this.pushMoveChild(new MoveOutsideTask(this.game, this.target));
        this.state = EnterTransportTaskState.ClearTransport;
        return false;
      } else {
        this.game.limboObject(unit, {
          selected: false,
          controlGroup: this.game.getUnitSelection().getOrCreateSelectionModel(unit).getControlGroupNumber(),
          inTransport: true,
          boardedTransport: this.target,
        });
        this.game.events.dispatch(new EnterTransportEvent(this.target));
        this.game.events.dispatch(new EnterObjectEvent(this.target, unit));
        this.target.transportTrait.units.push(unit);
        // YR Bio Reactor: ExtraPower scales with passengers — refresh owner power.
        const host = this.target as TransportTarget & {
          rules: { power?: number; extraPower?: number };
          owner?: { powerTrait?: { updateFrom(object: unknown, op: string, game: unknown): void } };
          warpedOutTrait?: { isActive(): boolean };
        };
        if (
          (host.rules.extraPower || host.rules.power) &&
          !host.warpedOutTrait?.isActive() &&
          host.owner?.powerTrait
        ) {
          host.owner.powerTrait.updateFrom(host, 'update', this.game);
        }
        return true;
      }
    return false;
  }

  getTargetLinesConfig(_unit: Unit): {
    target: Target | undefined;
    pathNodes: Array<{ tile: Tile; onBridge: EnterTransportBridge | undefined }>;
  } {
    if (!isActiveTransportTarget(this.target)) return { target: undefined, pathNodes: [] };
    return {
      target: this.queueingNode ? undefined : this.target,
      pathNodes: this.queueingNode ? [this.queueingNode] : [],
    };
  }
}
