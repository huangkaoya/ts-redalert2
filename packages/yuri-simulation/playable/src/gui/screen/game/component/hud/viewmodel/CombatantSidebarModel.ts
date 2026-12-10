import { FactoryType, TechnoRules } from '../../../../../../game/rules/TechnoRules';
import { ProductionQueue, QueueStatus, QueueType } from '../../../../../../game/player/production/ProductionQueue';
import { ObjectType } from '../../../../../../engine/type/ObjectType';
import { DockTrait } from '../../../../../../game/gameobject/trait/DockTrait';
import {
  SidebarCategory,
  SidebarItemStatus,
  SidebarItemTargetType,
  SidebarModel,
  type SidebarItem,
  type SidebarSpecialRules,
  type SidebarTechnoRules,
} from './SidebarModel';
import { SuperWeaponStatus } from '../../../../../../game/SuperWeapon';
import type { EventLike } from '../../../../../../util/event';

type CombatantSidebarTechnoRules = InstanceType<typeof TechnoRules> & SidebarTechnoRules;

interface CombatantSidebarArt {
  getObject(name: string, type: ObjectType): {
    altCameo: string;
    cameo: string;
  };
}

interface CombatantSidebarDockTrait {
  numberOfDocks: number;
}

interface CombatantSidebarBuilding {
  factoryTrait?: {
    type: FactoryType;
  };
  helipadTrait?: unknown;
  name: string;
  traits: {
    find(selector: typeof DockTrait): CombatantSidebarDockTrait | undefined;
  };
  warpedOutTrait: {
    isActive(): boolean;
  };
}

interface CombatantSidebarSuperWeaponRules extends SidebarSpecialRules {
  rechargeTime: number;
}

interface CombatantSidebarSuperWeapon {
  getChargeProgress(): number;
  name: string;
  rules: CombatantSidebarSuperWeaponRules;
  status: SuperWeaponStatus;
}

export interface CombatantSidebarProduction {
  getAvailableObjects(): CombatantSidebarTechnoRules[];
  getFactoryTypeForQueueType(queueType: QueueType): FactoryType;
  getQueueForObject(rules: CombatantSidebarTechnoRules): ProductionQueue<CombatantSidebarTechnoRules>;
  getQueueTypeForObject(rules: CombatantSidebarTechnoRules): QueueType;
  hasVeteranType(factoryType: FactoryType): boolean;
  onQueueUpdate: EventLike<ProductionQueue<CombatantSidebarTechnoRules>>;
}

export interface CombatantSidebarPlayer {
  buildings: Iterable<CombatantSidebarBuilding>;
  credits: number;
  powerTrait?: {
    drain: number;
    power: number;
  };
  getLimitedUnitsBuilt(name: string): number;
  getOwnedObjectsByType(type: ObjectType, includeLimbo: boolean): Array<{
    name: string;
  }>;
  production?: CombatantSidebarProduction;
  radarTrait?: {
    isDisabled(): boolean;
  };
  superWeaponsTrait?: {
    getAll(): CombatantSidebarSuperWeapon[];
  };
}

export interface CombatantSidebarGame {
  currentTime: number;
  rules: {
    general: {
      padAircraft: string[];
    };
  };
  sellTrait: {
    computePurchaseValue(rules: CombatantSidebarTechnoRules, player: CombatantSidebarPlayer): number;
  };
}

const sidebarStatusBySuperWeaponStatus = new Map<SuperWeaponStatus, SidebarItemStatus>()
  .set(SuperWeaponStatus.Charging, SidebarItemStatus.Started)
  .set(SuperWeaponStatus.Paused, SidebarItemStatus.OnHold)
  .set(SuperWeaponStatus.Ready, SidebarItemStatus.Ready);

export class CombatantSidebarModel extends SidebarModel {
  private readonly rules: CombatantSidebarGame['rules'];

  constructor(
    readonly player: CombatantSidebarPlayer,
    game: CombatantSidebarGame,
  ) {
    super(game);
    this.rules = game.rules;
    // The map is populated before the sidebar model exists, so the opening
    // PowerChange events are already past. Initialize from the player ledger;
    // future construction/capture updates still arrive through CombatantUi.
    this.powerGenerated = player.powerTrait?.power ?? 0;
    this.powerDrained = player.powerTrait?.drain ?? 0;
  }

  get credits(): number {
    return Math.floor(this.player.credits);
  }

  get radarEnabled(): boolean {
    return !this.player.radarTrait || !this.player.radarTrait.isDisabled();
  }

  computePurchaseCost(rules: CombatantSidebarTechnoRules): number {
    return (this.game as CombatantSidebarGame).sellTrait.computePurchaseValue(rules, this.player);
  }

  updateAvailableObjects(art: CombatantSidebarArt): void {
    const production = this.player.production;
    if (!production) throw new Error('Player is not a combatant');
    const availableObjects = this.sortAvailableObjects(production.getAvailableObjects());
    for (const tab of this.tabs) {
      tab.items.length = 0;
      tab.needsUpdate = true;
    }
    this.updateSuperWeaponItems();
    for (const rules of availableObjects) {
      const objectArt = art.getObject(rules.name, rules.type);
      const tab = this.tabs[this.getSidebarCategoryForQueueType(production.getQueueTypeForObject(rules))];
      const queue = production.getQueueForObject(rules);
      const factoryType = production.getFactoryTypeForQueueType(queue.type);
      const item: SidebarItem = {
        target: {
          type: SidebarItemTargetType.Techno,
          rules,
        },
        cameo: production.hasVeteranType(factoryType) && rules.trainable ? objectArt.altCameo : objectArt.cameo,
        disabled: false,
        progress: 0,
        quantity: 0,
        status: SidebarItemStatus.Idle,
      };
      tab.items.push(item);
      this.updateSidebarTechnoItem(item, queue, production);
    }
    for (const tab of this.tabs) this.updateTabFlashing(tab);
    this.updateActiveTab();
  }

  updateActiveTab(): void {
    if (!this.activeTab.items.length) {
      const category = this.tabs.find((tab) => tab.items.length > 0)?.id;
      if (category !== undefined) this.selectTab(category);
    }
  }

  updateFromQueue(queue: ProductionQueue<CombatantSidebarTechnoRules>): void {
    const production = this.player.production;
    if (!production) throw new Error('Player is not a combatant');
    const tab = this.tabs[this.getSidebarCategoryForQueueType(queue.type)];
    tab.needsUpdate = true;
    for (const item of tab.items)
      if (
        item.target.type === SidebarItemTargetType.Techno &&
        production.getQueueForObject(item.target.rules as CombatantSidebarTechnoRules) === queue
      )
        this.updateSidebarTechnoItem(item, queue, production);
    this.updateTabFlashing(tab);
  }

  updateSuperWeapons(): void {
    this.updateSuperWeaponItems();
    this.updateActiveTab();
  }

  updateSuperWeaponItems(): void {
    const superWeapons = this.player.superWeaponsTrait
      ?.getAll()
      .slice()
      .sort(
        (left, right) =>
          1e3 * (left.rules.rechargeTime - right.rules.rechargeTime) + left.name.charCodeAt(0) - right.name.charCodeAt(0),
      );
    const tab = this.tabs[SidebarCategory.Armory];
    tab.needsUpdate = true;
    const firstTechnoItem = tab.items.findIndex((item) => item.target.type === SidebarItemTargetType.Techno);
    if (firstTechnoItem !== -1) tab.items.splice(0, firstTechnoItem);
    else tab.items.length = 0;
    const items = superWeapons?.map((superWeapon) => {
      const status = sidebarStatusBySuperWeaponStatus.get(superWeapon.status);
      if (status === undefined) throw new Error(`Unhandled super weapon status "${superWeapon.status}"`);
      return {
        target: {
          type: SidebarItemTargetType.Special as const,
          rules: superWeapon.rules,
        },
        cameo: superWeapon.rules.sidebarImage,
        disabled: false,
        progress: superWeapon.getChargeProgress(),
        quantity: 1,
        status,
      };
    });
    if (items) tab.items.unshift(...items);
    this.updateTabFlashing(tab);
  }

  updateTabFlashing(tab: (typeof this.tabs)[number]): void {
    tab.flashing = tab.items.some((item) => item.status === SidebarItemStatus.Ready);
  }

  updateSidebarTechnoItem(
    item: SidebarItem,
    queue: ProductionQueue<CombatantSidebarTechnoRules>,
    production: CombatantSidebarProduction,
  ): void {
    if (item.target.type === SidebarItemTargetType.Special) throw new Error('Sidebar item must be of type Techno');
    const rules = item.target.rules as CombatantSidebarTechnoRules;
    const buildings = [...this.player.buildings];
    let reachedBuildLimit = false;
    if (Number.isFinite(rules.buildLimit)) {
      const built =
        rules.buildLimit >= 0
          ? (rules.type === ObjectType.Building ? buildings : this.player.getOwnedObjectsByType(rules.type, true)).filter(
              (object) => object.name === rules.name,
            ).length
          : this.player.getLimitedUnitsBuilt(rules.name);
      reachedBuildLimit = built >= Math.abs(rules.buildLimit);
    }
    if (this.rules.general.padAircraft.includes(rules.name)) {
      const docks = buildings
        .filter((building) => building.factoryTrait?.type === FactoryType.AircraftType && building.helipadTrait)
        .reduce((count, building) => count + (building.traits.find(DockTrait)?.numberOfDocks ?? 0), 0);
      reachedBuildLimit =
        reachedBuildLimit ||
        this.player
          .getOwnedObjectsByType(ObjectType.Aircraft, true)
          .filter((object) => this.rules.general.padAircraft.includes(object.name)).length >= docks;
    }
    const factoryType = production.getFactoryTypeForQueueType(queue.type);
    const factories = buildings.filter(
      (building) => building.factoryTrait?.type === factoryType && !building.warpedOutTrait.isActive(),
    );
    const queuedItems = queue.find(rules);
    item.progress = queuedItems.length ? queuedItems[0]!.progress : 0;
    item.quantity = queuedItems.reduce((quantity, queuedItem) => quantity + queuedItem.quantity, 0);
    item.status = this.computeStatus(queue, queuedItems[0]);
    item.deliveryBlocked = item.status === SidebarItemStatus.Ready && queuedItems[0]?.deliveryBlocked;
    item.disabled =
      (queue.maxSize === 1 && queuedItems[0] !== queue.getFirst()) ||
      reachedBuildLimit ||
      (!factories.length && (!queue.currentSize || queuedItems[0] !== queue.getFirst()));
  }

  getTabForQueueType(queueType: QueueType) {
    return this.tabs[this.getSidebarCategoryForQueueType(queueType)];
  }

  getSidebarCategoryForQueueType(queueType: QueueType): SidebarCategory {
    switch (queueType) {
      case QueueType.Structures:
        return SidebarCategory.Structures;
      case QueueType.Armory:
        return SidebarCategory.Armory;
      case QueueType.Infantry:
        return SidebarCategory.Infantry;
      case QueueType.Vehicles:
      case QueueType.Ships:
      case QueueType.Aircrafts:
        return SidebarCategory.Vehicles;
      default:
        throw new Error('Unhandled queueType ' + QueueType[queueType]);
    }
  }

  computeStatus(
    queue: ProductionQueue<CombatantSidebarTechnoRules>,
    queuedItem: ReturnType<ProductionQueue<CombatantSidebarTechnoRules>['getFirst']>,
  ): SidebarItemStatus {
    return queuedItem
      ? queue.getFirst() === queuedItem
        ? queue.status === QueueStatus.Ready
          ? SidebarItemStatus.Ready
          : queue.status === QueueStatus.OnHold
            ? SidebarItemStatus.OnHold
            : SidebarItemStatus.Started
        : SidebarItemStatus.InQueue
      : SidebarItemStatus.Idle;
  }

  sortAvailableObjects(objects: Iterable<CombatantSidebarTechnoRules>): CombatantSidebarTechnoRules[] {
    return [...objects].sort((left, right) => {
      const leftType = this.getObjectTypeSortValue(left);
      const rightType = this.getObjectTypeSortValue(right);
      return leftType === rightType
        ? left.aiBasePlanningSide === right.aiBasePlanningSide
          ? left.techLevel === right.techLevel
            ? left.prerequisite.length < right.prerequisite.length
              ? -1
              : 1
            : left.techLevel < right.techLevel
              ? -1
              : 1
          : (left.aiBasePlanningSide ?? -1) < (right.aiBasePlanningSide ?? -1)
            ? -1
            : 1
        : leftType - rightType;
    });
  }

  getObjectTypeSortValue(rules: CombatantSidebarTechnoRules): number {
    return rules.type === ObjectType.Aircraft
      ? 1
      : rules.type === ObjectType.Vehicle
        ? rules.naval
          ? 2
          : rules.consideredAircraft
            ? 1
            : 0
        : 0;
  }
}
