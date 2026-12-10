// Independent read-only Player statistics host. Original GameApi has no statistics method.
import {ObjectType} from '../engine/type/ObjectType';
import type {ReadonlyProjection} from './ReadonlyProjection';
export interface StatisticsRow {
  index:number;name:string;observer:boolean;neutral:boolean;defeated:boolean;
  unitsBuiltByType:Array<[ObjectType,number]>;limitedUnitsBuiltByName:Array<[string,number]>;
  unitsKilledByType:Array<[ObjectType,number]>;unitsLostByType:Array<[ObjectType,number]>;
  unitsBuilt:number;unitsKilled:number;unitsLost:number;score:number;
}
export interface StatisticsFrame {
  version:1;capability:'statistics-v1';tick:number;hash:number;lastRandom:number|null;nextObjectId:number;
  availableMethods:['getUnitsBuilt','getLimitedUnitsBuilt','getUnitsKilled','getUnitsLost'];
  players:StatisticsRow[];
}
const finite=(value:unknown):value is number=>typeof value==='number'&&Number.isFinite(value);
const requireValue=(condition:boolean,message:string):void=>{if(!condition)throw new Error(`Invalid Player statistics: ${message}`);};
const methods=['getUnitsBuilt','getLimitedUnitsBuilt','getUnitsKilled','getUnitsLost'];
const total=(rows:Array<[unknown,number]>)=>rows.reduce((sum,row)=>sum+row[1],0);
function checkMap(rows:unknown,key:'type'|'name',label:string):void {
  requireValue(Array.isArray(rows),label);
  const seen=new Set<unknown>();
  for(const row of rows as unknown[][]){requireValue(Array.isArray(row)&&row.length===2&&finite(row[1]),`${label} pair`);
    requireValue(key==='type'?Number.isSafeInteger(row[0])&&Number(row[0])>=0&&Number(row[0])<=11:typeof row[0]==='string',`${label} key`);
    requireValue(!seen.has(row[0]),`${label} duplicate key`);seen.add(row[0]);}
}
export function parseStatistics(text:string):StatisticsFrame {
  const value=JSON.parse(text);
  requireValue(value?.version===1&&value.capability==='statistics-v1','version/capability');
  requireValue(Number.isSafeInteger(value.tick)&&value.tick>=0&&Number.isSafeInteger(value.hash)&&value.hash>=0&&value.hash<=0xffffffff
    &&Number.isSafeInteger(value.nextObjectId)&&value.nextObjectId>=0&&(value.lastRandom===null||finite(value.lastRandom)),'frame identity');
  requireValue(JSON.stringify(value.availableMethods)===JSON.stringify(methods)&&Array.isArray(value.players),'methods/players');
  const names=new Set<string>();
  for(const [index,row] of value.players.entries()){
    requireValue(row.index===index&&typeof row.name==='string'&&!names.has(row.name),'PlayerList order/name');names.add(row.name);
    requireValue(['observer','neutral','defeated'].every(key=>typeof row[key]==='boolean'),'role flags');
    checkMap(row.unitsBuiltByType,'type','built Map');checkMap(row.limitedUnitsBuiltByName,'name','limited Map');
    checkMap(row.unitsKilledByType,'type','killed Map');checkMap(row.unitsLostByType,'type','lost Map');
    requireValue([row.unitsBuilt,row.unitsKilled,row.unitsLost,row.score].every(finite),'aggregate counts/score');
    requireValue(row.unitsBuilt===total(row.unitsBuiltByType)&&row.unitsKilled===total(row.unitsKilledByType)&&row.unitsLost===total(row.unitsLostByType),'ordered aggregate source reductions');
  }
  return value;
}
function freeze<T>(value:T):T {if(value&&typeof value==='object'&&!Object.isFrozen(value)){Object.values(value).forEach(freeze);Object.freeze(value);}return value;}
export class StatisticsView {
  constructor(readonly id:number,private readonly registry:StatisticsRegistry){Object.freeze(this);}
  get name():string{return this.registry.row(this.id).name;}
  get isObserver():boolean{return this.registry.row(this.id).observer;}
  get isNeutral():boolean{return this.registry.row(this.id).neutral;}
  get defeated():boolean{return this.registry.row(this.id).defeated;}
  get score():number{return this.registry.row(this.id).score;}
  getUnitsBuilt(type?:ObjectType):number{return this.count('unitsBuiltByType','unitsBuilt',type);}
  getUnitsKilled(type?:ObjectType):number{return this.count('unitsKilledByType','unitsKilled',type);}
  getUnitsLost(type?:ObjectType):number{return this.count('unitsLostByType','unitsLost',type);}
  getLimitedUnitsBuilt(name:string):number{return this.registry.row(this.id).limitedUnitsBuiltByName.find(row=>row[0]===name)?.[1]??0;}
  private count(map:'unitsBuiltByType'|'unitsKilledByType'|'unitsLostByType',aggregate:'unitsBuilt'|'unitsKilled'|'unitsLost',type?:ObjectType):number {
    const row=this.registry.row(this.id);return type===undefined?row[aggregate]:row[map].find(entry=>entry[0]===type)?.[1]??0;
  }
}
export class StatisticsRegistry {
  private frame?:StatisticsFrame;private live=true;private views=new Map<number,StatisticsView>();
  apply(frame:StatisticsFrame,projection:ReadonlyProjection):void {
    this.assertLive();frame=parseStatistics(JSON.stringify(frame));
    requireValue(frame.tick===projection.tick&&frame.hash===projection.hash&&frame.lastRandom===projection.lastRandom&&frame.nextObjectId===projection.nextObjectId,'A frame identity mismatch');
    requireValue(frame.players.length===projection.players.length&&frame.players.every((row,index)=>{const a=projection.players[index];
      return row.index===a.index&&row.name===a.name&&row.observer===a.observer&&row.neutral===a.neutral&&row.defeated===a.defeated;}),'A PlayerList identity/roles mismatch');
    if(this.frame){requireValue(frame.tick>=this.frame.tick,'backwards frame');
      requireValue(frame.players.length===this.frame.players.length&&frame.players.every((row,index)=>row.name===this.frame!.players[index].name),'persistent House identities changed');}
    freeze(frame);for(const row of frame.players){if(!this.views.has(row.index))this.views.set(row.index,new StatisticsView(row.index,this));}this.frame=frame;
  }
  getPlayer(index:number):StatisticsView {this.assertLive();const view=this.views.get(index);if(!view)throw new Error(`Unbound Player statistics for ${index}`);return view;}
  row(index:number):StatisticsRow {this.assertLive();const row=this.frame?.players[index];if(!row)throw new Error(`Player statistics ${index} is not connected`);return row;}
  dispose():void{this.live=false;this.views.clear();this.frame=undefined;}
  private assertLive():void{if(!this.live)throw new Error('Player statistics registry disposed');}
}
// This Player-shaped statistics slice does not supply the full GameApi, ScoreTable, Sidebar or GameRes contract.
