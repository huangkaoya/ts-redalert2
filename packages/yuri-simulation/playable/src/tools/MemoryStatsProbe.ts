import { CanvasSpriteBuilder } from "../engine/renderable/builder/CanvasSpriteBuilder";
import { ShpBuilder } from "../engine/renderable/builder/ShpBuilder";
import { LeasedShpFile } from '../data/LeasedShpFile';
import { DebugRenderable } from "../engine/renderable/DebugRenderable";
import { TextureUtils } from "../engine/gfx/TextureUtils";
import { asTesterFacade } from "./TesterBridge";
import { getVxlEntryStats, type VxlEntryStats } from "../util/VxlEntryProfile";
import {
  getCdnEntryStats,
  type CdnEntryStatsSnapshot,
} from "../util/CdnEntryProfile";
import { memoryCompressionResourceBudget } from "../util/MemoryResourceBudget";
import type { TerrainPathfindingStorageStats } from "../game/map/Terrain";
import {
  observeRenderLists,
  sampleRenderMemoryAccounting,
  type RenderAccountingRoot,
} from "./RenderMemoryAccounting";

const MEMORY_STATS_KEY = "__ra2web" + "MemoryStats";

interface CacheEntry {
  array?: unknown;
  atlas?: unknown;
  image?: unknown;
  source?: { data?: unknown };
  texture?: unknown;
  attributes?: Record<string, CacheEntry | undefined>;
  index?: CacheEntry;
  imageData?: unknown;
  images?: unknown;
  colors?: unknown;
  sections?: unknown;
  voxelCount?: unknown;
  byteLength?: unknown;
  length?: unknown;
  width?: unknown;
  height?: unknown;
  spans?: unknown;
  voxels?: { length?: number } | unknown[];
}

interface ResourceCollection {
  resources?: unknown;
}

interface MemoryStatsProbeContext {
  getMemoryCompressionEnabled(): boolean;
  rootController: {
    getCurrentScreen?(): unknown;
    goToScreenBlocking(screenType: number): Promise<void>;
  };
  mainMenuRootScreen: {
    mainMenuCtrl?: {
      goToScreenBlocking(screenType: number): Promise<void>;
    };
  };
  replayScreen?: unknown;
  gameScreen: {
    game?: {
      currentTick?: number;
      map?: { terrain?: { getPathfindingStorageStats?(): TerrainPathfindingStorageStats } };
      gameOpts?: {
        aiPlayers?: Array<{ difficulty?: number } | undefined>;
        credits?: number;
        gameMode?: number;
        gameSpeed?: number;
        humanPlayers?: unknown[];
        mapDigest?: string;
        mapName?: string;
        mapOfficial?: boolean;
        mapTitle?: string;
        unitCount?: number;
      };
    };
    gameTurnMgr?: { getErrorState?(): boolean };
    worldView?: unknown;
  };
  renderer: {
    width: number;
    height: number;
    getPixelRatio(): number;
    getScenes?(): Array<{ scene: unknown }>;
    renderer?: {
      info?: {
        memory?: { textures?: number; geometries?: number };
        render?: { calls?: number; triangles?: number };
      };
    };
  };
  engine: {
    getImages(): unknown;
    getVoxels(): unknown;
    getVoxelAnims(): unknown;
    getSounds(): unknown;
    getThemes(): unknown;
    getPalettes(): unknown;
    getTileData(): unknown;
  };
  vxlGeometryCache: unknown;
  sound: unknown;
  rootScreenType: { MainMenuRoot: number };
  mainMenuScreenType: { Skirmish: number };
}

interface ProbeReplayScreen {
  game?: NonNullable<MemoryStatsProbeContext['gameScreen']['game']> & {
    currentTick: number;
    status: number;
    speed: { readonly value: number };
    desiredSpeed: { readonly value: number };
    getHash(): number;
  };
  gameTurnMgr?: { getErrorState(): boolean };
  worldView?: unknown;
  params?: {
    replay: { endTick?: number; engineVersion: string; modHash: number; gameId: string };
  };
}

function activeBattleScreen(context: MemoryStatsProbeContext): MemoryStatsProbeContext['gameScreen'] | undefined {
  const screen = context.rootController.getCurrentScreen?.();
  if (screen === context.gameScreen) return context.gameScreen;
  if (context.replayScreen !== undefined && screen === context.replayScreen)
    return asTesterFacade<ProbeReplayScreen>(context.replayScreen);
  return undefined;
}

interface BrowserPerformanceMemory {
  usedJSHeapSize?: number;
  totalJSHeapSize?: number;
  jsHeapSizeLimit?: number;
}

export interface MemoryProbeEntryProgress {
  memoryCompressionEnabled: boolean;
  vxlEntry: Readonly<VxlEntryStats> | null;
  cdnEntry: CdnEntryStatsSnapshot | null;
  renderer: { calls: number; triangles: number } | null;
  inGame: boolean;
  inReplay: boolean;
}

type NestedGeometryCacheOwner = {
  textureCache?: Map<unknown, CacheEntry>;
  geometryCache?: Map<unknown, Map<unknown, CacheEntry>>;
};
type FlatGeometryCacheOwner = {
  geometryCache?: Map<unknown, CacheEntry>;
};
type TextureCacheOwner = {
  textureCache?: Map<unknown, CacheEntry>;
};
type SimpleCacheOwner = {
  cache?: Map<unknown, CacheEntry>;
};

/** Probe-only views of static render caches; classes expose richer typed Maps. */
const shpBuilderCache = asTesterFacade<NestedGeometryCacheOwner>(ShpBuilder);
const debugRenderableCache =
  asTesterFacade<FlatGeometryCacheOwner>(DebugRenderable);
const canvasSpriteBuilderCache =
  asTesterFacade<TextureCacheOwner>(CanvasSpriteBuilder);
const textureUtilsCache = asTesterFacade<SimpleCacheOwner>(TextureUtils);

function getResourceMap(value: unknown): Map<unknown, unknown> {
  const collection = value as ResourceCollection | undefined;
  return collection?.resources instanceof Map
    ? collection.resources
    : new Map();
}

function estimateArrayBytes(value: unknown): number {
  if (!value) return 0;
  if (value instanceof ArrayBuffer) return value.byteLength;
  if (ArrayBuffer.isView(value)) return value.byteLength;
  return 0;
}

function estimateResourceBytes(value: unknown): number {
  if (!value) return 0;
  const resource = value as CacheEntry;
  const bytes = estimateArrayBytes(resource);
  if (bytes) return bytes;
  if (resource.imageData) return estimateArrayBytes(resource.imageData);
  if (Array.isArray(resource.images)) {
    let total = 0;
    for (const image of resource.images as CacheEntry[])
      total +=
        estimateArrayBytes(image?.imageData) ||
        Math.max(
          0,
          ((image?.width ?? 0) as number) * ((image?.height ?? 0) as number),
        );
    return total;
  }
  if (Array.isArray(resource.colors)) return 12 * resource.colors.length;
  if (Array.isArray(resource.sections)) {
    let total = Math.max(0, Number(resource.voxelCount) || 0) * 8;
    for (const section of resource.sections as CacheEntry[]) {
      total += 64;
      if (Array.isArray(section?.spans)) {
        total += 16 * section.spans.length;
        for (const span of section.spans as CacheEntry[]) {
          const voxels = span?.voxels;
          total +=
            8 * (Array.isArray(voxels) ? voxels.length : (voxels?.length ?? 0));
        }
      }
    }
    return total;
  }
  if (typeof resource.byteLength === "number")
    return Math.max(0, resource.byteLength);
  if (typeof resource.length === "number") return Math.max(0, resource.length);
  return 0;
}

function sampleResourceCollection(collection: unknown): {
  count: number;
  estimatedBytes: number;
} {
  const resources = getResourceMap(collection);
  let estimatedBytes = 0;
  for (const resource of resources.values())
    estimatedBytes += estimateResourceBytes(resource);
  return {
    count: resources.size,
    estimatedBytes,
  };
}

function estimateTextureBytes(value: unknown, channels = 4): number {
  const entry = value as CacheEntry | undefined;
  const image = entry?.image ?? entry?.source?.data ?? entry;
  const texture = image as CacheEntry | undefined;
  return Math.max(
    0,
    (Number(texture?.width) || 0) * (Number(texture?.height) || 0) * channels,
  );
}

function estimateGeometryBytes(value: unknown): number {
  if (!value) return 0;
  const geometry = value as CacheEntry;
  let estimatedBytes = 0;
  const attributes = geometry.attributes ?? {};
  for (const key of Object.keys(attributes))
    estimatedBytes += estimateArrayBytes(attributes[key]?.array);
  return estimatedBytes + estimateArrayBytes(geometry.index?.array);
}

function summarizeShpTextureCache(): { count: number; estimatedBytes: number } {
  let estimatedBytes = 0;
  for (const entry of shpBuilderCache.textureCache?.values?.() ?? []) {
    const atlas = entry?.atlas as CacheEntry | undefined;
    estimatedBytes += Math.max(
      0,
      (Number(atlas?.width) || 0) * (Number(atlas?.height) || 0),
    );
  }
  return {
    count: shpBuilderCache.textureCache?.size ?? 0,
    estimatedBytes,
  };
}

function summarizeShpGeometryCache(): {
  files: number;
  entries: number;
  estimatedBytes: number;
} {
  let estimatedBytes = 0;
  let entries = 0;
  for (const geometries of shpBuilderCache.geometryCache?.values?.() ?? [])
    for (const geometry of geometries.values())
      (entries++, (estimatedBytes += estimateGeometryBytes(geometry)));
  for (const geometry of debugRenderableCache.geometryCache?.values?.() ?? [])
    (entries++, (estimatedBytes += estimateGeometryBytes(geometry)));
  return {
    files: shpBuilderCache.geometryCache?.size ?? 0,
    entries,
    estimatedBytes,
  };
}

function summarizeCanvasSpriteTextures(): {
  count: number;
  estimatedBytes: number;
} {
  let estimatedBytes = 0;
  for (const entry of canvasSpriteBuilderCache.textureCache?.values?.() ?? [])
    estimatedBytes += estimateTextureBytes(entry?.texture);
  return {
    count: canvasSpriteBuilderCache.textureCache?.size ?? 0,
    estimatedBytes,
  };
}

function summarizePaletteTextures(): { count: number; estimatedBytes: number } {
  let estimatedBytes = 0;
  for (const texture of textureUtilsCache.cache?.values?.() ?? [])
    estimatedBytes += estimateTextureBytes(texture);
  return {
    count: textureUtilsCache.cache?.size ?? 0,
    estimatedBytes,
  };
}

function summarizeVxlGeometryCache(value: unknown): {
  geometryEntries: number;
  geometryEstimatedBytes: number;
} {
  const cache = value as { geometries?: unknown } | undefined;
  const geometries =
    cache?.geometries instanceof Map ? cache.geometries : new Map();
  let geometryEstimatedBytes = 0;
  for (const geometry of geometries.values())
    geometryEstimatedBytes += estimateGeometryBytes(geometry);
  return {
    geometryEntries: geometries.size,
    geometryEstimatedBytes,
  };
}

interface ProbeAudioSystem {
  readonly audioBufferCache?: ReadonlyMap<unknown, Pick<AudioBuffer, 'length' | 'numberOfChannels'>>;
  readonly audioContext?: Pick<BaseAudioContext, 'state' | 'currentTime' | 'sampleRate'>;
  readonly soundsPlaying?: ReadonlySet<unknown>;
}

function summarizeAudio(value: unknown): {
  bufferCacheEntries: number;
  bufferEstimatedBytes: number;
  contextState: AudioContextState | null;
  currentTime: number | null;
  sampleRate: number | null;
  soundsPlaying: number | null;
} {
  const sound = value as { audioSystem?: ProbeAudioSystem } | undefined;
  const audio = sound?.audioSystem;
  const buffers =
    audio?.audioBufferCache instanceof Map
      ? audio.audioBufferCache
      : new Map();
  let bufferEstimatedBytes = 0;
  for (const buffer of buffers.values()) {
    const audioBuffer = buffer as
      | { length?: unknown; numberOfChannels?: unknown }
      | undefined;
    bufferEstimatedBytes += Math.max(
      0,
      (Number(audioBuffer?.length) || 0) *
        (Number(audioBuffer?.numberOfChannels) || 0) *
        4,
    );
  }
  const context = audio?.audioContext;
  const currentTime = context?.currentTime ?? null;
  const sampleRate = context?.sampleRate ?? null;
  if (currentTime !== null && (!Number.isFinite(currentTime) || currentTime < 0))
    throw new Error('AudioContext reported an invalid currentTime');
  if (sampleRate !== null && (!Number.isFinite(sampleRate) || sampleRate <= 0))
    throw new Error('AudioContext reported an invalid sampleRate');
  return {
    bufferCacheEntries: buffers.size,
    bufferEstimatedBytes,
    contextState: context?.state ?? null,
    currentTime,
    sampleRate,
    soundsPlaying: audio?.soundsPlaying instanceof Set ? audio.soundsPlaying.size : null,
  };
}

export type MemoryProbeJsHeap =
  | {
      supported: true;
      usedBytes: number;
      totalBytes: number;
      limitBytes: number;
    }
  | { supported: false; usedBytes: null; totalBytes: null; limitBytes: null };

function getJsHeap(): MemoryProbeJsHeap {
  const memory = (
    performance as Performance & { memory?: BrowserPerformanceMemory }
  ).memory;
  if (!memory)
    return {
      supported: false,
      usedBytes: null,
      totalBytes: null,
      limitBytes: null,
    };
  const { usedJSHeapSize, totalJSHeapSize, jsHeapSizeLimit } = memory;
  if (
    typeof usedJSHeapSize !== "number" ||
    typeof totalJSHeapSize !== "number" ||
    typeof jsHeapSizeLimit !== "number" ||
    !Number.isFinite(usedJSHeapSize) ||
    !Number.isFinite(totalJSHeapSize) ||
    !Number.isFinite(jsHeapSizeLimit)
  ) {
    throw new Error("performance.memory returned invalid heap counters");
  }
  return {
    supported: true,
    usedBytes: usedJSHeapSize,
    totalBytes: totalJSHeapSize,
    limitBytes: jsHeapSizeLimit,
  };
}

interface ProbeTexture {
  format: number;
  type: number;
  generateMipmaps: boolean;
  image?: { width: number; height: number };
}
interface ProbeShadowTarget {
  width: number;
  height: number;
  texture: ProbeTexture;
  depthBuffer: boolean;
  stencilBuffer: boolean;
  depthTexture: ProbeTexture | null;
}
interface ProbeWorldView {
  worldScene?: {
    shadowQuality: { value: number };
    directionalLight: {
      castShadow: boolean;
      shadow: {
        mapSize: { width: number; height: number };
        map: ProbeShadowTarget | null;
      };
    };
  };
}
interface ProbeGlRenderer {
  domElement: HTMLCanvasElement;
  getContext(): WebGLRenderingContext | WebGL2RenderingContext;
}
interface ProbeContextEvent {
  kind: "lost" | "restored";
  at: string;
  monotonicMs: number;
  statusMessage: string | null;
}

function sampleShadow(worldView: unknown) {
  if (!worldView) return null;
  const worldScene = asTesterFacade<ProbeWorldView>(worldView).worldScene;
  if (!worldScene) return null;
  const light = worldScene.directionalLight;
  const target = light.shadow.map;
  return {
    quality: worldScene.shadowQuality.value,
    castShadow: light.castShadow,
    requestedMapSize: {
      width: light.shadow.mapSize.width,
      height: light.shadow.mapSize.height,
    },
    // Inspect the render target created by Three, which can be smaller than
    // requestedMapSize after MAX_TEXTURE_SIZE clamping. This is not GPU bytes.
    renderTarget: target
      ? {
          width: target.width,
          height: target.height,
          color: {
            format: target.texture.format,
            type: target.texture.type,
            generateMipmaps: target.texture.generateMipmaps,
          },
          depthBuffer: target.depthBuffer,
          stencilBuffer: target.stencilBuffer,
          depthTexture: target.depthTexture
            ? {
                width: target.depthTexture.image?.width ?? null,
                height: target.depthTexture.image?.height ?? null,
                format: target.depthTexture.format,
                type: target.depthTexture.type,
              }
            : null,
        }
      : null,
  };
}

function sampleGraphics(context: MemoryStatsProbeContext) {
  const renderer = context.renderer.renderer;
  if (!renderer) return null;
  const live = asTesterFacade<ProbeGlRenderer>(renderer);
  const canvas = live.domElement;
  const gl = live.getContext();
  const lost = gl.isContextLost();
  const viewport: unknown = lost ? null : gl.getParameter(gl.VIEWPORT);
  if (
    viewport !== null &&
    (!(viewport instanceof Int32Array) || viewport.length !== 4)
  ) {
    throw new Error("WebGL returned an invalid viewport");
  }
  const rect = canvas.getBoundingClientRect();
  return {
    contextLost: lost,
    devicePixelRatio: window.devicePixelRatio,
    rendererPixelRatio: context.renderer.getPixelRatio(),
    logicalSize: {
      width: context.renderer.width,
      height: context.renderer.height,
    },
    canvasSize: { width: canvas.width, height: canvas.height },
    cssSize: { width: rect.width, height: rect.height },
    drawingBuffer: {
      width: gl.drawingBufferWidth,
      height: gl.drawingBufferHeight,
    },
    currentViewport:
      viewport === null
        ? null
        : {
            x: viewport[0],
            y: viewport[1],
            width: viewport[2],
            height: viewport[3],
          },
    contextAttributes: gl.getContextAttributes(),
    shadow: sampleShadow(activeBattleScreen(context)?.worldView),
  };
}

function waitFor(
  predicate: () => boolean,
  timeout = 12e4,
  interval = 100,
): Promise<boolean> {
  const startedAt = performance.now();
  return new Promise((resolve, reject) => {
    const check = () => {
      try {
        if (predicate()) return resolve(!0);
        if (performance.now() - startedAt > timeout)
          return reject(
            new Error("Timed out waiting for memory probe condition"),
          );
        setTimeout(check, interval);
      } catch (error) {
        reject(error);
      }
    };
    check();
  });
}

function findStartGameButton(): HTMLElement | undefined {
  const label = /^(开始游戏|開始遊戲|Start Game)$/i;
  return [
    ...document.querySelectorAll<HTMLElement>(
      'button, .menu-button, [role="button"]',
    ),
  ].find((element) => label.test((element.textContent ?? "").trim()));
}

export function installMemoryStatsProbe(
  context: MemoryStatsProbeContext,
): () => void {
  let observedRenderer: unknown;
  let renderListObserver: ReturnType<typeof observeRenderLists>;
  const refreshRenderListObserver = (): void => {
    if (observedRenderer === context.renderer.renderer) return;
    renderListObserver?.dispose();
    observedRenderer = context.renderer.renderer;
    renderListObserver = observeRenderLists(observedRenderer);
  };
  refreshRenderListObserver();
  const contextEvents: ProbeContextEvent[] = [];
  let contextLostCount = 0;
  let contextRestoredCount = 0;
  const recordContextEvent = (
    kind: ProbeContextEvent["kind"],
    event: Event,
  ): void => {
    const renderer = context.renderer.renderer;
    if (
      !renderer ||
      event.target !== asTesterFacade<ProbeGlRenderer>(renderer).domElement
    )
      return;
    if (kind === "lost") contextLostCount++;
    else contextRestoredCount++;
    contextEvents.push({
      kind,
      at: new Date().toISOString(),
      monotonicMs: performance.now(),
      statusMessage:
        "statusMessage" in event && typeof event.statusMessage === "string"
          ? event.statusMessage
          : null,
    });
    if (contextEvents.length > 32) contextEvents.shift();
  };
  const onContextLost = (event: Event): void =>
    recordContextEvent("lost", event);
  const onContextRestored = (event: Event): void =>
    recordContextEvent("restored", event);
  document.addEventListener("webglcontextlost", onContextLost, true);
  document.addEventListener("webglcontextrestored", onContextRestored, true);
  const probe = {
    /** Infrequent ownership/waiter census; ordinary samples keep their original cost. */
    sampleResourceBudget() {
      return memoryCompressionResourceBudget.debugSnapshot();
    },
    /** Explicit, infrequent census; not called by entry polling or ordinary samples. */
    sampleRenderAccounting() {
      refreshRenderListObserver();
      const renderer = context.renderer.renderer;
      const live = renderer
        ? asTesterFacade<ProbeGlRenderer>(renderer)
        : undefined;
      const gl = live?.getContext();
      const glCounter = (name: number | undefined): number | null => {
        if (!gl || gl.isContextLost()) return null;
        if (typeof name !== "number")
          throw new Error("WebGL memory census counter constant unavailable");
        const value: unknown = gl.getParameter(name);
        if (typeof value !== "number" || !Number.isInteger(value) || value < 0)
          throw new Error("WebGL memory census counter invalid");
        return value;
      };
      const vxlCache = asTesterFacade<{ geometries?: unknown }>(
        context.vxlGeometryCache,
      );
      const activeWorldView = activeBattleScreen(context)?.worldView;
      const worldScene = activeWorldView
        ? asTesterFacade<ProbeWorldView & { worldScene?: { scene?: unknown } }>(
            activeWorldView,
          ).worldScene
        : undefined;
      const roots: RenderAccountingRoot[] = [
        { label: "shpGeometry", value: shpBuilderCache.geometryCache },
        { label: "debugGeometry", value: debugRenderableCache.geometryCache },
        { label: "shpTexture", value: shpBuilderCache.textureCache },
        {
          label: "canvasSpriteTexture",
          value: canvasSpriteBuilderCache.textureCache,
        },
        { label: "paletteTexture", value: textureUtilsCache.cache },
        { label: "vxlGeometry", value: vxlCache?.geometries },
      ];
      const scenes = (context.renderer.getScenes?.() ?? []).map(
        (entry) => entry.scene,
      );
      if (worldScene?.scene) scenes.push(worldScene.scene);
      return sampleRenderMemoryAccounting({
        scenes,
        caches: roots,
        domCanvases: [...document.querySelectorAll("canvas")],
        mainCanvas: live?.domElement,
        maxTextureSize: glCounter(gl?.MAX_TEXTURE_SIZE),
        drawingBuffer: gl
          ? {
              width: gl.drawingBufferWidth,
              height: gl.drawingBufferHeight,
              depthBits: glCounter(gl.DEPTH_BITS),
              stencilBits: glCounter(gl.STENCIL_BITS),
              samples: glCounter(gl.SAMPLES),
            }
          : undefined,
        renderLists: renderListObserver?.sample(),
      });
    },
    isReady(): boolean {
      return !!context.rootController?.getCurrentScreen?.();
    },
    /** Entry polling must not traverse resource caches or query WebGL state. */
    getEntryProgress(): MemoryProbeEntryProgress {
      const render = context.renderer.renderer?.info?.render;
      let renderer: MemoryProbeEntryProgress["renderer"] = null;
      if (render) {
        const { calls, triangles } = render;
        if (
          typeof calls !== "number" ||
          !Number.isFinite(calls) ||
          typeof triangles !== "number" ||
          !Number.isFinite(triangles)
        ) {
          throw new Error("Renderer reported invalid render counters");
        }
        renderer = { calls, triangles };
      }
      return {
        memoryCompressionEnabled: context.getMemoryCompressionEnabled(),
        vxlEntry: getVxlEntryStats() ?? null,
        cdnEntry: getCdnEntryStats() ?? null,
        renderer,
        inGame:
          context.rootController.getCurrentScreen?.() === context.gameScreen,
        inReplay: context.replayScreen !== undefined &&
          context.rootController.getCurrentScreen?.() === context.replayScreen,
      };
    },
    async goToMainMenu(): Promise<void> {
      await context.rootController.goToScreenBlocking(
        context.rootScreenType.MainMenuRoot,
      );
      await waitFor(() => !!context.mainMenuRootScreen.mainMenuCtrl);
    },
    async goToDemoMode(): Promise<void> {
      await this.goToMainMenu();
      await context.mainMenuRootScreen.mainMenuCtrl!.goToScreenBlocking(
        context.mainMenuScreenType.Skirmish,
      );
      await waitFor(() => !!findStartGameButton());
    },
    async startDemoGame(timeout = 3e5): Promise<void> {
      const button = findStartGameButton();
      if (!button) throw new Error("Start game button not found");
      button.click();
      await waitFor(
        () =>
          context.rootController.getCurrentScreen?.() === context.gameScreen,
        timeout,
        250,
      );
    },
    /** Reads the active replay only. No simulation, camera, or playback writes. */
    sampleReplay() {
      const screen = context.rootController.getCurrentScreen?.();
      if (context.replayScreen === undefined || screen !== context.replayScreen) return null;
      const replayScreen = asTesterFacade<ProbeReplayScreen>(screen);
      const game = replayScreen.game;
      const worldScene = replayScreen.worldView
        ? asTesterFacade<{ worldScene?: { cameraPan: { getPan(): { x: number; y: number } } } }>(replayScreen.worldView).worldScene
        : undefined;
      if (!game || !worldScene || !replayScreen.gameTurnMgr) return { phase: 'loading' as const };
      const replay = replayScreen.params?.replay;
      const endTick = replay?.endTick;
      if (!replay || typeof endTick !== 'number' || !Number.isSafeInteger(endTick) || endTick < 0)
        throw new Error('Active replay has no valid recorded end tick');
      const tick = game.currentTick, status = game.status, actualSpeed = game.speed.value,
        desiredSpeed = game.desiredSpeed.value, hash = game.getHash(),
        errorState = replayScreen.gameTurnMgr.getErrorState(),
        pathfinding = game.map?.terrain?.getPathfindingStorageStats?.(), pan = worldScene.cameraPan.getPan();
      if (![tick, status, hash, replay.modHash].every(value => Number.isSafeInteger(value) && value >= 0) ||
          ![actualSpeed, desiredSpeed].every(value => Number.isFinite(value) && value >= 0) ||
          ![pan.x, pan.y].every(Number.isFinite) || typeof errorState !== 'boolean' || !pathfinding ||
          typeof replay.engineVersion !== 'string' || !replay.engineVersion || typeof replay.gameId !== 'string' || !replay.gameId)
        throw new Error('Active replay returned invalid diagnostic state');
      return { phase: 'ready' as const, tick, hash, status, actualSpeed, desiredSpeed,
        endTick, errorState, pathfinding, pan: { x: pan.x, y: pan.y },
        engineVersion: replay.engineVersion, modHash: replay.modHash, gameId: replay.gameId };
    },
    sample(label: string) {
      const screen = context.rootController.getCurrentScreen?.();
      const screenName = (
        screen as { constructor?: { name?: unknown } } | undefined
      )?.constructor?.name;
      const activeBattle = activeBattleScreen(context);
      const game = activeBattle?.game;
      const gameOptions = game?.gameOpts;
      return {
        label,
        at: new Date().toISOString(),
        jsHeap: getJsHeap(),
        memoryCompressionEnabled: context.getMemoryCompressionEnabled(),
        resourceBudget: memoryCompressionResourceBudget.snapshot(),
        graphics: sampleGraphics(context),
        webgl: {
          lostCount: contextLostCount,
          restoredCount: contextRestoredCount,
          events: contextEvents.map((event) => ({ ...event })),
        },
        vxlEntry: getVxlEntryStats() ?? null,
        cdnEntry: getCdnEntryStats() ?? null,
        renderer: {
          memory: {
            textures: context.renderer?.renderer?.info?.memory?.textures ?? 0,
            geometries:
              context.renderer?.renderer?.info?.memory?.geometries ?? 0,
          },
          render: {
            calls: context.renderer?.renderer?.info?.render?.calls ?? 0,
            triangles: context.renderer?.renderer?.info?.render?.triangles ?? 0,
          },
        },
        engine: {
          images: sampleResourceCollection(context.engine.getImages()),
          voxels: sampleResourceCollection(context.engine.getVoxels()),
          voxelAnims: sampleResourceCollection(context.engine.getVoxelAnims()),
          sounds: sampleResourceCollection(context.engine.getSounds()),
          themes: sampleResourceCollection(context.engine.getThemes()),
          palettes: sampleResourceCollection(context.engine.getPalettes()),
          tileData: sampleResourceCollection(context.engine.getTileData()),
        },
        renderCaches: {
          shpTextures: summarizeShpTextureCache(),
          shpGeometry: summarizeShpGeometryCache(),
          canvasSpriteTextures: summarizeCanvasSpriteTextures(),
          paletteTextures: summarizePaletteTextures(),
        },
        vxl: summarizeVxlGeometryCache(context.vxlGeometryCache),
        shpSourceFrames: LeasedShpFile.getGlobalStats(),
        audio: summarizeAudio(context.sound),
        game: {
          pathfinding: game?.map?.terrain?.getPathfindingStorageStats?.() ?? null,
          currentTick: Number.isFinite(game?.currentTick)
            ? game?.currentTick
            : undefined,
          errorState: activeBattle?.gameTurnMgr?.getErrorState?.(),
          scenario: gameOptions
            ? {
                aiDifficulties: (gameOptions.aiPlayers ?? [])
                  .filter(Boolean)
                  .map((player) => player?.difficulty),
                aiPlayerCount: (gameOptions.aiPlayers ?? []).filter(Boolean)
                  .length,
                credits: gameOptions.credits,
                gameMode: gameOptions.gameMode,
                gameSpeed: gameOptions.gameSpeed,
                humanPlayerCount: gameOptions.humanPlayers?.length ?? 0,
                mapDigest: gameOptions.mapDigest,
                mapName: gameOptions.mapName,
                mapOfficial: gameOptions.mapOfficial,
                mapTitle: gameOptions.mapTitle,
                unitCount: gameOptions.unitCount,
              }
            : undefined,
        },
        screen: {
          inGame: screen === context.gameScreen,
          inReplay: context.replayScreen !== undefined && screen === context.replayScreen,
          name: screenName ?? "<unknown>",
          loading: {
            percent:
              Number(
                document.querySelector(".loading-screen .progress")
                  ?.textContent,
              ) || undefined,
          },
        },
      };
    },
  };
  const windowProperties = asTesterFacade<{ [key: string]: unknown }>(window);
  windowProperties[MEMORY_STATS_KEY] = probe;
  return () => {
    renderListObserver?.dispose();
    document.removeEventListener("webglcontextlost", onContextLost, true);
    document.removeEventListener(
      "webglcontextrestored",
      onContextRestored,
      true,
    );
    if (windowProperties[MEMORY_STATS_KEY] === probe)
      delete windowProperties[MEMORY_STATS_KEY];
  };
}
