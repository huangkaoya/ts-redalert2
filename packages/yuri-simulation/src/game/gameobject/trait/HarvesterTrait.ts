import { TiberiumType } from '../../../engine/type/TiberiumType';
import { GameSpeed } from '../../GameSpeed';
import * as GatherOreTaskModule from '../task/harvester/GatherOreTask';
import * as ReturnOreTaskModule from '../task/harvester/ReturnOreTask';
import type { OreTile } from '../task/harvester/GatherOreTaskTypes';
import type { HarvesterOreGame } from '../task/harvester/ReturnOreTaskTypes';
import { isReadyMiningDock, type MiningDockBuilding } from '../task/harvester/miningDockRules';
import { LandType } from '../../type/LandType';
import { OrderType } from '../../order/OrderType';
import { NotifyOrder } from './interface/NotifyOrder';
import { NotifyOwnerChange } from './interface/NotifyOwnerChange';
import { NotifySpawn } from './interface/NotifySpawn';
import { NotifyTeleport } from './interface/NotifyTeleport';
import { NotifyTick } from './interface/NotifyTick';

// GatherOre↔HarvesterStatus value cycle: lazy namespace read; typed export const needs no castBridge.
const getGatherOreTask = () => GatherOreTaskModule.GatherOreTask;
const getReturnOreTask = () => ReturnOreTaskModule.ReturnOreTask;

export interface HarvesterPlayer {
  buildings: Iterable<MiningDockBuilding>;
  isAi?: boolean;
  isCombatant(): boolean;
}

export interface HarvesterUnit<Tile extends HarvesterTile = HarvesterTile, Player extends HarvesterPlayer = HarvesterPlayer> {
  attackTrait?: {
    increasePassiveScanCooldown(value: number): void;
  };
  locomotorLiftTrait?: { isLifted(): boolean };
  isDestroyed?: boolean;
  isSpawned?: boolean;
  moveTrait?: { isDisabled(): boolean };
  warpedOutTrait?: { isActive(): boolean };
  owner: Player;
  rules: {
    dock?: readonly string[];
    teleporter: boolean;
  };
  tile: Tile;
  unitOrderTrait: {
    addTask(task: unknown): void;
    hasTasks(): boolean;
    isIdle(): boolean;
  };
}

export interface HarvesterTile {
  landType: LandType;
}

/** Engine Game satisfies Gather+Return ore contracts; afterTick/alliances are trait-local. */
export interface HarvesterGame extends HarvesterOreGame {
  afterTick(callback: () => void): void;
  alliances: {
    areAllied(first: HarvesterPlayer, second: HarvesterPlayer): boolean;
  };
  gameOpts?: {
    campaignId?: string;
    gameMode?: number;
  };
}

function isScenarioHarvesterSession(game: HarvesterGame): boolean {
  return Boolean(game.gameOpts?.campaignId) || game.gameOpts?.gameMode === 10;
}

export enum HarvesterStatus {
  Idle,
  LookingForOreSite,
  MovingToOreSite,
  Harvesting,
  LookingForRefinery,
  MovingToRefinery,
  Docking,
  PreparingToUnload,
  Unloading,
  WaitingForMiningDock,
}

export class HarvesterTrait<Tile extends OreTile = OreTile, Player extends HarvesterPlayer = HarvesterPlayer> {
  private readonly bails = new Map<TiberiumType, number>();
  private _gems = 0;
  private _ore = 0;
  autoGatherOnNextIdle = false;
  private autoGatherScheduleId = 0;
  private harvestQueuedOnLocomotorRestore = false;
  lastGatherExplicit = false;
  lastOreSite: Tile | undefined;
  status = HarvesterStatus.Idle;
  ticksSinceLastOreCheck = 0;
  ticksSinceLastRefineryCheck = 0;

  constructor(private readonly storage: number) {}

  get ore(): number {
    return this._ore;
  }

  get gems(): number {
    return this._gems;
  }

  addBails(type: TiberiumType, amount: number): void {
    this.bails.set(type, (this.bails.get(type) ?? 0) + amount);
    if (type === TiberiumType.Gems) this._gems += amount;
    else this._ore += amount;
  }

  getBails(): [TiberiumType, number][] {
    return [...this.bails.entries()];
  }

  unloadBails(type: TiberiumType): void {
    const amount = this.bails.get(type) ?? 0;
    this.bails.delete(type);
    if (type === TiberiumType.Gems) this._gems -= amount;
    else this._ore -= amount;
  }

  canFindMiningDock(miner: { owner: Player; rules: { dock?: readonly string[] } }): boolean {
    for (const building of miner.owner.buildings) {
      if (isReadyMiningDock(building, miner.rules.dock)) return true;
    }
    return false;
  }

  private queueAutoGatherAfterOwnershipSettles(
    gameObject: HarvesterUnit<Tile, Player>,
    game: HarvesterGame,
    deliverCapturedCargo = false,
  ): void {
    const expectedOwner = gameObject.owner;
    const scheduleId = ++this.autoGatherScheduleId;
    game.afterTick(() => {
      // ChangeHouseAll transfers a House one object at a time. The harvester
      // can therefore receive NotifyOwnerChange before the refinery in the
      // same batch has moved to its new owner. Running at the game post-tick
      // boundary observes the completed batch and queues the economy mission
      // behind any Scenario Team mission created by that same trigger. A real
      // player order invalidates this pending automatic restart.
      if (
        this.autoGatherScheduleId === scheduleId &&
        gameObject.owner === expectedOwner &&
        expectedOwner.isCombatant()
      ) {
        if (deliverCapturedCargo && (gameObject.isDestroyed || gameObject.isSpawned === false)) return;
        if (!this.canFindMiningDock(gameObject)) {
          if (deliverCapturedCargo) this.status = this.isEmpty()
            ? HarvesterStatus.WaitingForMiningDock : HarvesterStatus.LookingForRefinery;
          return;
        }
        const MiningTask = deliverCapturedCargo && !this.isEmpty() ? getReturnOreTask() : getGatherOreTask();
        gameObject.unitOrderTrait.addTask(new MiningTask(game));
      }
    });
  }

  restartAfterHostileCapture(gameObject: HarvesterUnit<Tile, Player>, game: HarvesterGame): void {
    this.interruptForLocomotorOverride();
    this.queueAutoGatherAfterOwnershipSettles(gameObject, game, true);
  }

  [NotifySpawn.onSpawn](gameObject: HarvesterUnit<Tile, Player>, game: HarvesterGame): void {
    if (gameObject.owner.isCombatant()) {
      // Ordinary matches retain the original eager economy behavior. Campaign
      // utility Houses can instead own a preplaced harvester without a
      // refinery, so their autonomy waits for the source trigger/ownership
      // transaction to provide one.
      if (isScenarioHarvesterSession(game)) this.queueAutoGatherAfterOwnershipSettles(gameObject, game);
      else
        game.afterTick(() => {
          gameObject.unitOrderTrait.addTask(new (getGatherOreTask())(game));
        });
      gameObject.attackTrait?.increasePassiveScanCooldown(1);
    }
  }

  [NotifyOwnerChange.onChange](gameObject: HarvesterUnit<Tile, Player>, previousOwner: Player, game: HarvesterGame): void {
    this.harvestQueuedOnLocomotorRestore = false;
    if (this.status === HarvesterStatus.WaitingForMiningDock) this.status = HarvesterStatus.Idle;
    if (isScenarioHarvesterSession(game)) {
      if (gameObject.owner.isCombatant()) this.queueAutoGatherAfterOwnershipSettles(gameObject, game);
    } else if (
      (!previousOwner.isCombatant() && gameObject.owner.isCombatant()) ||
      game.alliances.areAllied(gameObject.owner, previousOwner)
    )
      game.afterTick(() => {
        gameObject.unitOrderTrait.addTask(new (getGatherOreTask())(game));
      });
  }

  [NotifyTick.onTick](gameObject: HarvesterUnit<Tile, Player>, game: HarvesterGame): void {
    if (gameObject.locomotorLiftTrait?.isLifted() || gameObject.warpedOutTrait?.isActive() ||
      gameObject.moveTrait?.isDisabled()) return;
    if (this.harvestQueuedOnLocomotorRestore) {
      this.harvestQueuedOnLocomotorRestore = false;
      if (gameObject.unitOrderTrait.isIdle()) {
        gameObject.unitOrderTrait.addTask(new (this.isFull() ? getReturnOreTask() : getGatherOreTask())(game));
      }
      return;
    }
    if (this.status === HarvesterStatus.WaitingForMiningDock || this.status === HarvesterStatus.LookingForRefinery) {
      if (this.ticksSinceLastRefineryCheck++ > 5 * GameSpeed.BASE_TICKS_PER_SECOND) {
        this.ticksSinceLastRefineryCheck = 0;
        if (!gameObject.unitOrderTrait.isIdle()) return;
        if (this.canFindMiningDock(gameObject) || this.lastGatherExplicit) {
          const wasGathering = this.status === HarvesterStatus.WaitingForMiningDock;
          const task = wasGathering && !this.isFull() ? new (getGatherOreTask())(game) : new (getReturnOreTask())(game);
          gameObject.unitOrderTrait.addTask(task);
        } else if (!gameObject.owner.isAi) {
          this.status = HarvesterStatus.Idle;
        }
      }
    } else if (this.status === HarvesterStatus.LookingForOreSite) {
      if (this.ticksSinceLastOreCheck++ > 20 * GameSpeed.BASE_TICKS_PER_SECOND) {
        this.ticksSinceLastOreCheck = 0;
        if (!gameObject.unitOrderTrait.hasTasks()) gameObject.unitOrderTrait.addTask(new (getGatherOreTask())(game));
      }
    } else if (
      this.status === HarvesterStatus.Idle &&
      this.autoGatherOnNextIdle &&
      gameObject.unitOrderTrait.isIdle() &&
      gameObject.tile.landType === LandType.Tiberium
    ) {
      this.autoGatherOnNextIdle = false;
      gameObject.unitOrderTrait.addTask(new (getGatherOreTask())(game, gameObject.tile, true));
    }
  }

  [NotifyTeleport.onBeforeTeleport](
    gameObject: HarvesterUnit<Tile, Player>,
    game: HarvesterGame,
    teleported: boolean,
    preserveMoveTask: boolean,
  ): void {
    if (preserveMoveTask || !gameObject.owner.isCombatant()) return;
    this.status = HarvesterStatus.Idle;
    this.lastOreSite = undefined;
    if (teleported && gameObject.rules.teleporter)
      game.afterTick(() => {
        gameObject.unitOrderTrait.addTask(new (this.isFull() ? getReturnOreTask() : getGatherOreTask())(game));
      });
  }

  [NotifyOrder.onPush](_gameObject: HarvesterUnit<Tile, Player>, orderType: OrderType): void {
    this.autoGatherScheduleId++;
    this.harvestQueuedOnLocomotorRestore = false;
    this.autoGatherOnNextIdle = [OrderType.AttackMove, OrderType.Move, OrderType.ForceMove, OrderType.Scatter].includes(orderType);
    if ([HarvesterStatus.LookingForRefinery, HarvesterStatus.LookingForOreSite, HarvesterStatus.WaitingForMiningDock]
      .includes(this.status)) this.status = HarvesterStatus.Idle;
  }

  interruptForLocomotorOverride(): void {
    this.autoGatherScheduleId++;
    this.autoGatherOnNextIdle = false;
    this.harvestQueuedOnLocomotorRestore = false;
    this.lastGatherExplicit = false;
    this.lastOreSite = undefined;
    this.status = HarvesterStatus.Idle;
    this.ticksSinceLastOreCheck = 0;
    this.ticksSinceLastRefineryCheck = 0;
  }

  queueHarvestAfterLocomotorRestore(): void {
    this.harvestQueuedOnLocomotorRestore = true;
  }

  isFull(): boolean {
    return this.ore + this.gems >= this.storage;
  }

  isEmpty(): boolean {
    return !this.ore && !this.gems;
  }

  empty(): void {
    this.bails.clear();
    this._ore = this._gems = 0;
  }

  getHash(): number {
    return 100 * this.ore + this.gems;
  }

  debugGetState(): { ore: number; gems: number } {
    return { ore: this.ore, gems: this.gems };
  }
}
