import { Coords } from '../../../game/Coords';
import type { RenderableChild, RenderableChildObject } from '../../gfx/RenderableContainer';
import type { FxContainer } from './FxTypes';
import type { LineFxCamera, LineFxDashMaterial, LineFxGeometry, LineFxMesh, LineFxThreeRuntime } from './LineFxTypes';
import { MeshLineDashVendor } from './FxVendorRuntimes';

interface DetectionLineHeadMaterial {
  color: { set(color: ThreeColorLike): void };
  dispose(): void;
}

interface DetectionLineHeadGeometry {}

interface DetectionLineHeadMesh extends RenderableChildObject {
  position: { copy(position: ThreeVector3Like): void };
  renderOrder: number | undefined;
  setRotationFromQuaternion(quaternion: unknown): void;
}

interface DetectionLineWrapper extends RenderableChildObject {
  name: string;
  add(object: RenderableChildObject): void;
}

interface DetectionLineMesh extends LineFxMesh<LineFxDashMaterial> {
  renderOrder: number | undefined;
}

interface DetectionLineThreeRuntime extends Omit<LineFxThreeRuntime<DetectionLineMesh>, 'Mesh'> {
  Object3D: new () => DetectionLineWrapper;
  Color: new (color: number) => ThreeColorLike;
  Mesh: {
    new (geometry: LineFxGeometry, material: LineFxDashMaterial): DetectionLineMesh;
    new (geometry: DetectionLineHeadGeometry, material: DetectionLineHeadMaterial): DetectionLineHeadMesh;
  };
  MeshBasicMaterial: new (parameters: { color: number; transparent: boolean; depthTest: boolean; depthWrite: boolean }) => DetectionLineHeadMaterial;
  PlaneGeometry: new (width: number, height: number) => DetectionLineHeadGeometry;
  Quaternion: new () => { setFromEuler(euler: unknown): unknown };
}

const ThreeRuntime = THREE as never as DetectionLineThreeRuntime;
const MeshLine = MeshLineDashVendor;
const white = new ThreeRuntime.Color(16777215);

let __export_DetectionLineFx: typeof DetectionLineFx;
class DetectionLineFx implements RenderableChild {
  static lineHeadGeometry: DetectionLineHeadGeometry;

  camera: LineFxCamera;
  sourcePos: ThreeVector3Like;
  targetPos: ThreeVector3Like;
  color: ThreeColorLike;
  renderOrder: number | undefined;
  needsUpdate: boolean;
  cameraHash: string;
  computedColor: ThreeColorLike;
  lineHeadMaterial: DetectionLineHeadMaterial;
  container: FxContainer | undefined;
  wrapper: DetectionLineWrapper | undefined;
  lineMesh!: DetectionLineMesh;
  srcLineHead!: DetectionLineHeadMesh;
  destLineHead!: DetectionLineHeadMesh;
  lastUpdateMillis: number | undefined;

  constructor(camera: LineFxCamera, sourcePos: ThreeVector3Like, targetPos: ThreeVector3Like, color: ThreeColorLike, renderOrder?: number) {
    ((this.camera = camera),
      (this.sourcePos = sourcePos),
      (this.targetPos = targetPos),
      (this.color = color),
      (this.renderOrder = renderOrder),
      (this.needsUpdate = false),
      (this.cameraHash = this.camera.top + '_' + this.camera.right),
      (this.computedColor = color),
      (this.lineHeadMaterial = new ThreeRuntime.MeshBasicMaterial({
        color: 16777215,
        transparent: true,
        depthTest: false,
        depthWrite: false,
      })));
  }

  setContainer(container: FxContainer): void {
    this.container = container;
  }

  get3DObject(): DetectionLineWrapper | undefined {
    return this.wrapper;
  }

  create3DObject(): void {
    this.wrapper ||
      ((this.wrapper = new ThreeRuntime.Object3D()),
      (this.wrapper.name = 'fx_detectionline'),
      (this.lineMesh = this.createLineMesh()),
      (this.srcLineHead = this.createLineHead()),
      (this.destLineHead = this.createLineHead()),
      this.wrapper.add(this.srcLineHead),
      this.wrapper.add(this.destLineHead),
      this.wrapper.add(this.lineMesh),
      (this.needsUpdate = true));
  }

  update(time: number): void {
    this.lastUpdateMillis || (this.lastUpdateMillis = time);
    let delta = (time - this.lastUpdateMillis!) / (1e3 / 120);
    this.lastUpdateMillis = time;
    const cameraHash = this.camera.top + '_' + this.camera.right;
    cameraHash !== this.cameraHash &&
      ((this.cameraHash = cameraHash), this.lineMesh.material.uniforms.resolution.value.copy(this.computeResolution(this.camera)));
    const material = this.lineMesh.material;
    (this.needsUpdate &&
      ((this.needsUpdate = false),
      this.lineMesh.geometry.dispose(),
      (this.lineMesh.geometry = this.createLineGeometry(this.sourcePos, this.targetPos)),
      (delta = this.sourcePos.distanceTo(this.targetPos)),
      (material.uniforms.dashArray.value = this.computeDashArray(delta)),
      this.srcLineHead.position.copy(this.sourcePos),
      this.destLineHead.position.copy(this.targetPos)),
      (material.uniforms.dashOffset.value -= (material.uniforms.dashArray.value / 50) * delta));
    delta = Math.sin(((time % 1e3) / 1e3) * Math.PI);
    const color = this.computedColor.copy(this.color).lerp(white, delta);
    ((this.lineMesh.material.uniforms.color.value = color.clone()), this.lineHeadMaterial.color.set(color));
  }

  createLineMesh(): DetectionLineMesh {
    const source = this.sourcePos.clone();
    const target = this.targetPos.clone();
    const mesh = new ThreeRuntime.Mesh(this.createLineGeometry(source, target), this.createLineMaterial(this.color.clone(), source.distanceTo(target)));
    return ((mesh.renderOrder = this.renderOrder), mesh);
  }

  createLineGeometry(source: ThreeVector3Like, target: ThreeVector3Like): LineFxGeometry {
    const geometry = new ThreeRuntime.Geometry();
    geometry.vertices.push(source, target);
    const meshLine = new MeshLine.MeshLine();
    return (meshLine.setGeometry(geometry), meshLine.geometry);
  }

  createLineMaterial(color: ThreeColorLike, distance: number): LineFxDashMaterial {
    return new MeshLine.MeshLineMaterial({
      color,
      lineWidth: 1,
      resolution: this.computeResolution(this.camera),
      transparent: true,
      sizeAttenuation: 0,
      dashArray: this.computeDashArray(distance),
      depthTest: false,
    });
  }

  createLineHead(): DetectionLineHeadMesh {
    const mesh = new ThreeRuntime.Mesh(DetectionLineFx.lineHeadGeometry, this.lineHeadMaterial);
    const quaternion = new ThreeRuntime.Quaternion().setFromEuler(this.camera.rotation);
    return (mesh.setRotationFromQuaternion(quaternion), (mesh.renderOrder = this.renderOrder), mesh);
  }

  computeDashArray(distance: number): number {
    return Math.min(1, 5 / distance) * Coords.ISO_WORLD_SCALE;
  }

  computeResolution(camera: LineFxCamera): ThreeVector2Like {
    const cameraTop = camera.top;
    const cameraAspect = camera.right / camera.top;
    const height = (2 * cameraTop) / Math.cos(camera.rotation.y);
    return new ThreeRuntime.Vector2(height * cameraAspect, height).multiplyScalar(
      (cameraTop * Math.cos(this.camera.rotation.x)) / Coords.ISO_WORLD_SCALE,
    );
  }

  remove(): void {
    this.container!.remove(this);
  }

  dispose(): void {
    this.wrapper && (this.lineMesh.geometry.dispose(), this.lineMesh.material.dispose(), this.lineHeadMaterial.dispose());
  }
}
DetectionLineFx.lineHeadGeometry = new ThreeRuntime.PlaneGeometry(3 * Coords.ISO_WORLD_SCALE, 3 * Coords.ISO_WORLD_SCALE);
__export_DetectionLineFx = DetectionLineFx;
export { __export_DetectionLineFx as DetectionLineFx };
