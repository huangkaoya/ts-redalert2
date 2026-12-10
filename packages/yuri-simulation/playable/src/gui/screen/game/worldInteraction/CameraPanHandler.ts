import { pointEquals } from '../../../../util/geometry';
import { PointerType } from '../../../../engine/type/PointerType';
import { clamp } from '../../../../util/math';
import type { CameraPanController, CameraPanPoint, CameraPanPointer, CameraPanRate, CameraPanWorldScene } from './CameraPanTypes';

interface CameraPanVector { x: number; y: number; angle(): number; }
interface CameraPanThreeRuntime { Vector2: new (x: number, y: number) => CameraPanVector; Math: { radToDeg(angle: number): number }; }
const ThreeRuntime = THREE as never as CameraPanThreeRuntime;

export class CameraPanHandler {
  private cameraPan: CameraPanController; private pointer: CameraPanPointer; private panRate: CameraPanRate; private freeCamera: { value: boolean }; private worldScene: CameraPanWorldScene;
  private isPanning = false; private paused = false; private stickyMode = false; private lastUpdate: number | undefined; private startPos!: CameraPanPoint; private panVector!: CameraPanVector; private initialPan: CameraPanPoint | undefined;
  private onFrame: (time: number) => void;
  constructor(cameraPan: CameraPanController, pointer: CameraPanPointer, panRate: CameraPanRate, freeCamera: { value: boolean }, worldScene: CameraPanWorldScene) { this.cameraPan=cameraPan;this.pointer=pointer;this.panRate=panRate;this.freeCamera=freeCamera;this.worldScene=worldScene;this.onFrame=(time)=>{if(!this.paused)if(this.isPanning&&(!this.lastUpdate||time-this.lastUpdate>=1000/60))if((this.lastUpdate=time,this.panVector.x||this.panVector.y)){const current=this.stickyMode?this.initialPan!:this.cameraPan.getPan(),limits=this.cameraPan.getPanLimits();let next={x:clamp(current.x+this.panVector.x,limits.x,limits.x+limits.width),y:clamp(current.y+this.panVector.y,limits.y,limits.y+limits.height)};if(this.freeCamera.value)next={x:current.x+this.panVector.x,y:current.y+this.panVector.y};const moved=!pointEquals(next,current),blockedX=!!this.panVector.x&&next.x===current.x,blockedY=!!this.panVector.y&&next.y===current.y;let frame=0;if(blockedX||blockedY){const direction=new ThreeRuntime.Vector2(blockedX?Math.sign(this.panVector.x):0,blockedY?Math.sign(this.panVector.y):0);frame=1+((ThreeRuntime.Math.radToDeg(direction.angle())+90)%360)/45;}this.pointer.setPointerType(PointerType.Pan,frame);if(moved)this.cameraPan.setPan(next);this.isPanning=moved;}else this.pointer.setPointerType(PointerType.Pan);}; }
  start(point: CameraPanPoint): void { this.startPos=point;this.isPanning=false;this.panVector=new ThreeRuntime.Vector2(0,0);this.worldScene.onBeforeCameraUpdate.subscribe(this.onFrame); }
  update(point: CameraPanPoint, sticky: boolean): void { if(sticky){if(!this.initialPan)this.initialPan=this.cameraPan.getPan();const zoom=this.worldScene.cameraZoom?.getZoom();const scale=typeof zoom==='number'&&zoom>0?zoom:1;this.panVector.x=(this.startPos.x-point.x)/scale;this.panVector.y=(this.startPos.y-point.y)/scale;}else{const speed=(this.panRate.value/5)*100;this.panVector.x=Math.floor(speed*clamp(point.x-this.startPos.x,-600,600)/600);this.panVector.y=Math.floor(speed*clamp(point.y-this.startPos.y,-600,600)/600);}this.isPanning=true;this.stickyMode=sticky; }
  finish(): void { this.worldScene.onBeforeCameraUpdate.unsubscribe(this.onFrame);this.pointer.setPointerType(PointerType.Default);this.initialPan=undefined; }
  setPaused(paused: boolean): void { this.paused=paused; }
  dispose(): void { this.finish(); }
}
