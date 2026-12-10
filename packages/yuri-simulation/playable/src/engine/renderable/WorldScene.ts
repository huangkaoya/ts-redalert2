import { pointEquals, type PointLike } from "../../util/geometry";
import {
  RenderableContainer,
  type RenderableChildObject,
} from "../gfx/RenderableContainer";
import { CameraPan, type CameraPanPoint } from "./CameraPan";
import { CameraZoom } from "./CameraZoom";
import { LightingType } from "../type/LightingType";
import { Coords } from "../../game/Coords";
import { EventDispatcher, type EventLike } from "../../util/event";
import { ShadowQuality } from "./entity/unit/ShadowQuality";
import { MeshBatchManager } from "../gfx/batch/MeshBatchManager";
import type { BoxedVar } from "../../util/BoxedVar";
import type { ValueRef } from "../../util/ValueRef";
import { WorldShpFrameResidency } from "./builder/WorldShpFrameResidency";
import type { RenderScene } from '../gfx/RendererTypes';

type WorldSceneCameraPan = InstanceType<typeof CameraPan>;
type WorldSceneCameraZoom = InstanceType<typeof CameraZoom>;
type WorldSceneMeshBatchManager = InstanceType<typeof MeshBatchManager>;

interface WorldSceneCameraParams {
  alpha: number;
  beta: number;
  d: number;
  aspect: number;
  far: number;
}

interface WorldSceneColor {
  setRGB(red: number, green: number, blue: number): void;
}

interface WorldSceneCamera extends RenderableChildObject {
  left: number;
  right: number;
  top: number;
  bottom: number;
  far: number;
  zoom: number;
  rotation: {
    order: string;
    x: number;
    y: number;
  };
  position: ThreeVector3Like;
  matrix: Pick<ThreeMatrix4Like, "elements">;
  matrixWorld: ThreeMatrix4Like;
  projectionMatrix: ThreeMatrix4Like;
  translateZ(distance: number): void;
  updateMatrix(): void;
  updateProjectionMatrix(): void;
  updateMatrixWorld(force: boolean): void;
}

interface WorldSceneAmbientLight extends RenderableChildObject {
  color: WorldSceneColor;
  intensity: number;
}

interface WorldSceneDirectionalLight extends WorldSceneAmbientLight {
  castShadow: boolean;
  position: ThreeVector3Like;
  target: {
    position: ThreeVector3Like;
    updateMatrixWorld(force?: boolean): void;
  };
  shadow: {
    camera: {
      right: number;
      left: number;
      top: number;
      bottom: number;
      near: number;
      far: number;
    };
    mapSize: {
      width: number;
      height: number;
    };
    map?: {
      dispose(): void;
    };
  };
}

interface WorldSceneScene extends ThreeObject3DLike {
  position: ThreeVector3Like;
  autoUpdate: boolean;
  background: unknown;
  traverseVisible(visitor: (object: unknown) => void): void;
  updateMatrix(): void;
  updateMatrixWorld(force: boolean): void;
}

interface WorldSceneThreeRuntime {
  Scene: new () => WorldSceneScene;
  OrthographicCamera: new (
    left: number,
    right: number,
    top: number,
    bottom: number,
    near: number,
    far: number,
  ) => WorldSceneCamera;
  AmbientLight: new (
    color: number,
    intensity: number,
  ) => WorldSceneAmbientLight;
  DirectionalLight: new (
    color: number,
    intensity: number,
  ) => WorldSceneDirectionalLight;
  AxesHelper: new (size: number) => RenderableChildObject;
  Vector3: new () => ThreeVector3Like;
}

interface WorldSceneLighting {
  computeTint(type: LightingType): Pick<ThreeVector3Like, "x" | "y" | "z">;
  getAmbientIntensity(): number;
}

const ThreeRuntime = THREE as never as WorldSceneThreeRuntime;
const AMBIENT_INTENSITY = 0.8;
const SHADOW_FAR_BASE = 16000;
const shadowSizes = new Map<ShadowQuality, number>([
  [ShadowQuality.High, 8],
  [ShadowQuality.Medium, 4],
  [ShadowQuality.Low, 2],
]);

let __export_WorldScene: typeof p;
class p extends RenderableContainer {
  scene: WorldSceneScene;
  camera: WorldSceneCamera;
  viewport: ScreenRect;
  afterRender?: RenderScene['afterRender'];
  cameraPan: WorldSceneCameraPan;
  cameraZoom: WorldSceneCameraZoom;
  shadowQuality: BoxedVar<ShadowQuality>;
  initialized: boolean;
  ambientLight: WorldSceneAmbientLight;
  directionalLight: WorldSceneDirectionalLight;
  private readonly _onBeforeCameraUpdate: EventDispatcher<number, p>;
  private readonly _onCameraUpdate: EventDispatcher<number, p>;
  lastCameraPan: CameraPanPoint | undefined;
  lastCameraZoom: number | undefined;
  lightFocusPoint: PointLike | undefined;
  shadowQualityListener: (() => void) | undefined;
  meshBatchManager: WorldSceneMeshBatchManager | undefined;
  private readonly memoryCompression: boolean;
  readonly shpFrameResidency: WorldShpFrameResidency | undefined;
  private shpFrameReady = false;
  private shpFrameFailed = false;
  private shpFrameError: unknown;

  get onBeforeCameraUpdate(): EventLike<number, p> {
    return this._onBeforeCameraUpdate.asEvent();
  }

  get onCameraUpdate(): EventLike<number, p> {
    return this._onCameraUpdate.asEvent();
  }

  static factory(
    viewport: ScreenRect,
    freeCamera: ValueRef<boolean>,
    shadowQuality: BoxedVar<ShadowQuality>,
    memoryCompression = false,
  ): p {
    const scene = new ThreeRuntime.Scene();
    scene.matrixAutoUpdate = false;
    const camera = p.createCamera(viewport);
    const cameraPan = new CameraPan(freeCamera);
    const cameraZoom = new CameraZoom(freeCamera);
    return new p(scene, camera, viewport, cameraPan, cameraZoom, shadowQuality, memoryCompression);
  }

  static getCameraParams(viewport: ScreenRect): WorldSceneCameraParams {
    const alpha = Coords.ISO_CAMERA_ALPHA;
    const beta = Coords.ISO_CAMERA_BETA;
    const scale = Coords.ISO_WORLD_SCALE;
    return {
      alpha,
      beta,
      d: (viewport.height / 2) * Coords.COS_ISO_CAMERA_BETA * scale,
      aspect: viewport.width / viewport.height,
      far: SHADOW_FAR_BASE * scale,
    };
  }

  static createCamera(viewport: ScreenRect): WorldSceneCamera {
    const { alpha, beta, d, aspect, far } = this.getCameraParams(viewport);
    const camera = new ThreeRuntime.OrthographicCamera(
      -d * aspect,
      d * aspect,
      d,
      -d,
      0,
      far,
    );
    ((camera.rotation.order = "YXZ"),
      (camera.rotation.y = +beta),
      (camera.rotation.x = -alpha));
    return camera;
  }

  constructor(
    scene: WorldSceneScene,
    camera: WorldSceneCamera,
    viewport: ScreenRect,
    cameraPan: WorldSceneCameraPan,
    cameraZoom: WorldSceneCameraZoom,
    shadowQuality: BoxedVar<ShadowQuality>,
    memoryCompression = false,
  ) {
    super(scene);
    ((this.memoryCompression = memoryCompression),
      (this.shpFrameResidency = memoryCompression ? new WorldShpFrameResidency() : undefined),
      (this.scene = scene),
      (this.camera = camera),
      (this.viewport = viewport),
      (this.cameraPan = cameraPan),
      (this.cameraZoom = cameraZoom),
      (this.shadowQuality = shadowQuality),
      (this.initialized = false),
      (this.ambientLight = new ThreeRuntime.AmbientLight(
        16777215,
        AMBIENT_INTENSITY,
      )),
      (this.directionalLight = new ThreeRuntime.DirectionalLight(16777215, 1)),
      (this._onBeforeCameraUpdate = new EventDispatcher()),
      (this._onCameraUpdate = new EventDispatcher()));
  }

  override get3DObject(): WorldSceneScene {
    return this.scene;
  }

  updateViewport(viewport: ScreenRect): void {
    this.viewport = viewport;
    const { d, aspect } = p.getCameraParams(viewport);
    const camera = this.camera;
    ((camera.left = -d * aspect),
      (camera.right = d * aspect),
      (camera.top = d),
      (camera.bottom = -d),
      camera.updateProjectionMatrix());
  }

  updateCamera(pan: CameraPanPoint, zoom: number): void {
    const camera = this.camera;
    camera.updateMatrix();
    const matrixElements = camera.matrix.elements;
    const direction = new ThreeRuntime.Vector3();
    (camera.position.set(0, 0, 0),
      camera.translateZ(SHADOW_FAR_BASE * Coords.ISO_WORLD_SCALE),
      direction.set(matrixElements[0], matrixElements[1], matrixElements[2]),
      direction.multiplyScalar(
        (pan.x * (camera.right - camera.left)) / this.viewport.width,
      ),
      camera.position.add(direction),
      direction.set(matrixElements[4], matrixElements[5], matrixElements[6]),
      direction.multiplyScalar(
        (-pan.y * (camera.top - camera.bottom)) / this.viewport.height,
      ),
      camera.position.add(direction),
      (camera.zoom = zoom),
      camera.updateProjectionMatrix(),
      camera.updateMatrixWorld(false));
  }

  override create3DObject(): void {
    if ((super.create3DObject(), !this.initialized)) {
      ((this.initialized = true),
        (this.scene.position.x -= 0.1 * Coords.ISO_WORLD_SCALE),
        (this.scene.position.z -= 0.1 * Coords.ISO_WORLD_SCALE),
        this.scene.updateMatrix());
      const axes = new ThreeRuntime.AxesHelper(Coords.LEPTONS_PER_TILE);
      (this.scene.add(axes), this.scene.add(this.ambientLight));
      const light = this.directionalLight;
      (light.position.set(-87.012, 204.338, 195.409),
        this.lightFocusPoint &&
          ((light.position.x += this.lightFocusPoint.x),
          (light.position.z += this.lightFocusPoint.y),
          light.target.position.set(
            this.lightFocusPoint.x,
            0,
            this.lightFocusPoint.y,
          ),
          light.target.updateMatrixWorld(undefined)),
        this.updateShadowQuality(light, this.shadowQuality.value),
        (this.shadowQualityListener = () =>
          this.updateShadowQuality(light, this.shadowQuality.value)),
        this.shadowQuality.onChange.subscribe(this.shadowQualityListener),
        this.scene.add(light),
        this.scene.add(this.camera));
      const meshBatchManager = (this.meshBatchManager = new MeshBatchManager(
        this,
      ));
      (this.add(meshBatchManager), (this.scene.autoUpdate = false));
    }
  }

  updateShadowQuality(
    light: WorldSceneDirectionalLight,
    quality: ShadowQuality,
  ): void {
    const hasShadows = quality !== ShadowQuality.Off;
    if ((light.castShadow = hasShadows)) {
      const scale = Coords.ISO_WORLD_SCALE;
      const range = 3500 * scale;
      const shadowCamera = light.shadow.camera;
      ((shadowCamera.right = range),
        (shadowCamera.left = -range),
        (shadowCamera.top = range),
        (shadowCamera.bottom = -range),
        (shadowCamera.near = -4000 * scale),
        (shadowCamera.far = 3000 * scale));
      const size = shadowSizes.get(quality);
      if (!size) throw new Error(`Unsupported shadow quality "${quality}"`);
      const mapSize = this.memoryCompression ? 1024 : 1024 * size;
      ((light.shadow.mapSize.width = mapSize),
        (light.shadow.mapSize.height = mapSize));
    }
  }

  setLightFocusPoint(x: number, y: number): void {
    this.lightFocusPoint = {
      x,
      y,
    };
  }

  applyLighting(lighting: WorldSceneLighting): void {
    const tint = lighting.computeTint(LightingType.Ambient);
    (this.ambientLight.color.setRGB(tint.x, tint.y, tint.z),
      this.directionalLight.color.setRGB(tint.x, tint.y, tint.z));
    const intensity = lighting.getAmbientIntensity();
    ((this.ambientLight.intensity = intensity * AMBIENT_INTENSITY),
      (this.directionalLight.intensity = intensity));
  }

  override update(time: number, delta: number): void {
    if (this.shpFrameResidency && this.shpFrameFailed) throw this.shpFrameError;
    this.shpFrameReady = false;
    try {
      (super.update(time, delta),
        this._onBeforeCameraUpdate.dispatch(this, time));
      const zoom = this.cameraZoom.getZoom();
      const pan = this.cameraPan.getPan();
      ((pointEquals(pan, this.lastCameraPan) && this.lastCameraZoom === zoom) ||
        (this.updateCamera(pan, zoom),
        (this.lastCameraZoom = zoom),
        (this.lastCameraPan = pan)),
        this._onCameraUpdate.dispatch(this, time),
        this.scene.updateMatrixWorld(false));
      this.shpFrameResidency?.prepareVisibleFrame(this.scene);
      const residency = this.shpFrameResidency;
      this.meshBatchManager!.updateMeshes(residency ? () => residency.completeFrame() : undefined);
      this.shpFrameResidency?.completeFrame();
      this.shpFrameReady = true;
    } catch (error) {
      if (this.shpFrameResidency) {
        this.shpFrameFailed = true;
        this.shpFrameError = error;
      }
      throw error;
    }
  }

  assertFrameReadyForRender(): void {
    if (!this.shpFrameResidency) return;
    if (this.shpFrameFailed) throw this.shpFrameError;
    if (!this.shpFrameReady) throw new Error('World SHP draw preparation has not completed');
  }

  dispose(): void {
    (this.shadowQualityListener &&
      (this.shadowQuality.onChange.unsubscribe(this.shadowQualityListener),
      (this.shadowQualityListener = undefined)),
      this.directionalLight.shadow.map?.dispose(),
      this.meshBatchManager &&
        (this.meshBatchManager.dispose(),
        this.remove(this.meshBatchManager),
        (this.meshBatchManager = undefined)),
      this.shpFrameResidency?.dispose(),
      this.scene.remove(this.ambientLight),
      this.scene.remove(this.directionalLight));
  }
}
__export_WorldScene = p;
export { __export_WorldScene as WorldScene };
