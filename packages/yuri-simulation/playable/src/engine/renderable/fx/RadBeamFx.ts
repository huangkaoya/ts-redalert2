import { Coords } from '../../../game/Coords';
import { truncToDecimals } from '../../../util/math';
import type { RenderableChild } from '../../gfx/RenderableContainer';
import type { FxContainer } from './FxTypes';
import type { LineFxCamera, LineFxGeometry, LineFxMesh, LineFxThreeRuntime } from './LineFxTypes';
import { MeshLineVendor } from './FxVendorRuntimes';

const ThreeRuntime = THREE as never as LineFxThreeRuntime;
const MeshLine = MeshLineVendor;

let __export_RadBeamFx: typeof RadBeamFx;
class RadBeamFx implements RenderableChild {
  camera: LineFxCamera;
  sourcePos: ThreeVector3Like;
  targetPos: ThreeVector3Like;
  color: ThreeColorLike;
  durationSeconds: number;
  width: number;
  amplitude: number;
  container: FxContainer | undefined;
  lineMesh: LineFxMesh | undefined;
  firstUpdateMillis: number | undefined;
  timeLeft: number | undefined;

  constructor(camera: LineFxCamera, sourcePos: ThreeVector3Like, targetPos: ThreeVector3Like, color: ThreeColorLike, durationSeconds: number, width: number,
    private readonly trackTarget?: () => ThreeVector3Like | undefined,
  ) {
    ((this.camera = camera),
      (this.sourcePos = sourcePos),
      (this.targetPos = targetPos),
      (this.color = color),
      (this.durationSeconds = durationSeconds),
      (this.width = width),
      (this.amplitude = 0));
  }

  setContainer(container: FxContainer): void {
    this.container = container;
  }

  get3DObject(): LineFxMesh | undefined {
    return this.lineMesh;
  }

  create3DObject(): void {
    this.lineMesh || ((this.lineMesh = this.createObject()), (this.lineMesh.name = 'fx_radbeam'));
  }

  update(time: number): void {
    const trackedTarget = this.trackTarget?.();
    const targetMoved = !!trackedTarget && !this.targetPos.equals(trackedTarget);
    if (targetMoved) this.targetPos.copy(trackedTarget);
    if (trackedTarget) this.firstUpdateMillis = time;
    (this.firstUpdateMillis || (this.firstUpdateMillis = time),
      (this.timeLeft = Math.max(0, 1 - (time - this.firstUpdateMillis) / (1e3 * this.durationSeconds))));
    const amplitude = trackedTarget ? Coords.LEPTONS_PER_TILE / 12 : truncToDecimals((Coords.LEPTONS_PER_TILE / 6) * (1 - this.timeLeft), 1);
    ((targetMoved || amplitude !== this.amplitude) &&
      ((this.amplitude = amplitude),
      this.lineMesh!.geometry.dispose(),
      (this.lineMesh!.geometry = this.createLineGeometry(this.sourcePos, this.targetPos, amplitude))),
      this.isFinished() && (this.container!.remove(this), this.dispose()));
  }

  createObject(): LineFxMesh {
    const source = this.sourcePos.clone();
    const target = this.targetPos.clone();
    const geometry = this.createLineGeometry(source, target, this.amplitude);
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
    });
    return new ThreeRuntime.Mesh(geometry, material);
  }

  createLineGeometry(source: ThreeVector3Like, target: ThreeVector3Like, amplitude: number): LineFxGeometry {
    const points: number[] = [];
    const distance = target.clone().sub(source).length() / Coords.LEPTONS_PER_TILE;
    const sampleCount = 15 * distance;
    const point = new ThreeRuntime.Vector3();
    for (let index = 0; index <= sampleCount; index++) {
      const progress = index / sampleCount;
      (point.lerpVectors(source, target, progress),
        (point.y += amplitude * Math.sin(progress * distance * (Coords.LEPTONS_PER_TILE / Math.PI))),
        points.push(point.x, point.y, point.z));
    }
    const meshLine = new MeshLine.MeshLine();
    return (meshLine.setGeometry(points), meshLine.geometry);
  }

  isFinished(): boolean {
    return this.timeLeft === 0;
  }

  dispose(): void {
    this.lineMesh && (this.lineMesh.geometry.dispose(), this.lineMesh.material.dispose());
  }
}
__export_RadBeamFx = RadBeamFx;
export { __export_RadBeamFx as RadBeamFx };
