export interface WheelPointerEvent { wheelDeltaY: number }
export interface CanvasPointerEvents {
  addEventListener(target: 'canvas', event: 'wheel', listener: (event: WheelPointerEvent) => void): void;
  removeEventListener(target: 'canvas', event: 'wheel', listener: (event: WheelPointerEvent) => void): void;
}
export interface CameraZoomController { applyStep(step: number): void }

let __export_CameraZoomControls: typeof i;
class i {
  pointerEvents: CanvasPointerEvents;
  cameraZoom: CameraZoomController;
  handleWheel: (event: WheelPointerEvent) => void;

  constructor(pointerEvents: CanvasPointerEvents, cameraZoom: CameraZoomController) {
    ((this.pointerEvents = pointerEvents),
      (this.cameraZoom = cameraZoom),
      (this.handleWheel = (event) => {
        this.cameraZoom.applyStep(0 < event.wheelDeltaY ? -0.1 : 0.1);
      }));
  }
  init(): void {
    this.pointerEvents.addEventListener('canvas', 'wheel', this.handleWheel);
  }
  destroy(): void {
    this.pointerEvents.removeEventListener('canvas', 'wheel', this.handleWheel);
  }
}
__export_CameraZoomControls = i;
export { __export_CameraZoomControls as CameraZoomControls };
