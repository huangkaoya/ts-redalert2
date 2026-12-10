import { ObjectType } from '../../engine/type/ObjectType';
import { clamp, floorTo } from '../../util/math';
import { InsufficientFundsEvent } from '../event/InsufficientFundsEvent';
import { GameSpeed } from '../GameSpeed';
import { GameMath } from '../math/GameMath';
import { NATIVE_FACTORY_STAGES, QueueStatus, type ProductionQueueItem } from '../player/production/ProductionQueue';
import type { ProductionFactoryBuilding } from '../player/production/Production';
import { PowerLevel } from '../player/trait/PowerTrait';
import { FactoryType } from '../rules/TechnoRules';
import { NotifyOwnerChange } from './interface/NotifyOwnerChange';
import { NotifyPower } from './interface/NotifyPower';
import { NotifySpawn } from './interface/NotifySpawn';
import { NotifyTick } from './interface/NotifyTick';
import { NotifyUnspawn } from './interface/NotifyUnspawn';
import { multiplyChopped, nativeHouseCategory, readNativeFloat, readNativeScalar, roundNativeFloat, type NativeHouseDifficultyProfile } from '../ai/NativeHouseDifficulty';
import type { IniSection } from '../../data/IniSection';

type FactoryTypeValue = number;

export interface ProductionObjectRules {
  name: string;
  owner: unknown[];
}

export interface ProductionItemRules extends ProductionObjectRules {
  buildTimeMultiplier: number;
  wall: boolean;
  cost?: number;
  type?: number;
  buildCat?: number;
  ini?: Pick<IniSection, 'getString' | 'getBool'>;
}

export interface ProductionQueue<Rules extends ProductionItemRules = ProductionItemRules> {
  maxSize: number;
  status: QueueStatus;
  type: unknown;
  onUpdate?: { subscribe(listener: () => void): unknown };
  getAll(): ProductionQueueItem<Rules>[];
  getFirst(): ProductionQueueItem<Rules> | undefined;
  notifyUpdated(): void;
  pop(rules: Rules, quantity: number): void;
  getNativeFactoryJob?(factoryId: number): ProductionQueueItem<Rules> | undefined;
  reserveNativeFactoryJob?(factoryId: number, canProduce: (item: ProductionQueueItem<Rules>) => boolean): ProductionQueueItem<Rules> | undefined;
  notifyNativeProgress?(): void;
}

export interface ProductionRules<Rules extends ProductionObjectRules = ProductionObjectRules> {
  ini?: { getSection(name: string): IniSection | undefined };
  aircraftRules: Map<unknown, Rules>;
  buildingRules: Map<unknown, Rules>;
  general: {
    buildSpeed: number;
    lowPowerPenaltyModifier: number;
    maxLowPowerProductionSpeed: number;
    minLowPowerProductionSpeed: number;
    multipleFactory: number;
    padAircraft: string[];
    wallBuildSpeedCoefficient: number;
  };
  infantryRules: Map<unknown, Rules>;
  vehicleRules: Map<unknown, Rules>;
}

export interface ProductionBuilding<Player> {
  id?: number;
  dockTrait?: {
    numberOfDocks: number;
  };
  helipadTrait?: unknown;
  name: string;
  owner: Player;
  rules: {
    factory?: FactoryTypeValue;
  };
  isAircraft(): boolean;
  isBuilding(): boolean;
}

export interface ProductionPlayer<Rules extends ProductionItemRules = ProductionItemRules> {
  buildings: Iterable<ProductionBuilding<ProductionPlayer<Rules>>>;
  credits: number;
  nativeHouseDifficulty?: NativeHouseDifficultyProfile;
  powerTrait: {
    drain: number;
    level: PowerLevel;
    power: number;
    getEffectivePower?(): { power: number; drain: number };
  };
  production?: {
    buildSpeedModifier: number;
    crownPrimaryFactoryHeir(factory: FactoryTypeValue): void;
    decrementFactoryCount(factory: FactoryTypeValue): void;
    getAllQueues(): ProductionQueue<Rules>[];
    getFactoryCount(factory: FactoryTypeValue): number;
    getFactoryTypeForQueueType(queueType: unknown): FactoryTypeValue;
    getPrimaryFactory(factory: FactoryTypeValue): ProductionBuilding<ProductionPlayer<Rules>> | undefined;
    getQueueForFactory(factory: FactoryTypeValue): ProductionQueue<Rules>;
    getNativeProductionFactories?(): Array<ProductionFactoryBuilding & { id: number }>;
    incrementFactoryCount(factory: FactoryTypeValue): void;
    isAvailableForProduction(rules: Rules): boolean;
    matchesNativeFactory?(factory: ProductionFactoryBuilding, rules: Rules): boolean;
    releaseNativeFactoryJob?(factoryId: number): ProductionQueueItem<Rules> | undefined;
    reserveNativeMobileChoiceJob?(factory: ProductionFactoryBuilding & { id: number }):
      { queue: ProductionQueue<Rules>; item: ProductionQueueItem<Rules> } | undefined;
    setPrimaryFactory(building: ProductionBuilding<ProductionPlayer<Rules>>): void;
    updateNativeConstructionQueueCapacity?(): void;
  };
  getOwnedObjectsByType(type: ObjectType.Aircraft, includeUnspawned: boolean): Array<{ name: string }>;
  refundProductionCredits(amount: number): void;
  spendCreditsOnProduction(amount: number): void;
}

export interface ProductionGame<Rules extends ProductionItemRules, Player extends ProductionPlayer<Rules>> {
  readonly currentTick: number;
  afterTick(callback: () => void): void;
  events: {
    dispatch(event: unknown): unknown;
  };
  getCombatants(): Iterable<Player>;
  rules: {
    general: Pick<ProductionRules<Rules>['general'], 'padAircraft'>;
  };
}

export class ProductionTrait<Rules extends ProductionItemRules = ProductionItemRules, Player extends ProductionPlayer<Rules> = ProductionPlayer<Rules>> {
  private readonly availableObjectRules = new Set<Rules>();
  private readonly baseBuildSpeed: number;
  private readonly nativeTiming: {
    buildSpeed: number; lowPowerPenalty: number; minPowerSpeed: number;
    maxPowerSpeed: number; multipleFactory: number; wallCoefficient: number;
  };
  private readonly nativeTypeBuildTime = new WeakMap<Rules, number>();
  private readonly observedNativeQueues = new WeakSet<ProductionQueue<Rules>>();

  constructor(
    private readonly rules: ProductionRules<Rules>,
    private readonly speedCheat: { value: boolean | unknown },
  ) {
    const totalBuildTicks = 60 * rules.general.buildSpeed * GameSpeed.BASE_TICKS_PER_SECOND;
    this.baseBuildSpeed = 1 / (totalBuildTicks / 1e3);
    const general = rules.ini?.getSection('General');
    this.nativeTiming = {
      buildSpeed: readNativeScalar(general, 'BuildSpeed', rules.general.buildSpeed),
      lowPowerPenalty: readNativeFloat(general, 'LowPowerPenaltyModifier', rules.general.lowPowerPenaltyModifier),
      minPowerSpeed: readNativeFloat(general, 'MinLowPowerProductionSpeed', rules.general.minLowPowerProductionSpeed),
      maxPowerSpeed: readNativeFloat(general, 'MaxLowPowerProductionSpeed', rules.general.maxLowPowerProductionSpeed),
      multipleFactory: readNativeFloat(general, 'MultipleFactory', rules.general.multipleFactory),
      wallCoefficient: readNativeScalar(general, 'WallBuildSpeedCoefficient', rules.general.wallBuildSpeedCoefficient),
    };
    [
      ...rules.buildingRules.values(),
      ...rules.infantryRules.values(),
      ...rules.vehicleRules.values(),
      ...rules.aircraftRules.values(),
    ].forEach((objectRules) => {
      if (objectRules.owner.length) this.availableObjectRules.add(objectRules);
    });
  }

  [NotifyTick.onTick](game: ProductionGame<Rules, Player>): void {
    for (const player of game.getCombatants()) {
      if (player.nativeHouseDifficulty && player.production?.getNativeProductionFactories) {
        this.tickNativeFactories(player, game);
      } else {
        for (const queue of player.production!.getAllQueues()) this.tickQueue(queue, player, game);
      }
    }
  }

  [NotifySpawn.onSpawn](gameObject: ProductionBuilding<Player>, game: ProductionGame<Rules, Player>): void {
    if (gameObject.isBuilding() && gameObject.owner.production) {
      const factory = gameObject.rules.factory;
      if (factory) {
        if (!gameObject.owner.production.getPrimaryFactory(factory)) gameObject.owner.production.setPrimaryFactory(gameObject);
        gameObject.owner.production.incrementFactoryCount(factory);
        if (factory === FactoryType.BuildingType) gameObject.owner.production.updateNativeConstructionQueueCapacity?.();
        this.refreshNativeFactoryRates(gameObject.owner);
        if (factory === FactoryType.AircraftType) this.updateAircraftQueueMaxSize(gameObject.owner, game);
      }
    } else if (gameObject.isAircraft() && gameObject.owner.production && this.rules.general.padAircraft.includes(gameObject.name))
      this.updateAircraftQueueMaxSize(gameObject.owner, game);
  }

  [NotifyUnspawn.onUnspawn](gameObject: ProductionBuilding<Player>, game: ProductionGame<Rules, Player>): void {
    if (gameObject.isBuilding() && gameObject.owner.production) {
      this.abandonNativeFactory(gameObject.owner, gameObject.id);
      this.ensurePrerequisites(gameObject.owner);
      const factory = gameObject.rules.factory;
      if (factory) {
        if (gameObject.owner.production.getPrimaryFactory(factory) === gameObject) gameObject.owner.production.crownPrimaryFactoryHeir(factory);
        gameObject.owner.production.decrementFactoryCount(factory);
        if (factory === FactoryType.BuildingType) gameObject.owner.production.updateNativeConstructionQueueCapacity?.();
        this.refreshNativeFactoryRates(gameObject.owner);
        if (factory === FactoryType.AircraftType) this.updateAircraftQueueMaxSize(gameObject.owner, game);
      }
    } else if (gameObject.isAircraft() && gameObject.owner.production && this.rules.general.padAircraft.includes(gameObject.name))
      this.updateAircraftQueueMaxSize(gameObject.owner, game);
  }

  [NotifyOwnerChange.onChange](gameObject: ProductionBuilding<Player>, previousOwner: Player, game: ProductionGame<Rules, Player>): void {
    if (gameObject.isBuilding()) {
      this.abandonNativeFactory(previousOwner, gameObject.id);
      this.ensurePrerequisites(previousOwner);
      const factory = gameObject.rules.factory;
      if (factory) {
        if (previousOwner.production?.getPrimaryFactory(factory) === gameObject) previousOwner.production.crownPrimaryFactoryHeir(factory);
        if (gameObject.owner.production && !gameObject.owner.production.getPrimaryFactory(factory)) gameObject.owner.production.setPrimaryFactory(gameObject);
        previousOwner.production?.decrementFactoryCount(factory);
        gameObject.owner.production?.incrementFactoryCount(factory);
        if (factory === FactoryType.BuildingType) {
          previousOwner.production?.updateNativeConstructionQueueCapacity?.();
          gameObject.owner.production?.updateNativeConstructionQueueCapacity?.();
        }
        this.refreshNativeFactoryRates(previousOwner);
        this.refreshNativeFactoryRates(gameObject.owner);
        if (factory === FactoryType.AircraftType) {
          this.updateAircraftQueueMaxSize(gameObject.owner, game);
          this.updateAircraftQueueMaxSize(previousOwner, game);
        }
      }
    } else if (gameObject.isAircraft() && this.rules.general.padAircraft.includes(gameObject.name)) {
      this.updateAircraftQueueMaxSize(gameObject.owner, game);
      this.updateAircraftQueueMaxSize(previousOwner, game);
    }
  }

  [NotifyPower.onPowerLow](player: Player): void {
    if (player.production)
      player.production.buildSpeedModifier = this.computeLowPowerBuildSpeedModifier(player.powerTrait.power, player.powerTrait.drain);
  }

  [NotifyPower.onPowerRestore](player: Player): void {
    if (player.production) player.production.buildSpeedModifier = 1;
  }

  [NotifyPower.onPowerChange](player: Player): void {
    this.refreshNativeFactoryRates(player);
    if (player.powerTrait.level === PowerLevel.Low && player.production)
      player.production.buildSpeedModifier = this.computeLowPowerBuildSpeedModifier(player.powerTrait.power, player.powerTrait.drain);
  }

  computeLowPowerBuildSpeedModifier(power: number, drain: number): number {
    const deficit = 1 - Math.min(1, power / drain);
    const penalty = (0.3 * this.rules.general.lowPowerPenaltyModifier * deficit) / 0.15;
    return clamp(1 - penalty, this.rules.general.minLowPowerProductionSpeed, this.rules.general.maxLowPowerProductionSpeed);
  }

  updateAircraftQueueMaxSize(player: Player, game: ProductionGame<Rules, Player>): void {
    if (player.production)
      game.afterTick(() => {
        const docks = [...player.buildings]
          .filter((building) => building.helipadTrait)
          .reduce((total, building) => total + building.dockTrait!.numberOfDocks, 0);
        const aircraft = player
          .getOwnedObjectsByType(ObjectType.Aircraft, true)
          .filter((gameObject) => game.rules.general.padAircraft.includes(gameObject.name)).length;
        const queue = player.production!.getQueueForFactory(FactoryType.AircraftType);
        queue.maxSize = Math.max(player.nativeHouseDifficulty ? queue.getAll().reduce((quantity, item) => quantity + item.quantity, 0) : 0,
          docks - aircraft);
      });
  }

  tickQueue(queue: ProductionQueue<Rules>, player: Player, game: ProductionGame<Rules, Player>): void {
    if (player.nativeHouseDifficulty && !this.speedCheat.value) {
      this.tickNativeQueue(queue, player, game);
      return;
    }
    if (queue.status !== QueueStatus.Active) return;
    let progressed = false;
    const item = queue.getFirst();
    if (!item) return;
    if (item.nativeFactory) item.nativeFactory = undefined;
    const factory = player.production!.getFactoryTypeForQueueType(queue.type);
    const factoryCount = player.production!.getFactoryCount(factory);
    const creditsEach = item.creditsEach;
    let chargeTicks = 54;
    if (!this.speedCheat.value) {
      if (creditsEach) {
        const factorySpeedMultiplier = 1 / GameMath.pow(this.rules.general.multipleFactory, factoryCount - 1);
        const wallSpeedMultiplier = item.rules.wall ? 1 / this.rules.general.wallBuildSpeedCoefficient : 1;
        const speed = this.baseBuildSpeed * player.production!.buildSpeedModifier * factorySpeedMultiplier * wallSpeedMultiplier;
        chargeTicks = Math.max(54, floorTo((creditsEach / speed) * item.rules.buildTimeMultiplier, 54));
      }
    }
    const startingCredits = player.credits;
    const remainingCredits = item.creditsEach - item.creditsSpent;
    const creditsThisTick = Math.min(player.credits, creditsEach / chargeTicks + item.creditsSpentLeftover, remainingCredits);
    if (creditsThisTick > 0) {
      const credits = Math.floor(creditsThisTick);
      item.creditsSpentLeftover = creditsThisTick - credits;
      if (credits) {
        item.creditsSpent += credits;
        item.progress = item.creditsSpent / item.creditsEach;
        player.spendCreditsOnProduction(credits);
        progressed = true;
      }
    } else if (!item.creditsEach) {
      const progress = item.progress * chargeTicks;
      item.progress = Math.min(1, (1 + progress) / chargeTicks);
      progressed = true;
    }
    if (progressed && item.progress === 1) queue.status = QueueStatus.Ready;
    if (startingCredits > 0 && !player.credits) game.events.dispatch(new InsufficientFundsEvent(player));
    if (progressed) queue.notifyUpdated();
  }

  private nativeStageRate(queue: ProductionQueue<Rules>, item: ProductionQueueItem<Rules>, player: Player): number {
    if (this.speedCheat.value) return 1;
    const factory = player.production!.getFactoryTypeForQueueType(queue.type);
    const factoryCount = player.production!.getFactoryCount(factory);
    return this.nativeBuildTicks(item.rules, item.rules.cost ?? item.creditsEach, factoryCount,
      player.powerTrait.getEffectivePower?.() ?? player.powerTrait, player.nativeHouseDifficulty!) / NATIVE_FACTORY_STAGES;
  }

  private abandonNativeFactory(player: Player, factoryId: number | undefined): void {
    if (!player.nativeHouseDifficulty || factoryId === undefined) return;
    const job = player.production?.releaseNativeFactoryJob?.(factoryId);
    if (job?.creditsSpent) player.refundProductionCredits(job.creditsSpent);
  }

  private refreshNativeFactoryRates(player: Player): void {
    if (!player.nativeHouseDifficulty) return;
    for (const queue of player.production?.getAllQueues() ?? []) {
      for (const item of queue.getAll()) {
        if (item.nativeFactory) item.nativeFactory.rate = this.nativeStageRate(queue, item, player);
      }
    }
  }

  private tickNativeFactories(player: Player, game: ProductionGame<Rules, Player>): void {
    const production = player.production!;
    const queues = production.getAllQueues();
    for (const queue of queues) this.observeNativeQueue(queue, player, game, true);
    const idle = [];
    const active: Array<{ queue: ProductionQueue<Rules>; item: ProductionQueueItem<Rules> }> = [];
    for (const building of production.getNativeProductionFactories!()) {
      const ownerQueue = queues.find((queue) => queue.getNativeFactoryJob?.(building.id));
      if (ownerQueue) {
        active.push({ queue: ownerQueue, item: ownerQueue.getNativeFactoryJob!(building.id)! });
      } else idle.push(building);
    }
    // FactoryClass::Array steps jobs in construction order. The frame and
    // producer order identify holders created together without a global counter.
    active.sort(({ item: left }, { item: right }) =>
      (left.nativeFactory!.startedFrame ?? 0) - (right.nativeFactory!.startedFrame ?? 0) ||
      left.nativeFactory!.factoryId! - right.nativeFactory!.factoryId!);
    for (const { queue, item } of active) this.tickNativeJob(queue, item, player, game);
    for (const building of idle) {
      if (player.credits <= 10) continue;
      let job: { queue: ProductionQueue<Rules>; item: ProductionQueueItem<Rules> } | undefined;
      for (const queue of queues) {
        if (building.factoryTrait?.type !== production.getFactoryTypeForQueueType(queue.type)) continue;
        const item = queue.reserveNativeFactoryJob?.(building.id,
          order => production.matchesNativeFactory?.(building, order.rules) === true);
        if (!item) continue;
        job = { queue, item };
        break;
      }
      job ??= production.reserveNativeMobileChoiceJob?.(building);
      if (!job) continue;
      job.item.nativeFactory!.startedFrame = game.currentTick;
      this.tickNativeJob(job.queue, job.item, player, game);
    }
  }

  private armNativeQueue(queue: ProductionQueue<Rules>, player: Player, frame: number): void {
    const item = queue.getFirst();
    if (!item) return;
    this.armNativeJob(queue, item, player, frame);
  }

  private armNativeJob(queue: ProductionQueue<Rules>, item: ProductionQueueItem<Rules>, player: Player, frame: number): void {
    if (queue.status === QueueStatus.OnHold) {
      if (item.nativeFactory) item.nativeFactory.nextFrame = undefined;
      return;
    }
    const state = item.nativeFactory ??= {
      stage: Math.floor(item.progress * NATIVE_FACTORY_STAGES),
      stalled: false,
    };
    if (state.nextFrame === undefined && state.stage < NATIVE_FACTORY_STAGES) {
      state.rate = this.nativeStageRate(queue, item, player);
      state.nextFrame = frame + state.rate;
    }
  }

  private tickNativeQueue(queue: ProductionQueue<Rules>, player: Player, game: ProductionGame<Rules, Player>): void {
    this.observeNativeQueue(queue, player, game, false);
    const item = queue.getFirst();
    if (item) this.tickNativeJob(queue, item, player, game);
  }

  private observeNativeQueue(queue: ProductionQueue<Rules>, player: Player, game: ProductionGame<Rules, Player>, physical: boolean): void {
    if (!this.observedNativeQueues.has(queue)) {
      this.observedNativeQueues.add(queue);
      queue.onUpdate?.subscribe(() => {
        if (!player.nativeHouseDifficulty) return;
        if (!physical) {
          this.armNativeQueue(queue, player, game.currentTick);
          return;
        }
        for (const item of queue.getAll()) {
          if (item.nativeFactory?.factoryId !== undefined) this.armNativeJob(queue, item, player, game.currentTick);
        }
      });
    }
  }

  private tickNativeJob(queue: ProductionQueue<Rules>, item: ProductionQueueItem<Rules>,
    player: Player, game: ProductionGame<Rules, Player>,
  ): void {
    this.armNativeJob(queue, item, player, game.currentTick);
    const state = item.nativeFactory;
    if (!state || state.nextFrame === undefined || state.rate === undefined || game.currentTick < state.nextFrame) return;

    // FactoryClass::AI (0x004C9B20) rearms before attempting the next stage.
    // It prices the new stage from the outstanding balance and never takes a
    // partial payment. The final, 54th stage delivers an already paid item.
    state.nextFrame = game.currentTick + state.rate;
    const nextStage = state.stage + 1;
    const charge = Math.trunc((item.creditsEach - item.creditsSpent) / Math.max(1, NATIVE_FACTORY_STAGES - nextStage));
    if (player.credits < charge) {
      if (!state.stalled) {
        state.stalled = true;
        game.events.dispatch(new InsufficientFundsEvent(player));
        queue.notifyUpdated();
      }
      return;
    }
    state.stage = nextStage;
    state.stalled = false;
    if (charge) player.spendCreditsOnProduction(charge);
    item.creditsSpent += charge;
    item.progress = nextStage / NATIVE_FACTORY_STAGES;
    if (nextStage === NATIVE_FACTORY_STAGES) {
      state.nextFrame = undefined;
      if (state.factoryId === undefined) queue.status = QueueStatus.Ready;
    }
    if (state.factoryId !== undefined) queue.notifyNativeProgress?.();
    else queue.notifyUpdated();
  }

  private nativeBuildTicks(
    item: Rules, rawCost: number, factoryCount: number, power: { power: number; drain: number }, profile: NativeHouseDifficultyProfile,
  ): number {
    // TechnoClass::Time_To_Build (0x6F47A0) truncates each stage. Paid
    // queue price and the retained House BuildTime scalar have no reader here.
    const timing = this.nativeTiming;
    const factor = profile.categoryBuildTime[nativeHouseCategory(item.type, item.buildCat)] ?? 1;
    const raw = Math.trunc(multiplyChopped(multiplyChopped(rawCost, timing.buildSpeed), .9));
    let typeFactor = this.nativeTypeBuildTime.get(item);
    if (typeFactor === undefined) {
      typeFactor = readNativeFloat(item.ini, 'BuildTimeMultiplier', item.buildTimeMultiplier);
      this.nativeTypeBuildTime.set(item, typeFactor);
    }
    let ticks = Math.trunc(multiplyChopped(Math.trunc(multiplyChopped(raw, factor)), typeFactor));
    const ratio = power.drain === 0 || power.power >= power.drain ? 1 : roundNativeFloat(power.power / power.drain);
    const speed = Math.max(timing.minPowerSpeed, 1 - (1 - ratio) * timing.lowPowerPenalty);
    const effectiveSpeed = ratio < 1 ? Math.min(speed, timing.maxPowerSpeed) : speed;
    ticks = Math.trunc(ticks / (effectiveSpeed || Math.fround(.01)));
    const multipleFactory = timing.multipleFactory;
    if (multipleFactory > 0) {
      for (let count = 1; count < factoryCount; count++) ticks = Math.trunc(multiplyChopped(ticks, multipleFactory));
    }
    if (item.wall && item.type === ObjectType.Building) ticks = Math.trunc(multiplyChopped(ticks, timing.wallCoefficient));
    return 54 * clamp(Math.trunc(ticks / 54), 1, 255);
  }

  ensurePrerequisites(player: Player): void {
    if (player.production)
      for (const queue of player.production.getAllQueues())
        for (const item of queue.getAll())
          if (!item.scriptedBaseNode && item.nativeFactory?.factoryId === undefined &&
            !player.production.isAvailableForProduction(item.rules)) {
            queue.pop(item.rules, item.quantity);
            player.refundProductionCredits(item.creditsSpent);
          }
  }

  getAvailableObjects(): Rules[] {
    return [...this.availableObjectRules];
  }
}
