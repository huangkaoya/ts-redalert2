import { Task } from '../system/Task';
import { RangeHelper } from '../../unit/RangeHelper';
import type { RangeTileInput } from '../../unit/RangeHelper';
import { RadialTileFinder } from '../../../map/tileFinder/RadialTileFinder';
import { MoveTask, type MoveTask as MoveTaskInstance } from '../move/MoveTask';
import { TurnTask } from '../TurnTask';
import { WaitMinutesTask } from '../system/WaitMinutesTask';
import { HarvesterStatus } from '../../trait/HarvesterTrait';
import { TeleportMoveToRefineryTask } from './TeleportMoveToRefineryTask';
import { GatherOreTask } from './GatherOreTask';
import { CallbackTask } from '../system/CallbackTask';
import { MoveResult } from '../../trait/MoveTrait';
import { ZoneType } from '../../unit/ZoneType';
import { Vector2 } from '../../../math/Vector2';
import { settleNativeOreSlot } from '../../../ai/NativeSkirmishEconomy';
import { isReadyMiningDock } from './miningDockRules';
import type {
  HarvesterOreGame,
  RefineryTarget,
  RefineryTile,
  ReturnOreGame,
  ReturnOreMiner,
  ReturnOreRangeHelper,
} from './ReturnOreTaskTypes';
export type {
  RefineryDockTrait,
  RefineryFoundation,
  RefineryIslandMap,
  RefineryTarget,
  RefineryTile,
  ReturnOreGame,
  ReturnOreMap,
  ReturnOreMiner,
  ReturnOrePlayer,
  ReturnOreRangeHelper,
  ReturnOreTerrain,
} from './ReturnOreTaskTypes';

class n extends Task<ReturnOreMiner> {
  game: ReturnOreGame;
  forceTarget: RefineryTarget | undefined;
  resetLastOreSite: boolean;
  explicitOrder: boolean;
  rangeHelper: ReturnOreRangeHelper;
  target: RefineryTarget | undefined;
  reservedDockNumber: number | undefined;

  constructor(game: ReturnOreGame, forceTarget?: RefineryTarget, resetLastOreSite = !1, explicitOrder = !1) {
    (super(),
      (this.game = game),
      (this.forceTarget = forceTarget),
      (this.resetLastOreSite = resetLastOreSite),
      (this.explicitOrder = explicitOrder),
      (this.useChildTargetLines = !0),
      (this.preventOpportunityFire = !1),
      (this.rangeHelper = new RangeHelper(game.map.tileOccupation)));
  }

  private pushMoveChild(task: MoveTaskInstance): void {
    this.children.push(task);
  }

  onStart(miner: ReturnOreMiner): void {
    if (!miner.isVehicle() || !miner.harvesterTrait) throw new Error(`Unit ${miner.name} is not a harvester.`);
    ((miner.harvesterTrait.status = HarvesterStatus.MovingToRefinery),
      this.resetLastOreSite && (miner.harvesterTrait.lastOreSite = void 0));
  }

  onEnd(miner: ReturnOreMiner): void {
    (this.target?.isSpawned && (this.target.dockTrait.undockUnit(miner), this.target.dockTrait.unreserveDockForUnit(miner)),
      miner.harvesterTrait.status !== HarvesterStatus.LookingForRefinery &&
        (miner.harvesterTrait.status = HarvesterStatus.Idle));
  }

  onTick(miner: ReturnOreMiner): boolean {
    if (this.isCancelling()) return !0;
    const harvesterTrait = miner.harvesterTrait;
    if (harvesterTrait.status === HarvesterStatus.LookingForRefinery) return !0;
    if (harvesterTrait.status === HarvesterStatus.MovingToRefinery) {
      if (
        !this.target ||
        !this.isValidTargetRefinery(this.target, miner) ||
        miner.tile !== this.findRefineryDockingTile(this.target)
      ) {
        if (this.forceTarget && !this.isValidTargetRefinery(this.forceTarget, miner)) this.forceTarget = undefined;
        const refinery = this.forceTarget ?? this.findClosestReachableRefinery(miner);
        if (!refinery) return ((harvesterTrait.status = HarvesterStatus.LookingForRefinery), !0);
        if (this.target !== refinery) {
          this.target?.dockTrait.unreserveDockForUnit(miner);
          this.reservedDockNumber = undefined;
          this.target = refinery;
        }
      }
      let dockNumber = this.target.dockTrait.getFirstAvailableDockNumber();
      let missingReservedDock = !1;
      void 0 === dockNumber &&
        ((dockNumber = this.target.dockTrait.getFirstEmptyDockNumber()),
        void 0 !== dockNumber && (missingReservedDock = !this.target.dockTrait.hasReservedDockForUnit(miner)));
      const dockingTile = this.findRefineryDockingTile(this.target);
      const distance = this.rangeHelper.tileDistance(miner, dockingTile);
      if (
        void 0 === dockNumber ||
        missingReservedDock ||
        (distance > this.game.rules.general.harvesterTooFarDistance && !this.explicitOrder)
      ) {
        const queueingTile = this.findReachableQueueingTile(miner);
        return queueingTile
          ? (miner.tile !== queueingTile &&
              (miner.rules.teleporter
                ? this.children.push(
                    new TeleportMoveToRefineryTask(this.game, dockingTile, queueingTile, () =>
                      this.chronoMinerCanTeleport(miner, dockingTile, this.target!),
                    ),
                  )
                : this.pushMoveChild(new MoveTask(this.game, queueingTile, !1)),
              this.children.push(
                new CallbackTask(() => {
                  miner.moveTrait.lastMoveResult === MoveResult.Fail
                    ? (harvesterTrait.status = HarvesterStatus.LookingForRefinery)
                    : miner.moveTrait.lastMoveResult === MoveResult.CloseEnough
                      ? this.children.push(new WaitMinutesTask(5 / 60))
                      : miner.moveTrait.lastMoveResult === MoveResult.Success &&
                        this.children.push(new WaitMinutesTask(2 / 60));
                }),
              )),
            !1)
          : ((harvesterTrait.status = HarvesterStatus.LookingForRefinery), !0);
      }
      if (
        (this.target.dockTrait.hasReservedDockForUnit(miner) || this.target.dockTrait.reserveDockAt(miner, dockNumber),
        void 0 === this.reservedDockNumber &&
          (this.reservedDockNumber = this.target.dockTrait.getReservedDockForUnit(miner)),
        miner.tile !== dockingTile)
      )
        return (
          miner.rules.teleporter
            ? this.children.push(
                new TeleportMoveToRefineryTask(this.game, dockingTile, void 0, () =>
                  this.chronoMinerCanTeleport(miner, dockingTile, this.target!),
                ),
              )
            : this.pushMoveChild(
                new MoveTask(this.game, dockingTile, !1, {
                  closeEnoughTiles: 0,
                  strictCloseEnough: !0,
                }),
              ),
          this.children.push(
            new CallbackTask(() => {
              miner.moveTrait.lastMoveResult === MoveResult.Fail &&
                (harvesterTrait.status = HarvesterStatus.LookingForRefinery);
            }),
          ),
          !1
        );
      harvesterTrait.status = HarvesterStatus.Docking;
    }
    if (!this.isValidTargetRefinery(this.target!, miner))
      return ((harvesterTrait.status = HarvesterStatus.MovingToRefinery), (this.forceTarget = void 0), this.onTick(miner));
    if (harvesterTrait.status === HarvesterStatus.Docking) {
      if (270 !== miner.direction) return (this.children.push(new TurnTask(270)), !1);
      (this.target!.dockTrait.dockUnitAt(miner, this.reservedDockNumber!),
        (this.reservedDockNumber = void 0),
        (harvesterTrait.status = HarvesterStatus.PreparingToUnload));
    }
    if (harvesterTrait.status === HarvesterStatus.PreparingToUnload)
      return (
        (this.preventOpportunityFire = !0),
        this.children.push(new WaitMinutesTask(2 / 60)),
        (harvesterTrait.status = HarvesterStatus.Unloading),
        !1
      );
    if (harvesterTrait.status !== HarvesterStatus.Unloading) return !1;
    const bails = harvesterTrait.getBails();
    const owner = this.target!.owner;
    const stockComputer = owner.aiFamily === 'scenarioScript' && !!owner.aiTriggerDifficulty;
    if (this.game.usesStockResourceEconomy || stockComputer) {
      if (bails.length) {
        const [type, count] = bails.sort(([left], [right]) => left - right)[0];
        settleNativeOreSlot(owner, this.game.rules.general, count, this.game.rules.getTiberium(type).value);
        harvesterTrait.unloadBails(type);
        if (bails.length > 1) return false;
      }
    } else {
      const storedValue = bails.reduce((total, [type, count]) => total + count * this.game.rules.getTiberium(type).value, 0);
      const credits = storedValue + this.getLegacyPurifierBonus(owner, storedValue);
      owner.credits += credits;
      owner.creditsGained += credits;
    }
    return (
      harvesterTrait.empty(),
      1 === miner.unitOrderTrait.getTasks().length &&
        miner.unitOrderTrait.addTask(new GatherOreTask(this.game as HarvesterOreGame)),
      !0
    );
  }

  private getLegacyPurifierBonus(owner: RefineryTarget['owner'], storedValue: number): number {
    const purifierCount = [...owner.buildings].filter(
      (building) => building.rules.orePurifier && (!building.poweredTrait || !owner.powerTrait?.isLowPower()),
    ).length;
    return purifierCount * Math.floor(storedValue * this.game.rules.general.purifierBonus);
  }

  isValidTargetRefinery(target: RefineryTarget, miner: ReturnOreMiner): boolean {
    return isReadyMiningDock(target, miner.rules.dock) && !!target.dockTrait && this.game.areFriendly(target, miner);
  }

  findClosestReachableRefinery(miner: ReturnOreMiner): RefineryTarget | undefined {
    const rangeHelper = this.rangeHelper;
    const air = miner.zone === ZoneType.Air;
    const speedType = miner.rules.speedType;
    const infantry = miner.isInfantry();
    const islandIdMap =
      !air && this.game.map.terrain.getPassableSpeed(miner.tile, speedType, infantry, miner.onBridge)
        ? this.game.map.terrain.getIslandIdMap(speedType, infantry)
        : void 0;
    const islandId = islandIdMap?.get(miner.tile, miner.onBridge);
    const refineries = [...miner.owner.buildings]
      .filter(
        (building) =>
          this.isValidTargetRefinery(building, miner) &&
          (air || miner.rules.teleporter ||
            (islandId !== undefined && islandIdMap?.get(this.findRefineryDockingTile(building), false) === islandId)),
      )
      .sort((left, right) => rangeHelper.distance2(miner, left) - rangeHelper.distance2(miner, right));
    const closest = refineries[0];
    const available = refineries.find((refinery) => 0 < refinery.dockTrait.getAvailableDockCount());
    return !available ||
      (closest &&
        rangeHelper.tileDistance(miner, available.centerTile) - rangeHelper.tileDistance(miner, closest.centerTile) >
          this.game.rules.general.harvesterTooFarDistance)
      ? closest
      : available;
  }

  findReachableQueueingTile(miner: ReturnOreMiner): RefineryTile | undefined {
    if (this.target!.art.queueingCell) {
      const queueCoordinates = new Vector2(this.target!.tile.rx, this.target!.tile.ry).add(this.target!.art.queueingCell);
      const queueingTile = this.game.map.tiles.getByMapCoords(queueCoordinates.x, queueCoordinates.y);
      if (queueingTile && this.isValidQueueingTile(queueingTile, miner)) return queueingTile;
    }
    return new RadialTileFinder(
      this.game.map.tiles,
      this.game.map.mapBounds,
      this.target!.tile,
      this.target!.getFoundation(),
      1,
      1,
      (tile) => this.isValidQueueingTile(tile, miner),
    ).getNextTile();
  }

  isValidQueueingTile(tile: RefineryTile, miner: ReturnOreMiner): boolean {
    const air = miner.zone === ZoneType.Air;
    const speedType = miner.rules.speedType;
    const infantry = miner.isInfantry();
    const islandIdMap =
      !air && this.game.map.terrain.getPassableSpeed(miner.tile, speedType, infantry, miner.onBridge)
        ? this.game.map.terrain.getIslandIdMap(speedType, infantry)
        : void 0;
    const islandId = islandIdMap?.get(miner.tile, miner.onBridge);
    return (
      air ||
      (islandId !== undefined && islandIdMap?.get(tile, false) === islandId &&
        Math.abs(tile.z - this.target!.tile.z) < 2 &&
        !tile.onBridgeLandType)
    );
  }

  findRefineryDockingTile(refinery: RefineryTarget): RefineryTile {
    const tile = {
      x: refinery.tile.rx + refinery.getFoundation().width - 1,
      y: refinery.tile.ry + Math.floor(refinery.getFoundation().height / 2),
    };
    return this.game.map.tiles.getByMapCoords(tile.x, tile.y)!;
  }

  chronoMinerCanTeleport(miner: ReturnOreMiner, tile: RefineryTile, refinery: RefineryTarget): boolean {
    const distance = this.rangeHelper.tileDistance(miner, tile);
    return (
      !(!this.forceTarget && distance > this.game.rules.general.chronoHarvTooFarDistance) &&
      !(distance <= 1) &&
      !!this.isValidTargetRefinery(refinery, miner) &&
      !(0 === refinery.dockTrait.getAvailableDockCount() && !refinery.dockTrait.hasReservedDockForUnit(miner))
    );
  }
}
export const ReturnOreTask: typeof n = n;
export type ReturnOreTask = InstanceType<typeof n>;
