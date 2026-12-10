import { MeshLine as MeshLineCtor, MeshLineMaterial as MeshLineMaterialCtor } from '../../../runtime/three-meshline';
import { Coords } from '../../../game/Coords';
import type { WaypointLineCamera, WaypointLinePath } from './WaypointLineTypes';

interface WaypointGeometry { dispose(): void; getAttribute(name: string): { array: Float32Array; needsUpdate: boolean }; addAttribute(name: string, attribute: unknown): void; }
interface WaypointMaterial { dispose(): void; uniforms: { color: { value: unknown }; dashArray: { value: number }; dashOffset: { value: number }; resolution: { value: { copy(value: unknown): void } } }; }
interface WaypointMesh extends ThreeObject3DLike { geometry: WaypointGeometry; material: WaypointMaterial; renderOrder: number; }
interface WaypointMeshLine { attributes: unknown; geometry: WaypointGeometry; setGeometry(points: number[]): void; }
interface WaypointPointMaterial { color: { set(value: number): void }; dispose(): void; }
interface WaypointPoint extends ThreeObject3DLike { geometry: WaypointGeometry; renderOrder: number; }
interface WaypointThreeRuntime {
  BufferAttribute: new (array: Float32Array, itemSize: number) => unknown;
  BufferGeometry: new () => WaypointGeometry;
  Color: new (value: number) => unknown;
  Mesh: new (geometry: WaypointGeometry, material: WaypointMaterial) => WaypointMesh;
  Object3D: new () => ThreeObject3DLike & { name: string };
  Points: new (geometry: WaypointGeometry, material: WaypointPointMaterial) => WaypointPoint;
  PointsMaterial: new (parameters: { size: number; sizeAttenuation: boolean; color: number; depthTest: boolean; depthWrite: boolean; transparent: boolean }) => WaypointPointMaterial;
  Vector2: new (x: number, y: number) => { multiplyScalar(value: number): unknown };
}
const ThreeRuntime = THREE as never as WaypointThreeRuntime;
const MeshLine = MeshLineCtor as unknown as new () => WaypointMeshLine;
const MeshLineMaterial = MeshLineMaterialCtor as unknown as new (parameters: Record<string, unknown>) => WaypointMaterial;

export class WaypointLine {
  private readonly lineHeadMaterial = new ThreeRuntime.PointsMaterial({ size: 6, sizeAttenuation: false, color: this.linePath.color, depthTest: false, depthWrite: false, transparent: true });
  private readonly lineHeadBgMaterial = new ThreeRuntime.PointsMaterial({ size: 8, sizeAttenuation: false, color: this.linePath.bgColor, depthTest: false, depthWrite: false, transparent: true });
  private lastColor = this.linePath.color;
  private lastBgColor = this.linePath.bgColor;
  private lastLineVertexCount: number | undefined;
  private lastUpdateMillis: number | undefined;
  private cameraHash: string | undefined;
  private wrapper: (ThreeObject3DLike & { name: string }) | undefined;
  private meshLine: WaypointMeshLine | undefined;
  private fgLineMesh: WaypointMesh | undefined;
  private bgLineMesh: WaypointMesh | undefined;
  private lineHeadMeshes: WaypointPoint[] | undefined;
  constructor(private linePath: WaypointLinePath, private camera: WaypointLineCamera) {}
  get3DObject(): (ThreeObject3DLike & { name: string }) | undefined { return this.wrapper; }
  create3DObject(): void { if (this.wrapper) return; const wrapper=this.wrapper=new ThreeRuntime.Object3D(); wrapper.name='waypoint_line'; const line=this.meshLine=new MeshLine(); const vertices=this.enabledVertices(); this.lastLineVertexCount=vertices.length; line.setGeometry(this.toNumbers(vertices)); const foreground=this.fgLineMesh=new ThreeRuntime.Mesh(line.geometry,this.createFgLineMaterial(new ThreeRuntime.Color(this.linePath.color),this.computeLineLength(vertices))); foreground.renderOrder=1000002; wrapper.add(foreground); const background=this.bgLineMesh=new ThreeRuntime.Mesh(line.geometry,this.createBgLineMaterial(new ThreeRuntime.Color(this.linePath.bgColor))); background.renderOrder=1000001; wrapper.add(background); this.lineHeadMeshes=this.createLineHeads(this.lineHeadVertices()); this.lineHeadMeshes.forEach((mesh)=>wrapper.add(mesh)); }
  update(time: number): void { this.lastUpdateMillis ||=time; const delta=(time-this.lastUpdateMillis)/(1e3/120); this.lastUpdateMillis=time; const cameraHash=this.camera.top+'_'+this.camera.right; if(cameraHash!==this.cameraHash){this.cameraHash=cameraHash;[this.fgLineMesh!,this.bgLineMesh!].forEach(mesh=>mesh.material.uniforms.resolution.value.copy(this.computeResolution(this.camera)));} if(this.linePath.verticesNeedUpdate){this.linePath.verticesNeedUpdate=false;const vertices=this.enabledVertices();if(this.lastLineVertexCount!==vertices.length){this.lastLineVertexCount=vertices.length;this.meshLine!.attributes=undefined;}this.meshLine!.setGeometry(this.toNumbers(vertices));this.fgLineMesh!.material.uniforms.dashArray.value=this.computeDashArray(this.computeLineLength(vertices));this.updateLineHeads(this.lineHeadVertices());} if(this.linePath.color!==this.lastColor){this.lastColor=this.linePath.color;this.fgLineMesh!.material.uniforms.color.value=new ThreeRuntime.Color(this.linePath.color);this.lineHeadMaterial.color.set(this.linePath.color);} if(this.linePath.bgColor!==this.lastBgColor){this.lastBgColor=this.linePath.bgColor;this.bgLineMesh!.material.uniforms.color.value=new ThreeRuntime.Color(this.linePath.bgColor);this.lineHeadBgMaterial.color.set(this.linePath.bgColor);}this.fgLineMesh!.material.uniforms.dashOffset.value-=(this.fgLineMesh!.material.uniforms.dashArray.value/50)*delta; }
  computeLineLength(vertices: ThreeVector3Like[]): number { let length=0;for(let i=1;i<vertices.length;i++)length+=vertices[i]!.distanceTo(vertices[i-1]!);return length; }
  private createFgLineMaterial(color: unknown,length: number): WaypointMaterial { return new MeshLineMaterial({color,lineWidth:2,resolution:this.computeResolution(this.camera),transparent:true,sizeAttenuation:0,dashArray:this.computeDashArray(length),depthTest:false}); }
  private createBgLineMaterial(color: unknown): WaypointMaterial { return new MeshLineMaterial({color,lineWidth:4,resolution:this.computeResolution(this.camera),transparent:true,sizeAttenuation:0,depthTest:false}); }
  private computeDashArray(length: number): number { return Math.min(1,5/length)*Coords.ISO_WORLD_SCALE; }
  private computeResolution(camera: WaypointLineCamera): unknown { const top=camera.top,aspect=camera.right/camera.top,height=(2*top)/Math.cos(camera.rotation.y);return new ThreeRuntime.Vector2(height*aspect,height).multiplyScalar((top*Math.cos(camera.rotation.x))/Coords.ISO_WORLD_SCALE); }
  private createLineHeads(vertices: ThreeVector3Like[]): WaypointPoint[] { const geometry=new ThreeRuntime.BufferGeometry();geometry.addAttribute('position',new ThreeRuntime.BufferAttribute(new Float32Array(this.toNumbers(vertices)),3));const foreground=new ThreeRuntime.Points(geometry,this.lineHeadMaterial);foreground.renderOrder=1000004;const background=new ThreeRuntime.Points(geometry,this.lineHeadBgMaterial);background.renderOrder=1000003;return [foreground,background]; }
  private updateLineHeads(vertices: ThreeVector3Like[]): void { const values=this.toNumbers(vertices),geometry=this.lineHeadMeshes![0]!.geometry,attribute=geometry.getAttribute('position');if(attribute.array.length!==values.length)geometry.addAttribute('position',new ThreeRuntime.BufferAttribute(new Float32Array(values),3));else{attribute.array.set(values);attribute.needsUpdate=true;} }
  private enabledVertices(): ThreeVector3Like[] { return this.linePath.vertices.filter(vertex=>vertex.enabled).map(vertex=>vertex.position); }
  private lineHeadVertices(): ThreeVector3Like[] { return this.linePath.vertices.filter(vertex=>vertex.enabled&&vertex.lineHead).map(vertex=>vertex.position); }
  private toNumbers(vertices: ThreeVector3Like[]): number[] { return vertices.map(vertex=>[vertex.x,vertex.y,vertex.z]).flat(); }
  dispose(): void { [this.fgLineMesh,this.bgLineMesh].forEach(mesh=>{if(mesh){mesh.geometry.dispose();mesh.material.dispose();}});this.lineHeadMeshes?.forEach(mesh=>mesh.geometry.dispose());this.lineHeadMaterial.dispose();this.lineHeadBgMaterial.dispose(); }
}
