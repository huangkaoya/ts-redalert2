import { CanvasUtils } from '../../gfx/CanvasUtils';
import { SpriteUtils } from '../../gfx/SpriteUtils';
import { Coords } from '../../../game/Coords';
import { clamp } from '../../../util/math';
import type { CanvasSpriteCamera, CanvasSpriteGeometry, CanvasSpriteMaterial, CanvasSpriteMesh, CanvasSpriteTexture } from '../CanvasSpriteTypes';

interface SecureProgressColor { asHex(): number; asHexString(): string; }
interface SecureProgressPlayer { name: string; color: SecureProgressColor; }
interface SecureProgressTrait { isActive(): boolean; getSecuringPlayer(): SecureProgressPlayer | undefined; getProgress(): number; }
interface SecureProgressBuilding { art: { foundation: { width: number; height: number }; height: number }; secureProgressTrait?: SecureProgressTrait; }
interface SecureProgressViewer { value: SecureProgressPlayer | undefined; }
interface SecureProgressAlliances { haveSharedIntel(first: SecureProgressPlayer, second: SecureProgressPlayer): boolean; }
interface SecureProgressSelectionModel { isHovered(): boolean; }
interface SecureProgressThreeRuntime { Texture: new (image: HTMLCanvasElement) => CanvasSpriteTexture; MeshBasicMaterial: new (parameters: { map: CanvasSpriteTexture; side: unknown; transparent: boolean; depthTest: boolean; flatShading: boolean }) => CanvasSpriteMaterial; Mesh: new (geometry: CanvasSpriteGeometry, material: CanvasSpriteMaterial) => CanvasSpriteMesh; NearestFilter: unknown; DoubleSide: unknown; }
const ThreeRuntime = THREE as never as SecureProgressThreeRuntime;

export class SecureProgressSprite {
  private building: SecureProgressBuilding; private camera: CanvasSpriteCamera; private viewer: SecureProgressViewer; private alliances: SecureProgressAlliances; private selectionModel: SecureProgressSelectionModel;
  private ctx: CanvasRenderingContext2D | undefined; private texture: CanvasSpriteTexture | undefined; private mesh: CanvasSpriteMesh | undefined; private lastKey: string | undefined;
  constructor(building: SecureProgressBuilding, camera: CanvasSpriteCamera, viewer: SecureProgressViewer, alliances: SecureProgressAlliances, selectionModel: SecureProgressSelectionModel) { this.building=building; this.camera=camera; this.viewer=viewer; this.alliances=alliances; this.selectionModel=selectionModel; }
  get3DObject(): CanvasSpriteMesh | undefined { return this.mesh; }
  create3DObject(): void { if (this.mesh) return; const canvas=document.createElement('canvas'); canvas.width=90; canvas.height=26; this.ctx=canvas.getContext('2d',{alpha:true}) as CanvasRenderingContext2D; const texture=(this.texture=new ThreeRuntime.Texture(canvas)); texture.minFilter=ThreeRuntime.NearestFilter; texture.magFilter=ThreeRuntime.NearestFilter; texture.flipY=true; const geometry=SpriteUtils.createSpriteGeometry({texture,camera:this.camera,align:{x:1,y:-1},offset:{x:-45,y:-13},scale:Coords.ISO_WORLD_SCALE}) as CanvasSpriteGeometry; const material=new ThreeRuntime.MeshBasicMaterial({map:texture,side:ThreeRuntime.DoubleSide,transparent:true,depthTest:false,flatShading:true}); const mesh=(this.mesh=new ThreeRuntime.Mesh(geometry,material)); mesh.matrixAutoUpdate=false; mesh.visible=false; mesh.position.x=(Coords.getWorldTileSize()*this.building.art.foundation.width)/2; mesh.position.y=Coords.tileHeightToWorld((this.building.art.height+1)/2); mesh.position.z=(Coords.getWorldTileSize()*this.building.art.foundation.height)/2; mesh.updateMatrix(); }
  update(_time: number, _delta?: number): void { if (!this.mesh||!this.ctx||!this.texture) return; const key=this.computeKey(); if(!key){this.lastKey=undefined;this.mesh.visible=false;return;} if(this.lastKey!==key){this.lastKey=key;this.redraw();this.texture.needsUpdate=true;} const viewer=this.viewer.value,player=this.building.secureProgressTrait?.getSecuringPlayer(); this.mesh.renderOrder=viewer&&player&&this.alliances.haveSharedIntel(viewer,player)?999999:999998;this.mesh.visible=true; }
  computeKey(): string | undefined { const trait=this.building.secureProgressTrait,player=trait?.getSecuringPlayer(); if(trait?.isActive()&&player){const hovered=this.selectionModel.isHovered();return [player.name,player.color.asHex(),this.getFillWidth(trait.getProgress()),hovered?1:0].join('_');} }
  redraw(): void { const ctx=this.ctx,trait=this.building.secureProgressTrait,player=trait?.getSecuringPlayer(); if(!ctx||!trait?.isActive()||!player)return; const color=player.color.asHexString(),width=this.getFillWidth(trait.getProgress()),hovered=this.selectionModel.isHovered();ctx.clearRect(0,0,90,26);ctx.fillStyle='rgba(0, 0, 0, 0.75)';if(hovered){ctx.fillRect(0,0,90,26);CanvasUtils.drawText(ctx,player.name,0,0,{color,fontFamily:"'Fira Sans Condensed', Arial, sans-serif",fontSize:10,fontWeight:'500',textAlign:'center',width:90,paddingTop:4});}else ctx.fillRect(4,15,82,9);ctx.fillStyle='rgba(15, 15, 15, 0.95)';ctx.fillRect(6,17,78,5);ctx.fillStyle=color;ctx.fillRect(5,16,80,1);ctx.fillRect(5,22,80,1);ctx.fillRect(5,17,1,5);ctx.fillRect(84,17,1,5);if(0<width)ctx.fillRect(7,18,width,3); }
  getFillWidth(progress: number): number { return clamp(Math.ceil(76*progress),1,76); }
  dispose(): void { this.texture?.dispose(); this.mesh?.material.dispose(); this.mesh?.geometry.dispose(); }
}
