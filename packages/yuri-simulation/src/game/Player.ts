import { Color } from '../util/Color';
import { ObjectType } from '../engine/type/ObjectType';
import { Traits, type Trait } from './Traits';
import { fnv32a } from '../util/math';
import type { AiFamily } from './ai/AiControlPolicy';
import type { NativeAiDifficulty } from './gameopts/GameOpts';
import type { NativeHouseDifficultyProfile } from './ai/NativeHouseDifficulty';
import type * as ProductionModule from './player/production/Production';
import { BuildStatus } from './gameobject/BuildStatus';
import type { HouseSelfHealArm } from './gameobject/trait/HouseSelfHealTrait';

export interface PlayerCountry { hasVeteranUnit(type:ObjectType,name:string):boolean; isPlayable():boolean; }
export interface PlayerOwnedObject { id:number; limboData?:unknown; name:string; owner:unknown; type:ObjectType; }
interface SelfHealSupportBuilding extends PlayerOwnedObject {
  buildStatus?: BuildStatus;
  isSpawned?: boolean;
  isDestroyed?: boolean;
  rules?: { infantryGainSelfHeal?: number; unitsGainSelfHeal?: number };
}
export type PlayerProductionObject = ProductionModule.ProductionQueueObject;
export type PlayerProduction = InstanceType<typeof ProductionModule.Production>;
interface PlayerTrait extends Trait { debugGetState?():unknown; getHash?():number; }

let __export_Player:typeof n;
class n {
  name:string;
  country:PlayerCountry|undefined;
  startLocation:number|undefined;
  color:Color;
  isAi:boolean;
  /** Extra human-commanded seat in a local skirmish test, independent of the campaign. */
  declare skirmishManualSlot?: number;
  /** Assigned by PlayerFactory for AI combatants. */
  declare aiDifficulty: unknown;
  defeated:boolean;
  resigned:boolean;
  dropped:boolean;
  objectsByType:Map<ObjectType,Set<PlayerOwnedObject>>;
  objectsById:Map<number,PlayerOwnedObject>;
  traits:InstanceType<typeof Traits>;
  _credits:number;
  score:number;
  limitedUnitsBuiltByName:Map<string,number>;
  unitsBuiltByType:Map<ObjectType,number>;
  unitsKilledByType:Map<ObjectType,number>;
  unitsLostByType:Map<ObjectType,number>;
  buildingsCaptured:number;
  cratesPickedUp:number;
  creditsGained:number;
  productionCreditsSpent:number;
  productionCreditsRefunded:number;
  repairCreditsSpent:number;
  cheerCooldownTicks:number;
  isObserver:boolean;
  isNeutral:boolean;
  /** Command family. GameFactory assigns this once via AiControlPolicy. */
  aiFamily:AiFamily|undefined;
  /** Per-House difficulty for the original multiplayer AI trigger runtime. */
  declare aiTriggerDifficulty: NativeAiDifficulty | undefined;
  declare nativeHouseDifficulty?: NativeHouseDifficultyProfile;
  production:PlayerProduction|undefined;
  /** Authored campaign House or multiplayer starting-position identity. */
  scenarioHouseName:string|undefined;
  scenarioHouseId:number|undefined;
  /** RA2 map House.IQ. This controls campaign House AI independently of difficulty. */
  scenarioIq:number;
  /** RA2 map House.PlayerControl flag. Multiple such Houses share one human controller. */
  scenarioPlayerControl:boolean;
  /** RA2 Country.MultiplayPassive snapshot for scenario-only alliance sight. */
  scenarioMultiplayPassive:boolean;
  /** RA2 map Basic.FreeRadar flag. This bypasses radar-building and power requirements. */
  freeRadar:boolean;
  /** Scenario Houses controlled by the same human input surface. */
  scenarioControlPeers:n[];
  scenarioAliases:string[];
  scenarioCredits:number|undefined;
  /** Assigned by PlayerFactory for combatants / neutrals. */
  declare powerTrait?: PlayerTrait;
  declare radarTrait?: PlayerTrait & { isDisabled(): boolean; setDisabled(disabled: boolean): void };
  declare superWeaponsTrait?: PlayerTrait & { superWeapons: Map<string, unknown> };
  declare sharedDetectDisguiseTrait?: { has(object: unknown): boolean };

  get credits():number{return this._credits;}
  set credits(value:number){if(value<0)throw new RangeError("Can't set credits to a negative value");this._credits=value;}
  constructor(name:string,country:PlayerCountry|undefined=undefined,startLocation?:number,color=new Color(255,0,0)){((this.name=name),(this.country=country),(this.startLocation=startLocation),(this.color=color),(this.isAi=false),(this.defeated=false),(this.resigned=false),(this.dropped=false),(this.objectsByType=new Map()),(this.objectsById=new Map()),(this.traits=new Traits()),(this._credits=0),(this.score=0),(this.limitedUnitsBuiltByName=new Map()),(this.unitsBuiltByType=new Map()),(this.unitsKilledByType=new Map()),(this.unitsLostByType=new Map()),(this.buildingsCaptured=0),(this.cratesPickedUp=0),(this.creditsGained=0),(this.productionCreditsSpent=0),(this.productionCreditsRefunded=0),(this.repairCreditsSpent=0),(this.cheerCooldownTicks=0),(this.isObserver=!country),(this.isNeutral=!!country&&!country.isPlayable()),(this.scenarioIq=0),(this.scenarioPlayerControl=false),(this.scenarioMultiplayPassive=false),(this.freeRadar=false),(this.scenarioControlPeers=[this]),(this.scenarioAliases=[]));}
  isControlledBy(controller:n|undefined):boolean{return this===controller||!!controller&&this.scenarioPlayerControl&&controller.scenarioPlayerControl;}
  spendCreditsOnProduction(amount:number):void {this.assertLedgerAmount(amount,'production spend');const total=this.productionCreditsSpent+amount;if(!Number.isSafeInteger(total))throw new RangeError('Production credit spend exceeds the safe integer range');((this.credits-=amount),(this.productionCreditsSpent=total));}
  refundProductionCredits(amount:number):void {this.assertLedgerAmount(amount,'production refund');const total=this.productionCreditsRefunded+amount;if(!Number.isSafeInteger(total))throw new RangeError('Production credit refund exceeds the safe integer range');((this.credits+=amount),(this.productionCreditsRefunded=total));}
  spendCreditsOnRepairs(amount:number):void {this.assertLedgerAmount(amount,'repair spend');const total=this.repairCreditsSpent+amount;if(!Number.isSafeInteger(total))throw new RangeError('Repair credit spend exceeds the safe integer range');((this.credits-=amount),(this.repairCreditsSpent=total));}
  assertLedgerAmount(amount:number,label:string):void {if(!Number.isSafeInteger(amount)||amount<0)throw new RangeError(`Invalid ${label} amount: ${amount}`);}
  getOrCreateObjectsForType(type:ObjectType):Set<PlayerOwnedObject>{let objects=this.objectsByType.get(type);return objects??((objects=new Set()),this.objectsByType.set(type,objects),objects);}
  addOwnedObject(object:PlayerOwnedObject):void {const objects=this.getOrCreateObjectsForType(object.type);(objects.add(object),(object.owner=this),this.objectsById.set(object.id,object));}
  removeOwnedObject(object:PlayerOwnedObject):void {const objects=this.objectsByType.get(object.type);if(!objects||!objects.has(object))throw new Error(`GameObject ${object.name} does not belong to player `+this.name);(objects.delete(object),this.objectsById.delete(object.id));}
  getOwnedObjectById(id:number):PlayerOwnedObject|undefined{return this.objectsById.get(id);}
  getOwnedObjectsByType(type:ObjectType,includeLimbo=false):PlayerOwnedObject[]{let objects=[...(this.objectsByType.get(type)??new Set())];return includeLimbo||(objects=objects.filter(object=>!object.limboData)),objects;}
  getOwnedObjects(includeLimbo=false):PlayerOwnedObject[]{let objects:PlayerOwnedObject[]=[];return([...this.objectsByType.values()].forEach(group=>group.forEach(object=>objects.push(object))),includeLimbo||(objects=objects.filter(object=>!object.limboData)),objects);}
  getPlayerControlledObjects(includeLimbo=false):PlayerOwnedObject[]{return this.scenarioControlPeers.flatMap(player=>player.getOwnedObjects(includeLimbo));}
  removeAllOwnedObjects():void {(this.objectsByType.forEach(objects=>objects.clear()),this.objectsById.clear());}
  get buildings():Set<PlayerOwnedObject>{return this.getOrCreateObjectsForType(ObjectType.Building);}
  getHouseSelfHealCount(arm: HouseSelfHealArm): number {
    let count = 0;
    for (const building of this.buildings as Iterable<SelfHealSupportBuilding>) {
      if (building.isSpawned && !building.isDestroyed && building.buildStatus === BuildStatus.Ready) {
        const gain = arm === 'infantry' ? building.rules?.infantryGainSelfHeal : building.rules?.unitsGainSelfHeal;
        count += gain ?? 0;
      }
    }
    return Math.max(0, count);
  }
  addUnitsBuilt(object:PlayerProductionObject,amount:number):void {(this.unitsBuiltByType.set(object.type,(this.unitsBuiltByType.get(object.type)??0)+amount),object.buildLimit<0&&this.limitedUnitsBuiltByName.set(object.name,(this.limitedUnitsBuiltByName.get(object.name)??0)+amount));}
  getUnitsBuilt(type?:ObjectType):number{return type!==undefined?this.unitsBuiltByType.get(type)??0:[...this.unitsBuiltByType.values()].reduce((sum,amount)=>sum+amount,0);}
  getLimitedUnitsBuilt(name:string):number{return this.limitedUnitsBuiltByName.get(name)??0;}
  addUnitsKilled(type:ObjectType,amount:number):void {this.unitsKilledByType.set(type,(this.unitsKilledByType.get(type)??0)+amount);}
  getUnitsKilled(type?:ObjectType):number{return type!==undefined?this.unitsKilledByType.get(type)??0:[...this.unitsKilledByType.values()].reduce((sum,amount)=>sum+amount,0);}
  addUnitsLost(type:ObjectType,amount:number):void {this.unitsLostByType.set(type,(this.unitsLostByType.get(type)??0)+amount);}
  getUnitsLost(type?:ObjectType):number{return type!==undefined?this.unitsLostByType.get(type)??0:[...this.unitsLostByType.values()].reduce((sum,amount)=>sum+amount,0);}
  isCombatant():boolean{return !this.isNeutral&&!this.isObserver&&!this.defeated;}
  canProduceVeteran(object:PlayerProductionObject):boolean {if(!this.production||!this.country)throw new Error("Non-combatants can't produce units");const factoryType=this.production.getFactoryTypeForQueueType(this.production.getQueueTypeForObject(object));return this.production.hasVeteranType(factoryType)||this.country.hasVeteranUnit(object.type,object.name);}
  getHash(): number {
    const queueCredits = this.production?.getQueueCreditTotals?.() ?? { queuedNominalCredits: 0, queuedPaidCredits: 0 };
    const factoryStates = this.nativeHouseDifficulty ? this.production?.getAllQueues().flatMap((queue) => {
      return [queue.type, queue.status, ...queue.getAll().flatMap((item) => {
        const factory = item.nativeFactory;
        const nameHash = fnv32a(Array.from(item.rules.name, (letter) => letter.charCodeAt(0)));
        return [nameHash, item.quantity, item.creditsEach, item.creditsSpent, factory?.factoryId ?? -1,
          factory?.startedFrame ?? -1, factory?.stage ?? 0, factory?.rate ?? 0, factory?.nextFrame ?? -1, Number(factory?.stalled)];
      }), -1];
    }) ?? [] : [];
    const mobileChoices = this.nativeHouseDifficulty
      ? ([ObjectType.Vehicle, ObjectType.Infantry, ObjectType.Aircraft] as const).map(type => {
        const choice = this.production?.getNativeMobileChoice(type);
        return choice ? fnv32a(Array.from(choice.name, letter => letter.charCodeAt(0))) : 0;
      })
      : [];
    return fnv32a([this.credits, this.creditsGained, this.productionCreditsSpent, this.productionCreditsRefunded,
      this.repairCreditsSpent, queueCredits.queuedNominalCredits, queueCredits.queuedPaidCredits, ...factoryStates, ...mobileChoices,
      ...(this.traits.getAll() as PlayerTrait[]).map((trait) => trait.getHash?.() ?? 0)]);
  }
  debugGetState():{name:string;credits:number;economy:{creditsGained:number;productionCreditsSpent:number;productionCreditsRefunded:number;repairCreditsSpent:number;queuedNominalCredits:number;queuedPaidCredits:number;queuedRemainingCredits:number};traits:Record<string,unknown>} {const queueCredits=this.production?.getQueueCreditTotals?.()??{queuedNominalCredits:0,queuedPaidCredits:0,queuedRemainingCredits:0};return{name:this.name,credits:this.credits,economy:{creditsGained:this.creditsGained,productionCreditsSpent:this.productionCreditsSpent,productionCreditsRefunded:this.productionCreditsRefunded,repairCreditsSpent:this.repairCreditsSpent,...queueCredits},traits:(this.traits.getAll() as PlayerTrait[]).reduce<Record<string,unknown>>((state,trait)=>{const value=trait.debugGetState?.();return(value!==undefined&&(state[trait.constructor.name]=value),state);},{})};}
  dispose():void {(this.traits.dispose(),this.production?.dispose());}
}
__export_Player=n;
export{__export_Player as Player};
