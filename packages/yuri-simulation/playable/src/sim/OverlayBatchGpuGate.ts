// Explicit browser direct oracle. All simulation objects below are actual source
// models. No Game, WASM session, fake Canvas/Three or synthetic functional trait.
import { createActualSmudgeResources, type ActualSmudgeResourceInputs } from './SmudgeRenderResources';
import { OverlayManagerScope } from './OverlayManagerScope';
import { OverlayPresentationWorld } from './OverlayPresentation';
import { parseOverlayPresentationBootstrap, parseOverlayPresentationBatch, type OverlayPresentationRow, type OverlayPresentationSession } from './OverlayPresentationProtocol';
import type { ReadonlyProjectionRegistry } from './ReadonlyProjection';
import { ObjectFactory } from '../game/gameobject/ObjectFactory';
import { World } from '../game/World';
import { TileCollection } from '../game/map/TileCollection';
import { TileOccupation } from '../game/map/TileOccupation';
import { MapBounds } from '../game/map/MapBounds';
import { Bridges } from '../game/map/Bridges';
import { AutoLat } from '../game/theater/AutoLat';
import { Prng } from '../game/Prng';
import { Coords } from '../game/Coords';
import { BoxedVar } from '../util/BoxedVar';
import { OreOverlayTypes } from '../game/map/OreOverlayTypes';
import { BridgeOverlayTypes } from '../game/map/BridgeOverlayTypes';
import { TiberiumTrait } from '../game/gameobject/trait/TiberiumTrait';
import { HealthTrait } from '../game/gameobject/trait/HealthTrait';
import { WallTrait } from '../game/gameobject/trait/WallTrait';
import { NotifySpawn } from '../game/gameobject/trait/interface/NotifySpawn';
import { NotifyUnspawn } from '../game/gameobject/trait/interface/NotifyUnspawn';
import { LightingType } from '../engine/type/LightingType';
import { MixFile } from '../data/MixFile';
import { VirtualFile } from '../data/vfs/VirtualFile';
import { WorldScene } from '../engine/renderable/WorldScene';
import { RenderableManager } from '../engine/RenderableManager';
import { RenderableFactory } from '../engine/renderable/entity/RenderableFactory';
import { Overlay } from '../engine/renderable/entity/Overlay';
import { MapSpriteBatchLayer } from '../engine/renderable/entity/map/MapSpriteBatchLayer';
import { ShpAggregator } from '../engine/renderable/builder/ShpAggregator';
import { SpriteUtils } from '../engine/gfx/SpriteUtils';
import { ShadowQuality } from '../engine/renderable/entity/unit/ShadowQuality';
import { IsoCoords } from '../engine/IsoCoords';
import { MapPanningHelper } from '../engine/util/MapPanningHelper';

const R = THREE as any;
const fields = ['key','rx','ry','z','rampType','placeholder','identity'];
const scopeName = 'overlay-ore-world-v1 GPU direct derived model';
type Resources = ReturnType<typeof createActualSmudgeResources>;
type Model = any; // Reflection diagnostics of original private builders, never a substitute implementation.
function requireFact(value: unknown, message: string): asserts value { if (!value) throw new Error(message); }
function equal(a: unknown, b: unknown, label: string): void {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${label}\nactual=${JSON.stringify(a)}\nexpected=${JSON.stringify(b)}`);
}
function get<T = any>(object: object, key: string): T { return Reflect.get(object,key) as T; }
const vector = (p: Model): [number,number,number] => [p.x,p.y,p.z];
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value));
function expectThrow(action: () => unknown, pattern: RegExp): string {
  try { action(); } catch (error) { requireFact(pattern.test(String(error.message)), `unexpected failure: ${error.stack}`); return error.message; }
  throw new Error(`required explicit failure ${pattern} did not occur`);
}
async function sha(bytes: Uint8Array): Promise<string> {
  const digest=await crypto.subtle.digest('SHA-256',bytes.slice().buffer);return [...new Uint8Array(digest)].map(v=>v.toString(16).padStart(2,'0')).join('');
}
const ui = (id: string) => document.getElementById(id)!;
const progress = (text: string) => { ui('status').textContent=text; };
const nextPaint = () => new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));

function modelContext(resources: Resources, id = 980000) {
  const random=Prng.factory('overlay-direct-source-model',0);
  const tiles=new TileCollection(resources.rawMap.tiles,resources.theater.tileSets as any,resources.rules.general,random.generateRandomInt.bind(random));
  AutoLat.calculate(tiles,resources.theater.tileSets);
  const occupation=new TileOccupation(tiles),bounds=new MapBounds().fromMapFile(resources.rawMap,tiles);
  const bridges=new Bridges(resources.theater.tileSets,tiles,occupation as any,bounds as any,resources.rules);
  const factory=new ObjectFactory(tiles,occupation,bridges,new BoxedVar(id));
  const tile=tiles.getByMapCoords(144,103);requireFact(tile,'original map must contain direct model tile 144,103');
  const indexes=new Map(tiles.getAll().map((tile,index)=>[tile,index]));
  return {resources,random,tiles,occupation,bounds,bridges,factory,tile,indexes};
}
function trueRegistry(context: ReturnType<typeof modelContext>, clock: {tick: number}): ReadonlyProjectionRegistry {
  // These are actual model geometry inputs only. Missing A/simulation facts reject
  // instead of inventing a complete projection or simulation hash.
  const frame=new Proxy({get tick(){return clock.tick;},mapBounds:{fullSize:context.bounds.getFullSize()},tiles:context.tiles.getAll()}, {
    get(target,key,receiver){if(!Reflect.has(target,key))throw new Error(`Direct model does not provide A/simulation field ${String(key)}`);return Reflect.get(target,key,receiver);},
  });
  return {get frame(){return frame;}} as unknown as ReadonlyProjectionRegistry;
}
function row(object: Model, world: Model, context: ReturnType<typeof modelContext>): OverlayPresentationRow {
  const tile=object.tile,index=context.indexes.get(tile);requireFact(index!==undefined,'direct source uses actual stable map Tile');
  requireFact(!!object.traits.find(TiberiumTrait)&&!object.traits.find(HealthTrait)&&!object.traits.find(WallTrait),'actual ordinary descriptor facts');
  return {id:object.id,name:object.name,objectType:4,inWorld:world.hasObjectId(object.id),position:vector(object.position.worldPosition),
    tile:{key:`${tile.rx}_${tile.ry}`,rx:tile.rx,ry:tile.ry,z:tile.z,rampType:tile.rampType,placeholder:false,identity:{kind:'map',index}},
    overlayId:object.overlayId,value:object.value,isDestroyed:object.isDestroyed,deathType:object.deathType,traitPresence:{tiberium:true,health:false,wall:false}};
}
function recorder(context: ReturnType<typeof modelContext>) {
  const world=new World<Model>(),clock={tick:0},history: Model[]=[],methods: Model[]=[],factoryBeforeTile: Model[]=[];
  let sequence=0,ack=0,reads=0,acks=0;
  const envelope=()=>({version:1,capability:'overlay-ore-world-v1',tick:clock.tick,throughSequence:sequence,availableTileFields:fields});
  const emit=(kind: string,object: Model,tileChanged?: boolean)=>history.push({sequence:++sequence,tick:clock.tick,kind,object:row(object,world,context),...(tileChanged===undefined?{}:{tileChanged})});
  world.onObjectSpawned.subscribe(object=>emit('worldSpawned',object));world.onObjectRemoved.subscribe(object=>emit('worldRemoved',object));
  const create=(name: string,value=0): Model=>{
    const object=context.factory.create(4,name,context.resources.rules as any,context.resources.art as any) as Model;
    factoryBeforeTile.push({id:object.id,name,tilePresent:!!object.tile,overlayIdType:typeof object.overlayId,valueType:typeof object.value,position:vector(object.position.worldPosition)});
    requireFact(!object.tile,'actual Factory returns before Tile placement');
    object.position.onPositionChange.subscribe(({tileChanged})=>emit('positionChanged',object,tileChanged));
    object.overlayId=context.resources.rules.getOverlayId(name);object.value=value;object.position.tile=context.tile;
    return object;
  };
  const lifecycle=(object: Model,spawn: boolean)=>{
    requireFact(object.traits.filter(spawn?NotifySpawn:NotifyUnspawn).length===0,'direct lifecycle cannot skip a Game-dependent receiver');
    if(spawn)object.onSpawn(undefined);else object.onUnspawn(undefined);
  };
  const spawn=(object: Model)=>{world.spawnObject(object);lifecycle(object,true);};
  const remove=(object: Model)=>{world.removeObject(object);lifecycle(object,false);};
  const call=(object: Model,name: string,args: number[]=[])=>{
    const before=row(object,world,context),seq=sequence,result=object.traits.find(TiberiumTrait)[name](...args),after=row(object,world,context);
    requireFact(sequence===seq,'source plain value writer did not dispatch a synthetic value event');
    if(before.value!==after.value && world.hasObjectId(object.id))emit('stateUpdated',object);
    methods.push({id:object.id,name,args,before,after,changed:before.value!==after.value,result:result===undefined?{type:'undefined'}:{type:'value',value:result},inWorld:world.hasObjectId(object.id)});
    return result;
  };
  const bootstrap=()=>parseOverlayPresentationBootstrap(JSON.stringify({...envelope(),world:world.getAllObjects().map(object=>row(object,world,context)),rejected:[]}));
  const session: OverlayPresentationSession={overlayPresentationBootstrap:bootstrap,overlayPresentationRead(after){reads++;requireFact(after>=ack&&after<=sequence,'direct read cursor bounds');return parseOverlayPresentationBatch(JSON.stringify({...envelope(),fromSequence:after,rows:history.filter(event=>event.sequence>after)}));},overlayPresentationAck(through){acks++;requireFact(through>=ack&&through<=sequence,'direct ack cursor bounds');ack=through;}};
  return {world,clock,history,methods,factoryBeforeTile,create,spawn,remove,call,session,get sequence(){return sequence;},get ack(){return ack;},get reads(){return reads;},get acks(){return acks;}};
}
function originalSourceHost(context: ReturnType<typeof modelContext>,world: Model,canvas: HTMLCanvasElement) {
  const resources=context.resources;
  const scene=WorldScene.factory({x:0,y:0,width:canvas.width,height:canvas.height},{value:true},new BoxedVar(ShadowQuality.Off));
  let layer: MapSpriteBatchLayer,manager: Model,renderer: Model,disposed=false;
  const graphicsDispose=()=>{if(disposed)return;disposed=true;scene.dispose();layer?.dispose();if(manager?.container)manager.dispose();renderer?.dispose();};
  try {
  const selected=[...resources.rules.overlayRules.values()].filter(rule=>resources.art.hasObject(rule.name,rule.type)&&!BridgeOverlayTypes.isBridge(resources.rules.getOverlayId(rule.name)));
  layer=new MapSpriteBatchLayer('map_overlay_layer',selected,object=>object.rules.wall,resources.theater,resources.art,resources.imageFinder,scene.camera,resources.lighting,new ShpAggregator());
  scene.add(layer);const stop=new Proxy({}, {get(_target,key){throw new Error(`Unsupported source Factory dependency ${String(key)}`);}});
  const factory=new (RenderableFactory as any)(stop,stop,stop,resources.rules,resources.art,{overlayLayer:layer},resources.imageFinder,resources.palettes,stop,stop,resources.theater,scene.camera,resources.lighting,stop,{value:false},stop,stop,stop,stop,stop,stop,stop,stop,false,false,false,undefined,false);
  manager=new RenderableManager(world,scene,scene.camera,factory);manager.init();
  renderer=new R.WebGLRenderer({canvas,antialias:false,preserveDrawingBuffer:true});renderer.setSize(canvas.width,canvas.height,false);renderer.setClearColor(0x17242b,1);
  scene.create3DObject();scene.applyLighting(resources.lighting);
  const panning=new MapPanningHelper({tiles:context.tiles});
  return {scene,layer,manager,renderer,draw(time: number){const object=world.getAllObjects()[0];if(object)scene.cameraPan.setPan(panning.computeCameraPanFromWorld(object.position.worldPosition));scene.update(time,0);renderer.render(scene.get3DObject(),scene.camera);},dispose(){if(disposed)return;graphicsDispose();resources.dispose();}};
  } catch(error) {graphicsDispose();throw error;} // Failed construction leaves resource bootstrap ownership with the caller.
}
function batchState(layer: Model) {
  const main=[...get<Map<string,Model[]>>(layer,'batchShpBuilders')].map(([key,builders])=>({key,builders})),shadow=get<Model[]>(layer,'shadowBatchShpBuilders');
  return {main,shadow,builders:[...main.flatMap(group=>group.builders),...shadow],specs:get<Map<Model,Model>>(layer,'batchShpSpecsByObject'),aggregate:get<Model>(layer,'aggregatedImageData'),textures:get<Map<Model,Model>>(layer,'textureCache')};
}
function arrayEqual(a: ArrayLike<number>,b: ArrayLike<number>,label: string): void {
  requireFact(a.length===b.length,`${label} length ${a.length} / ${b.length}`);
  for(let i=0;i<a.length;i++)if(a[i]!==b[i])throw new Error(`${label}[${i}] actual=${a[i]} expected=${b[i]}`);
}
function builderState(builder: Model) {
  const mesh=get<Model>(builder,'mesh');requireFact(mesh,'read-only observer must not build pending geometry');
  const geometry=mesh.geometry;
  return {firstFree:get(builder,'firstFreeSpriteIdx'),highest:get(builder,'highestOccupiedSpriteIndex'),drawRange:{...geometry.drawRange},
    occupied:Array.from(get<Uint8Array>(builder,'occupiedSpriteIndexes')),count:get<Map<Model,number>>(builder,'specIndexes').size,
    buffers:{position:geometry.attributes.position.array,uv:geometry.attributes.uv.array,index:geometry.index.array,color:geometry.attributes.vertexColorMult.array}};
}
function completeBuffersEqual(a: Model,b: Model,label: string) {
  const aa=batchState(a),bb=batchState(b);equal(aa.main.map(g=>[g.key,g.builders.length]),bb.main.map(g=>[g.key,g.builders.length]),`${label} groups`);equal(aa.shadow.length,bb.shadow.length,`${label} shadow groups`);
  for(let i=0;i<aa.builders.length;i++){
    const x=builderState(aa.builders[i]),y=builderState(bb.builders[i]);
    equal({...x,buffers:undefined},{...y,buffers:undefined},`${label} slot occupancy/free/drawrange ${i}`);
    for(const key of ['position','uv','index','color'])arrayEqual(x.buffers[key],y.buffers[key],`${label} builder${i}/${key}`);
  }
}
function slot(layer: Model,object: Model,shadow: boolean) {
  const state=batchState(layer),specs=state.specs.get(object);requireFact(specs,'actual object has no installed batch spec');
  const spec=shadow?specs.shadow:specs.main;if(!spec)return undefined;
  const builders=shadow?state.shadow:state.main.find(group=>group.key===layer.getBatchKey(object)).builders;
  const builder=builders.find(candidate=>candidate.has(spec));requireFact(builder,'actual spec is not installed');
  const index=get<Map<Model,number>>(builder,'specIndexes').get(spec);requireFact(index!==undefined,'unbuilt batch slot');
  return {builder,spec,index,state:builderState(builder)};
}
function verifyGeometry(layer: Model,object: Model,shadow: boolean,expectedValue: number) {
  const held=slot(layer,object,shadow);if(!held)return null;
  const {builder,spec,index,state}=held,aggregate=batchState(layer).aggregate;
  const base=aggregate.imageIndexes.get(spec.shpFile);requireFact(base!==undefined,'actual SHP aggregate reference');
  equal(spec.frameNo,base+expectedValue+(shadow?aggregate.file.numImages/2:0),`${object.name} ${shadow?'shadow':'main'} source frame`);
  equal(state.occupied[index],1,'actual occupied sprite');
  const options=get<Function>(builder,'getSpriteGeometryOptions').call(builder,spec);
  const expected=SpriteUtils.createSpriteGeometry(options) as Model;
  try {
    expected.applyMatrix(new R.Matrix4().makeTranslation(spec.position.x,spec.position.y,spec.position.z));
    const vertices=builder.verticesPerSprite,first=index*vertices;
    equal(vertices,8,'actual indexed SpriteUtils vertex count');equal(builder.trianglesPerSprite,4,'actual triangle count');
    const position=state.buffers.position.slice(first*3,(first+vertices)*3),uv=state.buffers.uv.slice(first*2,(first+vertices)*2);
    const indexes=state.buffers.index.slice(index*12,index*12+12),color=state.buffers.color.slice(first*4,(first+vertices)*4);
    arrayEqual(position,expected.attributes.position.array,`${object.name}/${expectedValue}/${shadow}/position`);
    arrayEqual(uv,expected.attributes.uv.array,`${object.name}/${expectedValue}/${shadow}/uv`);
    arrayEqual(indexes,Uint32Array.from(expected.index.array,(v: number)=>v+first),`${object.name}/${expectedValue}/${shadow}/index`);
    const light=spec.lightMult??new R.Vector3(1,1,1),colors=new Float32Array(vertices*4);
    for(let v=0;v<vertices;v++)colors.set([light.x,light.y,light.z,1],v*4);
    arrayEqual(color,colors,`${object.name}/${expectedValue}/${shadow}/color-alpha`);
    if(shadow)equal(get<Model>(builder,'mesh').material.opacity,.5,'shadow material opacity, distinct from vertex alpha 1');
    return {slot:index,frame:spec.frameNo,position:Array.from(position),uv:Array.from(uv),index:Array.from(indexes),color:Array.from(color),
      specPosition:vector(spec.position),offset:[spec.offset.x,spec.offset.y],flat:spec.flat,depth:spec.depth,firstFree:state.firstFree,highest:state.highest,drawRange:state.drawRange};
  } finally {expected.dispose();}
}
function atlasFacts(layer: Model,resources: Resources) {
  const state=batchState(layer),selected=[...get<Set<Model>>(layer,'batchedObjectRules')];
  requireFact(selected.every(rule=>rule===resources.rules.getOverlay(rule.name)),'canonical Rules references must be retained');
  return {selected:selected.map(rule=>resources.rules.getOverlayId(rule.name)),sourceShpFiles:[...state.aggregate.imageIndexes].map(([file,index])=>[file.filename,index]),aggregateImages:state.aggregate.file.numImages};
}
function watchDisposal(layer: Model) {
  const state=batchState(layer),records: Model[]=[],seen=new Set<Model>();
  const observe=(kind: string,item: Model)=>{if(!item||seen.has(item))return;seen.add(item);const entry={kind,count:0};records.push(entry);item.addEventListener('dispose',()=>entry.count++);};
  for(const builder of state.builders){const mesh=get<Model>(builder,'mesh');requireFact(mesh,'watch actual built mesh');observe('geometry',mesh.geometry);observe('material',mesh.material);}
  for(const texture of state.textures.values())observe('atlas-texture',texture.getTexture());
  return records;
}
function instrumentRemovals(layer: Model,manager: Model,world: Model,name: string,records: Model[]) {
  const original=layer.removeObject;
  layer.removeObject=function(object: Model){
    const beforeMain=slot(this,object,false),beforeShadow=slot(this,object,true);
    const beforeBuffers=[beforeMain,beforeShadow].map(held=>{if(!held)return null;const first=held.index*held.builder.verticesPerSprite;return{
      position:held.state.buffers.position.slice(first*3,(first+held.builder.verticesPerSprite)*3),uv:held.state.buffers.uv.slice(first*2,(first+held.builder.verticesPerSprite)*2),index:held.state.buffers.index.slice(held.index*12,held.index*12+12),free:held.state.firstFree};});
    const before={host:name,id:object.id,value:object.value,isDestroyed:object.isDestroyed,deathType:object.deathType,inWorld:world.hasObjectId(object.id),
      listenerRemoved:!manager.positionListeners.has(object),productPresent:manager.renderablesByGameObject.has(object),pending:manager.container.renderQueue.length,
      mainSlot:beforeMain?.index??null,shadowSlot:beforeShadow?.index??null,mainFrame:beforeMain?.spec.frameNo??null,shadowFrame:beforeShadow?.spec.frameNo??null};
    const result=original.call(this,object);
    for(const [part,held] of [beforeMain,beforeShadow].entries())if(held){const state=builderState(held.builder),v=held.builder.verticesPerSprite,first=held.index*v,saved=beforeBuffers[part];equal(state.occupied[held.index],0,'removed occupied');equal(Array.from({length:v},(_,i)=>state.buffers.color[4*(first+i)+3]),new Array(v).fill(0),'removed alpha8');equal(state.firstFree,held.index,'removed free-list head');equal(state.buffers.position[first*3],saved.free,'actual freed slot stores previous free head');arrayEqual(state.buffers.position.slice(first*3+1,(first+v)*3),saved.position.slice(1),'source retained other position components');arrayEqual(state.buffers.uv.slice(first*2,(first+v)*2),saved.uv,'source retained UV');arrayEqual(state.buffers.index.slice(held.index*12,held.index*12+12),saved.index,'source retained index');}
    records.push({...before,hasSpecAfter:this.hasObject(object)});return result;
  };
  return ()=>layer.removeObject=original;
}

async function constructorFailures(inputs: ActualSmudgeResourceInputs,template: Model) {
  const checks: Model[]=[];
  for(const fault of ['setSize','setClearColor','Factory.create','Scene.create3DObject','bootstrapAck']) {
    const resources=createActualSmudgeResources(inputs),context=modelContext(resources),clock={tick:template.tick};
    const canvas=document.createElement('canvas');canvas.width=800;canvas.height=360;ui('fault-canvases').append(canvas);
    const restores: (()=>void)[]=[],captured: Model={renderers:[],scenes:[],managers:[],layers:[],layerDisposes:new Map<Model,number>(),managerDisposes:new Map<Model,number>(),worldDisposed:0,resourcesDisposed:0,ackAttempts:0,ackSuccess:0,releaseOrder:[]},disposals: Model[]=[];
    const patch=(object: Model,key: string,wrap: (original: Model)=>Model)=>{const original=object[key];object[key]=wrap(original);restores.push(()=>object[key]=original);};
    patch(resources,'dispose',original=>function(){captured.resourcesDisposed++;captured.releaseOrder.push('caller.resources');return original.call(this);});
    const OriginalRenderer=R.WebGLRenderer;
    // A construct Proxy returns the real original WebGLRenderer, never a dummy
    // implementation. Methods call the actual setter before the injected fault.
    patch(R,'WebGLRenderer',original=>new Proxy(original,{construct(target,args){const renderer=Reflect.construct(target,args,target) as Model;requireFact(renderer instanceof OriginalRenderer,'instrumentation must retain actual renderer');captured.renderers.push({renderer,disposed:0});
      for(const method of ['setSize','setClearColor','dispose']){const fn=renderer[method];renderer[method]=function(...params){const result=fn.apply(this,params);if(method==='dispose'){captured.renderers.at(-1).disposed++;captured.releaseOrder.push('renderer');}if(method===fault)throw new Error(`injected ${fault}`);return result;};}return renderer;}}));
    patch(WorldScene,'factory',original=>function(...args){const scene=original.apply(this,args);captured.scenes.push(scene);return scene;});
    patch(WorldScene.prototype,'add',original=>function(...children){const result=original.apply(this,children);for(const child of children)if(child instanceof MapSpriteBatchLayer){requireFact(this.getChildren().includes(child),'observe actual Scene layer registration');requireFact(!captured.layers.includes(child),'fault constructor registered one layer twice');captured.layers.push(child);}return result;});
    patch(RenderableManager.prototype,'init',original=>function(){captured.managers.push(this);return original.call(this);});
    patch(WorldScene.prototype,'dispose',original=>function(){captured.releaseOrder.push('Scene');return original.call(this);});
    patch(RenderableManager.prototype,'dispose',original=>function(){requireFact(captured.managers.includes(this),'dispose must belong to a genuinely initialized Manager');captured.managerDisposes.set(this,(captured.managerDisposes.get(this)??0)+1);captured.releaseOrder.push('Manager');return original.call(this);});
    patch(OverlayPresentationWorld.prototype,'dispose',original=>function(){captured.worldDisposed++;captured.releaseOrder.push('facade');return original.call(this);});
    patch(MapSpriteBatchLayer.prototype,'dispose',original=>function(){requireFact(captured.layers.includes(this),'dispose must belong to a genuinely Scene-registered layer');captured.layerDisposes.set(this,(captured.layerDisposes.get(this)??0)+1);captured.releaseOrder.push('layer');return original.call(this);});
    patch(RenderableFactory.prototype,'create',original=>function(...args){const result=original.apply(this,args);if(fault==='Factory.create')throw new Error(`injected ${fault}`);return result;});
    patch(WorldScene.prototype,'create3DObject',original=>function(){const result=original.call(this);const layer=this.getChildren().find(child=>child instanceof MapSpriteBatchLayer);if(layer)disposals.push(...watchDisposal(layer));if(fault==='Scene.create3DObject')throw new Error(`injected ${fault}`);return result;});
    const session: OverlayPresentationSession={overlayPresentationBootstrap:()=>clone(template),overlayPresentationRead(){throw new Error('constructor must not read event batches');},overlayPresentationAck(){captured.ackAttempts++;if(fault==='bootstrapAck')throw new Error(`injected ${fault}`);captured.ackSuccess++;}};
    let message: string;
    try {message=expectThrow(()=>new OverlayManagerScope(canvas,trueRegistry(context,clock),resources,session,true),new RegExp(`injected ${fault.replace('.','\\.')}`));resources.dispose();
      equal(captured.resourcesDisposed,1,'caller owns resource bootstrap on constructor failure');equal(captured.worldDisposed,1,'failed facade World disposed');equal(captured.renderers.length,1,'one actual renderer');equal(captured.renderers[0].disposed,1,'actual renderer disposed once');
      equal(captured.ackSuccess,0,'failed construction never acks successfully');equal(captured.ackAttempts,fault==='bootstrapAck'?1:0,'bootstrap ack phase');
      const earlySetter=fault==='setSize'||fault==='setClearColor',lateBuilt=fault==='Scene.create3DObject'||fault==='bootstrapAck';
      equal(captured.scenes.length,1,'one genuine Scene');equal(captured.layers.length,earlySetter?0:1,'actual created layer count by fault phase');equal(captured.managers.length,earlySetter?0:1,'actual initialized Manager count by fault phase');
      equal(disposals.length,lateBuilt?5:0,'late built geometry/material/atlas release observations must be nonempty');
      if(lateBuilt)equal(disposals.map(event=>event.kind).sort(),['atlas-texture','geometry','geometry','material','material'],'all five actual built resource identities');
      for(const manager of captured.managers){equal(manager.positionListeners.size,0,'failed Manager unsubscribe');requireFact(manager.onWorldObjectSpawned===undefined,'failed Manager world subscription removed');equal(get<Set<Model>>(manager.world.onObjectSpawned,'listeners').size,0,'failed World spawn unsubscribe');equal(get<Set<Model>>(manager.world.onObjectRemoved,'listeners').size,0,'failed World remove unsubscribe');}
      for(const manager of captured.managers)equal(captured.managerDisposes.get(manager),1,'each created Manager disposed exactly once');
      for(const layer of captured.layers){equal(captured.layerDisposes.get(layer),1,'each created layer disposed exactly once');equal(batchState(layer).textures.size,0,'failed atlas textures disposed');}
      for(const entry of disposals)equal(entry.count,1,`failed ${entry.kind} release`);
      equal(captured.releaseOrder,earlySetter?['Scene','facade','renderer','caller.resources']:['Scene','layer','Manager','facade','renderer','caller.resources'],'fixed source phase cleanup order');
      checks.push({fault,message,resourcesDisposed:captured.resourcesDisposed,worldDisposed:captured.worldDisposed,rendererDisposed:captured.renderers[0].disposed,managers:captured.managers.length,layers:captured.layers.length,managerDisposeCounts:captured.managers.map(manager=>captured.managerDisposes.get(manager)),layerDisposeCounts:captured.layers.map(layer=>captured.layerDisposes.get(layer)),resourceEvents:disposals,ackAttempts:captured.ackAttempts,ackSuccess:captured.ackSuccess,realRenderer:true,releaseOrder:captured.releaseOrder});
    } finally {if(!captured.resourcesDisposed)resources.dispose();for(const restore of restores.reverse())restore();canvas.remove();}
    await nextPaint();
  }
  return checks;
}

async function execute() {
  requireFact(['127.0.0.1','localhost','[::1]'].includes(location.hostname),'browser gate is loopback only');
  const config=await (await fetch('/inputs.json',{cache:'no-store'})).json();requireFact(config.optIn==='RA2WEB_SIM_OVERLAY_BATCH_GPU=1','explicit server opt-in required');
  const fetched=new Map<string,Uint8Array>(),inputReceipts: Model[]=[];
  for(const entry of [config.map,...config.resources]){const url=new URL(entry.url,location.href);requireFact(url.protocol==='http:'&&['127.0.0.1','localhost','[::1]'].includes(url.hostname),'attached resources must remain loopback');
    progress(`读取实际资源：${entry.name??'map'}`);const response=await fetch(url,{cache:'no-store'});requireFact(response.ok,`required actual input ${url}: ${response.status}`);const bytes=new Uint8Array(await response.arrayBuffer()),digest=await sha(bytes);equal(bytes.length,entry.bytes,'actual input bytes');equal(digest,entry.sha256,'actual input SHA');fetched.set(entry.name??'map',bytes);inputReceipts.push({name:entry.name??'map',url:url.href,bytes:bytes.length,sha256:digest});}
  const bytes=(name: string)=>{const input=fetched.get(name);requireFact(input,`explicit ${name} required`);return input;};
  const archive=new MixFile(VirtualFile.fromBytes(bytes('ini.mix'),'ini.mix').stream),battle=archive.openFile('mpbattle.ini').getBytes();
  const inputs: ActualSmudgeResourceInputs={map:bytes('map'),baseRules:bytes('overlay/rules.ini'),baseArt:bytes('overlay/art.ini'),iniMix:bytes('ini.mix'),uiMix:bytes('ui.mix'),isotempMix:bytes('isotemp.mix'),temperatMix:bytes('temperat.mix'),temMix:bytes('tem.mix'),rulesOverrides:[{name:'mpbattle.ini',bytes:battle}]};
  const sourceResources=createActualSmudgeResources(inputs);
  let facadeResources: Resources,source: ReturnType<typeof originalSourceHost>,facade: OverlayManagerScope,normalDisposed=false;
  try {
  facadeResources=createActualSmudgeResources(inputs);
  const context=modelContext(sourceResources);
  IsoCoords.init({x:0,y:context.bounds.getFullSize().width*Coords.getWorldTileSize()/2});
  const rejected: Model[]=[],objects: Model[]=[];
  for(const [id,name] of sourceResources.rules.overlayTypes)if(OreOverlayTypes.getOverlayTibType(id)!==undefined){const object=context.factory.create(4,name,sourceResources.rules as any,sourceResources.art as any) as Model;object.overlayId=id;object.value=0;object.position.tile=context.tile;const r=object.rules,a=object.art;
    const allowed=!object.isBridge()&&!object.isBridgePlaceholder()&&!!object.traits.find(TiberiumTrait)&&!object.traits.find(HealthTrait)&&!object.traits.find(WallTrait)&&!r.wall&&!r.isRubble&&!r.crate&&!r.isARock&&!r.isVeins&&!r.isVeinholeMonster&&!!sourceResources.art.hasObject(name,4)&&a.lightingType===LightingType.None;
    if(allowed)objects.push(object);else{rejected.push({name,id,actualRules:{wall:r.wall,isRubble:r.isRubble,crate:r.crate,isARock:r.isARock,isVeins:r.isVeins,isVeinholeMonster:r.isVeinholeMonster},lightingType:a.lightingType});}
  }
  equal(objects.length,72,'actual supported canonical numeric subset');equal(rejected.length,5,'actual numeric exclusions');
  // Qualification probes are source-only and not subscribed to the supported
  // stream. The derived recorder below binds only actual accepted objects.
  const clean=recorder(context);const canonical=objects.map(object=>object.name);for(const name of canonical){const object=clean.create(name);clean.spawn(object);}
  const accepted=clean.world.getAllObjects(),bootstrap=clean.session.overlayPresentationBootstrap();equal(bootstrap.throughSequence,144,'Factory-before-tile and initial World notices');
  const registry=trueRegistry(context,clean.clock);
  source=originalSourceHost(context,clean.world,ui('source') as HTMLCanvasElement);
  facade=new OverlayManagerScope(ui('facade') as HTMLCanvasElement,registry,facadeResources,clean.session,true);const layer=get<Model>(facade,'batch');requireFact(layer instanceof MapSpriteBatchLayer,'actual facade batch layer');
  const frameChecks: Model[]=[],checkpoints: Model[]=[],removals: Model[]=[],overlayRemovals: Model[]=[],restores: (()=>void)[]=[],providers: Model[]=[],gpuDraws: Model[]=[];
  restores.push(instrumentRemovals(source.layer,source.manager,clean.world,'source',removals));restores.push(instrumentRemovals(layer,facade.manager,facade.world,'facade',removals));
  const sourceRemove=Overlay.prototype.onRemove;
  Overlay.prototype.onRemove=function(manager){const which=manager===source.manager?'source':manager===facade.manager?'facade':undefined;requireFact(which,'observer received an unrelated Manager');const world=which==='source'?clean.world:facade.world,object=get<Model>(this,'gameObject');overlayRemovals.push({host:which,id:object.id,value:object.value,isDestroyed:object.isDestroyed,deathType:object.deathType,inWorld:world.hasObjectId(object.id),listenerRemoved:!get<Map<Model,Model>>(manager,'positionListeners').has(object),productPresent:get<Map<Model,Model>>(manager,'renderablesByGameObject').get(object)===this,pending:get<Model>(get(manager,'container'),'renderQueue').length});return sourceRemove.call(this,manager);};
  restores.push(()=>Overlay.prototype.onRemove=sourceRemove);
  const draw=()=>{const time=clean.clock.tick*16;source.draw(time);facade.draw(time);completeBuffersEqual(source.layer,layer,`tick${clean.clock.tick}`);
    for(const [host,renderer,hostLayer] of [['source',source.renderer,source.layer],['facade',get<Model>(facade,'renderer'),layer]] as const){const context=renderer.getContext();requireFact(context instanceof WebGLRenderingContext&&!context.isContextLost(),`${host} requires a live actual WebGL context`);const expectedTriangles=batchState(hostLayer).builders.reduce((sum,b)=>sum+builderState(b).drawRange.count/3,0);if(clean.world.getAllObjects().length){requireFact(renderer.info.render.calls>0,`${host} did not execute actual GPU draw calls`);requireFact(renderer.info.render.triangles>=expectedTriangles&&expectedTriangles>0,`${host} did not draw actual ore main/shadow spans`);}gpuDraws.push({host,tick:clean.clock.tick,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,actualOreDrawrangeTriangles:expectedTriangles,liveContext:true});}
  };
  const checkpoint=(name: string)=>{equal(facade.world.getAllObjects().map(object=>object.id),clean.world.getAllObjects().map(object=>object.id),`${name} membership`);equal(get<Model>(facade.manager.container,'renderQueue').length,get<Model>(source.manager.container,'renderQueue').length,`${name} pending queue`);checkpoints.push({name,tick:clean.clock.tick,cursor:facade.world.throughSequence,members:clean.world.getAllObjects().length,pending:get<Model>(source.manager.container,'renderQueue').length,main:batchState(layer).main.map(g=>g.builders.map(b=>({...builderState(b),buffers:undefined}))),shadow:batchState(layer).shadow.map(b=>({...builderState(b),buffers:undefined}))});};
  try {
    equal(atlasFacts(source.layer,sourceResources),atlasFacts(layer,facadeResources),'canonical atlas and file identity/order');equal(sourceResources.crcs,facadeResources.crcs,'real providers CRC identity');
    for(let value=0;value<12;value++){
      if(value){clean.clock.tick++;for(const object of accepted)clean.call(object,'spawnBails',[1]);}
      draw();for(const object of accepted){const view=facade.world.getObjectById(object.id);equal(object.value,value,'actual source Tiberium value');const main=verifyGeometry(source.layer,object,false,value),shadow=verifyGeometry(source.layer,object,true,value);equal(verifyGeometry(layer,view,false,value),main,'facade main complete slot');equal(verifyGeometry(layer,view,true,value),shadow,'facade shadow complete slot');frameChecks.push({id:object.id,name:object.name,value,main,shadow});}
      checkpoint(`all canonical frame ${value}`);progress(`实际 GPU：${value+1}/12 帧，${frameChecks.length}/864 个对象帧`);await nextPaint();
    }
    const object=accepted.find(object=>object.name==='TIB04');requireFact(object,'actual TIB04 direct model');
    const view=facade.world.getObjectById(object.id),identity={body:view,position:view.position,vector:view.position.worldPosition,tile:view.tile};
    const unchangedBefore=clean.sequence;clean.clock.tick++;clean.call(object,'spawnBails',[20]);clean.call(object,'spawnBails',[1]);equal(clean.sequence,unchangedBefore,'saturated source writes emit nothing');draw();checkpoint('unchanged saturation');
    clean.clock.tick++;clean.call(object,'removeBails',[11]);draw();equal(object.value,0,'actual zero bail value');
    const product=facade.manager.getRenderableById(object.id),heldMain=slot(layer,view,false),heldShadow=slot(layer,view,true);clean.clock.tick++;clean.call(object,'collectBail');equal(object.value,-1,'actual last bail');clean.remove(object);facade.consume();checkpoint('terminal removal before draw');draw();
    equal(removals.filter(r=>r.host==='source').map(({host,...r})=>r),removals.filter(r=>r.host==='facade').map(({host,...r})=>r),'source/facade synchronous onRemove then-state');
    equal(facade.manager.getRenderableById(object.id),undefined,'terminal product disposed');equal(view.value,-1,'retained terminal value');
    clean.call(object,'spawnBails',[4]);clean.clock.tick++;clean.spawn(object);facade.consume();requireFact(facade.world.getObjectById(object.id)===identity.body,'respawn source body identity');requireFact(view.position===identity.position,'respawn Position identity');requireFact(view.position.worldPosition===identity.vector,'respawn Vector identity');requireFact(view.tile===identity.tile,'respawn Tile identity');requireFact(facade.manager.getRenderableById(object.id)!==product,'new original Manager product');draw();equal(slot(layer,view,false).index,heldMain.index,'main reclaimed slot');equal(slot(layer,view,true).index,heldShadow.index,'shadow reclaimed slot');checkpoint('persistent source body respawn');
    clean.clock.tick++;const transient=clean.create('TIB04',3);clean.spawn(transient);clean.remove(transient);facade.consume();requireFact(!facade.manager.getRenderableById(transient.id),'same update pending spawn/remove cancels product');draw();checkpoint('same update pending cancellation');
    clean.clock.tick++;const prior=facade.manager.getRenderableById(object.id);clean.remove(object);clean.spawn(object);facade.consume();requireFact(facade.manager.getRenderableById(object.id)!==prior,'same update fresh product');draw();checkpoint('same update remove respawn');
    // Remove a non-highest hole then highest; source and facade complete free
    // buffers are compared. Original UV/index/remaining position need not clear.
    clean.clock.tick++;for(const item of accepted.filter(item=>item!==object))clean.remove(item);facade.consume();draw();checkpoint('hole removal and highest contraction');
    clean.clock.tick++;clean.remove(object);facade.consume();draw();checkpoint('last empty builder retained');
    for(const b of batchState(layer).builders){equal(get<Map<Model,number>>(b,'specIndexes').size,0,'empty builder');equal(builderState(b).drawRange.count,0,'empty drawrange');}requireFact(batchState(layer).builders.length>0,'source intentionally retains last empty builders');
    clean.clock.tick++;clean.spawn(object);facade.consume();draw();checkpoint('empty builder free-list respawn');
    const other=clean.create('TIB04',3);clean.spawn(other);facade.consume();draw();
    clean.clock.tick++;clean.remove(object);facade.consume();draw();checkpoint('middle hole retains highest occupied span');
    clean.clock.tick++;clean.remove(other);facade.consume();draw();checkpoint('highest occupied span shrinks');
    clean.clock.tick++;clean.spawn(object);facade.consume();draw();checkpoint('independent main shadow free head reused');
    equal(overlayRemovals.filter(r=>r.host==='source').map(({host,...r})=>r),overlayRemovals.filter(r=>r.host==='facade').map(({host,...r})=>r),'all synchronous original Overlay.onRemove observations, including unbuilt pending products');
    const beforeSource=clone(row(object,clean.world,context)),beforeFacade={value:view.value,position:vector(view.position.worldPosition),isDestroyed:view.isDestroyed,deathType:view.deathType,tile:clone(view.tile)};
    equal(beforeFacade,{value:beforeSource.value,position:beforeSource.position,isDestroyed:beforeSource.isDestroyed,deathType:beforeSource.deathType,tile:beforeSource.tile},'actual source/facade guard pre-state');
    const beforeGuard={cursor:facade.world.throughSequence,acks:clean.acks,reads:clean.reads},buffersBefore=batchState(layer).builders.map(b=>Object.fromEntries(Object.entries(builderState(b).buffers).map(([k,a])=>[k,Array.from(a as ArrayLike<number>)])));
    clean.clock.tick++;clean.call(object,'spawnBails',[1]);object.position.moveByLeptons3(new R.Vector3(1,2,3));
    const guard=expectThrow(()=>facade.consume(),/does not support in-World Position/);equal(clean.acks,beforeGuard.acks,'static guard no ack');equal(facade.world.throughSequence,beforeGuard.cursor,'static guard no cursor mutation');equal(view.value,beforeFacade.value,'earlier valid value row not partially applied');equal(vector(view.position.worldPosition),beforeFacade.position,'guard no facade Position mutation');
    batchState(layer).builders.forEach((b,i)=>{for(const [key,values] of Object.entries(builderState(b).buffers))arrayEqual(values as ArrayLike<number>,buffersBefore[i][key],`guard ${i}/${key} unchanged`);});
    const guardCheck={message:guard,readAttempts:clean.reads-beforeGuard.reads,acks:0,preMutation:true,worldCursor:facade.world.throughSequence,beforeSource,beforeFacade,
      sourcePositionNotices:clean.history.filter(event=>event.tick===clean.clock.tick&&event.kind==='positionChanged'),guardedValueWrite:clean.methods.at(-1)};
    for(const item of accepted){const file=sourceResources.imageFinder.getFilename(item.art.imageName,item.art.useTheaterExtension);providers.push({name:item.name,overlayId:item.overlayId,filename:file,provider:sourceResources.providers(file)});}
    const sourceDispose=watchDisposal(source.layer),facadeDispose=watchDisposal(layer),managerMaps=facade.manager.renderablesById.size;
    let sourceResourceDisposes=0,facadeResourceDisposes=0;const sDispose=sourceResources.dispose.bind(sourceResources),fDispose=facadeResources.dispose.bind(facadeResources);
    sourceResources.dispose=()=>{sourceResourceDisposes++;sDispose();};facadeResources.dispose=()=>{facadeResourceDisposes++;fDispose();};
    source.dispose();facade.dispose();normalDisposed=true;facade.dispose();
    equal(sourceResourceDisposes,1,'source resources exactly once');equal(facadeResourceDisposes,1,'facade resources exactly once');equal(facade.manager.positionListeners.size,0,'Manager position unsubscribe');equal(facade.manager.renderablesById.size,managerMaps,'original dispose retains maps');
    for(const event of [...sourceDispose,...facadeDispose])equal(event.count,1,`normal ${event.kind} release`);equal(batchState(layer).textures.size,0,'normal atlas release');
    const faultChecks=await constructorFailures(inputs,bootstrap);
    return {version:1,scope:scopeName,passed:true,derivedModel:true,game:false,wasm:false,actualBrowser:true,actualCanvas:true,actualWebGL:true,postUpdateDiff:false,inputReceipts,providerCRCs:sourceResources.crcs,providers,
      accepted:canonical,rejected,canonicalFrames:frameChecks.length,frameChecks,checkpoints,methods:clean.methods,removals,overlayRemovals,gpuDraws,guardCheck,constructorFailures:faultChecks,threeRevision:R.REVISION,
      normalDispose:{source:sourceDispose,facade:facadeDispose,sourceResourceDisposes,facadeResourceDisposes,managerPositionListeners:0,managerMapsRetained:true},factoryBeforeTile:clean.factoryBeforeTile,
      limits:['Derived actual World/ObjectFactory models, no Game/WASM/A/hash/RNG/nextId acceptance','Static ore batch only: in-World Position rejected before mutation; unbatched move3 source facts remain separate','Default 10000-slot multi-builder rollover not exercised','Source callbacks are readonly observations; writable/reentrant mutation is outside scope','Natural full replay GPU and immutable cohort handled separately by root']};
  } finally {for(const restore of restores.reverse())restore();}
  } finally {if(!normalDisposed){if(source)source.dispose();else sourceResources.dispose();if(facade)facade.dispose();else facadeResources?.dispose();}}
}

ui('run').addEventListener('click',async()=>{
  (ui('run') as HTMLButtonElement).disabled=true;let result: Model;
  try {result=await execute();progress('真实 GPU direct 门禁已通过。');ui('status').dataset.kind='success';}
  catch(error){result={version:1,scope:scopeName,passed:false,derivedModel:true,game:false,wasm:false,error:{message:String(error.message),stack:String(error.stack)}};progress(`首个失败：${error.message}`);ui('status').dataset.kind='error';}
  const summary={version:result.version,scope:result.scope,passed:result.passed,derivedModel:true,game:false,wasm:false,
    ...(result.passed?{canonicalModels:result.accepted.length,frames:result.canonicalFrames,gpuDraws:result.gpuDraws.length,
      checkpoints:result.checkpoints.length,constructorFailures:result.constructorFailures.map(check=>check.fault),guard:result.guardCheck.message,
      fullEvidence:'Complete untruncated result is submitted to the local server; see overlay-batch-gpu-result.json'}
      :{error:String(result.error.message).slice(0,1600),fullEvidence:'Complete error and stack are submitted to the local server'})};
  ui('result').textContent=JSON.stringify(summary,null,2);(window as any).overlayBatchGpuResult=result;(window as any).overlayBatchGpuSummary=summary;
  const response=await fetch('/result',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(result)});
  requireFact(response.ok,`result persistence failed: ${response.status} ${await response.text()}`);document.body.dataset.passed=String(result.passed);
});
