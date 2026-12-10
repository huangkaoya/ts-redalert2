import { Coords } from '../../../game/Coords';
import type { RenderableChild, RenderableChildObject } from '../../gfx/RenderableContainer';
import type { FxContainer } from './FxTypes';
import type { LineFxCamera, LineFxDashMaterial, LineFxGeometry, LineFxMesh, LineFxThreeRuntime } from './LineFxTypes';
import { MeshLineDashVendor } from './FxVendorRuntimes';

interface RallyPointWrapper extends RenderableChildObject {
  visible: boolean;
  matrixAutoUpdate: boolean;
  add(object: RenderableChildObject): void;
}

interface RallyPointLineMesh extends LineFxMesh<LineFxDashMaterial> {
  matrixAutoUpdate: boolean;
  renderOrder: number;
}

interface RallyPointThreeRuntime extends LineFxThreeRuntime<RallyPointLineMesh> {
  Object3D: new () => RallyPointWrapper;
  Color: new (color: number) => ThreeColorLike;
}

const ThreeRuntime = THREE as never as RallyPointThreeRuntime;
const MeshLine = MeshLineDashVendor;

let __export_RallyPointFx: typeof RallyPointFx;
class RallyPointFx implements RenderableChild {
  camera: LineFxCamera;
  sourcePos: ThreeVector3Like;
  targetPos: ThreeVector3Like;
  color: ThreeColorLike;
  renderOrder: number | undefined;
  needsUpdate: boolean;
  visible: boolean;
  cameraHash: string;
  container: FxContainer | undefined;
  wrapper: RallyPointWrapper | undefined;
  lineMesh!: RallyPointLineMesh;
  shadowLineMesh!: RallyPointLineMesh;
  lastUpdateMillis: number | undefined;

  constructor(camera: LineFxCamera, sourcePos: ThreeVector3Like, targetPos: ThreeVector3Like, color: ThreeColorLike, renderOrder?: number) {
    ((this.camera = camera),
      (this.sourcePos = sourcePos),
      (this.targetPos = targetPos),
      (this.color = color),
      (this.renderOrder = renderOrder),
      (this.needsUpdate = false),
      (this.visible = true),
      (this.cameraHash = this.camera.top + '_' + this.camera.right));
  }

  setContainer(container: FxContainer): void {
    this.container = container;
  }

  get3DObject(): RallyPointWrapper | undefined {
    return this.wrapper;
  }

  create3DObject(): void {
    this.wrapper ||
      ((this.wrapper = new ThreeRuntime.Object3D()),
      (this.wrapper.matrixAutoUpdate = false),
      (this.lineMesh = this.createLineMesh()),
      (this.lineMesh.name = 'fx_rallypoint'),
      (this.lineMesh.matrixAutoUpdate = false),
      (this.shadowLineMesh = this.createLineShadowMesh()),
      (this.shadowLineMesh.name = 'fx_rallypoint_shadow'),
      (this.shadowLineMesh.matrixAutoUpdate = false),
      this.wrapper.add(this.lineMesh),
      this.wrapper.add(this.shadowLineMesh));
  }

  update(time: number): void {
    this.lastUpdateMillis || (this.lastUpdateMillis = time);
    const delta = (time - this.lastUpdateMillis!) / (1e3 / 120);
    ((this.lastUpdateMillis = time), (this.wrapper!.visible = this.visible));
    const cameraHash = this.camera.top + '_' + this.camera.right;
    if (
      (cameraHash !== this.cameraHash &&
        ((this.cameraHash = cameraHash),
        [this.lineMesh, this.shadowLineMesh].forEach((mesh) => {
          mesh.material.uniforms.resolution.value.copy(this.computeResolution(this.camera));
        })),
      this.needsUpdate)
    ) {
      ((this.needsUpdate = false),
        (this.lineMesh.geometry = this.createLineGeometry(this.sourcePos, this.targetPos)),
        (this.shadowLineMesh.geometry = this.createShadowLineGeometry(this.sourcePos, this.targetPos)),
        (this.lineMesh.material.uniforms.color.value = this.color.clone()));
      const distance = this.sourcePos.distanceTo(this.targetPos);
      ([this.lineMesh, this.shadowLineMesh].forEach((mesh) => {
        const material = mesh.material;
        ((material.uniforms.dashArray.value = this.computeDashArray(distance)), (material.depthTest = this.renderOrder === undefined));
      }),
        (this.lineMesh.renderOrder = this.renderOrder ?? 0),
        (this.shadowLineMesh.renderOrder = this.renderOrder !== undefined ? this.renderOrder - 1 : 0));
    }
    [this.lineMesh, this.shadowLineMesh].forEach((mesh) => {
      const material = mesh.material;
      material.uniforms.dashOffset.value -= (material.uniforms.dashArray.value / 50) * delta;
    });
  }

  createLineMesh(): RallyPointLineMesh {
    const source = this.sourcePos.clone();
    const target = this.targetPos.clone();
    const mesh = new ThreeRuntime.Mesh(this.createLineGeometry(source, target), this.createLineMaterial(this.color.clone(), source.distanceTo(target)));
    return (this.renderOrder && (mesh.renderOrder = this.renderOrder), mesh);
  }

  createLineShadowMesh(): RallyPointLineMesh {
    const mesh = new ThreeRuntime.Mesh(
      this.createShadowLineGeometry(this.sourcePos, this.targetPos),
      this.createLineMaterial(new ThreeRuntime.Color(0), this.sourcePos.distanceTo(this.targetPos)),
    );
    return (this.renderOrder && (mesh.renderOrder = this.renderOrder - 1), mesh);
  }

  createShadowLineGeometry(source: ThreeVector3Like, target: ThreeVector3Like): LineFxGeometry {
    const shadowOffset = new ThreeRuntime.Vector3(+Coords.ISO_WORLD_SCALE, 0, +Coords.ISO_WORLD_SCALE);
    return this.createLineGeometry(source.clone().add(shadowOffset), target.clone().add(shadowOffset));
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
      lineWidth: 2,
      resolution: this.computeResolution(this.camera),
      transparent: true,
      sizeAttenuation: 0,
      dashArray: this.computeDashArray(distance),
      depthTest: this.renderOrder === undefined,
    });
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
    this.wrapper &&
      [this.lineMesh, this.shadowLineMesh].forEach((mesh) => {
        mesh && (mesh.geometry.dispose(), mesh.material.dispose());
      });
  }
}
__export_RallyPointFx = RallyPointFx;
export { __export_RallyPointFx as RallyPointFx };
