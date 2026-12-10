import { Task } from '../system/Task';
import { RadialTileFinder } from '../../../map/tileFinder/RadialTileFinder';
import { HarvesterStatus } from '../../trait/HarvesterTrait';
import { LandType } from '../../../type/LandType';
import { MoveTask, type MoveTask as MoveTaskInstance } from '../move/MoveTask';
import { TiberiumTrait } from '../../trait/TiberiumTrait';
import { WaitMinutesTask } from '../system/WaitMinutesTask';
import { ReturnOreTask } from './ReturnOreTask';
import type { ReturnOreGame } from './ReturnOreTaskTypes';
import { RangeHelper } from '../../unit/RangeHelper';
import { CallbackTask } from '../system/CallbackTask';
import { MoveResult } from '../../trait/MoveTrait';
import { MovementZone } from '../../../type/MovementZone';
import type {
  GatherOreGame,
  GatherOreMiner,
  OreOverlay,
  OreRefinery,
  OreTile,
} from './GatherOreTaskTypes';

export type {
  GatherOreGame,
  GatherOreMap,
  GatherOreMiner,
  GatherOreTerrain,
  OreIslandMap,
  OreOverlay,
  OrePlayer,
  OreRefinery,
  OreTile,
  OreTiberiumTrait,
} from './GatherOreTaskTypes';

const oreTileDirections = [
  [8, 5, 6],
  [3, 0, 2],
  [7, 4, 1],
];

function isOreOverlay(object: OreOverlay | OreRefinery): object is OreOverlay {
  const overlay = object as Partial<OreOverlay>;
  return overlay.isOverlay?.() === true && overlay.isTiberium?.() === true;
}

function isOreRefinery(object: OreOverlay | OreRefinery): object is OreRefinery {
  const refinery = object as Partial<OreRefinery>;
  return refinery.isBuilding?.() === true && refinery.rules?.refinery === true;
}

class h extends Task<GatherOreMiner> {
  game: GatherOreGame;
  initialTarget: OreTile | undefined;
  explicitOrder: boolean;
  forceMoveTried: boolean;
  rangeHelper: RangeHelper;
  scanNearRadius: number;
  scanFarRadius: number;
  target: OreTile | undefined;

  constructor(game: GatherOreGame, initialTarget?: OreTile, explicitOrder = !1) {
    (super(),
      (this.game = game),
      (this.initialTarget = initialTarget),
      (this.explicitOrder = explicitOrder),
      (this.forceMoveTried = !1),
      (this.useChildTargetLines = !0),
      (this.preventOpportunityFire = !1),
      (this.rangeHelper = new RangeHelper(game.map.tileOccupation)),
      (this.scanNearRadius = game.rules.ai.tiberiumNearScan),
      (this.scanFarRadius = game.rules.ai.tiberiumFarScan));
  }

  private pushMoveChild(task: MoveTaskInstance): void {
    this.children.push(task);
  }

  onStart(miner: GatherOreMiner): void {
    if (!miner.isVehicle() || !miner.harvesterTrait) throw new Error(`Unit ${miner.name} is not a harvester.`);
    ((miner.harvesterTrait.status = HarvesterStatus.MovingToOreSite),
      (miner.harvesterTrait.lastGatherExplicit = this.explicitOrder));
  }

  onEnd(miner: GatherOreMiner): void {
    if (miner.harvesterTrait.status !== HarvesterStatus.LookingForOreSite &&
      miner.harvesterTrait.status !== HarvesterStatus.WaitingForMiningDock) {
      miner.harvesterTrait.status = HarvesterStatus.Idle;
    }
  }

  onTick(miner: GatherOreMiner): boolean {
    if (this.isCancelling()) return !0;
    const harvesterTrait = miner.harvesterTrait;
    if (miner.owner.isAi && !this.explicitOrder && !harvesterTrait.canFindMiningDock(miner)) {
      // The AI harvest mission waits in Guard for a compatible refinery and keeps its load.
      harvesterTrait.status = HarvesterStatus.WaitingForMiningDock;
      harvesterTrait.ticksSinceLastRefineryCheck = 0;
      return true;
    }
    if (harvesterTrait.status === HarvesterStatus.MovingToOreSite) {
      let previousTarget = this.target;
      ((this.target = this.findClosestReachableOreSite(
        miner,
        this.target || this.initialTarget?.landType !== LandType.Tiberium
          ? (harvesterTrait.lastOreSite ?? miner.tile)
          : this.initialTarget,
        !0,
      )),
        (harvesterTrait.lastOreSite = this.target),
        !this.target);
      if (!this.target) {
        if (!harvesterTrait.isEmpty() && harvesterTrait.canFindMiningDock(miner) && this.returnOreIfPossible(miner)) {
          return true;
        }
        harvesterTrait.status = HarvesterStatus.LookingForOreSite;
        const refinery = this.getRefineryOnTile(miner.tile);
        if (refinery && 1 === miner.unitOrderTrait.getTasks().length) {
          const fly = miner.rules.movementZone === MovementZone.Fly;
          const tile = new RadialTileFinder(
            this.game.map.tiles,
            this.game.map.mapBounds,
            refinery.tile,
            refinery.getFoundation(),
            1,
            5,
            (candidate) =>
              fly ||
              (0 < this.game.map.terrain.getPassableSpeed(candidate, miner.rules.speedType, miner.isInfantry(), !1) &&
                Math.abs(candidate.z - miner.tile.z) < 2 &&
                !this.game.map.terrain.findObstacles(
                  {
                    tile: candidate,
                    onBridge: void 0,
                  },
                  miner,
                ).length),
          ).getNextTile();
          tile &&
            miner.unitOrderTrait.addTasks(
              new MoveTask(this.game, tile, !1),
              new CallbackTask(() => {
                [MoveResult.Success, MoveResult.CloseEnough, MoveResult.Cancel].includes(
                  miner.moveTrait.lastMoveResult!,
                ) || this.children.push(new WaitMinutesTask(1 / 60));
              }),
            );
        }
        return !0;
      }
      const closeEnough = this.game.rules.general.closeEnough;
      const isCloseEnough = previousTarget && this.rangeHelper.tileDistance(miner.tile, this.target) <= closeEnough;
      if (!(miner.tile === this.target || (miner.tile.landType === LandType.Tiberium && isCloseEnough))) {
        if (miner.tile !== this.target && isCloseEnough && miner.tile.landType !== LandType.Tiberium) {
          const nearbyTarget = this.findClosestReachableOreSite(miner, miner.tile, !1, !0);
          if (nearbyTarget) ((this.target = nearbyTarget), (harvesterTrait.lastOreSite = this.target));
          else {
            if (!this.forceMoveTried)
              return (
                (this.forceMoveTried = !0),
                this.pushMoveChild(
                  new MoveTask(this.game, this.target, !1, {
                    closeEnoughTiles: 0,
                    strictCloseEnough: !0,
                  }),
                ),
                !1
              );
            if (!harvesterTrait.isEmpty()) return (this.returnOreIfPossible(miner), !0);
            ((this.forceMoveTried = !1), (this.target = this.findClosestReachableOreSite(miner, miner.tile, !0, !0)));
            if (!this.target) return ((harvesterTrait.status = HarvesterStatus.LookingForOreSite), !0);
            harvesterTrait.lastOreSite = this.target;
          }
        }
        return (
          this.pushMoveChild(
            new MoveTask(this.game, this.target, !1, {
              closeEnoughTiles: closeEnough,
            }),
          ),
          this.children.push(
            new CallbackTask(() => {
              [MoveResult.Success, MoveResult.CloseEnough, MoveResult.Cancel].includes(
                miner.moveTrait.lastMoveResult!,
              ) || this.children.push(new WaitMinutesTask(5 / 60));
            }),
          ),
          !1
        );
      }
      ((this.target = miner.tile),
        (harvesterTrait.lastOreSite = this.target),
        (harvesterTrait.status = HarvesterStatus.Harvesting),
        (this.forceMoveTried = !1));
    }
    if (harvesterTrait.status !== HarvesterStatus.Harvesting) return !1;
    if (harvesterTrait.isFull()) return (this.returnOreIfPossible(miner), !0);
    const ore = this.game.map.getObjectsOnTile(miner.tile).find(isOreOverlay);
    if (!ore)
      return this.findClosestReachableOreSite(miner, miner.tile, !1) || harvesterTrait.isEmpty()
        ? ((harvesterTrait.status = HarvesterStatus.MovingToOreSite), this.onTick(miner))
        : (this.returnOreIfPossible(miner), !0);
    const tiberiumTrait = ore.traits.get(TiberiumTrait);
    const bail = tiberiumTrait.collectBail();
    return (
      tiberiumTrait.getBailCount() || this.game.unspawnObject(ore),
      void 0 === bail || harvesterTrait.addBails(bail, 1),
      harvesterTrait.canFindMiningDock(miner) || this.explicitOrder)
      ? (this.children.push(new WaitMinutesTask(1 / 60)), !1)
      : !0;
  }

  findClosestReachableOreSite(miner: GatherOreMiner, startTile: OreTile, forceNear = !1, forceMove = !1): OreTile | undefined {
    const fly = miner.rules.movementZone === MovementZone.Fly;
    const speedType = miner.rules.speedType;
    const infantry = miner.isInfantry();
    const islandIdMap =
      !fly && this.game.map.terrain.getPassableSpeed(miner.tile, speedType, infantry, miner.onBridge)
        ? this.game.map.terrain.getIslandIdMap(speedType, infantry)
        : void 0;
    const islandId = islandIdMap?.get(miner.tile, miner.onBridge);
    const isCandidate = (tile: OreTile): boolean =>
      tile.landType === LandType.Tiberium &&
      islandIdMap?.get(tile, !1) === islandId &&
      (!forceMove ||
        fly ||
        !this.game.map.terrain.findObstacles(
          {
            tile,
            onBridge: void 0,
          },
          miner,
        ).length);
    if (isCandidate(startTile)) return startTile;
    let distance = 1;
    if (!forceNear) {
      const finder = new RadialTileFinder(
        this.game.map.tiles,
        this.game.map.mapBounds,
        startTile,
        {
          width: 1,
          height: 1,
        },
        distance,
        distance,
        isCandidate,
      );
      const tiles: OreTile[] = [];
      let tile: OreTile | undefined;
      for (; (tile = finder.getNextTile()); ) tiles.push(tile);
      if (tiles.length) {
        const oreTiles = tiles.map((candidate) => {
          const ore = this.game.map.getObjectsOnTile(candidate).find(isOreOverlay);
          if (!ore) throw new Error(`Ore should exist on tile ${candidate.rx},${candidate.ry} b/c of landType`);
          const tiberiumTrait = ore.traits.get(TiberiumTrait);
          return {
            tile: candidate,
            ore,
            tiberiumTrait,
          };
        });
        return (
          oreTiles.sort(
            (left, right) =>
              1e5 * (right.tiberiumTrait.rules.value - left.tiberiumTrait.rules.value) +
              1e3 * (right.ore.value - left.ore.value) +
              (oreTileDirections[1 + right.tile.ry - startTile.ry][1 + right.tile.rx - startTile.rx] -
                oreTileDirections[1 + left.tile.ry - startTile.ry][1 + left.tile.rx - startTile.rx]),
          ),
          oreTiles[0].tile
        );
      }
      distance = 2;
    }
    const maxDistance = forceNear ? this.scanFarRadius : this.scanNearRadius;
    return new RadialTileFinder(
      this.game.map.tiles,
      this.game.map.mapBounds,
      startTile,
      {
        width: 1,
        height: 1,
      },
      distance,
      maxDistance,
      isCandidate,
    ).getNextTile();
  }

  getRefineryOnTile(tile: OreTile): OreRefinery | undefined {
    return this.game.map.getObjectsOnTile(tile).find(isOreRefinery);
  }

  returnOreIfPossible(miner: GatherOreMiner): boolean {
    if (miner.unitOrderTrait.getTasks().length !== 1) return false;
    miner.unitOrderTrait.addTask(new ReturnOreTask(this.game as GatherOreGame & ReturnOreGame));
    return true;
  }

  getTargetLinesConfig(_miner: GatherOreMiner): { pathNodes: Array<{ tile: OreTile; onBridge: undefined }> } {
    return {
      pathNodes: this.initialTarget
        ? [
            {
              tile: this.initialTarget,
              onBridge: void 0,
            },
          ]
        : [],
    };
  }
}
export const GatherOreTask: typeof h = h;
export type GatherOreTask = InstanceType<typeof h>;
