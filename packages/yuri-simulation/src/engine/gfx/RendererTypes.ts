/** Shared contracts at the renderer, animation-loop, and Stats.js boundary. */
export interface RendererStatsPanel {
  dom?: Node;
  update(value: number, maxValue: number): void;
}

export interface RendererStats {
  dom: HTMLElement;
  showPanel(index: number): void;
  begin(): void;
  end(): void;
  addPanel(panel: RendererStatsPanel): void;
}

export interface RendererStatsConstructor {
  new (): RendererStats;
  Panel: new (
    name: string,
    foreground: string,
    background: string,
  ) => RendererStatsPanel;
}

export interface RendererViewport {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface RenderScene {
  viewport: RendererViewport;
  scene: ThreeObject3DLike;
  camera: unknown;
  create3DObject(): void;
  update(time: number, delta?: number): void;
  /** A deferred world draw must finish its complete frame transaction before rendering. */
  assertFrameReadyForRender?(): void;
  afterRender?(renderer: WebGlRenderer, pixelRatio: number): void;
}

export interface WebGlRenderer {
  domElement: HTMLCanvasElement;
  extensions: { get(name: string): unknown };
  autoClear: boolean;
  autoClearDepth: boolean;
  shadowMap: { enabled: boolean };
  localClippingEnabled: boolean;
  info: {
    autoReset: boolean;
    reset(): void;
    memory: { textures: number; geometries: number };
    render: { calls: number; triangles: number; lines: number; points: number };
    programs?: readonly {
      diagnostics?: {
        runnable: boolean;
        programLog: string;
        vertexShader: { log: string };
        fragmentShader: { log: string };
      };
    }[];
  };
  toneMapping: unknown;
  renderLists: { dispose(): void };
  setPixelRatio(ratio: number): void;
  setSize(width: number, height: number): void;
  clear(): void;
  clearDepth(): void;
  setViewport(x: number, y: number, width: number, height: number): void;
  render(scene: unknown, camera: unknown): void;
  copyFramebufferToTexture?(offset: Point2, texture: unknown): void;
  dispose(): void;
}

export interface WebGlRendererOptions {
  canvas?: HTMLCanvasElement;
  preserveDrawingBuffer: boolean;
  powerPreference: "high-performance";
}
