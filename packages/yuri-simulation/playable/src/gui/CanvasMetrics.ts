import { CompositeDisposable } from '../util/disposable/CompositeDisposable';
import { mapClientToCanvas, type CanvasPointer, type ClientPointer } from './CanvasPointerMap';

interface CanvasLogicalSize {
  readonly width: number;
  readonly height: number;
}

let __export_CanvasMetrics: typeof s;
class s {
  canvas: HTMLCanvasElement;
  window: Window;
  x: number;
  y: number;
  clientX: number;
  clientY: number;
  width: number;
  height: number;
  cssWidth: number;
  cssHeight: number;
  scaleX: number;
  scaleY: number;
  disposables: CompositeDisposable;
  updateCanvasBoxMetrics: () => void;
  private visualViewport: VisualViewport | undefined;

  constructor(e: HTMLCanvasElement, t: Window, readonly logicalSize: CanvasLogicalSize) {
    ((this.canvas = e),
      (this.window = t),
      (this.x = 0),
      (this.y = 0),
      (this.clientX = 0),
      (this.clientY = 0),
      (this.width = 0),
      (this.height = 0),
      (this.cssWidth = 0),
      (this.cssHeight = 0),
      (this.scaleX = 1),
      (this.scaleY = 1),
      (this.disposables = new CompositeDisposable()),
      (this.updateCanvasBoxMetrics = () => {
        const rect = this.canvas.getBoundingClientRect();
        ((this.clientX = rect.left),
          (this.clientY = rect.top),
          (this.x = rect.left + (this.window.scrollX || 0)),
          (this.y = rect.top + (this.window.scrollY || 0)),
          // Input and scene viewports use logical pixels, independently of the
          // WebGL drawing buffer's device-pixel resolution.
          (this.width = this.logicalSize.width),
          (this.height = this.logicalSize.height),
          (this.cssWidth = rect.width),
          (this.cssHeight = rect.height),
          (this.scaleX = this.cssWidth ? this.width / this.cssWidth : 1),
          (this.scaleY = this.cssHeight ? this.height / this.cssHeight : 1));
      }));
  }
  init(): void {
    this.updateCanvasBoxMetrics();
    this.window.addEventListener('resize', this.updateCanvasBoxMetrics);
    this.window.addEventListener('orientationchange', this.updateCanvasBoxMetrics);
    this.disposables.add(() => this.window.removeEventListener('resize', this.updateCanvasBoxMetrics));
    this.disposables.add(() => this.window.removeEventListener('orientationchange', this.updateCanvasBoxMetrics));
    const visualViewport = this.window.visualViewport;
    if (visualViewport?.addEventListener) {
      visualViewport.addEventListener('resize', this.updateCanvasBoxMetrics);
      visualViewport.addEventListener('scroll', this.updateCanvasBoxMetrics);
      this.visualViewport = visualViewport;
      this.disposables.add(() => {
        visualViewport.removeEventListener('resize', this.updateCanvasBoxMetrics);
        visualViewport.removeEventListener('scroll', this.updateCanvasBoxMetrics);
      });
    }
  }
  notifyViewportChange(): void {
    this.updateCanvasBoxMetrics();
  }
  mapClientPoint(pointer: ClientPointer): CanvasPointer {
    this.updateCanvasBoxMetrics();
    return mapClientToCanvas(pointer, this);
  }
  dispose(): void {
    this.disposables.dispose();
  }
}
__export_CanvasMetrics = s;
export { __export_CanvasMetrics as CanvasMetrics };
