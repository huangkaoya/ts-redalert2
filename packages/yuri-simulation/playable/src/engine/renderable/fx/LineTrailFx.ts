import { ObjectArt } from '../../../game/art/ObjectArt';
import { Coords } from '../../../game/Coords';
import { GameSpeed } from '../../../game/GameSpeed';
import type { RenderableChild, RenderableChildObject } from '../../gfx/RenderableContainer';
import type { FxSceneContainer } from './FxTypes';

interface TrailTarget {
  matrixWorld: ThreeMatrix4Like;
}

interface TrailPlaceholder extends RenderableChildObject {
  name: string;
  matrixWorld: ThreeMatrix4Like;
  updateMatrixWorld(force?: boolean): void;
}

interface TrailMaterial {
  uniforms: {
    headColor: { value: { set(red: number, green: number, blue: number, alpha: number): void } };
    tailColor: { value: { set(red: number, green: number, blue: number, alpha: number): void } };
  };
  dispose(): void;
}

interface TrailGeometry {
  vertices: ThreeVector3Like[];
  applyMatrix(matrix: ThreeMatrix4Like): void;
  dispose(): void;
}

interface TrailRendererLike {
  targetObject: TrailTarget;
  material: TrailMaterial;
  geometry: { dispose(): void };
  initialize(material: TrailMaterial, length: number, loop: boolean, offset: number, vertices: ThreeVector3Like[], target: TrailTarget): void;
  activate(): void;
  deactivate(): void;
  advance(): void;
}

interface TrailThreeRuntime {
  Object3D: new () => TrailPlaceholder;
  TrailRenderer: {
    new (container: RenderableChildObject | undefined): TrailRendererLike;
    createBaseMaterial(): TrailMaterial;
  };
  PlaneGeometry: new (width: number, height: number) => TrailGeometry;
  Quaternion: new () => { setFromEuler(euler: unknown): unknown };
  Matrix4: new () => ThreeMatrix4Like & { makeRotationFromQuaternion(quaternion: unknown): ThreeMatrix4Like };
}

const ThreeRuntime = THREE as never as TrailThreeRuntime;
const samplesAtNormalSpeed = 3 * 50;
const fadeSeconds = 0.8;
// The stock art minimum decrement is one. Keep the longest valid trail at
// the slowest game speed as the allocation limit for custom art.
const maxTrailSamples = Math.floor(samplesAtNormalSpeed * ObjectArt.DEFAULT_LINE_TRAIL_DEC / GameSpeed.computeGameSpeed(0));

let __export_LineTrailFx: typeof LineTrailFx;
class LineTrailFx implements RenderableChild {
  lazyTarget: () => TrailTarget | undefined;
  trailColor: ThreeColorLike;
  trailDecrement: number;
  gameSpeed: { value: number };
  camera: { rotation: unknown };
  container: FxSceneContainer | undefined;
  placeholderObj: TrailPlaceholder | undefined;
  timeLeft: number | undefined;
  prevUpdateMillis: number | undefined;
  trail: TrailRendererLike | undefined;
  lastTargetMatrix: ThreeMatrix4Like | undefined;

  constructor(lazyTarget: () => TrailTarget | undefined, trailColor: ThreeColorLike, trailDecrement: number, gameSpeed: { value: number }, camera: { rotation: unknown }) {
    ((this.lazyTarget = lazyTarget),
      (this.trailColor = trailColor),
      (this.trailDecrement = trailDecrement),
      (this.gameSpeed = gameSpeed),
      (this.camera = camera));
  }

  setContainer(container: FxSceneContainer): void {
    this.container = container;
  }

  get3DObject(): TrailPlaceholder | undefined {
    return this.placeholderObj;
  }

  create3DObject(): void {
    this.placeholderObj ||
      ((this.placeholderObj = new ThreeRuntime.Object3D()), (this.placeholderObj.name = 'fx_linetrail_placeholder'));
  }

  update(time: number): void {
    if (this.isFinished()) return;
    const speed = this.gameSpeed.value;
    // Streamed projectiles can become visible while the replay clock is stopped.
    if (!Number.isFinite(speed) || speed <= Number.EPSILON) {
      this.prevUpdateMillis = undefined;
      return;
    }

    const trail = this.trail ??= this.createTrail(speed);
    if (!trail) {
      this.removeAndDispose();
      return;
    }
    if (this.timeLeft !== undefined) {
      const elapsed = this.prevUpdateMillis === undefined ? 0 : Math.max(0, time - this.prevUpdateMillis);
      const remaining = this.timeLeft - elapsed * speed / 1000;
      if (remaining <= 0) {
        this.removeAndDispose();
        return;
      }
      this.timeLeft = remaining;
      this.prevUpdateMillis = time;
    }
    trail.advance();
    this.lastTargetMatrix = trail.targetObject.matrixWorld;
  }

  private createTrail(speed: number): TrailRendererLike | undefined {
    const length = Math.floor(samplesAtNormalSpeed / speed / (this.trailDecrement / ObjectArt.DEFAULT_LINE_TRAIL_DEC));
    if (!Number.isSafeInteger(length) || length < 1 || length > maxTrailSamples) return;
    const target = this.lazyTarget();
    if (target) {
      const color = this.trailColor;
      const trail = new ThreeRuntime.TrailRenderer(this.container!.get3DObject());
      const material = ThreeRuntime.TrailRenderer.createBaseMaterial();
      (material.uniforms.headColor.value.set(color.r, color.g, color.b, 1), material.uniforms.tailColor.value.set(color.r, color.g, color.b, 0));
      const size = 0.8 * Coords.ISO_WORLD_SCALE;
      const geometry = new ThreeRuntime.PlaneGeometry(size, size);
      const quaternion = new ThreeRuntime.Quaternion().setFromEuler(this.camera.rotation);
      return (
        geometry.applyMatrix(new ThreeRuntime.Matrix4().makeRotationFromQuaternion(quaternion)),
        trail.initialize(material, length, false, 0, geometry.vertices, target),
        trail.activate(),
        trail
      );
    }
  }

  isFinished(): boolean {
    return this.timeLeft === 0;
  }

  requestFinishAndDispose(): void {
    if (this.timeLeft !== undefined) return;
    if (!this.trail) {
      this.removeAndDispose();
      return;
    }
    this.timeLeft = fadeSeconds;
  }

  removeAndDispose(): void {
    if (this.isFinished()) return;
    this.timeLeft = 0;
    this.container?.remove(this);
    this.dispose();
  }

  stopTracking(): void {
    if (this.trail && this.lastTargetMatrix) {
      const target = new ThreeRuntime.Object3D();
      ((target.updateMatrixWorld = () => {}), (target.matrixWorld = this.lastTargetMatrix), (this.trail.targetObject = target));
    }
  }

  dispose(): void {
    (this.trail?.deactivate(), this.trail?.material.dispose(), this.trail?.geometry.dispose());
  }
}
__export_LineTrailFx = LineTrailFx;
export { __export_LineTrailFx as LineTrailFx };
