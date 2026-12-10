import { DeathType } from '../common/DeathType';
import { ZoneType } from '../unit/ZoneType';
import { ROCKING_TICKS } from '../Vehicle';
import { NotifyAttack } from './interface/NotifyAttack';
import { NotifyDestroy } from './interface/NotifyDestroy';
import { NotifyHeal } from './interface/NotifyHeal';
import { NotifyDamage } from './interface/NotifyDamage';
import { NotifyTeleport } from './interface/NotifyTeleport';
import { NotifyTick } from './interface/NotifyTick';
import { WaitMinutesTask } from '../task/system/WaitMinutesTask';
import { GameSpeed } from '../../GameSpeed';
import { RadialTileFinder } from '../../map/tileFinder/RadialTileFinder';
import type { DirectionalTileCollection } from '../../map/tileFinder/DirectionalTileFinder';
import type { TileFinderBounds } from '../../map/tileFinder/TileFinderTypes';
import { AttackTask } from '../task/AttackTask';
import type { TileCollectionTile } from '../../map/TileCollection';

type ParasiteTile = TileCollectionTile;
interface ParasiteBridge { tileElevation:number; }
interface ParasiteRepairer { owner:ParasitePlayer; rules:{unitReload:boolean;unitRepair:boolean}; }
interface ParasiteTarget { player?:ParasitePlayer; obj?:ParasiteObject | ParasiteRepairer; weapon?:ParasiteWeapon; }
interface ParasitePlayer { owner?:unknown; }
interface ParasiteWeaponRules { damage:number; }
interface ParasiteWarheadRules { culling:boolean; paralyzes:boolean; rocker:boolean; sonic:boolean; }
interface ParasiteWarhead { rules:ParasiteWarheadRules; canDamage(object:ParasiteObject,tile:ParasiteTile,zone:ZoneType):boolean; computeDamage(damage:number,target:ParasiteObject,game:ParasiteGame):number; inflictDamage(damage:number,target:ParasiteObject,attacker:ParasiteTarget,game:ParasiteGame):void; }
interface ParasiteWeapon { rules:ParasiteWeaponRules; warhead:ParasiteWarhead; expireCooldown():void; getCooldownTicks():number; }
interface ParasiteRules { organic:boolean; speedType:unknown; suppressionThreshold:number; }
interface ParasitePosition { subCell:number; tileElevation:number; }
interface ParasiteObject { deathType:DeathType; isDestroyed:boolean; isCrashing:boolean; owner:ParasitePlayer; onBridge:boolean; position:ParasitePosition; rules:ParasiteRules; tile:ParasiteTile; zone:ZoneType; veteranTrait?:{getVeteranDamageMultiplier?():number;isElite?():boolean;getVeteranSpeedMultiplier?():number;veteranLevel?:number;getVeteranSightMultiplier?():number}; invulnerableTrait:{isActive():boolean}; unitOrderTrait:{addTaskToFront(task:unknown):void;getCurrentTask():unknown}; submergibleTrait?:{emerge(object:any,game:any):void;setCooldown(ticks:number):void}; cloakableTrait?:{uncloak(game:any):void}; isAircraft():boolean; isBuilding():boolean; isInfantry():boolean; isVehicle():boolean; resetGuardModeToIdle():void; }
/** Parasite host — healthTrait/moveTrait aligned with MoveObject so Vehicle/Aircraft assign without castBridge. */
export interface ParasiteHost extends ParasiteObject { healthTrait:{health:number;getHitPoints():number}; moveTrait:{setDisabled(disabled:boolean):void; reservedPathNodes?:unknown[]; handleTileChange?(...args:never[]):void; handleElevationChange?(...args:never[]):void}; applyRocking(facing:number,factor:number):void; }
interface ParasiteMap {
  tiles: DirectionalTileCollection<ParasiteTile>;
  mapBounds: TileFinderBounds<ParasiteTile>;
  terrain:{getPassableSpeed(tile:ParasiteTile,speedType:unknown,isInfantry:boolean,onBridge:boolean):number;findObstacles(position:{tile:ParasiteTile;onBridge:boolean},object:ParasiteObject):unknown[]};
  tileOccupation:{getBridgeOnTile(tile:ParasiteTile):ParasiteBridge};
  getObjectsOnTile(tile:ParasiteTile):ParasiteObject[];
  getTileZone(tile:ParasiteTile,ground:boolean):ZoneType;
}
interface ParasiteGame { currentTick:number; map:ParasiteMap; rules:{audioVisual:{conditionRed:number;conditionYellow:number}}; destroyObject(object:ParasiteObject,attacker?:ParasiteTarget,silent?:boolean):void; unlimboObject(object:ParasiteObject,tile:ParasiteTile,force:boolean):void; generateRandom():number; }

const getOrganicDamageTickCooldown=():number=>ROCKING_TICKS+2;
let __export_ParasiteableTrait:typeof f;
class f {
  gameObject:ParasiteHost|undefined;
  beingBoarded:boolean;
  parasite:ParasiteObject|undefined;
  parasiteWeapon:ParasiteWeapon|undefined;
  damageTickCooldown:number|undefined;
  lastAttacker:ParasiteTarget|undefined;
  lastExternalBaseDamage:number|undefined;
  lastExternalDamageTick:number|undefined;

  constructor(object:ParasiteHost){((this.gameObject=object),(this.beingBoarded=false));}
  infest(parasite:ParasiteObject,weapon:ParasiteWeapon):void {((this.beingBoarded=false),(this.parasite=parasite),(this.parasiteWeapon=weapon),parasite.rules.organic?(this.damageTickCooldown=getOrganicDamageTickCooldown()):(this.damageTickCooldown=0),(this.lastAttacker=undefined),(this.lastExternalBaseDamage=undefined),(this.lastExternalDamageTick=undefined),weapon.warhead.rules.paralyzes&&this.gameObject!.moveTrait.setDisabled(true));}
  isInfested():boolean{return !(!this.parasite||this.parasite.isDestroyed)||this.beingBoarded;}
  isParalyzed():boolean{return !!this.parasiteWeapon?.warhead.rules.paralyzes;}
  uninfest():void {this.parasite&&((this.parasiteWeapon!.warhead.rules.paralyzes&&this.gameObject!.moveTrait.setDisabled(false)),(this.parasite=undefined),(this.parasiteWeapon=undefined));}
  getParasite():ParasiteObject|undefined{return this.parasite;}
  [NotifyTick.onTick](object:ParasiteHost,game:ParasiteGame):void {if(this.parasite)if(this.parasite.isDestroyed)this.uninfest();else if(0<(this.damageTickCooldown??0))this.damageTickCooldown!--;else{const weapon=this.parasiteWeapon!;this.damageTickCooldown=this.parasite.rules.organic?getOrganicDamageTickCooldown():weapon.getCooldownTicks();let damage=weapon.rules.damage;this.parasite.veteranTrait&&(damage*=this.parasite.veteranTrait.getVeteranDamageMultiplier());let computedDamage=weapon.warhead.computeDamage(damage,object,game);this.canBeCulled(object,this.parasite,weapon,game)&&(computedDamage=object.healthTrait.getHitPoints());weapon.warhead.inflictDamage(computedDamage,object,{player:this.parasite.owner,obj:this.parasite,weapon},game);object.isCrashing?(this.parasiteWeapon!.expireCooldown(),this.evictOrDestroyParasite(object,game)):!object.isDestroyed&&object.isVehicle()&&object.zone!==ZoneType.Air&&weapon.warhead.rules.rocker&&object.applyRocking(90*(0.5<=game.generateRandom()?1:-1),1);}}
  canBeCulled(host:ParasiteHost,parasite:ParasiteObject,weapon:ParasiteWeapon,game:ParasiteGame):boolean {if(!weapon.warhead.rules.culling)return false;const audioVisual=game.rules.audioVisual,threshold=parasite.veteranTrait?.isElite()?audioVisual.conditionYellow:audioVisual.conditionRed;return host.healthTrait.health<=100*threshold;}
  [NotifyHeal.onHeal](object:ParasiteHost,game:ParasiteGame,amount:unknown,repairer:ParasiteRepairer|undefined):void {
    void amount;
    const parasite=this.parasite;
    if(!parasite||parasite.isDestroyed||Object.is(repairer,object)||(object.isAircraft()&&repairer?.rules.unitReload))return;
    if(!parasite.rules.organic||repairer?.rules.unitRepair){
      parasite.deathType=DeathType.None;
      game.destroyObject(parasite,repairer?{player:repairer.owner,obj:repairer}:undefined);
      this.uninfest();
    }else{
      this.evictOrDestroyParasite(object,game);
      this.stunParasite(parasite,game);
    }
  }
  [NotifyDamage.onDamage](object:ParasiteHost,game:ParasiteGame,damage:number,attacker:ParasiteTarget|undefined):void {void object;attacker?.obj!==this.parasite&&((this.lastAttacker=attacker),(this.lastExternalBaseDamage=attacker?.weapon?.rules.damage??damage),(this.lastExternalDamageTick=game.currentTick));}
  [NotifyAttack.onAttack](object:ParasiteHost,attacker:ParasiteTarget|undefined,game:ParasiteGame):void {if(this.parasite&&!this.parasite.isDestroyed&&attacker?.weapon?.warhead.rules.sonic){const parasite=this.parasite;this.evictOrDestroyParasite(object,game);this.stunParasite(parasite,game);const warhead=attacker.weapon.warhead;warhead.canDamage(parasite,parasite.tile,parasite.zone)&&warhead.inflictDamage(warhead.computeDamage(attacker.weapon.rules.damage,parasite,game),parasite,attacker,game);const task=attacker.obj&&'unitOrderTrait' in attacker.obj?attacker.obj.unitOrderTrait.getCurrentTask():undefined;if(task instanceof AttackTask){task.getWeapon().warhead.rules.sonic&&task.cancel();}}}
  [NotifyDestroy.onDestroy](object:ParasiteHost,game:ParasiteGame,attacker:ParasiteTarget|undefined,silent:boolean|undefined):void {
    const parasite=this.parasite;
    if(!parasite||parasite.isDestroyed)return;
    if(silent||this.shouldSupressParasite(game,parasite)){
      parasite.deathType=DeathType.None;
      game.destroyObject(parasite,attacker,silent);
      this.uninfest();
    }else{
      this.parasiteWeapon!.expireCooldown();
      this.evictOrDestroyParasite(object,game);
    }
  }
  shouldSupressParasite(game:ParasiteGame,parasite:ParasiteObject):boolean{return !parasite.invulnerableTrait.isActive()&&!!this.lastExternalBaseDamage&&this.lastExternalBaseDamage>parasite.rules.suppressionThreshold&&game.currentTick-this.lastExternalDamageTick!<2*(this.lastExternalBaseDamage-parasite.rules.suppressionThreshold);}
  [NotifyTeleport.onBeforeTeleport](object:ParasiteHost,game:ParasiteGame,teleporting:boolean,willTeleport:boolean):void {
    const parasite=this.parasite;
    if(!teleporting||!willTeleport||!parasite||parasite.isDestroyed)return;
    if(this.shouldSupressParasite(game,parasite)){
      parasite.deathType=DeathType.None;
      game.destroyObject(parasite,this.lastAttacker);
      this.uninfest();
    }else{
      this.parasiteWeapon!.expireCooldown();
      this.evictOrDestroyParasite(object,game,true);
      if(!parasite.isDestroyed)this.stunParasite(parasite,game);
    }
  }
  stunParasite(parasite:ParasiteObject,game:ParasiteGame):void {(parasite.unitOrderTrait.addTaskToFront(new WaitMinutesTask(10/60).setCancellable(false)),parasite.isVehicle()&&parasite.submergibleTrait&&(parasite.submergibleTrait.emerge(parasite,game),parasite.cloakableTrait?.uncloak(game),parasite.submergibleTrait.setCooldown(10*GameSpeed.BASE_TICKS_PER_SECOND)));}
  evictOrDestroyParasite(host:ParasiteHost,game:ParasiteGame,forceDestroy=false):void {if(this.parasite&&!this.parasite.isDestroyed){if(game.map.terrain.getPassableSpeed(host.tile,this.parasite.rules.speedType,this.parasite.isInfantry(),host.onBridge)||game.map.getObjectsOnTile(host.tile).find(object=>object.isBuilding())){let tile=host.tile,onBridge=host.onBridge;if((!forceDestroy&&!host.isDestroyed)||this.parasite.rules.organic){const finder=new RadialTileFinder<ParasiteTile>(game.map.tiles,game.map.mapBounds,tile,{width:1,height:1},1,1,candidate=>0<game.map.terrain.getPassableSpeed(candidate,this.parasite!.rules.speedType,this.parasite!.isInfantry(),onBridge)&&!game.map.terrain.findObstacles({tile:candidate,onBridge},this.parasite!).length),nextTile=finder.getNextTile();if(!nextTile){((this.parasite.deathType=DeathType.None),game.destroyObject(this.parasite,{player:host.owner,obj:host}),this.uninfest());return;}tile=nextTile;}((this.parasite.onBridge=onBridge),(this.parasite.position.subCell=this.parasite.isInfantry()?host.position.subCell:0),(this.parasite.zone=game.map.getTileZone(tile,!onBridge)),(this.parasite.position.tileElevation=onBridge?game.map.tileOccupation.getBridgeOnTile(tile).tileElevation:0),this.parasite.resetGuardModeToIdle(),game.unlimboObject(this.parasite,tile,true));}else{((this.parasite.deathType=DeathType.None),game.destroyObject(this.parasite,{player:host.owner,obj:host}));}this.uninfest();}}
  destroyParasite(attacker:ParasiteTarget|undefined,game:ParasiteGame):void {this.parasite&&((this.parasite.deathType=DeathType.None),game.destroyObject(this.parasite,attacker),this.uninfest());}
  dispose():void {this.gameObject=undefined;}
}
__export_ParasiteableTrait=f;
export{__export_ParasiteableTrait as ParasiteableTrait};
