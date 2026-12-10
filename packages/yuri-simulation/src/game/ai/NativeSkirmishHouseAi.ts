import { ObjectType } from '../../engine/type/ObjectType';
import { fnv32a } from '../../util/math';
import { PlaceBuildingAction, type PlaceBuildingFactory, type PlaceBuildingGame, type PlaceBuildingPlayer } from '../action/PlaceBuildingAction';
import type { ConstructionWorker as ConstructionWorkerConstructor } from '../ConstructionWorker';
import type { Game as GameConstructor } from '../Game';
import type { GameBuildingObject, GameObject, GamePlayer, GameTechnoObject, GameTile } from '../GameContracts';
import { GameSpeed } from '../GameSpeed';
import { BuildingRepairStartEvent } from '../event/BuildingRepairStartEvent';
import { EventType } from '../event/EventType';
import type { FactoryProduceUnitEventPayload } from '../event/FactoryProduceUnitEvent';
import { BuildStatus } from '../gameobject/BuildStatus';
import type { AutoRepairTrait } from '../gameobject/trait/AutoRepairTrait';
import { MoveTask } from '../gameobject/task/move/MoveTask';
import { ScatterTask } from '../gameobject/task/ScatterTask';
import { DeployIntoTask } from '../gameobject/task/morph/DeployIntoTask';
import { HarvesterStatus } from '../gameobject/trait/HarvesterTrait';
import type { NativeAiDifficulty } from '../gameopts/GameOpts';
import { RadialTileFinder } from '../map/tileFinder/RadialTileFinder';
import { NATIVE_FACTORY_STAGES, QueueType, type ProductionQueueItem } from '../player/production/ProductionQueue';
import type { ProductionObject } from '../player/production/Production';
import type { PowerTrait } from '../player/trait/PowerTrait';
import type { Rules as RulesConstructor } from '../rules/Rules';
import { FactoryType, type TechnoRules as TechnoRulesConstructor } from '../rules/TechnoRules';
import type { SellObject, SellTrait } from '../trait/SellTrait';
import { NotifyTick } from '../trait/interface/NotifyTick';
import { chooseNativeDefense, getNativeForceValues, readDefenseValues } from './NativeSkirmishDefense';
import type { NativeSkirmishThreat } from './NativeSkirmishThreat';
import { multiplyChopped, readNativeScalar } from './NativeHouseDifficulty';
import {
  buildNativeSkirmishPlan,
  canPlanBuilding,
  getNativeDefenseTypes,
  getNativeWallPerimeter,
  hasNativeOwner,
  hasNativePlanPrerequisites,
  nativeDifficultyValue,
  type NativePlanNode,
} from './NativeSkirmishBasePlan';
import { nativeCanMakeMoney, nativeRepairLatchRange, nextNativeEmergencyMode, nextNativeProductionMode,
  type NativeEmergencyMode, type NativeProductionMode } from './NativeSkirmishEconomy';

type Game = InstanceType<typeof GameConstructor>;
type Rules = InstanceType<typeof RulesConstructor>;
type TechnoRules = InstanceType<typeof TechnoRulesConstructor>;
type ConstructionWorker = InstanceType<typeof ConstructionWorkerConstructor>;
type HousePlacementPlayer = PlaceBuildingPlayer<TechnoRules, PlaceBuildingFactory>;
type HousePlacementGame = PlaceBuildingGame<HousePlacementPlayer, TechnoRules, GameTile, GameBuildingObject, PlaceBuildingFactory>;
type NativeBuilding = GameBuildingObject & SellObject & {
  rules: TechnoRules;
  buildStatus: BuildStatus;
  autoRepairTrait?: InstanceType<typeof AutoRepairTrait>;
};
type DeployableVehicle = ReturnType<Game['createUnitForPlayer']> & {
  tile: GameTile;
  rules: TechnoRules;
  unitOrderTrait: { isIdle(): boolean; addTask(task: unknown): void };
};

interface PlannedStructure extends NativePlanNode {
  tile?: GameTile;
  perimeterCell?: GameTile;
  objectId?: number;
  filled?: boolean;
  failedPlacements?: number;
}

type NativeResourceObject = GameTechnoObject & {
  rules: TechnoRules;
  harvesterTrait?: { status: HarvesterStatus };
};

interface PendingStructure {
  rule: TechnoRules;
  node: PlannedStructure;
}

interface ActiveStructure extends PendingStructure {
  item: ProductionQueueItem<ProductionObject>;
  retryAt: number;
}

interface HouseBase {
  openingGrant: number;
  productionMode: NativeProductionMode;
  emergencyMode: NativeEmergencyMode;
  navalAllowed: boolean;
  lastBuildingAttack: number;
  lastBuildingAttackerIndex: number;
  nextRepairTick: number;
  plan?: PlannedStructure[];
  pendingStructure?: PendingStructure;
  placements: number;
  active: ActiveStructure[];
}

/** House production and base planning for the AIMD controller in multiplayer rules mode. */
export class NativeSkirmishHouseAi {
  private readonly houses = new Map<GamePlayer, HouseBase>();
  private readonly rules: Rules;
  private readonly placeBuilding;
  private readonly unsubscribeProduce: () => void;

  constructor(private readonly game: Game, private readonly threat: NativeSkirmishThreat) {
    this.rules = game.rules as Rules;
    this.placeBuilding = new PlaceBuildingAction<TechnoRules, GameTile, GameBuildingObject, PlaceBuildingFactory, HousePlacementPlayer>(
      game as unknown as HousePlacementGame,
    );
    this.unsubscribeProduce = game.events.subscribe(EventType.FactoryProduceUnit, (event) => {
      const { target } = event as FactoryProduceUnitEventPayload<GameTechnoObject>;
      const house = this.houses.get(target.owner);
      if (house) this.productionExited(target.owner, house, false);
    });
  }

  [NotifyTick.onTick](): void {
    const choose = this.game.currentTick % 8 === 0;
    for (const player of this.game.getAllPlayers()) {
      const difficulty = player.aiTriggerDifficulty;
      if (player.aiFamily !== 'scenarioScript' || !difficulty || !player.isAi || !player.isCombatant() ||
        player.defeated || player.scenarioMultiplayPassive || !player.production) continue;
      const house = this.houses.get(player) ?? this.initializeHouse(player);
      this.startAutoRepair(player, house);
      const strategyTick = this.threat.isStrategyTick(player);
      if (!choose && !house.pendingStructure && !house.active.length && !strategyTick) continue;
      const buildings = this.getActiveBuildings(player);
      if (strategyTick && this.updateHouseStrategy(player, buildings, house)) continue;
      const hasYard = buildings.some((building) => building.rules.constructionYard);
      if (!hasYard && choose) this.deployBaseUnit(player);
      if (hasYard) {
        house.plan ??= buildNativeSkirmishPlan(
          this.rules, this.country(player), player.production.maxTechLevel, difficulty, this.game.gameOpts.superWeapons,
          (low, high) => this.game.generateRandomInt(low, high),
        );
      }
      if (!choose) {
        this.updateBase(player, difficulty, buildings, house, false);
        continue;
      }
      const mode = house.productionMode;
      const pickUnits = () => this.chooseUnits(player, difficulty, mode === 2);
      if (mode === 2) {
        pickUnits();
        if (house.plan) {
          // The House checks all existing choices after the mobile choosers.
          // Any choice without an eligible factory lets it pick a building.
          const choices = ([ObjectType.Vehicle, ObjectType.Infantry, ObjectType.Aircraft] as const)
            .map(type => player.production!.getNativeMobileChoice(type)).filter(choice => choice !== undefined);
          this.updateBase(player, difficulty, buildings, house,
            hasYard && (!choices.length || choices.some(choice => !player.production!.hasNativeChoiceFactory(choice))));
        }
      } else if (mode < 2) {
        if (house.plan) this.updateBase(player, difficulty, buildings, house, hasYard);
        const choice = house.pendingStructure?.rule;
        if (mode === 0 || !choice || !player.production.hasNativeChoiceFactory(choice)) pickUnits();
      } else if (house.pendingStructure || house.active.length) this.updateBase(player, difficulty, buildings, house, false);
    }
  }

  dispose(): void {
    this.unsubscribeProduce();
  }

  noteBuildingAttack(owner: GamePlayer, attacker: GamePlayer): void {
    const house = this.houses.get(owner) ?? this.initializeHouse(owner);
    house.lastBuildingAttack = this.game.currentTick;
    house.lastBuildingAttackerIndex = this.game.getPlayerNumber(attacker);
  }

  requestFireSale(player: GamePlayer): boolean {
    const house = this.houses.get(player);
    if (!house) return false;
    house.emergencyMode = 4;
    return true;
  }

  isLiquidating(player: GamePlayer): boolean {
    return this.houses.get(player)?.emergencyMode === 4;
  }

  private getActiveBuildings(player: GamePlayer): NativeBuilding[] {
    return [...player.buildings].filter((building): building is NativeBuilding =>
      building.isSpawned && !building.isDestroyed && (building as NativeBuilding).buildStatus !== BuildStatus.BuildDown);
  }

  private productionExited(player: GamePlayer, house: HouseBase, buildingExit: boolean): void {
    const cutoff = this.rules.ini.getSection('General')?.getNumber('AIAlternateProductionCreditCutoff', 1000) ?? 1000;
    const buildings = this.getActiveBuildings(player);
    const power = player.powerTrait as InstanceType<typeof PowerTrait> | undefined;
    const owns = (names: string[] | undefined) => buildings.some((building) => names?.includes(building.name));
    house.productionMode = nextNativeProductionMode(
      house.productionMode, buildingExit, player.credits, cutoff,
      owns(this.rules.ai.buildBarracks) && owns(this.rules.ai.buildWeapons) && (!power || power.power >= power.drain),
      (min, max) => this.game.generateRandomInt(min, max),
    );
  }

  private updateHouseStrategy(player: GamePlayer, buildings: NativeBuilding[], house: HouseBase): boolean {
    house.emergencyMode = nextNativeEmergencyMode(house.emergencyMode, player.credits, this.game.currentTick, house.lastBuildingAttack);
    const sell = this.game.sellTrait as InstanceType<typeof SellTrait>;
    if (house.emergencyMode === 4 || house.emergencyMode !== 3 && !buildings.some(building => building.rules.factory !== FactoryType.None)) {
      for (const building of buildings) sell.sellBack(building);
      this.game.scenarioTeamRuntime?.orderNativeHouseHunt(player);
      return true;
    }
    if (house.plan) this.recoverEconomy(player, buildings, house, sell);
    return false;
  }

  private recoverEconomy(player: GamePlayer, buildings: NativeBuilding[], house: HouseBase, sell: InstanceType<typeof SellTrait>): void {
    const production = player.production!;
    const plan = house.plan!;
    const { refinery, standardMiner } = this.getEconomyTypes(player);
    const warFactory = this.firstBuildableStructure(player, this.rules.ai.buildWeapons);
    const vehicles = player.getOwnedObjectsByType(ObjectType.Vehicle).filter(vehicle => vehicle.isSpawned && !vehicle.isDestroyed);
    const resources = this.getOnMapResourceObjects(player);
    const hasDestination = resources.some(object => object.rules.resourceDestination);
    const hasGatherer = resources.some(object => object.rules.resourceGatherer);
    const hasWarFactory = buildings.some(building => building.rules.factory === FactoryType.UnitType && !building.rules.naval);
    const price = (rule: TechnoRules | undefined) => rule && production.getObjectCost(rule);
    if (nativeCanMakeMoney({
      credits: player.credits,
      hasBase: buildings.some(building => building.rules.constructionYard) || vehicles.some(vehicle => this.rules.general.baseUnit.includes(vehicle.name)),
      hasDestination, hasGatherer, hasWarFactory, refineryCost: price(refinery), warFactoryCost: price(warFactory), minerCost: price(standardMiner),
    })) return;
    const rebuild = standardMiner && hasWarFactory && (hasDestination || !refinery) ? standardMiner : refinery ?? warFactory;
    if (!rebuild) return;
    const due = production.getQueueForObject(rebuild).getFirst();
    const cost = production.getObjectCost(rebuild);
    if (hasDestination && buildings.some(building => building.name === refinery?.name && building.buildStatus === BuildStatus.BuildUp)) return;
    if (player.credits >= (due?.rules === rebuild ? due.creditsEach - due.creditsSpent : cost)) return;

    let cash = player.credits;
    let index = plan.length - 1;
    for (; index >= 0; index--) {
      const building = buildings.find(candidate => candidate.id === plan[index].objectId);
      if (building && building.buildStatus === BuildStatus.Ready && !building.rules.unsellable && !building.rules.undeploysInto) {
        cash += building.rules.wall ? 0 : sell.computeRefundValue(building);
        sell.sell(building, true);
      }
      if (cash > cost) break;
    }
    if (index <= 0) {
      this.game.scenarioTeamRuntime?.orderNativeHouseHunt(player);
      return;
    }
    for (const queue of production.getAllQueues()) {
      for (const item of queue.getAll()) {
        queue.shift(item.rules, item.quantity);
        player.refundProductionCredits(item.creditsSpent);
      }
    }
    house.active.length = 0;
    house.pendingStructure = undefined;
    production.clearNativeMobileChoices();
    if (rebuild === standardMiner) {
      house.productionMode = 2;
      production.setNativeMobileChoice(ObjectType.Vehicle, standardMiner);
    } else {
      const open = plan.findIndex(node => node.objectId === undefined);
      if (open === 0) {
        this.game.scenarioTeamRuntime?.orderNativeHouseHunt(player);
        return;
      }
      house.productionMode = 1;
      plan.splice(open < 0 ? 1 : open, 0, { rule: rebuild, defense: false });
    }
  }

  private chooseUnits(player: GamePlayer, difficulty: NativeAiDifficulty, prioritizeMiner: boolean): boolean {
    const runtime = this.game.scenarioTeamRuntime!;
    const production = player.production!;
    const miner = this.produceHarvester(player, difficulty);
    const hasVehicleChoice = miner || runtime.chooseNativeTeamProduction(player, ObjectType.Vehicle);
    const firstVehicle = production.getNativeMobileChoice(ObjectType.Vehicle);
    if (prioritizeMiner && firstVehicle && this.rules.general.harvesterUnit.includes(firstVehicle.name)) return hasVehicleChoice;
    const hasInfantryChoice = runtime.chooseNativeTeamProduction(player, ObjectType.Infantry);
    const hasAircraftChoice = runtime.chooseNativeTeamProduction(player, ObjectType.Aircraft);
    return hasVehicleChoice || hasInfantryChoice || hasAircraftChoice;
  }

  private startAutoRepair(player: GamePlayer, house: HouseBase): void {
    const cutoff = this.rules.ini.getSection('AI')?.getNumber('CreditReserve', 1000) ?? 1000;
    const repairIq = this.rules.ini.getSection('IQ')?.getNumber('RepairSell', 3) ?? 3;
    if (this.game.currentTick < house.nextRepairTick || player.credits < cutoff || player.scenarioIq < repairIq) return;
    for (const building of player.buildings as Set<NativeBuilding>) {
      if (!building.isSpawned || building.isDestroyed || building.buildStatus !== BuildStatus.Ready ||
        building.healthTrait.health >= 100 || !building.rules.repairable || !building.rules.clickRepairable ||
        (building.rules.undeploysInto && building.art.foundation.width === 1 && building.art.foundation.height === 1)) continue;
      const repair = building.autoRepairTrait;
      if (!repair?.isDisabled()) continue;
      repair.setDisabled(false);
      this.game.events.dispatch(new BuildingRepairStartEvent(building));
      const [minimum, maximum] = nativeRepairLatchRange(player.nativeHouseDifficulty?.repairDelay ?? 0.02);
      house.nextRepairTick = this.game.currentTick + (minimum === maximum ? minimum : this.game.generateRandomInt(minimum, maximum));
      break;
    }
  }

  private initializeHouse(player: GamePlayer): HouseBase {
    const openingGrant = this.game.getNativeOpeningGrant(player);
    const house: HouseBase = {
      openingGrant, placements: 0, active: [], productionMode: 0, nextRepairTick: 0, emergencyMode: 0,
      lastBuildingAttack: 0, lastBuildingAttackerIndex: -1,
      navalAllowed: true,
    };
    this.houses.set(player, house);
    return house;
  }

  private country(player: GamePlayer): GamePlayer['country'] & { side: number } {
    return player.country as GamePlayer['country'] & { side: number };
  }

  private getEconomyTypes(player: GamePlayer): { refinery: TechnoRules | undefined; standardMiner: TechnoRules | undefined } {
    return {
      refinery: this.firstBuildableStructure(player, this.rules.ai.buildRefinery),
      standardMiner: this.rules.general.harvesterUnit.map(name => this.rules.vehicleRules.get(name))
        .find(rule => rule && hasNativeOwner(rule, this.country(player), this.rules)),
    };
  }

  private firstBuildableStructure(player: GamePlayer, names: string[] | undefined): TechnoRules | undefined {
    return names?.map(name => this.rules.buildingRules.get(name)).find(rule => rule &&
      canPlanBuilding(rule, this.country(player), this.game.gameOpts.superWeapons, this.rules));
  }

  private deployBaseUnit(player: GamePlayer): void {
    const vehicle = (player.getOwnedObjectsByType(ObjectType.Vehicle) as unknown as DeployableVehicle[])
      .find((unit) => unit.isSpawned && !unit.isDestroyed && unit.unitOrderTrait.isIdle() &&
        this.rules.general.baseUnit.includes(unit.name) && unit.rules.deploysInto);
    if (!vehicle) return;
    const worker = this.game.getConstructionWorker(player) as ConstructionWorker;
    const canDeploy = (tile: GameTile) => worker.canPlaceAt(vehicle.rules.deploysInto, tile, {
      ignoreAdjacent: true,
      ignoreObjects: [vehicle as GameObject],
    });
    const tile = canDeploy(vehicle.tile) ? vehicle.tile : new RadialTileFinder(
      this.game.map.tiles, this.game.map.mapBounds, vehicle.tile, { width: 1, height: 1 }, 1, 12, canDeploy,
    ).getNextTile();
    if (!tile) return;
    if (tile !== vehicle.tile) vehicle.unitOrderTrait.addTask(new MoveTask(this.game, tile, false, {
      closeEnoughTiles: 0,
      strictCloseEnough: true,
    }));
    vehicle.unitOrderTrait.addTask(new DeployIntoTask(this.game));
  }

  private produceHarvester(player: GamePlayer, difficulty: NativeAiDifficulty): boolean {
    const production = player.production!;
    if (production.getNativeMobileChoice(ObjectType.Vehicle)) return false;
    const general = this.rules.ini.getSection('General');
    const { refinery, standardMiner } = this.getEconomyTypes(player);
    // HouseClass::AI_Choose_Unit: normal ore miners take production priority
    // until HarvestersPerRefinery is reached. Yuri has no HarvesterUnit entry
    // and uses the refinery's UndeploysInto down to the slave-miner cap.
    const resources = this.getOnMapResourceObjects(player);
    const destinations = resources.filter(object => object.rules.resourceDestination).length;
    const gatherers = resources.filter(object => object.rules.resourceGatherer);
    const limit = standardMiner && refinery
      ? destinations * nativeDifficultyValue(general?.getNumberArray('HarvestersPerRefinery', undefined, [2, 2, 1]) ?? [], difficulty)
      : this.getSlaveMinerLimit(difficulty);
    const harvesterIq = this.rules.ini.getSection('IQ')?.getNumber('Harvester', 2) ?? 2;
    if (gatherers.length >= limit || standardMiner && (player.scenarioIq < harvesterIq || gatherers.some(object =>
      object.harvesterTrait?.status === HarvesterStatus.LookingForOreSite))) return false;
    const target = standardMiner ?? this.rules.vehicleRules.get(refinery?.undeploysInto ?? '');
    if (!target || (standardMiner && (target.techLevel >>> 0) > (production.maxTechLevel >>> 0))) return false;
    production.setNativeMobileChoice(ObjectType.Vehicle, target);
    return true;
  }

  private getSlaveMinerLimit(difficulty: NativeAiDifficulty): number {
    const table = this.rules.ini.getSection('General')?.getNumberArray('AISlaveMinerNumber', undefined, [4, 3, 2]) ?? [];
    return nativeDifficultyValue(table, difficulty);
  }

  private getOnMapResourceObjects(player: GamePlayer): NativeResourceObject[] {
    return (player.getOwnedObjects() as NativeResourceObject[]).filter(object =>
      object.isSpawned && !object.isDestroyed && (object.rules.resourceGatherer || object.rules.resourceDestination));
  }

  private updateBase(player: GamePlayer, difficulty: NativeAiDifficulty, buildings: NativeBuilding[], house: HouseBase, choose: boolean): void {
    const production = player.production!;
    const worker = this.game.getConstructionWorker(player) as ConstructionWorker;
    const plan = house.plan!;
    const general = this.rules.ini.getSection('General');
    const placementDelay = readNativeScalar(general, 'PlacementDelay', 0.05);
    const retryTicks = Math.max(1, Math.trunc(multiplyChopped(placementDelay, 60 * GameSpeed.BASE_TICKS_PER_SECOND)));
    const activeAtStart = house.active.length;
    const close = (active: ActiveStructure) => house.active.splice(house.active.indexOf(active), 1);
    for (const active of [...house.active].sort((left, right) =>
      (left.item.nativeFactory?.factoryId ?? Infinity) - (right.item.nativeFactory?.factoryId ?? Infinity))) {
      const { rule, item } = active;
      const queue = production.getQueueForObject(rule);
      if (!queue.getAll().includes(item)) {
        if (house.pendingStructure?.rule === rule) this.clearStructureChoice(player, house);
        close(active);
      } else if (item.nativeFactory?.stage === NATIVE_FACTORY_STAGES && item.nativeFactory.factoryId !== undefined &&
        this.game.currentTick >= active.retryAt) {
        const factoryId = item.nativeFactory.factoryId;
        const factory = production.getNativeProductionFactories().find(({ id }) => id === factoryId);
        if (!factory || factory.warpedOutTrait?.isActive()) continue;
        // Exit_Object (0x444F34..0x444F62) updates the economy mode and
        // clears the House choice before looking up the product's next BaseNode.
        this.productionExited(player, house, true);
        this.clearStructureChoice(player, house);
        const node = plan.find(candidate => candidate.rule === rule && (candidate.perimeterCell
          ? this.getPerimeterOccupant(candidate) === undefined
          : !buildings.some(building => building.name === rule.name &&
            (building.id === candidate.objectId || building.tile === candidate.tile))));
        const tile = node?.perimeterCell ?? node?.tile ?? this.findBuildSite(worker, buildings, rule);
        if (node && tile) node.tile = tile;
        if (tile && this.scatterConstructionSite(player, worker, rule, tile)) {
          active.retryAt = this.game.currentTick + retryTicks;
          if (node) {
            node.failedPlacements = (node.failedPlacements ?? 0) + 1;
            if (node.failedPlacements > (general?.getNumber('MaximumBuildingPlacementFailures', 3) ?? 3)) {
              plan.splice(plan.indexOf(node), 1);
            }
          }
          continue;
        }
        if (tile) {
          const action = this.placeBuilding;
          action.player = player as unknown as HousePlacementPlayer;
          action.buildingRules = rule;
          action.tile = { x: tile.rx, y: tile.ry };
          const placed = action.place({ ignoreShroud: true, ignoreAdjacent: true, nativeFactoryId: factoryId });
          if (placed) {
            if (node) {
              node.objectId = placed.id;
              node.filled = !rule.wall;
              node.failedPlacements = undefined;
            }
            buildings.push(placed as NativeBuilding);
            house.placements++;
            close(active);
            continue;
          }
        }
        queue.releaseNativeFactoryJob(factoryId);
        player.refundProductionCredits(item.creditsSpent);
        close(active);
        if (rule.naval) house.navalAllowed = false;
        if (node) {
          if (rule.wall || rule.gate) plan.splice(plan.indexOf(node), 1);
          else if (tile) for (const candidate of plan) if (candidate.tile === tile) candidate.tile = undefined;
        }
      }
    }
    if (activeAtStart !== house.active.length) return;
    if (!house.pendingStructure && choose) {
      house.pendingStructure = this.chooseStructure(player, difficulty, buildings, house, worker, plan);
    }
    this.issueStructure(player, house);
  }

  private chooseStructure(player: GamePlayer, difficulty: NativeAiDifficulty, buildings: NativeBuilding[], house: HouseBase,
    worker: ConstructionWorker, plan: PlannedStructure[],
  ): PendingStructure | undefined {
    this.reconcilePlanBuildings(buildings, plan);
    const findOpenNode = () => plan.find(node => node.objectId === undefined &&
      (!node.filled || this.canReplaceFilledNode(player, difficulty, house, node)));
    let node = findOpenNode();
    if (!house.navalAllowed && node?.rule?.naval) {
      plan.splice(plan.indexOf(node), 1);
      node = findOpenNode();
    }
    if (!node) return;
    if (node.filled) node.tile = undefined;

    if (node.defense && !node.rule) {
      if (this.tryPlanWalls(player, difficulty, buildings, plan, node)) return;
      const defense = this.pickDefense(player, difficulty, buildings);
      const tile = defense && this.findBuildSite(worker, buildings, defense.rule, defense.siteWeight);
      if (!defense || !tile) {
        plan.splice(plan.indexOf(node), 1);
        return;
      }
      node.rule = defense.rule;
      node.tile = tile;
    }

    // AI_Choose_Building commits the first ordinary BaseNode at 0x4FEA3C.
    // The completed FactoryClass product does its own site lookup at 0x444F65.
    const rule = node.rule;
    if (!rule) return;
    const power = this.pickPower(player, buildings, rule);
    if (power) {
      plan.splice(plan.indexOf(node), 0, { rule: power, defense: false });
      return;
    }
    return { node, rule };
  }

  private reconcilePlanBuildings(buildings: NativeBuilding[], plan: PlannedStructure[]): void {
    const occupied = new Set(buildings.map((building) => building.id));
    const claimed = new Set<number>();
    for (const node of plan) {
      if (node.perimeterCell) node.objectId = this.getPerimeterOccupant(node);
      const id = node.objectId;
      if (id === undefined) continue;
      if ((!node.perimeterCell && !occupied.has(id)) || claimed.has(id)) node.objectId = undefined;
      else claimed.add(id);
    }
    for (const node of plan) {
      const rule = node.rule;
      if (node.objectId !== undefined || !rule) continue;
      const tile = node.perimeterCell ?? node.tile;
      const existing = buildings.find((building) => building.name === rule.name &&
        (!tile || building.tile === tile) && !claimed.has(building.id));
      if (!existing) continue;
      node.objectId = existing.id;
      node.tile = existing.tile;
      node.filled = !rule.wall;
      claimed.add(existing.id);
    }
  }

  private canReplaceFilledNode(player: GamePlayer, difficulty: NativeAiDifficulty, house: HouseBase, node: PlannedStructure,
  ): boolean {
    const rule = node.rule;
    if (!rule) return true;
    // HouseClass 0x50CAD0 limits replacement of a filled refinery node.
    // A relocating slave miner counts toward the same limit in either form.
    if (rule.resourceDestination && rule.resourceGatherer) {
      return this.getOnMapResourceObjects(player).filter(object => object.rules.resourceGatherer).length <
        this.getSlaveMinerLimit(difficulty);
    }
    if (rule.primary || rule.power > 0) return true;
    const delay = this.rules.ini.getSection('General')?.getNumber('AIRestrictReplaceTime', 500) ?? 500;
    return this.game.currentTick >= house.lastBuildingAttack + delay;
  }

  private issueStructure(player: GamePlayer, house: HouseBase): void {
    const choice = house.pendingStructure;
    // HouseClass keeps one BuildingType choice. Each idle BuildingClass owns
    // its own FactoryClass. Site resolution belongs to its completed exit.
    if (!choice || player.credits <= 10) return;
    const { node, rule } = choice;
    const production = player.production!;
    const queue = production.getQueueForObject(rule);
    const yards = production.getNativeFreeFactoryCountFor(rule);
    const cost = production.getObjectCost(rule);
    for (let lane = 0; lane < yards; lane++) {
      const item = queue.push(rule, 1, cost, { separate: true });
      if (!item) break;
      house.active.push({ rule, node, item, retryAt: 0 });
    }
  }

  private clearStructureChoice(player: GamePlayer, house: HouseBase): void {
    const choice = house.pendingStructure;
    if (!choice) return;
    house.pendingStructure = undefined;
    const queue = player.production!.getQueueForObject(choice.rule);
    for (const { node, rule, item } of house.active) {
      if (node === choice.node && rule === choice.rule) queue.releaseUnassignedNativeFactoryJob(item);
    }
  }

  private pickPower(player: GamePlayer, buildings: NativeBuilding[], next: TechnoRules): TechnoRules | undefined {
    const power = player.powerTrait as InstanceType<typeof PowerTrait> | undefined;
    // Stock leaves the power-surplus field zero. PowerSurplus= is read by
    // Phobos' EnablePowerSurplus extension.
    if (!power || next.constructionYard || next.power >= 0 || power.drain - next.power <= power.power || power.getBlackoutDuration() ||
      buildings.some((building: NativeBuilding & { drainPowerVictimTrait?: { isDrained(): boolean } }) =>
        building.drainPowerVictimTrait?.isDrained())) return;
    const general = this.rules.ini.getSection('General');
    const side = this.country(player).side;
    const advanced = side === 1 ? this.rules.buildingRules.get(general?.getString('NodAdvancedPower') ?? '') : undefined;
    const standardKey = side === 0 ? 'GDIPowerPlant' : side === 2 ? 'ThirdPowerPlant' : 'NodRegularPower';
    return advanced && !advanced.prerequisite.length ? advanced :
      this.rules.buildingRules.get(general?.getString(standardKey) ?? '');
  }

  private tryPlanWalls(player: GamePlayer, difficulty: NativeAiDifficulty, buildings: NativeBuilding[], plan: PlannedStructure[], defense: PlannedStructure): boolean {
    const percentages = this.rules.ini.getSection('General')?.getNumberArray('AIPickWallDefensePercent') ?? [];
    if (this.game.generateRandomInt(0, 99) >= nativeDifficultyValue(percentages, difficulty)) return false;
    const side = this.country(player).side;
    const wall = this.rules.ini.getSection('AI')?.getArray('ConcreteWalls')
      .map((name) => this.rules.buildingRules.get(name))
      .find((rule) => {
        const plannedSide = rule?.ini.getNumber('AIBasePlanningSide', -1);
        return plannedSide === -1 || plannedSide === side;
      });
    if (!wall) return false;
    const defenseIndex = plan.indexOf(defense);
    for (let index = defenseIndex - 1; index >= 0; index--) {
      const building = buildings.find((candidate) => candidate.id === plan[index].objectId);
      if (!building?.rules.ini.getBool('ProtectWithWall') || plan[index + 1]?.rule === wall) continue;
      const { rx, ry } = building.tile;
      const { width, height } = building.art.foundation;
      const perimeter = getNativeWallPerimeter(rx, ry, width, height).flatMap(([x, y]) => {
        const tile = this.game.map.tiles.getByMapCoords(x, y);
        return tile && this.game.map.isWithinBounds(tile) ? [{ rule: wall, defense: false, perimeterCell: tile }] : [];
      });
      if (!perimeter.length) return false;
      plan.splice(defenseIndex, 1);
      plan.splice(index + 1, 0, ...perimeter);
      return true;
    }
    return false;
  }

  private getPerimeterOccupant(node: PlannedStructure): number | undefined {
    const tile = node.perimeterCell;
    if (!tile || !node.rule?.wall) return;
    const overlay = this.game.art.getObject(node.rule.name, ObjectType.Building).toOverlay;
    return this.game.map.getGroundObjectsOnTile(tile).find(object => object.isBuilding() ||
      object.isOverlay() && object.name === overlay)?.id;
  }

  private scatterConstructionSite(player: GamePlayer, worker: ConstructionWorker, rule: TechnoRules, origin: GameTile): boolean {
    const { width, height } = this.game.art.getObject(rule.name, ObjectType.Building).foundation;
    const blockers = new Set<DeployableVehicle>();
    for (let x = 0; x < width; x++) {
      for (let y = 0; y < height; y++) {
        const tile = this.game.map.tiles.getByMapCoords(origin.rx + x, origin.ry + y);
        if (!tile) continue;
        for (const object of this.game.map.getGroundObjectsOnTile(tile)) {
          if (!object.isUnit()) continue;
          const unit = object as unknown as DeployableVehicle;
          if (unit.owner === player || this.game.alliances.areAllied(player, unit.owner)) blockers.add(unit);
        }
      }
    }
    if (!blockers.size || !worker.canPlaceAt(rule.name, origin, {
      normalizedTile: true, ignoreAdjacent: true, ignoreShroud: true, ignoreObjects: [...blockers] as GameObject[],
    })) return false;
    for (const unit of blockers) {
      if (unit.unitOrderTrait.isIdle()) unit.unitOrderTrait.addTask(new ScatterTask(this.game));
    }
    return true;
  }

  private pickDefense(player: GamePlayer, difficulty: NativeAiDifficulty, buildings: NativeBuilding[]) {
    const center = buildings.find((building) => building.rules.constructionYard)?.centerTile ?? this.threat.getBaseCenter(player);
    if (!center) return;
    const country = this.country(player);
    const wallTower = this.rules.ini.getSection('General')?.getString('WallTower')?.toUpperCase();
    // 0x5072B3 gathers the realized BuildingTypes for the defense-only
    // prerequisite list. The ordinary building chooser uses the plan order.
    const present = new Set(buildings.filter(building => !building.rules.isBaseDefense &&
      building.name.toUpperCase() !== wallTower).map(building => building.name.toUpperCase()));
    const candidates = getNativeDefenseTypes(this.rules, country.side)
      .map((name) => this.rules.buildingRules.get(name))
      .filter((rule): rule is TechnoRules => !!rule && hasNativeOwner(rule, country, this.rules) &&
        rule.techLevel <= player.production!.maxTechLevel && hasNativePlanPrerequisites(this.rules, rule, present))
      .map((rule) => ({ rule, values: readDefenseValues(rule) }));
    const table = this.rules.ini.getSection('AI')?.getNumberArray('AIForcePredictionFudge') ?? [];
    const fudge = nativeDifficultyValue(table, difficulty);
    const defenses = buildings.map((building) => ({ cell: building.tile, values: readDefenseValues(building.rules) }));
    return chooseNativeDefense(center, defenses, candidates, getNativeForceValues(this.threat.getEnemy(player)),
      fudge, (low, high) => low === high ? low : this.game.generateRandomInt(Math.min(low, high), Math.max(low, high)));
  }

  private findBuildSite(worker: ConstructionWorker, buildings: NativeBuilding[], rule: TechnoRules,
    siteWeight?: (tile: GameTile) => number,
  ): GameTile | undefined {
    const foundation = this.game.art.getObject(rule.name, ObjectType.Building).foundation;
    const valid = (tile: GameTile) => worker.canPlaceAt(rule.name, tile, {
      normalizedTile: true, ignoreShroud: true, ignoreAdjacent: true,
    });
    // Native base reservation uses its own perimeter and AIBaseSpacing. In
    // particular, Yuri's broad slave miner footprint is BaseNormal=no and
    // does not extend human building adjacency for a following factory.
    const map = this.game.map;
    const spacing = Math.max(0, this.rules.ini.getSection('AI')?.getNumber('AIBaseSpacing', 1) ?? 1);
    const preferredSpacing = spacing + Number(rule.ini.getBool('ProtectWithWall') || rule.ini.getBool('WantsExtraSpace'));
    const anchors = buildings.filter((building) => building.rules.baseNormal);
    const clearBorder = (tile: GameTile, border: number) => {
      for (let y = -border; y < foundation.height + border; y++) {
        for (let x = -border; x < foundation.width + border; x++) {
          if (x >= 0 && x < foundation.width && y >= 0 && y < foundation.height) continue;
          const neighbor = map.tiles.getByMapCoords(tile.rx + x, tile.ry + y);
          if (!neighbor || !map.isWithinBounds(neighbor) || map.getGroundObjectsOnTile(neighbor).some(
            (object) => object.isBuilding() || object.isTerrain(),
          )) return false;
        }
      }
      return true;
    };
    const ranges = preferredSpacing && !rule.naval ? [preferredSpacing, 0] : [0];
    for (const clearance of ranges) {
      let best: GameTile | undefined;
      let weight = Infinity;
      for (const anchor of anchors) {
        const origin = map.tiles.getByMapCoords(anchor.tile.rx - foundation.width + 1, anchor.tile.ry - foundation.height + 1);
        if (!origin) continue;
        const perimeter = {
          width: anchor.art.foundation.width + foundation.width - 1,
          height: anchor.art.foundation.height + foundation.height - 1,
        };
        const range = rule.naval ? Math.max(12, rule.adjacent) : preferredSpacing + 2;
        const finder = new RadialTileFinder(map.tiles, map.mapBounds, origin, perimeter, clearance + 1, range,
          (candidate) => valid(candidate) && clearBorder(candidate, clearance));
        for (let tile = finder.getNextTile(); tile; tile = finder.getNextTile()) {
          if (!siteWeight) return tile;
          const candidateWeight = siteWeight(tile);
          if (candidateWeight < weight) {
            weight = candidateWeight;
            best = tile;
          }
        }
      }
      if (best) return best;
    }
  }

  debugGetState() {
    return [...this.houses].map(([player, house]) => ({
      player: player.name,
      difficulty: player.aiTriggerDifficulty,
      openingGrant: house.openingGrant,
      productionMode: house.productionMode,
      emergencyMode: house.emergencyMode,
      lastBuildingAttack: house.lastBuildingAttack,
      lastBuildingAttackerIndex: house.lastBuildingAttackerIndex,
      navalAllowed: house.navalAllowed,
      nextRepairTick: house.nextRepairTick,
      placements: house.placements,
      pendingStructure: house.pendingStructure?.rule.name,
      active: house.active.map(({ rule }) => rule.name),
      plan: house.plan?.map((node) => ({ name: node.rule?.name, defense: node.defense, objectId: node.objectId, filled: node.filled })),
    }));
  }

  getHash(): number {
    return fnv32a([...this.houses.values()].flatMap((house) => [house.placements,
      house.productionMode, house.nextRepairTick, house.emergencyMode, house.lastBuildingAttack,
      house.lastBuildingAttackerIndex, Number(house.navalAllowed),
      ...(house.pendingStructure ? [house.pendingStructure.rule.index, house.plan?.indexOf(house.pendingStructure.node) ?? -1] : [-1]),
      ...house.active.flatMap(({ rule, node, item, retryAt }) =>
        [rule.index, house.plan?.indexOf(node) ?? -1, item.nativeFactory?.factoryId ?? -1, retryAt]), -1,
      ...(house.plan ?? []).flatMap((node) => [node.rule?.index ?? -1, node.objectId ?? -1, Number(node.filled ?? false),
        node.failedPlacements ?? 0, node.tile?.rx ?? -1, node.tile?.ry ?? -1,
        node.perimeterCell?.rx ?? -1, node.perimeterCell?.ry ?? -1]),
    ]));
  }
}
