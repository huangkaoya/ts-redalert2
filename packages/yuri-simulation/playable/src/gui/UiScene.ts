import { UiObject, type UiObjectChild } from "./UiObject";
import { HtmlContainer } from "./HtmlContainer";
import { MeshBatchManager } from "../engine/gfx/batch/MeshBatchManager";

let __export_UiScene: typeof a;
class a extends UiObject {
  private meshBatchManager: InstanceType<typeof MeshBatchManager> | undefined;

  static factory(viewport: ScreenRect): a {
    const scene = new THREE.Scene();
    scene.matrixAutoUpdate = !1;
    const camera = a.createCamera(viewport);
    const container = new HtmlContainer();
    return new a(scene, camera, viewport, container);
  }

  static createCamera(viewport: ScreenRect): ThreeOrthographicCameraLike {
    const halfHeight = viewport.height / 2;
    const aspectRatio = viewport.width / viewport.height;
    const camera = new THREE.OrthographicCamera(
      -halfHeight * aspectRatio,
      halfHeight * aspectRatio,
      halfHeight,
      -halfHeight,
      -1e3,
      1e3,
    );
    return (
      (camera.rotation.x = Math.PI),
      (camera.position.x = -viewport.x + viewport.width / 2),
      (camera.position.y = -viewport.y + viewport.height / 2),
      (camera.position.z = -1e3),
      camera
    );
  }

  constructor(
    public readonly scene: ThreeSceneLike,
    public camera: ThreeOrthographicCameraLike,
    public viewport: ScreenRect,
    container: HtmlContainer,
  ) {
    super(scene, container);
  }

  setCamera(camera: ThreeOrthographicCameraLike): void {
    this.camera = camera;
  }

  getCamera(): ThreeOrthographicCameraLike {
    return this.camera;
  }

  setViewport(viewport: ScreenRect): void {
    this.viewport = viewport;
  }

  create3DObject(): void {
    super.create3DObject();
    if (!this.meshBatchManager) {
      this.meshBatchManager = new MeshBatchManager(
        this.getRenderableContainer(),
      );
      this.getRenderableContainer().add(this.meshBatchManager);
      this.scene.autoUpdate = !1;
    }
  }

  update(time: number): void {
    (super.update(time),
      this.meshBatchManager &&
        (this.scene.updateMatrixWorld(!1),
        this.meshBatchManager.updateMeshes()));
  }

  get menuViewport(): ScreenRect {
    const width = 800;
    const height = 600;
    return {
      x: Math.max(0, (this.viewport.width - width) / 2),
      y: Math.max(0, (this.viewport.height - height) / 2),
      width,
      height,
    };
  }

  destroy(): void {
    (super.destroy(), this.meshBatchManager?.dispose());
  }
}
__export_UiScene = a;
export { __export_UiScene as UiScene };
