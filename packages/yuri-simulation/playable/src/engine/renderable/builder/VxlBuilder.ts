import { Coords } from '../../../game/Coords';
import type { VxlCamera, VxlMesh } from './VxlBuilderTypes';

interface VxlBoundingBox {
  min: ThreeVector3Like;
  max: ThreeVector3Like;
}

interface VxlObject3D {
  scale: { set(x: number, y: number, z: number): void };
  rotation: { x: number; z: number };
  matrixAutoUpdate: boolean;
  updateMatrix(): void;
  add(object: VxlObject3D | VxlMesh): void;
}

interface VxlThreeGlobal {
  Object3D: new () => VxlObject3D;
  Box3: new (min: ThreeVector3Like, max: ThreeVector3Like) => VxlBoundingBox;
}

const ThreeRuntime = THREE as never as VxlThreeGlobal;

let __export_VxlBuilder: typeof i;
class i {
  camera: VxlCamera;
  object: VxlObject3D | undefined;
  sections: Map<unknown, VxlMesh> | undefined;
  localBoundingBox: VxlBoundingBox | undefined;
  declare createVxlMeshes: () => Map<unknown, VxlMesh>;

  constructor(e: VxlCamera) {
    this.camera = e;
  }
  build(): VxlObject3D {
    if (this.object) return this.object;
    let e = (this.object = new ThreeRuntime.Object3D()),
      i = Math.cos(this.camera.rotation.y) * Coords.ISO_WORLD_SCALE;
    e.scale.set(i, i, i);
    let r = new ThreeRuntime.Object3D();
    ((r.rotation.x = -Math.PI / 2),
      (r.rotation.z = +Math.PI / 2),
      (r.matrixAutoUpdate = !1),
      r.updateMatrix(),
      e.add(r));
    let t = (this.sections = this.createVxlMeshes());
    return (
      t.forEach((e) => {
        var t;
        ((e.matrixAutoUpdate = !1),
          r.add(e),
          this.localBoundingBox ||
            (e.geometry.boundingBox || e.geometry.computeBoundingBox(),
            (this.localBoundingBox = new ThreeRuntime.Box3(
              e.geometry.boundingBox!.min.clone().multiplyScalar(i),
              e.geometry.boundingBox!.max.clone().multiplyScalar(i),
            )),
            (t = this.localBoundingBox.min.x),
            (this.localBoundingBox.min.x = this.localBoundingBox.min.y),
            (this.localBoundingBox.min.y = t),
            (t = this.localBoundingBox.max.x),
            (this.localBoundingBox.max.x = this.localBoundingBox.max.y),
            (this.localBoundingBox.max.y = t)));
      }),
      (e.matrixAutoUpdate = !1),
      e.updateMatrix(),
      e
    );
  }
  getSection(e: unknown): VxlMesh | undefined {
    if (!this.sections) throw new Error('Vxl object must be built first');
    return this.sections.get(e);
  }
  getLocalBoundingBox(): VxlBoundingBox | undefined {
    return this.localBoundingBox;
  }
}
__export_VxlBuilder = i;
export { __export_VxlBuilder as VxlBuilder };
