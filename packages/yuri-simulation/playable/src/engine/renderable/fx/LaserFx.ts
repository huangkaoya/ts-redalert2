import { Coords } from '../../../game/Coords';
import type { RenderableChild } from '../../gfx/RenderableContainer';
import type { FxContainer } from './FxTypes';
import type { LineFxCamera, LineFxMesh, LineFxThreeRuntime } from './LineFxTypes';
import { MeshLineVendor } from './FxVendorRuntimes';

const ThreeRuntime = THREE as never as LineFxThreeRuntime;
const MeshLine = MeshLineVendor;

let __export_LaserFx: typeof LaserFx;
class LaserFx implements RenderableChild {
  camera: LineFxCamera;
  sourcePos: ThreeVector3Like;
  targetPos: ThreeVector3Like;
  color: ThreeColorLike;
  durationSeconds: number;
  width: number;
  container: FxContainer | undefined;
  lineMesh: LineFxMesh | undefined;
  firstUpdateMillis: number | undefined;
  timeLeft: number | undefined;

  constructor(camera: LineFxCamera, sourcePos: ThreeVector3Like, targetPos: ThreeVector3Like, color: ThreeColorLike, durationSeconds: number, width: number) {
    ((this.camera = camera),
      (this.sourcePos = sourcePos),
      (this.targetPos = targetPos),
      (this.color = color),
      (this.durationSeconds = durationSeconds),
      (this.width = width));
  }

  setContainer(container: FxContainer): void {
    this.container = container;
  }

  get3DObject(): LineFxMesh | undefined {
    return this.lineMesh;
  }

  create3DObject(): void {
    this.lineMesh || ((this.lineMesh = this.createObject()), (this.lineMesh.name = 'fx_laser'));
  }

  update(time: number): void {
    (this.firstUpdateMillis || (this.firstUpdateMillis = time),
      (this.timeLeft = Math.max(0, 1 - (time - this.firstUpdateMillis) / (1e3 * this.durationSeconds))),
      (this.lineMesh!.material.uniforms.opacity.value = +this.timeLeft),
      this.isFinished() && (this.container!.remove(this), this.dispose()));
  }

  createObject(): LineFxMesh {
    const source = this.sourcePos.clone();
    const target = this.targetPos.clone();
    const legacyGeometry = new ThreeRuntime.Geometry();
    legacyGeometry.vertices.push(source, target);
    const meshLine = new MeshLine.MeshLine();
    meshLine.setGeometry(legacyGeometry);
    const cameraTop = this.camera.top;
    const cameraAspect = this.camera.right / this.camera.top;
    const height = (2 * cameraTop) / Math.cos(this.camera.rotation.y);
    const width = height * cameraAspect;
    const material = new MeshLine.MeshLineMaterial({
      color: this.color.clone(),
      lineWidth: this.width,
      resolution: new ThreeRuntime.Vector2(width, height).multiplyScalar(
        (cameraTop * Math.cos(this.camera.rotation.x)) / Coords.ISO_WORLD_SCALE,
      ),
      transparent: true,
      sizeAttenuation: 0,
      blending: ThreeRuntime.AdditiveBlending,
    });
    return new ThreeRuntime.Mesh(meshLine.geometry, material);
  }

  isFinished(): boolean {
    return this.timeLeft === 0;
  }

  dispose(): void {
    this.lineMesh && (this.lineMesh.geometry.dispose(), this.lineMesh.material.dispose());
  }
}
__export_LaserFx = LaserFx;
export { __export_LaserFx as LaserFx };
