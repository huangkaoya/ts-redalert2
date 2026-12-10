import { ShpFile } from '../../../data/ShpFile';
import { Coords } from '../../../game/Coords';
import { WithPosition } from '../WithPosition';
import { DebugUtils } from '../../gfx/DebugUtils';
import { MapSpriteTranslation } from '../MapSpriteTranslation';
import { ShpRenderable } from '../ShpRenderable';
import { getRandomInt } from '../../../util/math';
import { BridgeOverlayTypes, OverlayBridgeType } from '../../../game/map/BridgeOverlayTypes';
import { ObjectType } from '../../type/ObjectType';
import { DeathType } from '../../../game/gameobject/common/DeathType';
import { BoxIntersectObject3D } from './BoxIntersectObject3D';
import { MathUtils } from '../../gfx/MathUtils';
import { MAGIC_OFFSET } from './map/MapSurface';
import { wallTypes } from '../../../game/map/wallTypes';
import type { Palette } from '../../../data/Palette';
import type {
  OverlayArtSource, OverlayImageFinder, OverlayLayer, OverlayLighting, OverlayManager, OverlayObject, OverlayPosition, OverlayRenderable, OverlayRoot, OverlayRuleSource, OverlayShpFile, OverlayThreeRuntime,
} from './OverlayTypes';
import type { MapLayerCamera } from './map/MapLayerTypes';
import type { ValueRef } from '../../../util/ValueRef';

const ThreeRuntime = THREE as never as OverlayThreeRuntime;
const bridgeImageUsers = new WeakMap<Map<unknown, OverlayShpFile>, Map<unknown, number>>();

export class Overlay {
 private viewportManaged = false;
 private bridgeImageLease: { type: unknown; users: Map<unknown, number> } | undefined;
 private shadowDisposer: (() => void) | undefined;
 private readonly objectRules;private readonly objectArt;private readonly label;private withPosition!:OverlayPosition;private extraLight!:ThreeVector3Like;private target:OverlayRoot|undefined;private mainRenderable:OverlayRenderable|undefined;private intersectTarget:OverlayRoot|undefined;private isInvisible=false;private lastOverlayHash:number|undefined;
 constructor(private gameObject:OverlayObject,private rules:OverlayRuleSource,private art:OverlayArtSource,private imageFinder:OverlayImageFinder,private palette:Palette,private camera:MapLayerCamera,private lighting:OverlayLighting,private debugFrame:ValueRef<boolean>,private bridgeImageCache:Map<unknown,OverlayShpFile>,private mapOverlayLayer:OverlayLayer|undefined,private useSpriteBatching:boolean){this.objectRules=gameObject.rules;this.objectArt=gameObject.art;this.label='overlay_'+this.objectRules.name;this.init()}
 private init():void{this.withPosition=new WithPosition();this.extraLight=new ThreeRuntime.Vector3();this.updateLighting()}
 updateLighting():void{this.extraLight.copy(this.lighting.compute(this.objectArt.lightingType,this.gameObject.tile,this.gameObject.isHighBridge()?4:0)).addScalar(-1)} get3DObject():OverlayRoot|undefined{return this.target}
 create3DObject():void{if(this.target)return;const target=this.target=new ThreeRuntime.Object3D();target.name=this.label;target.userData.id=this.gameObject.id;target.matrixAutoUpdate=false;this.withPosition.matrixUpdate=true;this.withPosition.applyTo(this);this.createObjects(target)}
 update():void{if(this.isInvisible)return;const damaged=!!this.gameObject.healthTrait&&this.gameObject.healthTrait.health<=100*this.rules.audioVisual.conditionYellow,hash=1e5*this.gameObject.overlayId+10*this.gameObject.value+Number(damaged);if(hash===this.lastOverlayHash)return;this.lastOverlayHash=hash;const frame=this.computeFrame(damaged);if(this.mainRenderable){if(frame<this.mainRenderable.frameCount)this.mainRenderable.setFrame(frame)}else this.mapOverlayLayer!.setObjectFrame(this.gameObject,frame)}
 private computeFrame(damaged:boolean):number{let frame=this.gameObject.value;if(this.gameObject.isBridge()){if(frame===0)frame=getRandomInt(0,3)}else if(this.gameObject.wallTrait&&damaged){const count=(this.mainRenderable?this.mainRenderable.frameCount:this.mapOverlayLayer!.getObjectFrameCount(this.gameObject))<wallTypes.length?1:wallTypes.length;frame+=count}return frame}
 get onPositionUpdate(){return this.withPosition.onPositionUpdate}
 setPosition(position:ThreeVector3Like):void{this.withPosition.setPosition(position.x,position.y,position.z)}getPosition():ThreeVector3Like{return this.withPosition.getPosition()}getIntersectTarget():OverlayRoot|undefined{return this.intersectTarget}getUiName():string{return this.gameObject.getUiName()}
 private createObjects(target:OverlayRoot):void{let foundation=this.gameObject.getFoundation();if(this.debugFrame.value)target.add(this.createWireframe(foundation,1));if(this.objectRules.isRubble||this.gameObject.isBridgePlaceholder()){this.isInvisible=true;return}let intersects=this.gameObject.isBridge()||this.gameObject.isTiberium()||this.gameObject.rules.wall;if(this.mapOverlayLayer?.shouldBeBatched(this.gameObject)){this.mapOverlayLayer.addObject(this.gameObject);if(intersects){const object=new BoxIntersectObject3D(new ThreeRuntime.Vector3(1,0,1).multiplyScalar(Coords.LEPTONS_PER_TILE)) as OverlayRoot;object.position.add(new ThreeRuntime.Vector3(foundation.width/2,0,foundation.height/2).multiplyScalar(Coords.LEPTONS_PER_TILE));object.matrixAutoUpdate=false;object.updateMatrix();target.add(object);this.intersectTarget=object}return}const wrapper=new ThreeRuntime.Object3D();wrapper.matrixAutoUpdate=false;const translation=new MapSpriteTranslation(foundation.width,foundation.height).compute();let offset=translation.spriteOffset.clone().add(this.objectArt.getDrawOffset());let file:OverlayShpFile;if(this.gameObject.isLowBridge()){const bridgeType=BridgeOverlayTypes.getOverlayBridgeType(this.gameObject.overlayId);file=this.bridgeImageCache.get(bridgeType)??this.buildVirtualBridgeFile(bridgeType);this.bridgeImageCache.set(bridgeType,file);this.retainBridgeImage(bridgeType)}else file=this.imageFinder.findByObjectArt(this.objectArt);const main=this.mainRenderable=this.createMainObject(file,offset);main.create3DObject();wrapper.add(main.get3DObject()!);if(intersects)this.intersectTarget=main.getShapeMesh();let tileSize=Coords.getWorldTileSize();wrapper.position.x=translation.anchorPointWorld.x;wrapper.position.z=translation.anchorPointWorld.y;const xBridge=this.gameObject.isXBridge();if(this.gameObject.isBridge()){wrapper.position.x+=tileSize/2+(xBridge?0:tileSize);wrapper.position.z+=tileSize/2+(xBridge?tileSize:0)}if(this.gameObject.isHighBridge()){wrapper.position.x-=Coords.ISO_WORLD_SCALE;wrapper.position.z-=Coords.ISO_WORLD_SCALE;wrapper.position.x+=tileSize+(xBridge?.5*tileSize:0);wrapper.position.z+=tileSize+(xBridge?.5*tileSize:0);const shadow=main.getShadowMesh();if(shadow){MathUtils.translateTowardsCamera(shadow,this.camera,(MAGIC_OFFSET+.05)*Coords.ISO_WORLD_SCALE);shadow.updateMatrix()}target.add(this.createBridgeShadowSurface())}wrapper.updateMatrix();target.add(wrapper)}
 private buildVirtualBridgeFile(type:unknown):OverlayShpFile{const bridge=BridgeOverlayTypes,first=type===OverlayBridgeType.Concrete?bridge.minLowBridgeConcreteId:bridge.minLowBridgeWoodId,last=type===OverlayBridgeType.Concrete?bridge.maxLowBridgeConcreteId:bridge.maxLowBridgeWoodId,file=new ShpFile();file.filename='agg_'+this.gameObject.name+'.shp';for(let id=first;id<=last;id++){const rule=this.rules.getOverlay(this.rules.getOverlayName(id)),art=this.art.getObject(rule.name,ObjectType.Overlay),image=this.imageFinder.findByObjectArt(art);if(!file.width){file.width=image.width;file.height=image.height}file.addImage(image.getImage(1))}return file}
 private createBridgeShadowSurface():OverlayRoot{const foundation=this.gameObject.getFoundation(),width=foundation.width*Coords.getWorldTileSize(),height=foundation.height*Coords.getWorldTileSize(),geometry=new ThreeRuntime.PlaneGeometry(width,height);geometry.applyMatrix(new ThreeRuntime.Matrix4().makeTranslation(width/2,MAGIC_OFFSET,height/2).multiply(new ThreeRuntime.Matrix4().makeRotationX(-Math.PI/2)));const material=new ThreeRuntime.ShadowMaterial();material.transparent=true;material.opacity=.5;const surface=new ThreeRuntime.Mesh(geometry,material);this.shadowDisposer=()=>{geometry.dispose();material.dispose()};surface.receiveShadow=true;surface.renderOrder=5;return surface}
 private createWireframe(foundation:{width:number;height:number},order:number):OverlayRoot{const line=DebugUtils.createWireframe(foundation,order);line.position.y+=this.gameObject.isBridge()?Coords.tileHeightToWorld(-1):0;return line}
 private createMainObject(file:OverlayShpFile,offset:{x:number;y:number}):OverlayRenderable{const main=ShpRenderable.factory(file,this.palette,this.camera,offset,this.objectArt.hasShadow&&!this.gameObject.isLowBridge(),this.gameObject.isHighBridge()?4:0,this.objectRules.wall);main.setBatched(this.useSpriteBatching);if(this.useSpriteBatching)main.setBatchPalettes([this.palette]);main.setFlat(this.objectArt.flat);main.setExtraLight(this.extraLight);return main}
 onRemove(manager:OverlayManager):void{if(this.mapOverlayLayer?.hasObject(this.gameObject))this.mapOverlayLayer.removeObject(this.gameObject);if(this.gameObject.isDestroyed&&(this.gameObject.deathType===DeathType.Demolish||this.gameObject.isHighBridge())){const foundation=this.gameObject.getFoundation(),explosions=this.rules.audioVisual.bridgeExplosions;for(let x=0;x<foundation.width;x++)for(let y=0;y<foundation.height;y++){const name=explosions[getRandomInt(0,explosions.length-1)]!;manager.createTransientAnim(name,anim=>anim.setPosition(Coords.tile3dToWorld(x,y,0).add(this.withPosition.getPosition())))}}}
 onViewportLeave():void{if(this.mapOverlayLayer?.hasObject(this.gameObject))this.mapOverlayLayer.removeObject(this.gameObject)}
 onViewportEnter():void{this.viewportManaged=true}
 private retainBridgeImage(type:unknown):void{
  if(!this.viewportManaged)return;
  let users=bridgeImageUsers.get(this.bridgeImageCache);
  if(!users){users=new Map();bridgeImageUsers.set(this.bridgeImageCache,users)}
  users.set(type,(users.get(type)??0)+1);
  this.bridgeImageLease={type,users};
 }
 dispose():void{
  this.mainRenderable?.dispose();
  if(this.viewportManaged){
   this.shadowDisposer?.();this.shadowDisposer=undefined;
   const lease=this.bridgeImageLease;
   if(lease){
    this.bridgeImageLease=undefined;
    const users=lease.users.get(lease.type);
    if(!users)throw new Error('Bridge image reference count is missing');
    if(users>1)lease.users.set(lease.type,users-1);
    else{lease.users.delete(lease.type);this.bridgeImageCache.delete(lease.type)}
   }
  }
 }
}
