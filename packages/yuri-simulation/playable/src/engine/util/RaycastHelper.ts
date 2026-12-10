export interface RaycastPointer {
  x: number;
  y: number;
}

export type RaycastViewport = ScreenRect;

export interface RaycastScene {
  viewport: RaycastViewport;
  camera: unknown;
}

let __export_RaycastHelper: typeof i;
class i {
  constructor(private readonly scene: RaycastScene) {}

  intersect(pointer: RaycastPointer, objects: unknown[], recursive = false): unknown[] {
    const raycaster = new THREE.Raycaster();
    const normalizedPointer = this.normalizePointer(pointer, this.scene.viewport);
    return (raycaster.setFromCamera(normalizedPointer, this.scene.camera), raycaster.intersectObjects(objects, recursive));
  }

  normalizePointer(pointer: RaycastPointer, viewport: RaycastViewport): RaycastPointer {
    return {
      x: ((pointer.x - viewport.x) / viewport.width) * 2 - 1,
      y: 2 * -((pointer.y - viewport.y) / viewport.height) + 1,
    };
  }
}
__export_RaycastHelper = i;
export { __export_RaycastHelper as RaycastHelper };
