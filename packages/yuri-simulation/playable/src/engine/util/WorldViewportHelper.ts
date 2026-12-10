import { IsoCoords } from '../IsoCoords';
import type { CameraPanPoint } from '../renderable/CameraPan';
import type { MapPanningWorldPosition } from './MapPanningHelper';
import { resolveSceneZoom, worldScreenToCanvas } from './WorldCameraProjection';

export interface WorldViewportVector extends CameraPanPoint {
  sub(vector: CameraPanPoint): WorldViewportVector;
}
export interface WorldViewportBox {
  distanceToPoint(point: CameraPanPoint): number;
}
export interface WorldViewportScene {
  viewport: ScreenRect;
  cameraPan: {
    getPan(): CameraPanPoint;
  };
  cameraZoom?: {
    getZoom(): number;
  };
}

interface WorldViewportThreeRuntime {
  Vector2: new (x: number, y: number) => WorldViewportVector;
  Box2: new (min: CameraPanPoint, max: CameraPanPoint) => WorldViewportBox;
}

const ThreeRuntime = THREE as never as WorldViewportThreeRuntime;

let __export_WorldViewportHelper: typeof i;
class i {
  scene: WorldViewportScene;

  constructor(e: WorldViewportScene) {
    this.scene = e;
  }
  distanceToViewport(e: MapPanningWorldPosition): number {
    const t = this.scene.viewport,
      box = new ThreeRuntime.Box2(
        new ThreeRuntime.Vector2(t.x, t.y),
        new ThreeRuntime.Vector2(t.x + t.width - 1, t.y + t.height - 1),
      );
    return this.distanceToScreenBox(e, box);
  }
  projectWorldToCanvas(e: MapPanningWorldPosition): WorldViewportVector {
    const worldScreen = IsoCoords.vecWorldToScreen(e);
    const canvas = worldScreenToCanvas(
      worldScreen,
      this.scene.viewport,
      this.scene.cameraPan.getPan(),
      IsoCoords.worldToScreen(0, 0),
      resolveSceneZoom(this.scene),
    );
    return new ThreeRuntime.Vector2(canvas.x, canvas.y);
  }
  distanceToScreenBox(e: MapPanningWorldPosition, t: WorldViewportBox): number {
    return t.distanceToPoint(this.projectWorldToCanvas(e));
  }
  distanceToViewportCenter(e: MapPanningWorldPosition): WorldViewportVector {
    const s = this.scene.viewport;
    return this.projectWorldToCanvas(e).sub(new ThreeRuntime.Vector2(s.x + s.width / 2, s.y + s.height / 2));
  }
  intersectsScreenBox(e: MapPanningWorldPosition, t: WorldViewportBox): boolean {
    return 0 === this.distanceToScreenBox(e, t);
  }
}
__export_WorldViewportHelper = i;
export { __export_WorldViewportHelper as WorldViewportHelper };
