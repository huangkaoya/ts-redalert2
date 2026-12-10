import { Task } from './system/Task';
import { RadialTileFinder } from '../../map/tileFinder/RadialTileFinder';
import { MoveTask, type MoveTask as MoveTaskInstance } from './move/MoveTask';
import { WaitMinutesTask } from './system/WaitMinutesTask';
import { CallbackTask } from './system/CallbackTask';
import { MoveResult } from '../trait/MoveTrait';
import { MovementZone } from '../../type/MovementZone';
import { NotifyTick } from '../trait/interface/NotifyTick';
import { Coords } from '../../Coords';
import { Vector2 } from '../../math/Vector2';
import { canEnterTankBunker, TANK_BUNKER_SOUTH_FACING } from '../tankBunker';
import type {
  DockableUnit,
  DockTarget,
  DockTile,
  MoveToDockGame,
} from './MoveToDockTaskTypes';

export type {
  DockableUnit,
  DockFoundation,
  DockIslandMap,
  DockTarget,
  DockTile,
  DockTraitLike,
  MoveToDockGame,
  MoveToDockMap,
  MoveToDockTerrain,
} from './MoveToDockTaskTypes';

enum DockingStatus {
  Idle = 0,
  MoveToQueueingTile = 1,
  WaitForTurn = 2,
  MoveToDock = 3,
  Docking = 4,
  Docked = 5,
}

class g extends Task<DockableUnit> {
  game: MoveToDockGame;
  target: DockTarget;
  dockingStatus: DockingStatus;

  constructor(game: MoveToDockGame, target: DockTarget) {
    (super(),
      (this.game = game),
      (this.target = target),
      (this.useChildTargetLines = !0),
      (this.preventOpportunityFire = !1),
      (this.dockingStatus = DockingStatus.Idle));
  }

  private pushMoveChild(task: MoveTaskInstance): void {
    this.children.push(task);
  }

  onStart(unit: DockableUnit): void {
    const dockTrait = this.target.dockTrait;
    if (!dockTrait) throw new Error(`Target object "${this.target.name}" is not a valid dock`);
    let dockNumber: number | undefined;
    dockTrait.hasReservedDockForUnit(unit)
      ? (this.dockingStatus = DockingStatus.MoveToDock)
      : void 0 !== (dockNumber = dockTrait.getFirstAvailableDockNumber())
        ? (dockTrait.reserveDockAt(unit, dockNumber), (this.dockingStatus = DockingStatus.MoveToDock))
        : this.target.helipadTrait
          ? this.cancel()
          : (this.dockingStatus = DockingStatus.MoveToQueueingTile);
  }

  onEnd(unit: DockableUnit): void {
    (this.dockingStatus !== DockingStatus.Docked &&
      this.target.isSpawned &&
      (this.target.dockTrait!.undockUnit(unit), this.target.dockTrait!.unreserveDockForUnit(unit)),
      (this.dockingStatus = DockingStatus.Idle));
  }

  onTick(unit: DockableUnit): boolean {
    if (this.isCancelling()) return !0;
    if (!this.isValidTarget(this.target, unit)) return !0;
    const dockTrait = this.target.dockTrait!;
    if (this.dockingStatus === DockingStatus.MoveToQueueingTile) {
      const queueingTile = this.findReachableQueueingTile(unit);
      if (!queueingTile) return !0;
      if (unit.tile !== queueingTile)
        return (
          this.pushMoveChild(
            new MoveTask(this.game, queueingTile, !1, {
              closeEnoughTiles: 5,
            }),
          ),
          this.children.push(
            new CallbackTask(() => {
              unit.moveTrait.lastMoveResult === MoveResult.Fail
                ? this.cancel()
                : unit.moveTrait.lastMoveResult === MoveResult.CloseEnough &&
                  (this.game.map.tileOccupation.isTileOccupiedBy(unit.tile, this.target) ||
                    (this.dockingStatus = DockingStatus.WaitForTurn));
            }),
          ),
          !1
        );
      this.dockingStatus = DockingStatus.WaitForTurn;
    }
    if (this.dockingStatus === DockingStatus.WaitForTurn) {
      const dockNumber = dockTrait.getFirstAvailableDockNumber();
      if (void 0 === dockNumber) return (this.children.push(new WaitMinutesTask(1 / 60)), !1);
      (dockTrait.reserveDockAt(unit, dockNumber), (this.dockingStatus = DockingStatus.MoveToDock));
    }
    if (this.dockingStatus === DockingStatus.MoveToDock) {
      const dockNumber = dockTrait.getReservedDockForUnit(unit);
      const dockTile = dockTrait.getDockTile(dockNumber!);
      const targetOffset = Coords.vecWorldToGround(dockTrait.getDockOffset(dockNumber!))
        .add(this.target.position.getMapPosition())
        .sub(new Vector2(dockTile.rx, dockTile.ry).multiplyScalar(Coords.LEPTONS_PER_TILE));
      if (unit.tile !== dockTile)
        return (
          this.pushMoveChild(
            new MoveTask(this.game, dockTile, !1, {
              targetOffset: unit.isAircraft() ? targetOffset : void 0,
              closeEnoughTiles: 0,
              strictCloseEnough: !0,
              // Campaign maps may place an AI airport outside LocalSize while
              // keeping it inside the full map. Winged aircraft are allowed
              // to cross that boundary and must still be able to land there.
              allowOutOfBoundsTarget: unit.isAircraft(),
              // Tank bunker DockingOffset sits on the foundation; native
              // UpdateBunker force-tracks onto that cell. Ignore the bunker
              // as a path blocker while the dock is reserved.
              ignoredBlockers: this.target.rules.bunker ? [this.target] : undefined,
            }),
          ),
          this.children.push(
            new CallbackTask(() => {
              unit.moveTrait.lastMoveResult === MoveResult.Fail && this.cancel();
            }),
          ),
          this.game.afterTick(() => unit.unitOrderTrait[NotifyTick.onTick](unit, this.game)),
          !1
        );
      this.dockingStatus = DockingStatus.Docking;
    }
    if (this.dockingStatus !== DockingStatus.Docking) return !1;
    const dockNumber = dockTrait.getReservedDockForUnit(unit);
    const bunkerDock = !!this.target.rules.bunker;
    // BuildingClass DOCKING (gamemd 0x43C86A): the bunker asks again at the
    // pit and drops the link of a vehicle that no longer qualifies.
    if (bunkerDock && !canEnterTankBunker(unit)) return !0;
    return (
      dockTrait.unreserveDockForUnit(unit),
      dockTrait.dockUnitAt(unit, dockNumber!),
      // Recomp UpdateBunker state 4/5: snap body to South, then Deselect + clear group.
      bunkerDock &&
        ((unit.direction = TANK_BUNKER_SOUTH_FACING),
        (() => {
          const selection = (
            this.game as {
              unitSelection?: {
                removeFromSelection(units: Iterable<object>): void;
                removeUnitsFromGroup?(units: Iterable<object>): void;
              };
            }
          ).unitSelection;
          selection?.removeFromSelection([unit]);
          selection?.removeUnitsFromGroup?.([unit]);
        })()),
      unit.isAircraft() &&
        unit.airportBoundTrait &&
        this.target.helipadTrait &&
        (unit.airportBoundTrait.preferredAirport = this.target),
      (this.dockingStatus = DockingStatus.Docked),
      !0
    );
  }

  isValidTarget(target: DockTarget, unit: DockableUnit): boolean {
    return target.isSpawned && this.game.areFriendly(target, unit);
  }

  findReachableQueueingTile(unit: DockableUnit): DockTile | undefined {
    const foundation = this.target.getFoundation();
    const tileCoordinates = new Vector2(this.target.tile.rx + foundation.width, this.target.tile.ry + foundation.height);
    const queueingTile = this.game.map.tiles.getByMapCoords(tileCoordinates.x, tileCoordinates.y);
    return queueingTile && this.isValidQueueingTile(queueingTile, unit)
      ? queueingTile
      : new RadialTileFinder(
          this.game.map.tiles,
          this.game.map.mapBounds,
          this.target.tile,
          this.target.getFoundation(),
          1,
          1,
          (tile) => this.isValidQueueingTile(tile, unit),
        ).getNextTile();
  }

  isValidQueueingTile(tile: DockTile, unit: DockableUnit): boolean {
    const fly = unit.rules.movementZone === MovementZone.Fly;
    const speedType = unit.rules.speedType;
    const infantry = unit.isInfantry();
    const islandIdMap =
      !fly && this.game.map.terrain.getPassableSpeed(unit.tile, speedType, infantry, unit.onBridge)
        ? this.game.map.terrain.getIslandIdMap(speedType, infantry)
        : void 0;
    return (
      (fly ||
        (islandIdMap?.get(tile, !1) === islandIdMap?.get(unit.tile, unit.onBridge) &&
          Math.abs(tile.z - this.target.tile.z) < 2 &&
          !tile.onBridgeLandType &&
          !this.game.map.terrain.findObstacles(
            {
              tile,
              onBridge: void 0,
            },
            unit,
          ).length)) &&
      !this.game.map.tileOccupation.isTileOccupiedBy(tile, this.target)
    );
  }
}
export const MoveToDockTask: typeof g = g;
export type MoveToDockTask = g;
