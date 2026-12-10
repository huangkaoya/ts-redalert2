import Stats from "stats.js";
import { EventDispatcher, type EventLike } from "../../util/event";
import { RendererError } from "./RendererError";
import { getRuntimeDiagnostic } from "../../diagnostics/RuntimeDiagnostics";
import type {
  RenderScene,
  RendererStats,
  WebGlRenderer,
  WebGlRendererOptions,
} from "./RendererTypes";

interface RendererThreeRuntime {
  WebGLRenderer: new (options: WebGlRendererOptions) => WebGlRenderer;
  NoToneMapping: unknown;
}

const ThreeRuntime = THREE as never as RendererThreeRuntime;

let __export_Renderer: typeof Renderer;
class Renderer {
  isContextLost: boolean;
  _onFrame: EventDispatcher<number, Renderer>;
  handleContextLost: (event: Event) => void;
  handleContextRestored: () => void;
  width: number;
  height: number;
  scenes: Set<RenderScene>;
  renderer: WebGlRenderer | undefined;
  stats: RendererStats | undefined;
  private pixelRatio = 1;

  get onFrame(): EventLike<number, Renderer> {
    return this._onFrame.asEvent();
  }

  constructor(width: number, height: number) {
    ((this.isContextLost = false),
      (this._onFrame = new EventDispatcher()),
      (this.handleContextLost = (event) => {
        (event.preventDefault(), (this.isContextLost = true));
        const status = 'statusMessage' in event && typeof event.statusMessage === 'string' ? event.statusMessage : '';
        getRuntimeDiagnostic()?.fail('webgl-context-lost', '图形环境已丢失，画面无法继续绘制',
          new RendererError('WebGL context lost' + (status ? ': ' + status : '')));
      }),
      (this.handleContextRestored = () => {
        const canvas = this.renderer!.domElement;
        (this.renderer!.dispose(),
          (this.renderer = this.createGlRenderer(canvas)),
          (this.isContextLost = false));
      }),
      (this.width = width),
      (this.height = height),
      (this.scenes = new Set()));
  }

  getCanvas(): HTMLCanvasElement {
    return this.renderer!.domElement;
  }

  getStats(): RendererStats | undefined {
    return this.stats;
  }

  supportsInstancing(): boolean {
    if (!this.renderer) throw new Error("Renderer not yet initialized");
    return !!this.renderer.extensions.get("ANGLE_instanced_arrays");
  }

  initStats(container: HTMLElement): void {
    this.stats ||
      ((this.stats = new Stats()),
      this.stats.showPanel(0),
      (this.stats.dom.style.top = "auto"),
      (this.stats.dom.style.bottom = "0px"),
      this.stats.dom.classList.add("stats-layer"),
      container.appendChild(this.stats.dom));
  }

  destroyStats(): void {
    this.stats &&
      (this.stats.dom.parentNode!.removeChild(this.stats.dom),
      (this.stats = undefined));
  }

  init(container: HTMLElement): void {
    const renderer = this.createGlRenderer();
    (container.appendChild(renderer.domElement),
      renderer.domElement.addEventListener("contextmenu", (event) => {
        event.preventDefault();
      }),
      renderer.domElement.addEventListener("mousedown", (event) => {
        event.preventDefault();
      }),
      renderer.domElement.addEventListener(
        "wheel",
        (event) => {
          event.stopPropagation();
        },
        {
          passive: true,
        },
      ),
      renderer.domElement.addEventListener(
        "webglcontextlost",
        this.handleContextLost,
      ),
      renderer.domElement.addEventListener(
        "webglcontextrestored",
        this.handleContextRestored,
      ),
      (this.renderer = renderer));
  }

  createGlRenderer(canvas?: HTMLCanvasElement): WebGlRenderer {
    let renderer: WebGlRenderer;
    try {
      renderer = new ThreeRuntime.WebGLRenderer({
        canvas,
        preserveDrawingBuffer: true,
        powerPreference: "high-performance",
      });
    } catch (error) {
      getRuntimeDiagnostic()?.fail('webgl-context-creation', '无法初始化图形环境', error);
      throw new RendererError("Failed to initialize WebGL renderer", {
        cause: error,
      });
    }
    if (this.pixelRatio !== 1) renderer.setPixelRatio(this.pixelRatio);
    return (
      renderer.setSize(this.width, this.height),
      (renderer.info.autoReset = false),
      (renderer.autoClear = false),
      (renderer.autoClearDepth = false),
      (renderer.shadowMap.enabled = true),
      (renderer.localClippingEnabled = true),
      (renderer.toneMapping = ThreeRuntime.NoToneMapping),
      renderer
    );
  }

  setViewportSize(width: number, height: number): void {
    ((this.width = width),
      (this.height = height),
      this.renderer && this.renderer.setSize(width, height));
  }

  setPixelRatio(ratio: number): void {
    if (!Number.isFinite(ratio) || ratio <= 0) throw new RangeError('Renderer pixel ratio must be positive and finite');
    if (ratio === this.pixelRatio) return;
    this.pixelRatio = ratio;
    this.renderer?.setPixelRatio(ratio);
  }

  getPixelRatio(): number {
    return this.pixelRatio;
  }

  addScene(scene: RenderScene): void {
    (this.scenes.add(scene), scene.create3DObject());
  }

  removeScene(scene: RenderScene): void {
    this.scenes.delete(scene);
  }

  getScenes(): RenderScene[] {
    return [...this.scenes];
  }

  update(time: number, delta?: number): void {
    (this.scenes.forEach((scene) => {
      scene.update(time, delta);
    }),
      this._onFrame.dispatch(this, time));
  }

  render(): void {
    try {
      this.renderFrame();
    } catch (error) {
      getRuntimeDiagnostic()?.fail('renderer', '画面绘制失败', error);
      throw error;
    }
  }

  private renderFrame(): void {
    this.renderer!.info.reset();
    if (this.isContextLost) return;
    // Check all scenes before clearing or submitting any draw. In particular,
    // GameAnimationLoop can call render after an update error was reported.
    for (const scene of this.scenes) scene.assertFrameReadyForRender?.();
    (this.renderer!.clear(),
      this.scenes.forEach((scene) => {
        (this.renderer!.clearDepth(),
          this.renderer!.setViewport(
            scene.viewport.x,
            scene.viewport.y,
            scene.viewport.width,
            scene.viewport.height,
          ),
          this.renderer!.render(scene.scene, scene.camera));
        scene.afterRender?.(this.renderer!, this.pixelRatio);
      }));
    // three 0.94 logs shader link failures instead of throwing. Inspect its
    // existing diagnostics without a GPU readback or allocating another canvas.
    for (const program of this.renderer!.info.programs ?? []) {
      const diagnostic = program.diagnostics;
      if (diagnostic?.runnable === false)
        throw new RendererError('WebGL shader link failed: ' +
          [diagnostic.programLog, diagnostic.vertexShader.log, diagnostic.fragmentShader.log].join('\n'));
    }
  }

  flush(): void {
    this.renderer!.renderLists.dispose();
  }

  destroy(): void {
    (this.renderer!.domElement.remove(),
      this.renderer!.domElement.removeEventListener(
        "webglcontextlost",
        this.handleContextLost,
      ),
      this.renderer!.domElement.removeEventListener(
        "webglcontextrestored",
        this.handleContextRestored,
      ),
      this.renderer!.dispose(),
      this.destroyStats());
  }
}
__export_Renderer = Renderer;
export { __export_Renderer as Renderer };
