import { RenderableContainer, type RenderableChild, type RenderableChildObject, type RenderableContainerObject } from './RenderableContainer';
import { FrustumCuller, type OctreeNode } from './FrustumCuller';
import { Coords } from '../../game/Coords';

interface ViewportCamera {
  near: number;
  far: number;
  top: number;
  bottom: number;
  left: number;
  right: number;
  position: ThreeVector3Like;
  matrixWorld: ThreeMatrix4Like;
  matrixWorldInverse: ThreeMatrix4Like;
  projectionMatrix: ThreeMatrix4Like;
  updateMatrixWorld(force: boolean): void;
  updateProjectionMatrix(): void;
  copy(camera: ViewportCamera): ViewportCamera;
  clone(): ViewportCamera;
}

interface OctreeContainerTree extends RenderableContainerObject, OctreeNode<ThreeBox3Like> {
  name: string;
  updateObject(object: RenderableChildObject): void;
}

interface OctreeThreeRuntime {
  Box3: new (minimum: ThreeVector3Like, maximum: ThreeVector3Like) => ThreeBox3Like;
  Vector3: new (x?: number, y?: number, z?: number) => ThreeVector3Like;
  Matrix4: new () => ThreeMatrix4Like & { multiplyMatrices(first: ThreeMatrix4Like, second: ThreeMatrix4Like): ThreeMatrix4Like };
  Frustum: new () => { setFromMatrix(matrix: ThreeMatrix4Like): void; intersectsBox(box: ThreeBox3Like): boolean };
}

const ThreeRuntime = THREE as never as OctreeThreeRuntime;
const projectionBufferTiles = 3;
let projectionCamera: ViewportCamera | undefined;

let __export_OctreeContainer: typeof o;
class o extends RenderableContainer {
  autoCull: boolean;
  lastCameraPosition: ThreeVector3Like;
  tree: OctreeContainerTree;
  frustumCuller: InstanceType<typeof FrustumCuller>;
  camera: ViewportCamera;
  private readonly outsideTree = new WeakSet<RenderableChildObject>();

  static factory(camera: ViewportCamera): o {
    const { near, far } = camera;
    const bounds = new ThreeRuntime.Box3(
      // The camera near plane is not the world's vertical floor. The native
      // Boomer cruise missile starts below the water level.
      new ThreeRuntime.Vector3(2 * near, Math.min(2 * near, -Coords.LEPTONS_PER_TILE), 2 * near),
      new ThreeRuntime.Vector3(2 * far, 2 * far, 2 * far),
    );
    const tree = new Octree(bounds, {
      maxDepth: Math.ceil(Math.log2((2 * (far - near)) / 128)),
      splitThreshold: 10,
      joinThreshold: 5,
      skipInvisMatrixUpdate: !0,
    }) as unknown as OctreeContainerTree;
    tree.name = 'octree';
    return new o(tree, new FrustumCuller(), camera);
  }

  constructor(tree: OctreeContainerTree, frustumCuller: InstanceType<typeof FrustumCuller>, camera: ViewportCamera) {
    super(tree);
    this.autoCull = true;
    this.lastCameraPosition = new ThreeRuntime.Vector3();
    this.tree = tree;
    this.frustumCuller = frustumCuller;
    this.camera = camera;
  }

  update(time: number, delta: number): void {
    (super.update(time, delta), this.autoCull && this.cullChildren());
  }

  cullChildren(): void {
    if (!this.camera.position.equals(this.lastCameraPosition)) {
      this.lastCameraPosition.copy(this.camera.position);
      let projectionMatrix = this.computeProjectionMatrix();
      (this.camera.updateMatrixWorld(!1), this.camera.matrixWorldInverse.getInverse(this.camera.matrixWorld));
      projectionMatrix = new ThreeRuntime.Matrix4().multiplyMatrices(projectionMatrix, this.camera.matrixWorldInverse);
      const frustum = new ThreeRuntime.Frustum();
      (frustum.setFromMatrix(projectionMatrix), this.frustumCuller.cull(this.tree, frustum));
    }
  }

  computeProjectionMatrix(): ThreeMatrix4Like {
    return (
      projectionCamera ? projectionCamera.copy(this.camera) : (projectionCamera = this.camera.clone()),
      (projectionCamera.top += projectionBufferTiles * Coords.LEPTONS_PER_TILE * Coords.COS_ISO_CAMERA_BETA),
      (projectionCamera.bottom -= projectionBufferTiles * Coords.LEPTONS_PER_TILE * Coords.COS_ISO_CAMERA_BETA),
      (projectionCamera.left -= projectionBufferTiles * (2 * Coords.LEPTONS_PER_TILE) * Coords.COS_ISO_CAMERA_BETA),
      (projectionCamera.right += projectionBufferTiles * (2 * Coords.LEPTONS_PER_TILE) * Coords.COS_ISO_CAMERA_BETA),
      projectionCamera.updateProjectionMatrix(),
      projectionCamera.projectionMatrix
    );
  }

  updateChild(child: RenderableChild): void {
    const object = child.get3DObject();
    if (!object || !this.children.has(child)) return;
    if (object.parent) {
      this.tree.updateObject(object);
      if (!object.parent) this.outsideTree.add(object);
    } else if (this.outsideTree.has(object)) this.attachChildObject(object);
  }

  override remove(...children: RenderableChild[]): void {
    for (const child of children) {
      const object = child.get3DObject();
      if (object) this.outsideTree.delete(object);
    }
    super.remove(...children);
  }

  protected override attachChildObject(object: RenderableChildObject): void {
    this.tree.add(object);
    if (object.parent) this.outsideTree.delete(object);
    else this.outsideTree.add(object);
  }
}
__export_OctreeContainer = o;
export { __export_OctreeContainer as OctreeContainer };
