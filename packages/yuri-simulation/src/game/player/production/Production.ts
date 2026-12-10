import { ProductionQueue, QueueStatus, QueueType } from './ProductionQueue';
import { BuildCat, FactoryType } from '../../rules/TechnoRules';
import { ObjectType } from '../../../engine/type/ObjectType';
import { EventDispatcher, type EventLike } from '../../../util/event';
import { PrereqCategory } from '../../rules/GeneralRules';
import { SideType } from '../../SideType';
import { BuildStatus } from '../../gameobject/BuildStatus';
import { nativeHouseCategory, readNativeCategoryFactors, type NativeHouseDifficultyProfile } from '../../ai/NativeHouseDifficulty';
import type { IniSection } from '../../../data/IniSection';
import { getStockSecretProduction, type StockSecretProduction } from './StockSecretLab';

type ProductionFactoryType=number;
interface ProductionSuperWeapon { disableableFromShell:boolean; }
export interface ProductionQueueObject { buildCat:number; buildLimit:number; name:string; naval:boolean; type:ObjectType; }
interface NativeProductionItem {
  cost: number;
  type?: number;
  buildCat?: number;
  freeUnit?: string;
  dock?: string[];
}
export type NativeMobileObjectType = ObjectType.Vehicle | ObjectType.Infantry | ObjectType.Aircraft;
export type NativeMobileProductionChoice = ProductionObject & NativeProductionItem;
export interface ProductionObject extends ProductionQueueObject { owner:string[]; superWeapon:string|undefined; techLevel:number; requiresStolenAlliedTech:boolean; requiresStolenSovietTech:boolean; requiresStolenThirdTech:boolean; prerequisite:string[]; prerequisiteOverride:string[]; isAvailableTo(country:unknown):boolean; ini?: Pick<IniSection, 'getBool'>; }
export interface ProductionFactoryBuilding {
  id?: number;
  name: string;
  stockSecretProduction?: StockSecretProduction;
  isSpawned?: boolean;
  isDestroyed?: boolean;
  buildStatus?: BuildStatus;
  poweredTrait?: { isPoweredOn(): boolean };
  factoryTrait?: { type?: ProductionFactoryType };
  warpedOutTrait?: { isActive(): boolean };
  dockTrait?: { getFirstAvailableDockNumber(): number | undefined };
  rules?: {
    ini?: Pick<IniSection, 'getBool' | 'getString'>;
    factory?: ProductionFactoryType; naval?: boolean; owner?: string[];
    factoryPlant?: boolean;
    infantryCostBonus?: number; unitsCostBonus?: number; aircraftCostBonus?: number;
    buildingsCostBonus?: number; defencesCostBonus?: number;
  };
}
/** Structural player surface — Player.buildings is a Set of owned objects with rules at runtime. */
export interface ProductionPlayer {
  buildings: Iterable<ProductionFactoryBuilding>;
  country: unknown;
  isAi: boolean;
  nativeHouseDifficulty?: NativeHouseDifficultyProfile;
  /** Used for PrerequisiteProcAlternate (e.g. undeployed SMIN). */
  getOwnedObjectsByType?(type: ObjectType, includeLimbo?: boolean): Array<{ name: string }>;
  getLimitedUnitsBuilt?(name: string): number;
}
export interface ProductionRules {
  mpDialogSettings: { techLevel: number };
  general: {
    maximumQueuedObjects: number;
    prereqCategories: Map<PrereqCategory, string[]>;
    prerequisiteProcAlternate: string[];
    padAircraft?: string[];
  };
  ini?: { getSection(section: string): Pick<IniSection, 'getString' | 'getBool'> | undefined };
  /** `[AI] BuildTech=` — battle labs stay buildable when superweapons are off. */
  ai?: { buildTech?: string[] };
  hasSuperWeapon(name: string): boolean;
  getSuperWeapon(name: string): ProductionSuperWeapon;
}
export interface ProductionGameOptions { superWeapons:boolean; }
interface QueueCreditTotals { queuedNominalCredits:number; queuedPaidCredits:number; queuedRemainingCredits:number; }
const prereqCategoryByName=new Map<string,PrereqCategory>().set('POWER',PrereqCategory.Power).set('FACTORY',PrereqCategory.Factory).set('BARRACKS',PrereqCategory.Barracks).set('RADAR',PrereqCategory.Radar).set('TECH',PrereqCategory.Tech).set('PROC',PrereqCategory.Proc);
class ProductionImpl {
  player:ProductionPlayer|undefined;
  maxTechLevel:number;
  gameOpts:ProductionGameOptions;
  rules:ProductionRules;
  allAvailableObjects:ProductionObject[];
  buildSpeedModifier:number;
  queues:Map<QueueType,ProductionQueue<ProductionObject>>;
  _onQueueUpdate:EventDispatcher<ProductionQueue<ProductionObject>,ProductionImpl>;
  primaryFactories:Map<ProductionFactoryType,ProductionFactoryBuilding>;
  factoryCounts:Map<ProductionFactoryType,number>;
  veteranTypes:Set<number>;
  stolenTech:Set<SideType>;
  warnedUnknownSuperWeapons:Set<string>|undefined;
  private nativeCountryCostFactors?: ReturnType<typeof readNativeCategoryFactors>;
  private readonly nativeMobileChoices = new Map<NativeMobileObjectType, NativeMobileProductionChoice>();

  static factory(player:ProductionPlayer,rules:ProductionRules,gameOpts:ProductionGameOptions,allAvailableObjects:ProductionObject[]):ProductionImpl {const production=new ProductionImpl(player,rules.mpDialogSettings.techLevel,gameOpts,rules,allAvailableObjects),maximumQueuedObjects=rules.general.maximumQueuedObjects+1;return(production.addQueue(QueueType.Structures,new ProductionQueue(QueueType.Structures,1,1)),production.addQueue(QueueType.Armory,new ProductionQueue(QueueType.Armory,1,1)),production.addQueue(QueueType.Infantry,new ProductionQueue(QueueType.Infantry,maximumQueuedObjects,maximumQueuedObjects)),production.addQueue(QueueType.Vehicles,new ProductionQueue(QueueType.Vehicles,maximumQueuedObjects,maximumQueuedObjects)),production.addQueue(QueueType.Ships,new ProductionQueue(QueueType.Ships,maximumQueuedObjects,maximumQueuedObjects)),production.addQueue(QueueType.Aircrafts,new ProductionQueue(QueueType.Aircrafts,0,maximumQueuedObjects)),production);}
  constructor(player:ProductionPlayer,maxTechLevel:number,gameOpts:ProductionGameOptions,rules:ProductionRules,allAvailableObjects:ProductionObject[]){((this.player=player),(this.maxTechLevel=maxTechLevel),(this.gameOpts=gameOpts),(this.rules=rules),(this.allAvailableObjects=allAvailableObjects),(this.buildSpeedModifier=1),(this.queues=new Map()),(this._onQueueUpdate=new EventDispatcher()),(this.primaryFactories=new Map()),(this.factoryCounts=new Map()),(this.veteranTypes=new Set()),(this.stolenTech=new Set()));}
  get onQueueUpdate():EventLike<ProductionQueue<ProductionObject>,ProductionImpl>{return this._onQueueUpdate.asEvent();}
  addQueue(type:QueueType,queue:ProductionQueue<ProductionObject>):void {(this.queues.set(type,queue),queue.onUpdate.subscribe(()=>this._onQueueUpdate.dispatch(this,queue)));}
  getQueue(type:QueueType):ProductionQueue<ProductionObject>{const queue=this.queues.get(type);if(!queue)throw new Error('No queue found with type '+QueueType[type]);return queue;}
  getAllQueues():ProductionQueue<ProductionObject>[] {return[...this.queues.values()];}
  getObjectCost(object: NativeProductionItem & { name?: string }, useNativePrice = false): number {
    const player = this.player;
    const profile = player?.nativeHouseDifficulty;
    if (!player || (!profile && !useNativePrice)) return object.cost;
    const countryName = (player.country as { name?: string } | undefined)?.name;
    const categoryCost = profile?.categoryCost ?? (this.nativeCountryCostFactors ??= readNativeCategoryFactors(
      countryName ? this.rules.ini?.getSection(countryName) : undefined, 'Cost',
    ));

    const plantFactors = [1, 1, 1, 1, 1];
    for (const building of player.buildings) {
      const rules = building.rules;
      if (!rules?.factoryPlant || building.isDestroyed || building.isSpawned === false ||
        building.buildStatus === BuildStatus.BuildDown) continue;
      plantFactors[0] *= rules.infantryCostBonus ?? 1;
      plantFactors[1] *= rules.unitsCostBonus ?? 1;
      plantFactors[2] *= rules.aircraftCostBonus ?? 1;
      plantFactors[3] *= rules.buildingsCostBonus ?? 1;
      plantFactors[4] *= rules.defencesCostBonus ?? 1;
    }
    const adjustedCost = (item: NativeProductionItem, cost = item.cost) => {
      const category = nativeHouseCategory(item.type, item.buildCat);
      return Math.trunc(cost * Math.fround(plantFactors[category] ?? 1) * (categoryCost[category] ?? 1));
    };
    const { bareCost, pad, free } = this.getNativePriceParts(object);
    const padCost = pad ? Math.trunc((adjustedCost(pad[0]) + adjustedCost(pad[1])) / 2) : 0;
    const adjusted = adjustedCost(object, bareCost) + padCost;
    return free ? Math.max(0, adjusted + adjustedCost(free)) : adjusted;
  }

  getBaseObjectCost(object: NativeProductionItem & { name?: string }): number {
    return this.getNativePriceParts(object).bareCost;
  }

  private getNativePriceParts(object: NativeProductionItem & { name?: string }): {
    bareCost: number; pad?: [NativeProductionItem, NativeProductionItem]; free?: NativeProductionItem;
  } {
    if (object.type !== ObjectType.Building) return { bareCost: object.cost };
    const [firstPad, secondPad] = this.rules.general.padAircraft ?? [];
    const separateAircraft = this.rules.ini?.getSection('General')?.getBool('SeparateAircraft') ?? false;
    const first = !separateAircraft && firstPad ? this.findPricedType(firstPad) : undefined;
    const second = first?.dock?.[0] === object.name && secondPad ? this.findPricedType(secondPad) : undefined;
    const pad: [NativeProductionItem, NativeProductionItem] | undefined = first && second ? [first, second] : undefined;
    const bareCost = object.cost - (pad ? Math.trunc((pad[0].cost + pad[1].cost) / 2) : 0);
    const free = object.freeUnit ? this.findPricedType(object.freeUnit) : undefined;
    return { bareCost: free ? Math.max(0, bareCost - free.cost) : bareCost, pad, free };
  }

  private findPricedType(name: string): NativeProductionItem | undefined {
    return this.allAvailableObjects.find(
      (type): type is ProductionObject & NativeProductionItem => type.name === name && 'cost' in type,
    );
  }
  getQueueCreditTotals():QueueCreditTotals {let queuedNominalCredits=0,queuedPaidCredits=0;for(const queue of this.queues.values())((queuedNominalCredits+=queue.queuedNominalCredits),(queuedPaidCredits+=queue.queuedPaidCredits));return{queuedNominalCredits,queuedPaidCredits,queuedRemainingCredits:queuedNominalCredits-queuedPaidCredits};}
  getQueueTypeForObject(object:ProductionQueueObject):QueueType {if(object.type===ObjectType.Building)return object.buildCat===BuildCat.Combat?QueueType.Armory:QueueType.Structures;if(object.type===ObjectType.Infantry)return QueueType.Infantry;if(object.type===ObjectType.Vehicle)return object.naval?QueueType.Ships:QueueType.Vehicles;if(object.type===ObjectType.Aircraft)return QueueType.Aircrafts;throw new Error('Unsupported object type '+ObjectType[object.type]);}
  getQueueForObject(object:ProductionObject):ProductionQueue<ProductionObject>{return this.getQueue(this.getQueueTypeForObject(object));}
  getQueueTypeForFactory(factoryType:ProductionFactoryType):QueueType {if(factoryType===FactoryType.InfantryType)return QueueType.Infantry;if(factoryType===FactoryType.UnitType)return QueueType.Vehicles;if(factoryType===FactoryType.AircraftType)return QueueType.Aircrafts;if(factoryType===FactoryType.NavalUnitType)return QueueType.Ships;throw new Error('Unsupported factory type '+FactoryType[factoryType]);}
  getFactoryTypeForQueueType(queueType:QueueType):ProductionFactoryType {if(queueType===QueueType.Structures||queueType===QueueType.Armory)return FactoryType.BuildingType;if(queueType===QueueType.Infantry)return FactoryType.InfantryType;if(queueType===QueueType.Vehicles)return FactoryType.UnitType;if(queueType===QueueType.Aircrafts)return FactoryType.AircraftType;if(queueType===QueueType.Ships)return FactoryType.NavalUnitType;throw new Error('Unsupported queue type '+QueueType[queueType]);}
  getQueueForFactory(factoryType:ProductionFactoryType):ProductionQueue<ProductionObject>{return this.getQueue(this.getQueueTypeForFactory(factoryType));}
  getNativeProductionFactories(): Array<ProductionFactoryBuilding & { id: number }> {
    return [...(this.player?.buildings ?? [])]
      .filter((factory): factory is ProductionFactoryBuilding & { id: number } =>
        factory.id !== undefined && !!factory.rules?.factory && factory.rules.factory === factory.factoryTrait?.type &&
        factory.isSpawned !== false && !factory.isDestroyed)
      .sort((left, right) => left.id - right.id);
  }

  getNativeFreeFactoryCountFor(object: ProductionObject): number {
    const queues = this.getAllQueues();
    const type = this.getFactoryTypeFor(object);
    const available = this.getNativeProductionFactories().filter((factory) =>
      factory.factoryTrait?.type === type && queues.every((queue) => !queue.getNativeFactoryJob(factory.id)));
    for (const queue of queues) {
      if (this.getFactoryTypeForQueueType(queue.type) !== type) continue;
      for (const item of queue.getAll()) {
        if (item.nativeFactory?.factoryId !== undefined) continue;
        for (let remaining = item.quantity; remaining > 0; remaining--) {
          const index = available.findIndex((factory) => this.matchesNativeFactory(factory, item.rules));
          if (index === -1) break;
          available.splice(index, 1);
        }
      }
    }
    return available.filter((factory) => this.matchesNativeFactory(factory, object)).length;
  }

  matchesNativeFactory(factory: ProductionFactoryBuilding, object: ProductionObject): boolean {
    if (factory.isDestroyed || factory.isSpawned === false || factory.buildStatus === BuildStatus.BuildDown ||
      factory.buildStatus === BuildStatus.BuildUp || factory.warpedOutTrait?.isActive() ||
      !this.matchesFactory(factory, object)) return false;
    return factory.factoryTrait?.type !== FactoryType.AircraftType ||
      !factory.dockTrait || factory.dockTrait.getFirstAvailableDockNumber() !== undefined;
  }

  getNativeFactoryJob(factoryId: number) {
    return this.getAllQueues().find((queue) => queue.getNativeFactoryJob(factoryId))?.getNativeFactoryJob(factoryId);
  }

  getNativeMobileChoice(type: NativeMobileObjectType) {
    return this.nativeMobileChoices.get(type);
  }

  setNativeMobileChoice(type: NativeMobileObjectType, object: NativeMobileProductionChoice): void {
    this.nativeMobileChoices.set(type, object);
  }

  clearNativeMobileChoice(type: NativeMobileObjectType): void {
    this.nativeMobileChoices.delete(type);
  }

  clearNativeMobileChoices(): void {
    this.nativeMobileChoices.clear();
  }

  reserveNativeMobileChoiceJob(factory: ProductionFactoryBuilding & { id: number }) {
    const choice = [...this.nativeMobileChoices.values()].find(object => this.matchesNativeFactory(factory, object));
    if (!choice) return;
    const queue = this.getQueueForObject(choice);
    if (queue.status === QueueStatus.OnHold) return;
    const order = queue.push(choice, 1, this.getObjectCost(choice), { separate: true });
    const item = order && queue.reserveNativeFactoryJob(factory.id, pending => pending === order);
    if (item) return { queue, item };
  }

  releaseNativeFactoryJob(factoryId: number) {
    const job = this.getAllQueues().find((queue) => queue.getNativeFactoryJob(factoryId))?.releaseNativeFactoryJob(factoryId);
    const type = job?.rules.type;
    if (type === ObjectType.Vehicle || type === ObjectType.Infantry || type === ObjectType.Aircraft) {
      this.clearNativeMobileChoice(type);
    }
    return job;
  }

  updateNativeConstructionQueueCapacity(): void {
    if (!this.player?.nativeHouseDifficulty) return;
    const count = this.getFactoryCount(FactoryType.BuildingType);
    this.getQueue(QueueType.Structures).setNativeConstructionCapacity(count);
    this.getQueue(QueueType.Armory).setNativeConstructionCapacity(count);
  }
  isBuildTech(name: string): boolean {
    const list = this.rules.ai?.buildTech ?? [];
    const upper = name.toUpperCase();
    return list.some((entry) => entry.toUpperCase() === upper);
  }
  /**
   * Shell "superweapons off" hides a building whose SuperWeapon is
   * DisableableFromShell. `[AI] BuildTech=` (GATECH/NATECH/YATECH) is exempt:
   * the lab is a tech prerequisite, not the superweapon structure.
   */
  shellHidesForSuperWeapon(object: ProductionObject): boolean {
    if (object.type !== ObjectType.Building || !object.superWeapon || this.gameOpts.superWeapons) return false;
    if (this.isBuildTech(object.name)) return false;
    return !!this.rules.getSuperWeapon(object.superWeapon).disableableFromShell;
  }
  isAvailableForProduction(object: ProductionObject): boolean {
    if (object.superWeapon && !this.rules.hasSuperWeapon(object.superWeapon)) {
      const key = `${object.name}:${object.superWeapon}`;
      const warnings = this.warnedUnknownSuperWeapons ??= new Set();
      if (!warnings.has(key)) {
        warnings.add(key);
        console.warn(`生产列表遇到未知超级武器 "${object.superWeapon}"，已隐藏对象 "${object.name}"。`);
      }
      return false;
    }
    if (this.player?.nativeHouseDifficulty) return this.canNativeComputerBuild(object) && this.hasFactoryFor(object);
    if (this.hasStockLabGrant(object)) return this.admitsStockGrantLimit(object) && this.hasFactoryFor(object);
    return object.techLevel !== -1 && object.techLevel <= this.maxTechLevel &&
      (object.buildLimit !== 0 || !!this.player?.isAi) && !this.shellHidesForSuperWeapon(object) &&
      this.hasFactoryFor(object) && this.meetsPrerequisites(object);
  }

  /** HouseClass::CanBuild 0x004F7870, before the separate factory search. */
  canNativeComputerBuild(object: ProductionObject): boolean {
    const player = this.player;
    if (!player) return false;
    const overrides = object.prerequisiteOverride.map(name => name.toUpperCase());
    const hasOverride = overrides.length > 0 && [...player.buildings].some(building =>
      building.isSpawned !== false && !building.isDestroyed && overrides.includes(building.name.toUpperCase()));
    if (hasOverride || this.hasStockLabGrant(object)) return this.admitsStockGrantLimit(object);
    // The computer arm returns after technology and country qualification.
    // The ordinary prerequisite list and BuildLimit belong to the human arm.
    return object.techLevel !== -1 && object.techLevel <= this.maxTechLevel && this.meetsStolenTech(object) &&
      object.isAvailableTo(player.country) && !this.shellHidesForSuperWeapon(object);
  }

  private hasStockLabGrant(object: ProductionObject): boolean {
    for (const building of this.player?.buildings ?? []) {
      if (building.isDestroyed) continue;
      const grant = getStockSecretProduction(building, (name, type) =>
        this.allAvailableObjects.some(candidate => candidate.type === type && candidate.name.toUpperCase() === name));
      if (grant?.type === object.type && grant.name === object.name.toUpperCase()) return true;
    }
    return false;
  }

  private admitsStockGrantLimit(object: ProductionObject, acceptHeldProduct = false): boolean {
    const player = this.player!;
    const limit = object.buildLimit;
    if (limit === Infinity) return true;
    if (limit < 0) return (player.getLimitedUnitsBuilt?.(object.name) ?? 0) < -limit;
    const owned = object.type === ObjectType.Building ? Array.from(player.buildings) :
      player.getOwnedObjectsByType?.(object.type, true) ?? [];
    const held = acceptHeldProduct ? this.getQueueForObject(object).getAll().filter(item =>
      item.rules.name === object.name && item.nativeFactory?.factoryId !== undefined).length : 0;
    const count = owned.filter(item => item.name === object.name).length + held;
    if (count < limit) return true;
    return limit > 0 && held > 0 && (object.type !== ObjectType.Infantry || count === limit);
  }
  getAvailableObjects():ProductionObject[]{return this.allAvailableObjects.filter(object=>this.isAvailableForProduction(object));}
  hasFactoryFor(object: ProductionObject): boolean {
    return !object.owner.length || [...this.player!.buildings].some((building) => this.matchesFactory(building, object));
  }
  hasOnlineFactoryFor(object: ProductionObject): boolean {
    return this.hasMatchingOnlineFactory(object, building => this.matchesFactory(building, object));
  }
  /** ObjectTypeClass::FindFactory(1,1,1) at 0x005F7900, for House priority decisions. */
  hasNativeChoiceFactory(object: ProductionObject): boolean {
    if (!this.admitsStockGrantLimit(object, true)) return false;
    const anyOwner = object.ini?.getBool('DoubleOwned');
    return this.hasMatchingOnlineFactory(object, building => {
      const owners = building.rules?.owner ?? [];
      const anyFactoryOwner = building.rules?.ini?.getBool('DoubleOwned');
      return anyFactoryOwner ? anyOwner || object.owner.length > 0 : owners.some(owner => anyOwner || object.owner.includes(owner));
    });
  }
  private hasMatchingOnlineFactory(object: ProductionObject, matches: (factory: ProductionFactoryBuilding) => boolean): boolean {
    const type = this.getFactoryTypeFor(object);
    return [...this.player!.buildings].some((building) =>
      building.isSpawned !== false && !building.isDestroyed && building.buildStatus !== BuildStatus.BuildDown &&
      (building.poweredTrait?.isPoweredOn() ?? true) && building.rules?.factory === type &&
      building.factoryTrait?.type === type && !!building.rules.naval === (type === FactoryType.NavalUnitType) && matches(building),
    );
  }
  private matchesFactory(building: ProductionFactoryBuilding, object: ProductionObject): boolean {
    const type = this.getFactoryTypeFor(object);
    return building.factoryTrait?.type === type && (type !== FactoryType.UnitType || building.rules?.naval === object.naval) &&
      (!object.owner.length || !!building.rules?.owner?.some((country) => object.owner.includes(country)));
  }
  meetsStolenTech(object: ProductionObject): boolean {
    return (!object.requiresStolenAlliedTech || this.stolenTech.has(SideType.GDI)) &&
      (!object.requiresStolenSovietTech || this.stolenTech.has(SideType.Nod)) &&
      (!object.requiresStolenThirdTech || this.stolenTech.has(SideType.ThirdSide));
  }
  getFactoryTypeFor(object:ProductionObject):ProductionFactoryType{return object.type===ObjectType.Building?FactoryType.BuildingType:object.type===ObjectType.Infantry?FactoryType.InfantryType:object.type===ObjectType.Aircraft?FactoryType.AircraftType:object.naval?FactoryType.NavalUnitType:FactoryType.UnitType;}
  meetsPrerequisites(object: ProductionObject): boolean {
    const buildings = [...this.player!.buildings].map((building) => building.name);
    for (let prerequisite of object.prerequisiteOverride)
      if (((prerequisite = prerequisite.toUpperCase()), buildings.includes(prerequisite))) return true;
    if (!object.isAvailableTo(this.player!.country)) return false;
    for (let prerequisite of object.prerequisite) {
      prerequisite = prerequisite.toUpperCase();
      if (prereqCategoryByName.has(prerequisite)) {
        const category = prereqCategoryByName.get(prerequisite);
        if (category === undefined) throw new Error('Unknown prereqName ' + prerequisite);
        const names = this.rules.general.prereqCategories.get(category);
        if (names === undefined) throw new Error(`Missing prerequisite category ${category} in rules`);
        if (!names.some((name) => buildings.includes(name))) {
          // Retail: PROC is also met by PrerequisiteProcAlternate vehicles (SMIN).
          if (
            category === PrereqCategory.Proc &&
            this.hasPrerequisiteProcAlternate()
          ) {
            continue;
          }
          return false;
        }
      } else if (!buildings.includes(prerequisite)) return false;
    }
    return this.meetsStolenTech(object);
  }
  private hasPrerequisiteProcAlternate(): boolean {
    const alternates = this.rules.general.prerequisiteProcAlternate ?? [];
    if (!alternates.length) return false;
    const vehicles =
      this.player!.getOwnedObjectsByType?.(ObjectType.Vehicle)?.map((unit) => unit.name) ?? [];
    return alternates.some((name) => vehicles.includes(name));
  }
  getPrimaryFactory(factoryType:ProductionFactoryType):ProductionFactoryBuilding|undefined{return this.primaryFactories.get(factoryType);}
  setPrimaryFactory(factory:ProductionFactoryBuilding):void {factory.rules?.factory!==undefined&&this.primaryFactories.set(factory.rules.factory,factory);}
  isPrimaryFactory(factory:ProductionFactoryBuilding):boolean{return this.getPrimaryFactory(factory.rules?.factory as ProductionFactoryType)===factory;}
  incrementFactoryCount(factoryType:ProductionFactoryType):void {this.factoryCounts.set(factoryType,(this.factoryCounts.get(factoryType)??0)+1);}
  decrementFactoryCount(factoryType:ProductionFactoryType):void {if(!this.factoryCounts.get(factoryType))throw new Error(`Can't decrement factory count ${FactoryType[factoryType]}. Already 0`);this.factoryCounts.set(factoryType,this.factoryCounts.get(factoryType)!-1);}
  getFactoryCount(factoryType:ProductionFactoryType):number{return this.factoryCounts.get(factoryType)??0;}
  crownPrimaryFactoryHeir(factoryType:ProductionFactoryType):void {const factory=[...this.player!.buildings].find(building=>building.rules?.factory===factoryType);factory?this.primaryFactories.set(factoryType,factory):this.primaryFactories.delete(factoryType);}
  hasAnyFactory():boolean{return 0<this.primaryFactories.size;}
  addVeteranType(type:number):void {this.veteranTypes.add(type);}
  hasVeteranType(type:number):boolean{return this.veteranTypes.has(type);}
  getVeteranTypesSnapshot():number[]{return[...this.veteranTypes].sort((left,right)=>left-right);}
  addStolenTech(side:SideType):void {this.stolenTech.add(side);}
  getStolenTechSnapshot():SideType[]{return[...this.stolenTech].sort((left,right)=>left-right);}
  dispose():void {(this.queues.clear(),(this.player=undefined));}
}

export const Production: typeof ProductionImpl = ProductionImpl;
export type Production = ProductionImpl;
